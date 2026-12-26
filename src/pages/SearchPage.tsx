import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi, useDebounced } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import type { SearchTeam } from '../types';
import TeamBadge from '../components/TeamBadge';
import MatchList from '../components/MatchList';
import { baghdadToday } from '../lib/time';
import { EmptyState, ErrorState, LoadingBlock, SectionHeader } from '../components/States';
import { IconChevron, IconSearch, IconStar } from '../components/icons';

export default function SearchPage() {
  const [query, setQuery] = useState('');
  const favs = useFavorites();
  const todayKey = useMemo(() => baghdadToday(), []);
  const debounced = useDebounced(query.trim(), 350);
  const enabled = debounced.length >= 2;
  const results = useApi(() => api.search(debounced), [debounced], { enabled });

  const teams = results.data?.teams ?? [];
  const leagues = results.data?.leagues ?? [];
  const matches = results.data?.matches ?? [];
  const hasQuery = query.trim().length > 0;
  const tooShort = hasQuery && debounced.length < 2;
  const none =
    enabled &&
    !results.loading &&
    !results.error &&
    teams.length === 0 &&
    leagues.length === 0 &&
    matches.length === 0;

  const favorites = useMemo(() => {
    const map = new Map<string, SearchTeam>();
    for (const team of favs.teams) map.set(team.id, team);
    return map;
  }, [favs.teams]);

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">البحث</h1>
          <p className="page-sub">ابحث عن نادٍ أو بطولة وأضفها إلى المفضلة</p>
        </div>
        <Link to="/favorites" className="icon-btn icon-btn--text" aria-label="المفضلة">
          المفضلة
        </Link>
      </header>

      <form className="search-box" role="search" onSubmit={(event) => event.preventDefault()}>
        <span className="search-box__icon" aria-hidden="true">
          <IconSearch width={20} height={20} />
        </span>
        <input
          type="search"
          className="search-box__input"
          placeholder="مثال: ريال مدريد، الهلال، Premier League…"
          aria-label="بحث عن فريق أو بطولة"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus
          enterKeyHint="search"
        />
      </form>

      {!hasQuery && (
        <p className="info-note">
          اكتب حرفين على الأقل لبدء البحث في قوائم مزوّد البيانات. نتائج البحث تظهر بالإنجليزية كما يوفرها
          المزوّد.
        </p>
      )}
      {tooShort && <p className="info-note">اكتب حرفين على الأقل…</p>}

      {enabled && results.loading && !results.data && <LoadingBlock label="جارٍ البحث لدى المزوّد…" />}
      {enabled && results.error && !results.data && (
        <ErrorState error={results.error} onRetry={results.reload} compact />
      )}

      {enabled && !results.loading && results.error && results.data && (
        <div className="notice notice--warn" role="status">
          تعذّر تحديث نتائج البحث، تُعرض آخر نتائج.
        </div>
      )}

      {none && (
        <EmptyState
          title="لا توجد نتائج"
          hint={`لم يُرجع المزوّد نتائج مطابقة لـ «${debounced}». جرّب اسماً آخر أو اكتب الاسم بالإنجليزية.`}
          icon="🔍"
        />
      )}

      {enabled && results.data && teams.length > 0 && (
        <section className="block" aria-label="نتائج الفرق">
          <SectionHeader title="الفرق" count={teams.length} />
          <ul className="result-list">
            {teams.map((team) => {
              const favorite = favorites.has(team.id);
              return (
                <li key={team.id} className="result-item">
                  <TeamBadge name={team.name} badge={team.badge} size="md" />
                  <span className="result-item__text">
                    <span className="result-item__name">{team.name}</span>
                    <span className="result-item__sub">
                      {[team.league, team.country].filter(Boolean).join(' · ') || 'فريق'}
                    </span>
                  </span>
                  <button
                    type="button"
                    className={`fav-btn${favorite ? ' fav-btn--on' : ''}`}
                    aria-pressed={favorite}
                    aria-label={favorite ? `إزالة ${team.name} من المفضلة` : `إضافة ${team.name} إلى المفضلة`}
                    onClick={() =>
                      favs.toggleTeam({
                        id: team.id,
                        name: team.name,
                        badge: team.badge,
                        league: team.league,
                        country: team.country,
                      })
                    }
                  >
                    <IconStar width={20} height={20} fill={favorite ? 'currentColor' : 'none'} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {enabled && results.data && leagues.length > 0 && (
        <section className="block" aria-label="نتائج البطولات">
          <SectionHeader title="البطولات" count={leagues.length} />
          <ul className="league-list">
            {leagues.map((league) => {
              const favorite = favs.isLeagueFavorite(league.key);
              const body = (
                <>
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
                    <span className="league-item__sub">
                      {[league.nameEn, league.countryAr].filter(Boolean).join(' · ')}
                    </span>
                  </span>
                  {league.available && (
                    <span className="league-item__chevron" aria-hidden="true">
                      <IconChevron width={18} height={18} />
                    </span>
                  )}
                </>
              );
              return (
                <li key={league.key} className="league-item">
                  {league.available ? (
                    <Link to={`/leagues/${league.key}`} className="league-item__main">
                      {body}
                    </Link>
                  ) : (
                    <span className="league-item__main league-item__main--static">{body}</span>
                  )}
                  <button
                    type="button"
                    className={`fav-btn${favorite ? ' fav-btn--on' : ''}`}
                    aria-pressed={favorite}
                    aria-label={favorite ? `إزالة ${league.nameAr} من المفضلة` : `إضافة ${league.nameAr} إلى المفضلة`}
                    onClick={() =>
                      favs.toggleLeague({ key: league.key, nameAr: league.nameAr, badge: league.badge })
                    }
                  >
                    <IconStar width={20} height={20} fill={favorite ? 'currentColor' : 'none'} />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {enabled && results.data && matches.length > 0 && (
        <section className="block" aria-label="نتائج المباريات">
          <SectionHeader title="المباريات" count={matches.length} />
          <MatchList fixtures={matches} todayKey={todayKey} />
        </section>
      )}

      {enabled && results.data && (
        <p className="source-note">
          <span>المصدر: {results.data.meta.provider.name} — نتائج البحث من قوائم المزوّد الحالية.</span>
        </p>
      )}
    </div>
  );
}
