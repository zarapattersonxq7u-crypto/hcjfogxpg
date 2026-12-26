import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useApi } from '../lib/hooks';
import { useFavorites } from '../lib/favorites';
import { formatBaghdadDateTime, formatBaghdadTime, formatDateLong } from '../lib/time';
import type { FixtureEvent, LineupPlayer, StatRow } from '../types';
import StatusBadge from '../components/StatusBadge';
import TeamBadge from '../components/TeamBadge';
import { ErrorState, LoadingBlock } from '../components/States';
import { IconBall, IconCard, IconChevron, IconRefresh, IconStar, IconSub } from '../components/icons';
import { SourceFootnote, isLiveState } from './HomePage';

function EventIcon({ event }: { event: FixtureEvent }) {
  if (event.type === 'goal' || event.type === 'own-goal') return <IconBall width={18} height={18} />;
  if (event.type === 'penalty-missed') return <span className="evt-emoji" aria-hidden="true">✖</span>;
  if (event.type === 'yellow-card') return <IconCard width={16} height={18} className="card-yellow" />;
  if (event.type === 'red-card') return <IconCard width={16} height={18} className="card-red" />;
  if (event.type === 'substitution') return <IconSub width={18} height={18} />;
  if (event.type === 'var') return <span className="evt-tag" dir="ltr">VAR</span>;
  return <span className="evt-emoji" aria-hidden="true">•</span>;
}

