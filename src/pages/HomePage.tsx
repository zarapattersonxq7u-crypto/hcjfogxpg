import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { baghdadToday, formatBaghdadTime, formatDateLong, relativeDayLabel } from '../lib/time';
import type { Fixture } from '../types';
import DateStrip from '../components/DateStrip';
import MatchList from '../components/MatchList';
import {
  EmptyState,
  ErrorState,
  NotConfiguredState,
  SectionHeader,
  SkeletonList,
  StaleNotice,
} from '../components/States';

export function isLiveState(state: Fixture['status']['state']) {
  return state === 'live' || state === 'halftime';
}

export function mergeFixtures(primary: Fixture[], extra: Fixture[]): Fixture[] {
  const seen = new Set(primary.map((fixture) => fixture.id));
  const merged = [...primary];
  for (const fixture of extra) {
    if (!seen.has(fixture.id)) {
      seen.add(fixture.id);
      merged.push(fixture);
    }
  }
  return merged;
}

export function SourceFootnote({
  providerName,
  fetchedAt,
  stale,
}: {
  providerName?: string;
  fetchedAt?: string;
  stale?: boolean;
}) {
  return (
    <>
      <StaleNotice stale={stale} />
      <footer className="source-note">
        <span>المصدر: {providerName || 'مزوّد بيانات كرة القدم'} — بيانات المباريات حقيقية كما يوفرها المزوّد.</span>
        {fetchedAt && (
          <span dir="rtl">
            آخر تحديث من الخادم: {formatBaghdadTime(fetchedAt)} بتوقيت بغداد
          </span>
        )}
      </footer>
    </>
  );
}

