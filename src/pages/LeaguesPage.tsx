import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import type { League } from '../types';
import { EmptyState, ErrorState, LoadingBlock } from '../components/States';
import { IconChevron, IconStar } from '../components/icons';
import { SourceFootnote } from './HomePage';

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
  const list = leagues.data?.leagues ?? [];

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1 className="page-title">الدوريات</h1>
          <p className="page-sub">اختر بطولة لعرض مبارياتها الحقيقية حسب التاريخ المتاح</p>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="تحديث قائمة الدوريات"
          onClick={leagues.reload}
        >
          <span aria-hidden="true" className="refresh-glyph">⟳</span>
        </button>
      </header>

      {leagues.error && !leagues.data ? (
        <ErrorState error={leagues.error} onRetry={leagues.reload} />
      ) : leagues.loading && !leagues.data ? (
        <LoadingBlock label="جارٍ تحميل قائمة الدوريات من المزوّد…" />
      ) : list.length === 0 ? (
        <EmptyState title="لا توجد بطولات متاحة" hint="لم يُرجع مزوّد البيانات أي بطولة ضمن القائمة الحالية." />
      ) : (
        <>
          {leagues.data?.meta.coverageNote && (
            <p className="info-note">{leagues.data.meta.coverageNote}</p>
          )}
          <ul className="league-list">
            {list.map((league) => (
              <LeagueRow key={league.key} league={league} />
            ))}
          </ul>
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
