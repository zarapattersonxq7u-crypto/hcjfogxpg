import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import { addDays, baghdadToday, formatDateLong, relativeDayLabel } from '../lib/time';
import { filterFixtures, type StatusFilter } from '../lib/fixtures';
import DateStrip from '../components/DateStrip';
import FixtureSections from '../components/FixtureSections';
import RefreshBar from '../components/RefreshBar';
import { EmptyState, ErrorState, SectionHeader, SkeletonList, StaleNotice } from '../components/States';
import { IconChevron, IconStar } from '../components/icons';
import { SourceFootnote } from './HomePage';

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: 'all', label: 'الكل' },
  { key: 'live', label: 'مباشر' },
  { key: 'scheduled', label: 'لم تبدأ' },
  { key: 'finished', label: 'انتهت' },
  { key: 'postponed', label: 'مؤجلة/ملغاة' },
];

export default function LeaguePage() {
  const { key = '' } = useParams();
  const navigate = useNavigate();
  const favs = useFavorites();
  const todayKey = useMemo(() => baghdadToday(), []);
  const [date, setDate] = useState<string | null>(null);
  const [status, setStatus] = useState<StatusFilter>('all');

  const overview = useApi(() => api.leagueOverview(key), [key], { refreshMs: 60000 });
  const info = overview.data?.league ?? null;
  const favorite = info ? favs.isLeagueFavorite(info.key) : false;

  const sections = overview.data?.sections;
  const allFixtures = useMemo(() => {
    if (!sections) return [];
    return [
      ...sections.live,
      ...sections.today,
      ...sections.tomorrow,
      ...sections.upcoming,
      ...sections.finished,
      ...sections.postponed,
    ];
  }, [sections]);

  const visibleFixtures = useMemo(() => {
    const byStatus = filterFixtures(allFixtures, { status, leagueId: info?.providerId ?? null });
    if (!date) return byStatus;
    return byStatus.filter((fixture) => {
      const fixtureDay = fixture.kickoffBaghdad?.date ?? (fixture.kickoffUtc ? fixture.kickoffUtc.slice(0, 10) : null);
      return fixtureDay === date;
    });
  }, [allFixtures, status, date, info?.providerId]);

  const standings = overview.data?.standings;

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
                {(overview.data?.season || info.season) ? ` · موسم ${overview.data?.season || info.season}` : ''}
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

      {overview.error && !overview.data ? (
        <ErrorState error={overview.error} onRetry={overview.reload} />
      ) : overview.loading && !overview.data ? (
        <LoadingBlock />
      ) : !info ? (
        <EmptyState title="البطولة غير موجودة" hint="تأكد من الرابط أو اختر بطولة من قائمة الدوريات.">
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
              <p className="league-hero__sub">
                {info.nameEn}
                {(overview.data?.season || info.season) ? ` · موسم ${overview.data?.season || info.season}` : ''}
              </p>
            </div>
          </div>

          <RefreshBar
            onRefresh={overview.reload}
            loading={overview.loading}
            lastUpdatedAt={overview.data?.meta.fetchedAt}
            stale={overview.data?.meta.stale}
            cached={overview.data?.meta.cached}
          />
          <StaleNotice stale={overview.data?.meta.stale} />

          {overview.data?.meta.coverageNote && <p className="info-note">{overview.data.meta.coverageNote}</p>}

          <div className="chips chips--filters" role="tablist" aria-label="تصفية حسب الحالة">
            {STATUS_FILTERS.map((item) => (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={status === item.key}
                className={`chip${status === item.key ? ' chip--active' : ''}`}
                onClick={() => setStatus(item.key)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="date-filter">
            <label className="date-strip__picker">
              <span className="date-strip__rel">تصفية بتاريخ محدد</span>
              <span className="date-strip__date">{date ? formatDateLong(date) : 'كل التواريخ'}</span>
              <input
                type="date"
                className="date-strip__input"
                value={date ?? ''}
                aria-label="اختر تاريخاً لعرض مبارياته"
                onChange={(event) => setDate(event.target.value || null)}
              />
            </label>
            {date && (
              <div className="chips">
                <button type="button" className="chip" onClick={() => setDate(todayKey)}>
                  اليوم
                </button>
                <button type="button" className="chip" onClick={() => setDate(addDays(todayKey, 1))}>
                  غداً
                </button>
                <button type="button" className="chip chip--active" onClick={() => setDate(null)}>
                  كل التواريخ
                </button>
              </div>
            )}
          </div>

          {overview.data && overview.data.total === 0 ? (
            <EmptyState
              title="لا توجد مباريات متاحة لهذا الموسم"
              hint="لم يُرجع مزوّد البيانات مباريات لبطولة الموسم الحالي. جرّب التحديث لاحقاً؛ قد لا تكون بيانات الموسم متوفرة بعد."
            />
          ) : visibleFixtures.length === 0 ? (
            <EmptyState
              title={date ? `لا توجد مباريات في ${relativeDayLabel(date, todayKey)}` : 'لا توجد مباريات مطابقة للتصفية'}
              hint="اختر تاريخاً آخر أو غيّر التصفية لعرض المزيد."
            />
          ) : (
            <FixtureSections
              fixtures={visibleFixtures}
              todayKey={todayKey}
              showLeague={false}
              emptyTitle="لا توجد مباريات"
            />
          )}

          {standings && (
            <section className="block" aria-label="ترتيب الفرق">
              <SectionHeader title="ترتيب الفرق" />
              {standings.available && standings.groups.length > 0 ? (
                <div className="standings-wrap">
                  {standings.groups.map((group, groupIndex) => (
                    <div key={`${group.name ?? 'table'}-${groupIndex}`} className="standings-group">
                      {group.name && <h3 className="standings-title">{group.name}</h3>}
                      <div className="standings-scroll">
                        <table className="standings">
                          <thead>
                            <tr>
                              <th>#</th>
                              <th>الفريق</th>
                              <th>ل</th>
                              <th>ف</th>
                              <th>ت</th>
                              <th>خ</th>
                              <th>+/-</th>
                              <th>ن</th>
                            </tr>
                          </thead>
                          <tbody>
                            {group.rows.map((row) => (
                              <tr key={`${row.rank}-${row.team}`}>
                                <td className="standings__rank">{row.rank}</td>
                                <td className="standings__team">
                                  {row.badge ? (
                                    <img src={row.badge} alt="" loading="lazy" referrerPolicy="no-referrer" className="standings__badge" />
                                  ) : null}
                                  <span>{row.team}</span>
                                </td>
                                <td>{row.played ?? '—'}</td>
                                <td>{row.win ?? '—'}</td>
                                <td>{row.draw ?? '—'}</td>
                                <td>{row.loss ?? '—'}</td>
                                <td>{row.goalDifference ?? '—'}</td>
                                <td className="standings__points">{row.points ?? '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="info-note">{standings.note || 'ترتيب الفرق غير متوفر حالياً من مزوّد البيانات لهذه البطولة.'}</p>
              )}
            </section>
          )}

          <SourceFootnote
            providerName={overview.data?.meta.provider.name}
            fetchedAt={overview.data?.meta.fetchedAt}
            stale={overview.data?.meta.stale}
          />
        </>
      )}
    </div>
  );
}
