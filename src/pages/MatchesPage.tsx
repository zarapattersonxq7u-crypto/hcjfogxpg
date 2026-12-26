import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useApi, useDebounced } from '../lib/hooks';
import { baghdadToday, formatDateLong, relativeDayLabel } from '../lib/time';
import { filterFixtures, type StatusFilter } from '../lib/fixtures';
import DateStrip from '../components/DateStrip';
import FixtureSections from '../components/FixtureSections';
import RefreshBar from '../components/RefreshBar';
import { EmptyState, ErrorState, SkeletonList, StaleNotice } from '../components/States';
import { SourceFootnote } from './HomePage';

const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'live', label: 'مباشر' },
  { key: 'scheduled', label: 'لم تبدأ' },
  { key: 'finished', label: 'انتهت' },
  { key: 'postponed', label: 'مؤجلة/ملغاة' },
];

export default function MatchesPage() {
  const todayKey = useMemo(() => baghdadToday(), []);
  const [date, setDate] = useState(todayKey);
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [query, setQuery] = useState('');
  const debouncedQuery = useDebounced(query, 250);

  const day = useApi(() => api.fixtures(date), [date], { refreshMs: date === todayKey ? 30000 : undefined });
  const all = day.data?.fixtures ?? [];
  const fixtures = useMemo(
    () => filterFixtures(all, { query: debouncedQuery, status: filter }),
    [all, debouncedQuery, filter],
  );
  const isLoading = day.loading && !day.data;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">المباريات</h1>
          <p className="page-sub">
            {relativeDayLabel(date, todayKey)} · {formatDateLong(date)} · بتوقيت بغداد
          </p>
        </div>
      </header>

      <RefreshBar
        onRefresh={day.reload}
        loading={day.loading}
        lastUpdatedAt={day.data?.meta.fetchedAt}
        stale={day.data?.meta.stale}
        cached={day.data?.meta.cached}
      />
      <StaleNotice stale={day.data?.meta.stale} />

      <DateStrip date={date} todayKey={todayKey} onChange={setDate} />

      <label className="search-field">
        <input
          type="search"
          className="input"
          placeholder="ابحث عن فريق أو دوري أو مباراة…"
          value={query}
          aria-label="البحث في المباريات"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      <div className="chips chips--filters" role="tablist" aria-label="تصفية حسب الحالة">
        {FILTERS.map((item) => (
          <button
            key={item.key}
            type="button"
            role="tab"
            aria-selected={filter === item.key}
            className={`chip${filter === item.key ? ' chip--active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {day.error && !day.data ? (
        <ErrorState error={day.error} onRetry={day.reload} />
      ) : day.error && day.data ? (
        <ErrorState error={day.error} onRetry={day.reload} compact />
      ) : isLoading ? (
        <SkeletonList count={6} />
      ) : fixtures.length === 0 ? (
        <EmptyState
          title={
            debouncedQuery || filter !== 'all'
              ? 'لا توجد مباريات مطابقة للبحث أو التصفية'
              : 'لا توجد مباريات في هذا التاريخ'
          }
          hint="اختر تاريخاً آخر أو غيّر البحث أو التصفية لعرض المزيد."
        />
      ) : (
        <FixtureSections fixtures={fixtures} todayKey={todayKey} showLeague />
      )}

      <SourceFootnote
        providerName={day.data?.meta.provider.name}
        fetchedAt={day.data?.meta.fetchedAt}
        stale={day.data?.meta.stale}
      />
    </div>
  );
}