export default function HomePage() {
  const todayKey = useMemo(() => baghdadToday(), []);
  const [date, setDate] = useState(todayKey);
  const isToday = date === todayKey;

  const config = useApi(api.config, []);
  const configured = config.data ? config.data.provider.configured : true;

  const day = useApi(() => api.fixtures(date), [date], { enabled: configured && !config.loading });
  const live = useApi(api.live, [], { enabled: configured && !config.loading, refreshMs: 30000 });

  const liveNow = useMemo(() => {
    const fromFeed = (live.data?.fixtures ?? []).filter((fixture) => isLiveState(fixture.status.state));
    if (isToday && day.data) {
      const fromDay = day.data.fixtures.filter((fixture) => isLiveState(fixture.status.state));
      return mergeFixtures(fromFeed, fromDay);
    }
    return fromFeed;
  }, [live.data, day.data, isToday]);

  const fixtures = day.data?.fixtures ?? [];
  const upcoming = fixtures.filter((fixture) => fixture.status.state === 'scheduled');
  const finished = fixtures.filter((fixture) => fixture.status.state === 'finished');
  const other = fixtures.filter((fixture) => {
    const state = fixture.status.state;
    return state === 'postponed' || state === 'cancelled' || state === 'unknown';
  });
  const dayLiveIds = new Set(liveNow.map((fixture) => fixture.id));
  const restOfDay = fixtures.filter((fixture) => isToday && isLiveState(fixture.status.state) ? !dayLiveIds.has(fixture.id) : true);
  const upcomingRest = restOfDay.filter((fixture) => fixture.status.state === 'scheduled');
  const finishedRest = restOfDay.filter((fixture) => fixture.status.state === 'finished');
  const otherRest = restOfDay.filter((fixture) => ['postponed', 'cancelled', 'unknown'].includes(fixture.status.state));
  void upcoming;
  void finished;
  void other;

  const isLoadingDay = day.loading && !day.data;

  return (
    <div className="page">
      <section className="hero">
        <div className="hero__top">
          <div>
            <span className="hero__eyebrow">{relativeDayLabel(date, todayKey)}</span>
            <h1 className="hero__title">مباريات {relativeDayLabel(date, todayKey)}</h1>
            <p className="hero__date">{formatDateLong(date)} · بتوقيت بغداد (UTC+3)</p>
          </div>
          <button
            type="button"
            className="icon-btn icon-btn--square"
            aria-label="تحديث البيانات"
            onClick={() => {
              day.reload();
              live.reload();
            }}
          >
            <span aria-hidden="true" className="refresh-glyph">⟳</span>
          </button>
        </div>
        <div className="hero__stats">
          <div className="stat">
            <span className="stat__value">{!day.data ? '—' : fixtures.length + (isToday ? liveNow.filter((f) => !fixtures.some((d) => d.id === f.id)).length : 0)}</span>
            <span className="stat__label">مباريات {relativeDayLabel(date, todayKey)}</span>
          </div>
          <div className="stat stat--live">
            <span className="stat__value">{live.data ? liveNow.length : '—'}</span>
            <span className="stat__label">مباشر الآن</span>
          </div>
          <div className="stat">
            <span className="stat__value">{!day.data ? '—' : upcomingRest.length}</span>
            <span className="stat__label">لم تبدأ</span>
          </div>
          <div className="stat">
            <span className="stat__value">{!day.data ? '—' : finishedRest.length}</span>
            <span className="stat__label">انتهت</span>
          </div>
        </div>
      </section>

      <DateStrip date={date} todayKey={todayKey} onChange={setDate} />

      {!configured && config.data ? (
        <NotConfiguredState />
      ) : day.error && !day.data ? (
        <ErrorState error={day.error} onRetry={day.reload} />
      ) : (
        <>
          {live.error && !live.data && !isLoadingDay && (
            <div className="notice notice--warn" role="status">
              تعذّر تحميل قسم المباريات المباشرة الآن. بقية أقسام الصفحة تعمل بشكل طبيعي.
            </div>
          )}

          {isToday && liveNow.length > 0 && (
            <section className="block" aria-label="المباريات المباشرة">
              <SectionHeader
                title="مباريات مباشرة الآن"
                count={liveNow.length}
                live
                action={
                  <Link to="/live" className="link-more">
                    صفحة المباشر
                  </Link>
                }
              />
              <MatchList fixtures={liveNow} todayKey={todayKey} />
            </section>
          )}

          {isLoadingDay ? (
            <SkeletonList count={5} />
          ) : (
            <>
              {upcomingRest.length > 0 && (
                <section className="block" aria-label="المباريات القادمة">
                  <SectionHeader title="المباريات القادمة" count={upcomingRest.length} />
                  <MatchList fixtures={upcomingRest} todayKey={todayKey} />
                </section>
              )}

              {finishedRest.length > 0 && (
                <section className="block" aria-label="النتائج النهائية">
                  <SectionHeader title="النتائج النهائية" count={finishedRest.length} />
                  <MatchList fixtures={finishedRest} todayKey={todayKey} />
                </section>
              )}

              {otherRest.length > 0 && (
                <section className="block" aria-label="مباريات مؤجلة أو ملغاة">
                  <SectionHeader title="مباريات مؤجلة أو ملغاة" count={otherRest.length} />
                  <MatchList fixtures={otherRest} todayKey={todayKey} />
                </section>
              )}

              {fixtures.length === 0 && liveNow.length === 0 && (
                <EmptyState
                  title={`لا توجد مباريات في ${relativeDayLabel(date, todayKey)}`}
                  hint="لم يُرجع مزوّد البيانات مباريات لهذا التاريخ. جرّب تاريخاً آخر من الأعلى أو افتح صفحة الدوريات."
                >
                  <Link to="/leagues" className="btn btn--primary">
                    استعراض الدوريات
                  </Link>
                </EmptyState>
              )}
            </>
          )}

          <SourceFootnote
            providerName={day.data?.meta.provider.name}
            fetchedAt={day.data?.meta.fetchedAt}
            stale={day.data?.meta.stale}
          />
        </>
      )}
    </div>
  );
}
