import { AppError } from './errors.js';

export const DEFAULT_BASE_URL = 'https://www.thesportsdb.com/api/v1/json';
// TheSportsDB publishes a free test key ("123") for its v1 API. It can be
// overridden with THESPORTSDB_KEY; set THESPORTSDB_KEY="" to run unconfigured.
export const FREE_TEST_KEY = '123';

const NOT_CONFIGURED_MESSAGE =
  'مصدر بيانات المباريات غير مربوط بعد. أضف مفتاح المزوّد THESPORTSDB_KEY في إعدادات البيئة ليبدأ عرض المباريات الحقيقية.';

export function createUpstream(options = {}) {
  const envKey = Object.prototype.hasOwnProperty.call(process.env, 'THESPORTSDB_KEY')
    ? process.env.THESPORTSDB_KEY
    : undefined;
  const hasOptionKey = Object.prototype.hasOwnProperty.call(options, 'key');
  const key = hasOptionKey ? options.key : envKey !== undefined ? envKey : FREE_TEST_KEY;
  const keySource = hasOptionKey ? 'option' : envKey !== undefined ? 'env' : 'public-free';
  const baseUrl = options.baseUrl || process.env.THESPORTSDB_BASE_URL || DEFAULT_BASE_URL;
  const timeoutMs = Number(options.timeoutMs || process.env.UPSTREAM_TIMEOUT_MS || 9000);
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const trimmedKey = typeof key === 'string' ? key.trim() : '';
  const configured = trimmedKey.length > 0;

  const now = options.now || (() => Date.now());
  const defaultRateLimitMs = Number(
    options.rateLimitCooldownMs || process.env.UPSTREAM_RATE_LIMIT_COOLDOWN_MS || 30_000,
  );
  const MAX_RATE_LIMIT_MS = 5 * 60_000;
  let cooldownUntil = 0;

  function parseRetryAfter(value) {
    if (!value) return null;
    const trimmed = String(value).trim();
    const seconds = Number(trimmed);
    if (Number.isFinite(seconds) && seconds > 0) return Math.min(seconds * 1000, MAX_RATE_LIMIT_MS);
    const timestamp = Date.parse(trimmed);
    if (!Number.isNaN(timestamp)) {
      const remaining = timestamp - now();
      return remaining > 0 ? Math.min(remaining, MAX_RATE_LIMIT_MS) : null;
    }
    return null;
  }

  function rateLimitedError(waitMs) {
    const safeWait = waitMs > 0 ? waitMs : defaultRateLimitMs;
    const seconds = Math.max(1, Math.ceil(safeWait / 1000));
    return new AppError(
      'RATE_LIMITED',
      `تم تجاوز حد الطلبات المسموح به لدى مزوّد البيانات. نعرض بيانات محفوظة إن توفرت، ويمكن إعادة المحاولة بعد ${seconds} ثانية.`,
      429,
      { retryAfterSeconds: seconds },
    );
  }

  async function request(path) {
    if (!configured) {
      throw new AppError('NOT_CONFIGURED', NOT_CONFIGURED_MESSAGE, 503);
    }
    const currentTime = now();
    if (currentTime < cooldownUntil) {
      throw rateLimitedError(cooldownUntil - currentTime);
    }
    const url = `${baseUrl.replace(/\/+$/, '')}/${encodeURIComponent(trimmedKey)}/${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    let response;
    try {
      response = await fetchImpl(url, {
        signal: controller.signal,
        headers: { accept: 'application/json', 'user-agent': 'TVSPORTS/1.0 (+sports scores app)' },
      });
    } catch (error) {
      if (error && (error.name === 'AbortError' || error.name === 'TimeoutError')) {
        throw new AppError('UPSTREAM_TIMEOUT', 'انتهت مهلة الاتصال بمزوّد البيانات. حاول مرة أخرى بعد قليل.', 504);
      }
      throw new AppError('UPSTREAM_UNREACHABLE', 'تعذّر الوصول إلى مزوّد البيانات. تحقق من اتصال الشبكة ثم أعد المحاولة.', 502);
    } finally {
      clearTimeout(timer);
    }

    let text = '';
    try {
      text = await response.text();
    } catch {
      text = '';
    }
    let json = null;
    if (text) {
      try {
        json = JSON.parse(text);
      } catch {
        json = null;
      }
    }

    if (response.status === 429) {
      const waitMs = parseRetryAfter(response.headers?.get?.('retry-after')) ?? defaultRateLimitMs;
      cooldownUntil = now() + waitMs;
      throw rateLimitedError(waitMs);
    }
    if (response.status === 401 || response.status === 403) {
      throw new AppError(
        'PROVIDER_REJECTED',
        'رفض مزوّد البيانات الطلب. تأكد من صلاحية مفتاح THESPORTSDB_KEY في إعدادات البيئة.',
        502,
      );
    }
    if (!response.ok || json === null) {
      throw new AppError('UPSTREAM_ERROR', 'أعاد مزوّد البيانات استجابة غير متوقعة. حاول مرة أخرى بعد قليل.', 502, {
        upstreamStatus: response.status,
      });
    }
    return json;
  }

  return {
    configured,
    keySource,
    providerId: 'thesportsdb',
    request,
  };
}
