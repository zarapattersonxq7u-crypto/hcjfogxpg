import type { ReactNode } from 'react';
import type { ApiRequestError } from '../lib/api';
import { IconRefresh } from './icons';

export function SkeletonList({ count = 4 }: { count?: number }) {
  return (
    <div className="skeleton-list" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div key={index} className="skeleton-card">
          <div className="skeleton skeleton--line skeleton--short" />
          <div className="skeleton-card__row">
            <div className="skeleton skeleton--circle" />
            <div className="skeleton skeleton--score" />
            <div className="skeleton skeleton--circle" />
          </div>
          <div className="skeleton skeleton--line" />
        </div>
      ))}
    </div>
  );
}

export function LoadingBlock({ label = 'جارٍ تحميل البيانات…' }: { label?: string }) {
  return (
    <div className="loading-block" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function NotConfiguredState({ message }: { message?: string }) {
  return (
    <div className="state state--warn" role="alert">
      <span className="state__icon" aria-hidden="true">
        ⚠
      </span>
      <h3 className="state__title">بيانات المباريات تحتاج إلى الربط</h3>
      <p className="state__text">
        {message ||
          'لم يتم إعداد مفتاح مزوّد بيانات كرة القدم بعد، لذلك لا يعرض التطبيق أي نتائج.'}
      </p>
      <p className="state__hint">
        لإكمال الربط: أضف المتغير <code dir="ltr">THESPORTSDB_KEY</code> من الإعدادات ← متغيرات البيئة ثم
        أعد نشر التطبيق. يمكن الحصول على مفتاح مجاني من{' '}
        <a href="https://www.thesportsdb.com/pricing" target="_blank" rel="noreferrer noopener">
          thesportsdb.com
        </a>
        .
      </p>
    </div>
  );
}

export function ErrorState({
  error,
  onRetry,
  compact = false,
}: {
  error: ApiRequestError | null;
  onRetry?: () => void;
  compact?: boolean;
}) {
  if (error?.code === 'NOT_CONFIGURED') return <NotConfiguredState message={error.message} />;

  const offline = error?.code === 'NETWORK_ERROR' || error?.code === 'OFFLINE';
  return (
    <div className={`state ${compact ? 'state--compact' : ''}`} role="alert">
      <span className="state__icon" aria-hidden="true">
        {offline ? '📡' : '⛔'}
      </span>
      <h3 className="state__title">{offline ? 'تعذّر الاتصال' : 'تعذّر تحميل البيانات'}</h3>
      <p className="state__text">{error?.message || 'حدث خطأ غير متوقع.'}</p>
      {onRetry && (
        <button type="button" className="btn btn--primary" onClick={onRetry}>
          <IconRefresh width={18} height={18} />
          إعادة المحاولة
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title,
  hint,
  icon = '⚽',
  children,
}: {
  title: string;
  hint?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="state state--empty">
      <span className="state__icon" aria-hidden="true">
        {icon}
      </span>
      <h3 className="state__title">{title}</h3>
      {hint && <p className="state__text">{hint}</p>}
      {children}
    </div>
  );
}

export function StaleNotice({ stale }: { stale?: boolean }) {
  if (!stale) return null;
  return (
    <div className="notice notice--warn" role="status">
      تعذّر تحديث البيانات الآن، تُعرض آخر نسخة محفوظة من المزوّد.
    </div>
  );
}

export function SectionHeader({
  title,
  count,
  live = false,
  action,
}: {
  title: string;
  count?: number;
  live?: boolean;
  action?: ReactNode;
}) {
  return (
    <div className="section-head">
      <h2 className={`section-head__title${live ? ' section-head__title--live' : ''}`}>
        {live && <span className="section-head__dot" aria-hidden="true" />}
        {title}
        {typeof count === 'number' && <span className="section-head__count">{count}</span>}
      </h2>
      {action}
    </div>
  );
}
