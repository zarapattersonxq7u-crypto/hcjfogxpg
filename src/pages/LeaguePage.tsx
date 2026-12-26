import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import { baghdadToday, formatDateLong, relativeDayLabel } from '../lib/time';
import DateStrip from '../components/DateStrip';
import MatchList from '../components/MatchList';
import { EmptyState, ErrorState, LoadingBlock, SectionHeader, SkeletonList } from '../components/States';
import { IconChevron, IconStar } from '../components/icons';
import { SourceFootnote } from './HomePage';

export default function LeaguePage() {
  const { key = '' } = useParams();
  const navigate = useNavigate();
  const todayKey = useMemo(() => baghdadToday(), []);
  const [date, setDate] = useState(todayKey);
  const favs = useFavorites();

  const league = useApi(() => api.league(key), [key], { enabled: Boolean(key) });
  const info = league.data?.league ?? null;
  const providerId = info && info.available ? info.providerId : null;

  const fixtures = useApi(() => api.fixtures(date, providerId), [date, providerId], {
    enabled: Boolean(providerId),
    refreshMs: date === todayKey ? 30000 : undefined,
  });

  const favorite = info ? favs.isLeagueFavorite(info.key) : false;
  const list = fixtures.data?.fixtures ?? [];
  const isLoadingList = fixtures.loading && !fixtures.data;

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__left">
          <button
            type="button"
            className="icon-btn icon-btn--square"
            aria-label="رجوع"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/leagues'))}
          >
            <IconChevron width={20} height={20} />
          </button>
          <div>
            <h1 className="page-title">{info ? info.nameAr : 'تفاصيل البطولة'}</h1>
            {info && (
              <p className="page-sub">
                {info.nameEn || info.nameAr} · {info.countryAr}
                {info.season ? ` · موسم ${info.season}` : ''}
              </p>
            )}
          </div>
        </div>
        {info && (
          <button
            type="button"
            className={`fav-btn${favorite ? ' fav-btn--on' : ''}`}
            aria-pressed={favorite}
            aria-label={favorite ? `إزالة ${info.nameAr} من المفضلة` : `إضافة ${info.nameAr} إلى المفضلة`}
            onClick={() => favs.toggleLeague({ key: info.key, nameAr: info.nameAr, badge: info.badge })}
          >
            <IconStar width={21} height={21} fill={favorite ? 'currentColor' : 'none'} />
          </button>
        )}
      </header>

      {league.error && !league.data ? (
        <ErrorState error={league.error} onRetry={league.reload} />
      ) : league.loading && !league.data ? (
        <LoadingBlock label="جارٍ تحميل بيانات البطولة…" />
      ) : !info ? (
        <EmptyState
          title="البطولة غير موجودة"
          hint="تأكد من الرابط أو اختر بطولة من قائمة الدوريات."
        >
          <Link to="/leagues" className="btn btn--primary">
            الدوريات
          </Link>
        </EmptyState>
      ) : !info.available ? (
        <EmptyState
          title="هذه البطولة غير متاحة لدى مزوّد البيانات الحالي"
          hint="المزوّد الحالي لا يوفّر هذه المسابقة ضمن القائمة المجانية. يمكن ربط مزوّد مدفوع (مثل API-Football) لاحقاً عبر متغيرات الخادم."
          icon="🔒"
        >
          <Link to="/leagues" className="btn btn--primary">
            بطولات أخرى
          </Link>
        </EmptyState>
      ) : (
        <>
          <div className="league-hero">
            <span className="league-hero__badge">
              {info.badge ? (
                <img src={info.badge} alt={`شعار ${info.nameAr}`} />
              ) : (
                <span aria-hidden="true">{info.nameAr.slice(0, 1)}</span>
              )}
            </span>
            <div>
              <p className="league-hero__name">{info.nameAr}</p>
              <p className="league-hero__sub">{info.nameEn}</p>
            </div>
          </div>

          <DateStrip date={date} todayKey={todayKey} onChange={setDate} />

          {fixtures.error && !fixtures.data ? (
            <ErrorState error={fixtures.error} onRetry={fixtures.reload} />
          ) : isLoadingList ? (
            <SkeletonList count={5} />
          ) : list.length === 0 ? (
            <EmptyState
              title={`لا توجد مباريات في ${relativeDayLabel(date, todayKey)}`}
              hint={`لم يُرجع مزوّد البيانات مباريات لهذا التاريخ في ${info.nameAr}. جرّب تاريخاً قريباً آخر.`}
            />
          ) : (
            <section className="block">
              <SectionHeader
                title={`${relativeDayLabel(date, todayKey)} — ${formatDateLong(date)}`}
                count={list.length}
              />
              <MatchList fixtures={list} todayKey={todayKey} showLeague={false} />
            </section>
          )}

          <SourceFootnote
            providerName={fixtures.data?.meta.provider.name ?? league.data?.meta.provider.name}
            fetchedAt={fixtures.data?.meta.fetchedAt ?? league.data?.meta.fetchedAt}
            stale={fixtures.data?.meta.stale}
          />
        </>
      )}
    </div>
  );
}
