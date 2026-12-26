import { Link } from 'react-router-dom';
import type { Fixture } from '../types';
import { kickoffLabel, relativeDayLabel } from '../lib/time';
import StatusBadge from './StatusBadge';
import TeamBadge from './TeamBadge';

interface Props {
  fixture: Fixture;
  todayKey: string;
  showLeague?: boolean;
}

export default function MatchCard({ fixture, todayKey, showLeague = true }: Props) {
  const state = fixture.status.state;
  const isLive = state === 'live' || state === 'halftime';
  const showScore = fixture.hasScore && (fixture.home.score !== null || fixture.away.score !== null);
  const kickoffTime = fixture.kickoffBaghdad?.time ?? '—';
  const dayLabel = fixture.kickoffBaghdad ? relativeDayLabel(fixture.kickoffBaghdad.date, todayKey) : '';
  const timeText = kickoffLabel(fixture.kickoffUtc, fixture.kickoffBaghdad, todayKey);

  return (
    <Link
      to={`/fixture/${fixture.id}`}
      className={`match-card${isLive ? ' match-card--live' : ''}`}
      aria-label={`${fixture.home.name} ضد ${fixture.away.name} — ${fixture.status.labelAr}`}
      state={undefined}
    >
      {showLeague && (
        <div className="match-card__top">
          <span className="match-card__league">
            {fixture.league.badge && (
              <img
                src={fixture.league.badge}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="match-card__league-badge"
              />
            )}
            <span className="match-card__league-name">{fixture.league.name || 'بطولة غير معروفة'}</span>
          </span>
          <StatusBadge fixture={fixture} size="sm" />
        </div>
      )}

      <div className="match-card__body">
        <div className="match-card__team">
          <TeamBadge name={fixture.home.name} badge={fixture.home.badge} />
          <span className="match-card__team-name">{fixture.home.name}</span>
        </div>

        <div className="match-card__center">
          {showScore ? (
            <div className="match-card__score" dir="ltr">
              <span>{fixture.home.score ?? '–'}</span>
              <span className="match-card__score-sep">-</span>
              <span>{fixture.away.score ?? '–'}</span>
            </div>
          ) : (
            <div className="match-card__kickoff">
              <span className="match-card__kickoff-time" dir="ltr">
                {kickoffTime}
              </span>
              <span className="match-card__kickoff-day">{dayLabel || 'التوقيت غير متوفر'}</span>
            </div>
          )}
          {showScore && state === 'halftime' && <span className="match-card__sub">بين الشوطين</span>}
          {showScore && state === 'live' && fixture.minuteLabel && (
            <span className="match-card__sub match-card__sub--live" dir="rtl">
              الدقيقة {fixture.minuteLabel}
            </span>
          )}
        </div>

        <div className="match-card__team">
          <TeamBadge name={fixture.away.name} badge={fixture.away.badge} />
          <span className="match-card__team-name">{fixture.away.name}</span>
        </div>
      </div>

      <div className="match-card__foot">
        <span className="match-card__foot-item">
          <span>{timeText}</span>
          <span className="match-card__tz">بتوقيت بغداد</span>
        </span>
        {fixture.league.round && <span className="match-card__round">{fixture.league.round}</span>}
      </div>
      {!showLeague && (
        <div className="match-card__status-float">
          <StatusBadge fixture={fixture} size="sm" />
        </div>
      )}
    </Link>
  );
}