function LineupColumn({
  title,
  formation,
  players,
}: {
  title: string;
  formation: string | null;
  players: LineupPlayer[];
}) {
  const starters = players.filter((player) => player.isStarter);
  const subs = players.filter((player) => !player.isStarter);
  return (
    <div className="lineup-col">
      <h3 className="lineup-col__title">
        {title}
        {formation && <span className="lineup-col__formation" dir="ltr">{formation}</span>}
      </h3>
      {starters.length === 0 && subs.length === 0 ? (
        <p className="muted">لم يُرجع المزوّد قائمة التشكيل لهذا الفريق.</p>
      ) : (
        <>
          <ul className="lineup-list">
            {starters.map((player, index) => (
              <li key={`${player.name}-${index}`}>
                <span className="lineup-list__num" dir="ltr">
                  {player.number ?? '—'}
                </span>
                <span className="lineup-list__name">{player.name}</span>
                {player.positionLabel && <span className="lineup-list__pos">{player.positionLabel}</span>}
              </li>
            ))}
          </ul>
          {subs.length > 0 && (
            <>
              <h4 className="lineup-sub-title">البدلاء</h4>
              <ul className="lineup-list lineup-list--subs">
                {subs.map((player, index) => (
                  <li key={`${player.name}-sub-${index}`}>
                    <span className="lineup-list__num" dir="ltr">
                      {player.number ?? '—'}
                    </span>
                    <span className="lineup-list__name">{player.name}</span>
                    {player.positionLabel && <span className="lineup-list__pos">{player.positionLabel}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

function StatBar({ stat }: { stat: StatRow }) {
  const home = stat.home ?? 0;
  const away = stat.away ?? 0;
  const total = home + away;
  const homeShare = total > 0 ? (home / total) * 100 : 50;
  return (
    <div className="stat-bar">
      <div className="stat-bar__head">
        <span className="stat-bar__value" dir="ltr">{stat.labelAr}</span>
        <span className="stat-bar__label">{stat.label}</span>
        <span className="stat-bar__value" dir="ltr">{stat.labelAr}</span>
      </div>
      <div className="stat-bar__track">
        <span className="stat-bar__home" style={{ width: `${homeShare}%` }} />
      </div>
      <div className="stat-bar__nums">
        <span>{stat.home ?? '—'}</span>
        <span>{stat.away ?? '—'}</span>
      </div>
    </div>
  );
}

export default function FixturePage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const favs = useFavorites();
  const [tab, setTab] = useState<'events' | 'lineups' | 'stats'>('events');

  const details = useApi(() => api.fixture(id), [id], { enabled: Boolean(id) });
  const data = details.data;
  const fixture = data?.fixture ?? null;
  const live = fixture ? isLiveState(fixture.status.state) : false;

  useEffect(() => {
    if (!live) return undefined;
    const timer = window.setInterval(() => details.reload(), 25000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live]);

  const kickoffDate = useMemo(() => {
    if (!fixture) return null;
    return fixture.kickoffBaghdad?.date ?? null;
  }, [fixture]);

  if (details.error && !data) {
    return (
      <div className="page">
        <header className="page-head">
          <div className="page-head__left">
            <button
              type="button"
              className="icon-btn icon-btn--square"
              aria-label="رجوع"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/matches'))}
            >
              <IconChevron width={20} height={20} />
            </button>
            <h1 className="page-title">تفاصيل المباراة</h1>
          </div>
        </header>
        <ErrorState error={details.error} onRetry={details.reload} />
      </div>
    );
  }

  if (!data || !fixture) {
    return (
      <div className="page">
        <LoadingBlock label="جارٍ تحميل تفاصيل المباراة…" />
      </div>
    );
  }

  const homeFav = favs.isTeamFavorite(fixture.home.id);
  const awayFav = favs.isTeamFavorite(fixture.away.id);
  const showScore = fixture.hasScore && (fixture.home.score !== null || fixture.away.score !== null);

  const homeEvents = data.events.filter((event) => event.teamSide === 'home');
  const awayEvents = data.events.filter((event) => event.teamSide === 'away');
  const neutralEvents = data.events.filter((event) => event.teamSide === null);
  const hasLineups =
    data.lineupsAvailable &&
    Boolean(data.lineups) &&
    (data.lineups!.home.length > 0 || data.lineups!.away.length > 0);

  return (
    <div className="page">
      <header className="page-head">
        <div className="page-head__left">
          <button
            type="button"
            className="icon-btn icon-btn--square"
            aria-label="رجوع"
            onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/matches'))}
          >
            <IconChevron width={20} height={20} />
          </button>
          <div>
            <h1 className="page-title">تفاصيل المباراة</h1>
            <p className="page-sub">
              {fixture.league.name || 'بطولة غير معروفة'}
              {fixture.league.round ? ` · ${fixture.league.round}` : ''}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn icon-btn--square"
          aria-label="تحديث تفاصيل المباراة"
          onClick={details.reload}
        >
          <IconRefresh width={20} height={20} />
        </button>
      </header>

      <section className={`fx-hero fx-hero--${fixture.status.state}`}>
        <div className="fx-hero__top">
          <span className="fx-hero__league">
            {fixture.league.badge && (
              <img src={fixture.league.badge} alt="" className="fx-hero__league-badge" />
            )}
            {fixture.league.name || 'بطولة غير معروفة'}
            {fixture.league.season ? ` ${fixture.league.season}` : ''}
          </span>
          <StatusBadge fixture={fixture} />
        </div>

        <div className="fx-hero__teams">
          <div className="fx-team">
            <TeamBadge name={fixture.home.name} badge={fixture.home.badge} size="lg" />
            <span className="fx-team__name">{fixture.home.name}</span>
            <button
              type="button"
              className={`fav-btn fav-btn--sm${homeFav ? ' fav-btn--on' : ''}`}
              aria-pressed={homeFav}
              aria-label={homeFav ? `إزالة ${fixture.home.name} من المفضلة` : `إضافة ${fixture.home.name} إلى المفضلة`}
              disabled={!fixture.home.id}
              onClick={() =>
                fixture.home.id &&
                favs.toggleTeam({
                  id: fixture.home.id,
                  name: fixture.home.name,
                  badge: fixture.home.badge,
                  league: fixture.league.name,
                  country: fixture.league.country,
                })
              }
            >
              <IconStar width={18} height={18} fill={homeFav ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="fx-score">
            {showScore ? (
              <>
                <span className="fx-score__num" dir="ltr">{fixture.home.score ?? 0}</span>
                <span className="fx-score__sep" aria-hidden="true">-</span>
                <span className="fx-score__num" dir="ltr">{fixture.away.score ?? 0}</span>
              </>
            ) : (
              <>
                <span className="fx-score__time" dir="ltr">
                  {fixture.kickoffBaghdad?.time ?? '—'}
                </span>
                <span className="fx-score__day">
                  {kickoffDate ? formatDateLong(kickoffDate) : 'التوقيت غير متوفر'}
                </span>
              </>
            )}
          </div>

          <div className="fx-team">
            <TeamBadge name={fixture.away.name} badge={fixture.away.badge} size="lg" />
            <span className="fx-team__name">{fixture.away.name}</span>
            <button
              type="button"
              className={`fav-btn fav-btn--sm${awayFav ? ' fav-btn--on' : ''}`}
              aria-pressed={awayFav}
              aria-label={awayFav ? `إزالة ${fixture.away.name} من المفضلة` : `إضافة ${fixture.away.name} إلى المفضلة`}
              disabled={!fixture.away.id}
              onClick={() =>
                fixture.away.id &&
                favs.toggleTeam({
                  id: fixture.away.id,
                  name: fixture.away.name,
                  badge: fixture.away.badge,
                  league: fixture.league.name,
                  country: fixture.league.country,
                })
              }
            >
              <IconStar width={18} height={18} fill={awayFav ? 'currentColor' : 'none'} />
            </button>
          </div>
        </div>

        <dl className="fx-meta">
          <div>
            <dt>موعد الانطلاق</dt>
            <dd>
              {fixture.kickoffBaghdad
                ? `${formatDateLong(fixture.kickoffBaghdad.date)} — ${fixture.kickoffBaghdad.time} بتوقيت بغداد`
                : 'غير متوفر من المصدر'}
            </dd>
          </div>
          {fixture.venue && (
            <div>
              <dt>الملعب</dt>
              <dd>
                {fixture.venue}
                {fixture.city ? ` — ${fixture.city}` : ''}
              </dd>
            </div>
          )}
          {fixture.status.raw && (
            <div>
              <dt>حالة المباراة من المصدر</dt>
              <dd dir="ltr">{fixture.status.raw}</dd>
            </div>
          )}
          <div>
            <dt>آخر تحديث</dt>
            <dd>{formatBaghdadDateTime(data.meta.fetchedAt)} بتوقيت بغداد</dd>
          </div>
        </dl>
      </section>

      <div className="chips chips--tabs" role="tablist" aria-label="أقسام تفاصيل المباراة">
        {(
          [
            ['events', `الأحداث${data.eventsAvailable && data.events.length ? ` (${data.events.length})` : ''}`],
            ['lineups', 'التشكيلات'],
            ['stats', 'الإحصائيات'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            className={`chip${tab === key ? ' chip--active' : ''}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'events' && (
        <section className="panel" aria-label="أحداث المباراة">
          {!data.eventsAvailable ? (
            <p className="info-note">{data.availability.events || 'الأحداث غير متوفرة من مزوّد البيانات.'}</p>
          ) : data.events.length === 0 ? (
            <p className="info-note">لا توجد أحداث مسجّلة لهذه المباراة حتى الآن.</p>
          ) : (
            <div className="timeline-wrap">
              <ul className="timeline">
                <li className="timeline__head">أحداث {fixture.home.name}</li>
                {homeEvents.length === 0 && <li className="timeline__empty">لا أحداث مسجّلة</li>}
                {homeEvents.map((event) => (
                  <li key={event.id} className={`evt evt--${event.type}`}>
                    <span className="evt__minute" dir="ltr">
                      {event.minuteLabel ? `${event.minuteLabel}'` : '—'}
                    </span>
                    <span className="evt__icon">
                      <EventIcon event={event} />
                    </span>
                    <span className="evt__body">
                      {event.player && <span className="evt__player">{event.player}</span>}
                      <span className="evt__detail">{event.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
              <ul className="timeline timeline--away">
                <li className="timeline__head">أحداث {fixture.away.name}</li>
                {awayEvents.length === 0 && <li className="timeline__empty">لا أحداث مسجّلة</li>}
                {awayEvents.map((event) => (
                  <li key={event.id} className={`evt evt--${event.type}`}>
                    <span className="evt__minute" dir="ltr">
                      {event.minuteLabel ? `${event.minuteLabel}'` : '—'}
                    </span>
                    <span className="evt__icon">
                      <EventIcon event={event} />
                    </span>
                    <span className="evt__body">
                      {event.player && <span className="evt__player">{event.player}</span>}
                      <span className="evt__detail">{event.detail}</span>
                    </span>
                  </li>
                ))}
              </ul>
              {neutralEvents.length > 0 && (
                <ul className="timeline timeline--neutral">
                  <li className="timeline__head">أحداث أخرى</li>
                  {neutralEvents.map((event) => (
                    <li key={event.id} className={`evt evt--${event.type}`}>
                      <span className="evt__minute" dir="ltr">
                        {event.minuteLabel ? `${event.minuteLabel}'` : '—'}
                      </span>
                      <span className="evt__icon">
                        <EventIcon event={event} />
                      </span>
                      <span className="evt__body">
                        <span className="evt__detail">{event.detail}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      {tab === 'lineups' && (
        <section className="panel" aria-label="تشكيلات الفريقين">
          {!hasLineups ? (
            <p className="info-note">
              {data.availability.lineups || 'التشكيلات غير متوفرة من مزوّد البيانات لهذه المباراة.'}
            </p>
          ) : (
            <div className="lineups-grid">
              <LineupColumn
                title={fixture.home.name}
                formation={data.lineups!.homeFormation}
                players={data.lineups!.home}
              />
              <LineupColumn
                title={fixture.away.name}
                formation={data.lineups!.awayFormation}
                players={data.lineups!.away}
              />
            </div>
          )}
        </section>
      )}

      {tab === 'stats' && (
        <section className="panel" aria-label="إحصائيات المباراة">
          {!data.statisticsAvailable || !data.statistics || data.statistics.length === 0 ? (
            <p className="info-note">
              {data.availability.statistics || 'إحصائيات المباراة غير متوفرة من مزوّد البيانات.'}
            </p>
          ) : (
            <div className="stats-list">
              {data.statistics.map((stat) => (
                <StatBar key={stat.label} stat={stat} />
              ))}
            </div>
          )}
        </section>
      )}

      <SourceFootnote
        providerName={data.meta.provider.name}
        fetchedAt={data.meta.fetchedAt}
        stale={data.meta.stale}
      />

      {live && (
        <p className="info-note">
          هذه المباراة مباشرة الآن — يتم تحديث النتيجة والأحداث تلقائياً كل 25 ثانية.
        </p>
      )}
      {!live && fixture.status.state === 'finished' && (
        <p className="info-note">
          <Link to="/matches" className="link-more">
            مباريات أخرى
          </Link>
        </p>
      )}
    </div>
  );
}
