import type { Fixture, MatchState } from '../types';
import { fixtureDateKey } from './time';

export type StatusFilter = 'all' | 'live' | 'scheduled' | 'finished' | 'postponed';

export interface FixtureBuckets {
  live: Fixture[];
  today: Fixture[];
  tomorrow: Fixture[];
  upcoming: Fixture[];
  finished: Fixture[];
  postponed: Fixture[];
}

export const STATE_LABELS_AR: Record<MatchState, string> = {
  scheduled: 'لم تبدأ',
  live: 'مباشر',
  halftime: 'استراحة',
  finished: 'انتهت',
  postponed: 'مؤجلة',
  cancelled: 'ملغاة',
  unknown: 'غير معروفة',
};

/**
 * Group key that lets a fixture appear in exactly one of the top buckets:
 * live → today → tomorrow → upcoming → finished → postponed.
 */
export function bucketOf(fixture: Fixture, todayKey: string, tomorrowKey: string): keyof FixtureBuckets {
  const state = fixture.status.state;
  if (state === 'live' || state === 'halftime') return 'live';
  if (state === 'finished') return 'finished';
  if (state === 'postponed' || state === 'cancelled') return 'postponed';
  if (state === 'scheduled') {
    const day = fixtureDateKey(fixture);
    if (day === todayKey) return 'today';
    if (day === tomorrowKey) return 'tomorrow';
    // Without a usable date the match stays in the general upcoming list.
    return 'upcoming';
  }
  return 'postponed';
}

/** Removes duplicated fixtures (same provider id) keeping the first match. */
export function dedupeFixtures(fixtures: Fixture[]): Fixture[] {
  const seen = new Set<string>();
  const result: Fixture[] = [];
  for (const fixture of fixtures) {
    if (seen.has(fixture.id)) continue;
    seen.add(fixture.id);
    result.push(fixture);
  }
  return result;
}

export function groupFixtures(fixtures: Fixture[], todayKey: string, tomorrowKey: string): FixtureBuckets {
  const buckets: FixtureBuckets = {
    live: [],
    today: [],
    tomorrow: [],
    upcoming: [],
    finished: [],
    postponed: [],
  };
  for (const fixture of dedupeFixtures(fixtures)) {
    buckets[bucketOf(fixture, todayKey, tomorrowKey)].push(fixture);
  }
  return buckets;
}

export function matchesStatus(fixture: Fixture, filter: StatusFilter): boolean {
  if (filter === 'all') return true;
  const state = fixture.status.state;
  if (filter === 'live') return state === 'live' || state === 'halftime';
  if (filter === 'finished') return state === 'finished';
  if (filter === 'postponed') return state === 'postponed' || state === 'cancelled' || state === 'unknown';
  return state === 'scheduled';
}

export function matchesQuery(fixture: Fixture, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [
    fixture.home.name,
    fixture.away.name,
    fixture.league.name,
    fixture.league.country,
    fixture.league.round,
    `${fixture.home.name} ${fixture.away.name}`,
    `${fixture.home.name} vs ${fixture.away.name}`,
    `${fixture.home.name} ضد ${fixture.away.name}`,
    fixture.venue,
    fixture.city,
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
  // Arabic search is diacritic/alef sensitive: also try a normalized comparison.
  if (haystack.includes(q)) return true;
  const normalize = (text: string) => text.replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').toLowerCase();
  return normalize(haystack).includes(normalize(q));
}

export function filterFixtures(
  fixtures: Fixture[],
  filters: { query?: string; status?: StatusFilter; leagueId?: string | null },
): Fixture[] {
  const { query = '', status = 'all', leagueId = null } = filters;
  return fixtures.filter((fixture) => {
    if (leagueId && fixture.league.id !== leagueId) return false;
    if (!matchesStatus(fixture, status)) return false;
    return matchesQuery(fixture, query);
  });
}
