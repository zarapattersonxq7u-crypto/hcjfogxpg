import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { baghdadToday, formatDateLong, relativeDayLabel } from '../lib/time';
import type { Fixture } from '../types';
import DateStrip from '../components/DateStrip';
import MatchList from '../components/MatchList';
import { EmptyState, ErrorState, SectionHeader, SkeletonList } from '../components/States';
import { SourceFootnote, isLiveState } from './HomePage';

type Filter = 'all' | 'live' | 'scheduled' | 'finished' | 'other';

const FILTERS: { key: Filter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'live', label: 'مباشر' },
  { key: 'scheduled', label: 'لم تبدأ' },
  { key: 'finished', label: 'انتهت' },
  { key: 'other', label: 'مؤجلة' },
];

function matchesFilter(fixture: Fixture, filter: Filter): boolean {
  const state = fixture.status.state;
  if (filter === 'all') return true;
  if (filter === 'live') return isLiveState(state);
  if (filter === 'scheduled') return state === 'scheduled';
  if (filter === 'finished') return state === 'finished';
  return state === 'postponed' || state === 'cancelled' || state === 'unknown';
}

export default function MatchesPage() {
  const todayKey = useMemo(() => baghdadToday(), []);
  const [date, setDate] = useState(todayKey);
  const [filter, setFilter] = useState<Filter>('all');

  const day = useApi(() => api.fixtures(date), [date], { refreshMs: date === todayKey ? 30000 : undefined });
  const all = day.data?.fixtures ?? [];
  const fixtures = useMemo(() => all.filter((fixture) => matchesFilter(fixture, filter)), [all, filter]);
  const isLoading = day.loading && !day.data;

  const counts = useMemo(() => {
    const result: Record<Filter, number> = { all: all.length, live: 0, scheduled: 0, finished: 0, other: 0 };
    for (const fixture of all) {
      for (const key of ['live', 'scheduled', 'finished', 'other'] as Filter[]) {
        if (matchesFilter(fixture, key)) result[key] += 1;
      }
    }
    return result;
  }, [all]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">المباريات</h1>
          <p className="page-sub">
            {relativeDayLabel(date, todayKey)} · {formatDateLong(date)} · بتوقيت بغداد
          </p>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="تحديث البيانات"
          onClick={day.reload}
        >
          <span aria-hidden="true" className="refresh-glyph">⟳</span>
        </button>
      </header>

      <DateStrip date={date} todayKey={todayKey} onChange={setDate} />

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
            <span className="chip__count">{counts[item.key]}</span>
          </button>
        ))}
      </div>

      {day.error && !day.data ? (
        <ErrorState error={day.error} onRetry={day.reload} />
      ) : isLoading ? (
        <SkeletonList count={6} />
      ) : fixtures.length === 0 ? (
        <EmptyState
          title={filter === 'all' ? 'لا توجد مباريات في هذا التاريخ' : 'لا توجد مباريات مطابقة لهذه الحالة'}
          hint="اختر تاريخاً آخر أو غيّر التصفية لعرض المزيد."
        />
      ) : (
        <section className="block">
          <SectionHeader title={`${relativeDayLabel(date, todayKey)} — ${fixtures.length} مباراة`} />
          <MatchList fixtures={fixtures} todayKey={todayKey} />
        </section>
      )}

      <SourceFootnote
        providerName={day.data?.meta.provider.name}
        fetchedAt={day.data?.meta.fetchedAt}
        stale={day.data?.meta.stale}
      />
    </div>
  );
}
