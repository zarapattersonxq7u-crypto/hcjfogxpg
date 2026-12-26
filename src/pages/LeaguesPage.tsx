import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import type { League } from '../types';
import { EmptyState, ErrorState, LoadingBlock } from '../components/States';
import RefreshBar from '../components/RefreshBar';
import { IconChevron, IconStar } from '../components/icons';
import { SourceFootnote } from './HomePage';

const GROUP_ORDER: { key: string; title: string }[] = [
  { key: 'top', title: 'الدوريات الأوروبية الكبرى' },
  { key: 'europe', title: 'البطولات الأوروبية' },
  { key: 'arab', title: 'الدوريات العربية' },
  { key: 'national', title: 'البطولات الدولية' },
  { key: 'cups', title: 'بطولات الكؤوس المحلية' },
];

function LeagueRow({ league }: { league: League }) {
  const favs = useFavorites();
  const favorite = favs.isLeagueFavorite(league.key);

  const main = (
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
          {league.countryAr}
          {league.season ? ` · موسم ${league.season}` : ''}
          {!league.available ? ' · غير متاح من المزوّد الحالي' : ''}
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
    <li className={`league-item${league.available ? '' : ' league-item--off'}`}>
      {league.available ? (
        <Link to={`/leagues/${league.key}`} className="league-item__main" aria-label={`بطولة ${league.nameAr}`}>
          {main}
        </Link>
      ) : (
        <span className="league-item__main league-item__main--static">{main}</span>
      )}
      <button
        type="button"
        className={`fav-btn${favorite ? ' fav-btn--on' : ''}`}
        aria-pressed={favorite}
        aria-label={favorite ? `إزالة ${league.nameAr} من المفضلة` : `إضافة ${league.nameAr} إلى المفضلة`}
        onClick={() => favs.toggleLeague({ key: league.key, nameAr: league.nameAr, badge: league.badge })}
      >
        <IconStar width={20} height={20} fill={favorite ? 'currentColor' : 'none'} />
      </button>
    </li>
  );
}

export default function LeaguesPage() {
  const leagues = useApi(api.leagues, []);
  const [query, setQuery] = useState('');
  const list = useMemo(
    () => (leagues.data?.leagues ?? []).filter((league) => !league.hidden),
    [leagues.data],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((league) =>
      [league.nameAr, league.nameEn, league.countryAr, league.key].filter(Boolean).join(' ').toLowerCase().includes(q),
    );
  }, [list, query]);

  const groups = useMemo(() => {
    const map = new Map<string, League[]>();
    for (const league of filtered) {
      const key = league.group || 'other';
      const bucket = map.get(key);
      if (bucket) bucket.push(league);
      else map.set(key, [league]);
    }
    const ordered: { key: string; title: string; leagues: League[] }[] = [];
    for (const group of GROUP_ORDER) {
      const items = map.get(group.key);
      if (items?.length) {
        ordered.push({ key: group.key, title: group.title, leagues: items });
        map.delete(group.key);
      }
    }
    for (const [key, items] of map.entries()) {
      ordered.push({ key, title: 'بطولات أخرى متاحة', leagues: items });
    }
    return ordered;
  }, [filtered]);

  const availableCount = list.filter((league) => league.available).length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">الدوريات</h1>
          <p className="page-sub">
            البطولات المتوفرة فعلياً من المزوّد · {availableCount} بطولة متاحة
          </p>
        </div>
      </header>

      <RefreshBar
        onRefresh={leagues.reload}
        loading={leagues.loading}
        lastUpdatedAt={leagues.data?.meta.fetchedAt}
        stale={leagues.data?.meta.stale}
        cached={leagues.data?.meta.cached}
      />

      <label className="search-field">
        <input
          type="search"
          className="input"
          placeholder="ابحث عن بطولة أو بلد…"
          value={query}
          aria-label="البحث في الدوريات"
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>

      {leagues.error && !leagues.data ? (
        <ErrorState error={leagues.error} onRetry={leagues.reload} />
      ) : leagues.loading && !leagues.data ? (
        <LoadingBlock label="جارٍ تحميل قائمة الدوريات من المزوّد…" />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={query ? 'لا توجد بطولات مطابقة للبحث' : 'لا توجد بطولات متاحة'}
          hint={
            query
              ? 'جرّب اسماً آخر بالعربية أو الإنجليزية.'
              : 'لم يُرجع مزوّد البيانات أي بطولة ضمن القائمة الحالية.'
          }
        />
      ) : (
        <>
          {leagues.data?.meta.coverageNote && <p className="info-note">{leagues.data.meta.coverageNote}</p>}
          {groups.map((group) => (
            <section key={group.key} className="block" aria-label={group.title}>
              <header className="section-head">
                <h2 className="section-head__title">
                  {group.title}
                  <span className="section-head__count">{group.leagues.length}</span>
                </h2>
              </header>
              <ul className="league-list">
                {group.leagues.map((league) => (
                  <LeagueRow key={league.key} league={league} />
                ))}
              </ul>
            </section>
          ))}
        </>
      )}

      <SourceFootnote
        providerName={leagues.data?.meta.provider.name}
        fetchedAt={leagues.data?.meta.fetchedAt}
        stale={leagues.data?.meta.stale}
      />
    </div>
  );
}
