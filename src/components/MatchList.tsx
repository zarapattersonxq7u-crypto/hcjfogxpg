import type { Fixture } from '../types';
import MatchCard from './MatchCard';

interface Group {
  key: string;
  name: string;
  badge: string | null;
  country: string | null;
  fixtures: Fixture[];
}

/** Groups fixtures by league while keeping the caller's order inside each group. */
export function groupByLeague(fixtures: Fixture[]): Group[] {
  const map = new Map<string, Group>();
  for (const fixture of fixtures) {
    const key = fixture.league.id || fixture.league.name || 'other';
    const existing = map.get(key);
    if (existing) {
      existing.fixtures.push(fixture);
    } else {
      map.set(key, {
        key,
        name: fixture.league.name || 'بطولة غير معروفة',
        badge: fixture.league.badge,
        country: fixture.league.country,
        fixtures: [fixture],
      });
    }
  }
  return [...map.values()];
}

export default function MatchList({
  fixtures,
  todayKey,
  showLeague = true,
}: {
  fixtures: Fixture[];
  todayKey: string;
  showLeague?: boolean;
}) {
  if (!showLeague) {
    return (
      <div className="match-list">
        {fixtures.map((fixture) => (
          <MatchCard key={fixture.id} fixture={fixture} todayKey={todayKey} showLeague={false} />
        ))}
      </div>
    );
  }
  const groups = groupByLeague(fixtures);
  return (
    <div className="match-groups">
      {groups.map((group) => (
        <section key={group.key} className="league-group" aria-label={group.name}>
          <header className="league-group__head">
            {group.badge ? (
              <img
                src={group.badge}
                alt=""
                loading="lazy"
                referrerPolicy="no-referrer"
                className="league-group__badge"
              />
            ) : (
              <span className="league-group__badge league-group__badge--empty" aria-hidden="true" />
            )}
            <div className="league-group__titles">
              <h3 className="league-group__name">{group.name}</h3>
              {group.country && <span className="league-group__country">{group.country}</span>}
            </div>
            <span className="league-group__count">{group.fixtures.length} مباراة</span>
          </header>
          <div className="match-list">
            {group.fixtures.map((fixture) => (
              <MatchCard key={fixture.id} fixture={fixture} todayKey={todayKey} showLeague={false} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
