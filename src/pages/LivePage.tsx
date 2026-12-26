import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { baghdadToday, formatBaghdadTime } from '../lib/time';
import MatchList from '../components/MatchList';
import { EmptyState, ErrorState, SectionHeader, SkeletonList } from '../components/States';
import { SourceFootnote, isLiveState } from './HomePage';

export default function LivePage() {
  const todayKey = useMemo(() => baghdadToday(), []);
  const live = useApi(api.live, [], { refreshMs: 25000 });
  const fixtures = useMemo(
    () => (live.data?.fixtures ?? []).filter((fixture) => isLiveState(fixture.status.state)),
    [live.data],
  );
  const isLoading = live.loading && !live.data;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title page-title--live">
            <span className="pulse-dot" aria-hidden="true" />
            المباشر <span dir="ltr" className="live-tag">LIVE</span>
          </h1>
          <p className="page-sub">
            {live.data
              ? `آخر تحديث: ${formatBaghdadTime(live.data.meta.fetchedAt)} بتوقيت بغداد · تحديث تلقائي كل 25 ثانية`
              : 'مباريات جارية الآن · تحديث تلقائي كل 25 ثانية'}
          </p>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="تحديث الآن"
          onClick={live.reload}
        >
          <span aria-hidden="true" className="refresh-glyph">⟳</span>
        </button>
      </header>

      {live.error && !live.data ? (
        <ErrorState error={live.error} onRetry={live.reload} />
      ) : isLoading ? (
        <SkeletonList count={4} />
      ) : fixtures.length === 0 ? (
        <EmptyState
          title="لا توجد مباريات مباشرة الآن"
          hint="تظهر هنا المباريات الجارية لحظة بلحظة. يمكنك متابعة مواعيد اليوم ومبارياته من صفحة المباريات."
        >
          <Link to="/matches" className="btn btn--primary">
            مباريات اليوم
          </Link>
        </EmptyState>
      ) : (
        <section className="block">
          <SectionHeader title="مباريات جارية الآن" count={fixtures.length} live />
          <MatchList fixtures={fixtures} todayKey={todayKey} />
        </section>
      )}

      <p className="info-note">
        الحالة والدقيقة الحالية تُعرض كما يوفّرها مزوّد البيانات، وقد يتأخر التحديث بعض الدقائق مقارنة بالبث
        التلفزيوني.
      </p>

      <SourceFootnote
        providerName={live.data?.meta.provider.name}
        fetchedAt={live.data?.meta.fetchedAt}
        stale={live.data?.meta.stale}
      />
    </div>
  );
}
