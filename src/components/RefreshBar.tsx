import { formatBaghdadTime } from '../lib/time';
import { IconRefresh } from './icons';

/**
 * Manual refresh control plus the time of the last successful provider fetch.
 * The time is rendered from the provider timestamp in Asia/Baghdad.
 */
export default function RefreshBar({
  onRefresh,
  loading = false,
  lastUpdatedAt,
  stale = false,
  cached = false,
}: {
  onRefresh: () => void;
  loading?: boolean;
  lastUpdatedAt?: string | null;
  stale?: boolean;
  cached?: boolean;
}) {
  return (
    <div className="refresh-bar">
      <button type="button" className="btn btn--ghost btn--sm" onClick={onRefresh} disabled={loading}>
        <IconRefresh width={16} height={16} className={loading ? 'spin' : undefined} />
        {loading ? 'جارٍ التحديث…' : 'تحديث'}
      </button>
      <span className="refresh-bar__meta" role="status">
        {lastUpdatedAt
          ? `آخر تحديث: ${formatBaghdadTime(lastUpdatedAt)} بتوقيت بغداد`
          : 'لم يتم تحديث البيانات بعد'}
        {stale && ' · نسخة محفوظة'}
        {!stale && cached && ' · من الذاكرة المؤقتة'}
      </span>
    </div>
  );
}
