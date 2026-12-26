import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import { baghdadToday } from '../lib/time';
import type { Fixture } from '../types';
import MatchList from '../components/MatchList';
import TeamBadge from '../components/TeamBadge';
import { EmptyState, ErrorState, SectionHeader, SkeletonList } from '../components/States';
import { IconStar } from '../components/icons';
import { SourceFootnote, isLiveState } from './HomePage';

const MAX_TEAMS_FOR_FIXTURES = 6;

export default function FavoritesPage() {
  const favs = useFavorites();
  const todayKey = useMemo(() => baghdadToday(), []);
  const teamsForFixtures = favs.teams.slice(0, MAX_TEAMS_FOR_FIXTURES);
  const teamsKey = teamsForFixtures.map((team) => team.id).join(',');

  const teamFixtures = useApi(
    async () => {
      const lists = await Promise.all(
        teamsForFixtures.map(async (team) => {
          try {
            const res = await api.teamFixtures(team.id);
            return res.fixtures;
          } catch {
            return [] as Fixture[];
          }
        }),
      );
      const seen = new Set<string>();
      const merged: Fixture[] = [];
      for (const list of lists) {
        for (const fixture of list) {
          if (!seen.has(fixture.id)) {
            seen.add(fixture.id);
            merged.push(fixture);
          }
        }
      }
      return merged;
    },
    [teamsKey],
    { enabled: teamsForFixtures.length > 0 },
  );

  const fixtures = teamFixtures.data ?? [];
  const liveNow = fixtures.filter((fixture) => isLiveState(fixture.status.state));
  const upcoming = fixtures
    .filter((fixture) => fixture.status.state === 'scheduled')
    .sort((a, b) => (a.kickoffUtc ?? '').localeCompare(b.kickoffUtc ?? ''));
  const finished = fixtures
    .filter((fixture) => fixture.status.state === 'finished')
    .sort((a, b) => (b.kickoffUtc ?? '').localeCompare(a.kickoffUtc ?? ''));
  const other = fixtures.filter((fixture) =>
    ['postponed', 'cancelled', 'unknown'].includes(fixture.status.state),
  );
  const isLoading = teamFixtures.loading && !teamFixtures.data;
  const hasFavorites = favs.teams.length > 0 || favs.leagues.length > 0;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">المفضلة</h1>
          <p className="page-sub">فرقك وبطولاتك المفضلة — محفوظة على هذا الجهاز</p>
        </div>
        <Link to="/search" className="icon-btn icon-btn--text" aria-label="البحث عن فريق لإضافته">
          + إضافة
        </Link>
      </header>

      {!hasFavorites ? (
        <EmptyState
          title="لم تُضف شيئاً إلى المفضلة بعد"
          hint="ابحث عن نادٍ أو بطولة وأضفها بالنجمة، لتظهر مبارياتها هنا بسرعة."
        >
          <Link to="/search" className="btn btn--primary">
            البحث عن فرق وبطولات
          </Link>
        </EmptyState>
      ) : (
        <>
          {favs.teams.length > 0 && (
            <section className="block" aria-label="الفرق المفضلة">
              <SectionHeader title="الفرق المفضلة" count={favs.teams.length} />
              <ul className="fav-list">
                {favs.teams.map((team) => (
                  <li key={team.id} className="fav-list__item">
                    <TeamBadge name={team.name} badge={team.badge} size="sm" />
                    <span className="fav-list__text">
                      <span className="fav-list__name">{team.name}</span>
                      {(team.league || team.country) && (
                        <span className="fav-list__sub">{[team.league, team.country].filter(Boolean).join(' · ')}</span>
                      )}
                    </span>
                    <button
                      type="button"
                      className="fav-btn fav-btn--on"
                      aria-label={`إزالة ${team.name} من المفضلة`}
                      aria-pressed="true"
                      onClick={() =>
                        favs.toggleTeam({ id: team.id, name: team.name, badge: team.badge, league: team.league, country: team.country })
                      }
                    >
                      <IconStar width={20} height={20} fill="currentColor" />
                    </button>
                  </li>
                ))}
              </ul>
              {favs.teams.length > MAX_TEAMS_FOR_FIXTURES && (
                <p className="info-note">
                  تُعرض مباريات أول {MAX_TEAMS_FOR_FIXTURES} فرق فقط للحفاظ على حدود الطلبات لدى مزوّد البيانات.
                </p>
              )}
            </section>
          )}

          {favs.teams.length > 0 && (
            <section className="block" aria-label="مباريات الفرق المفضلة">
              <SectionHeader title="مباريات فرقك المفضلة" live={liveNow.length > 0} />
              {teamFixtures.error && !teamFixtures.data ? (
                <ErrorState error={teamFixtures.error} onRetry={teamFixtures.reload} compact />
              ) : isLoading ? (
                <SkeletonList count={3} />
              ) : fixtures.length === 0 ? (
                <p className="info-note">لم يرجع المزوّد مباريات حالية أو قادمة لهذه الفرق في الفترة المتاحة.</p>
              ) : (
                <>
                  {liveNow.length > 0 && <MatchList fixtures={liveNow} todayKey={todayKey} />}
                  {upcoming.length > 0 && (
                    <>
                      <h3 className="sub-title">قادمة</h3>
                      <MatchList fixtures={upcoming.slice(0, 10)} todayKey={todayKey} />
                    </>
                  )}
                  {finished.length > 0 && (
                    <>
                      <h3 className="sub-title">نتائج حديثة</h3>
                      <MatchList fixtures={finished.slice(0, 10)} todayKey={todayKey} />
                    </>
                  )}
                  {other.length > 0 && <MatchList fixtures={other.slice(0, 6)} todayKey={todayKey} />}
                </>
              )}
              <SourceFootnote
                providerName={teamFixtures.data?.meta.provider.name}
                fetchedAt={teamFixtures.data?.meta.fetchedAt}
                stale={teamFixtures.data?.meta.stale}
              />
            </section>
          )}

          {favs.leagues.length > 0 && (
            <section className="block" aria-label="البطولات المفضلة">
              <SectionHeader title="البطولات المفضلة" count={favs.leagues.length} />
              <ul className="league-list">
                {favs.leagues.map((league) => (
                  <li key={league.key} className="league-item">
                    <Link to={`/leagues/${league.key}`} className="league-item__main">
                      <span className="league-badge">
                        {league.badge ? (
                          <img src={league.badge} alt="" loading="lazy" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="league-badge__fallback" aria-hidden="true">
                            {league.nameAr.slice(0, 1)}
                          </span>
                        )}
                      </span>
                      <span className="league-item__text">
                        <span className="league-item__name">{league.nameAr}</span>
                        <span className="league-item__sub">عرض المباريات</span>
                      </span>
                    </Link>
                    <button
                      type="button"
                      className="fav-btn fav-btn--on"
                      aria-label={`إزالة ${league.nameAr} من المفضلة`}
                      aria-pressed="true"
                      onClick={() => favs.toggleLeague({ key: league.key, nameAr: league.nameAr, badge: league.badge })}
                    >
                      <IconStar width={20} height={20} fill="currentColor" />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}
