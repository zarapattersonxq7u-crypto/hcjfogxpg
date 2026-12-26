import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TIMEZONE,
  addDaysKey,
  baghdadDateKey,
  baghdadNow,
  baghdadTime,
  isDateKey,
} from '../baghdad.js';
import {
  fixtureFromEvent,
  fixtureFromLivescore,
  mapStatus,
  normalizeLineups,
  normalizeStatistics,
  normalizeTimeline,
  parseGoalDetails,
  parseProgress,
  toScore,
  toUtcIso,
} from '../normalize.js';
import { createCache } from '../cache.js';
import { createUpstream, FREE_TEST_KEY } from '../upstream.js';
import { createRepository } from '../repository.js';

test('Baghdad timezone is Asia/Baghdad and converts via Intl (UTC+3, no double shift)', () => {
  assert.equal(TIMEZONE, 'Asia/Baghdad');
  // 21:30 UTC on Dec 25 is already 00:30 on Dec 26 in Baghdad.
  assert.equal(baghdadDateKey('2026-12-25T21:30:00Z'), '2026-12-26');
  assert.equal(baghdadTime('2026-12-25T21:30:00Z'), '00:30');
  assert.equal(baghdadDateKey('2026-12-25T20:59:59Z'), '2026-12-25');
  assert.equal(baghdadTime('2026-12-25T20:59:59Z'), '23:59');
  // No DST in Iraq: summer and winter keep the same offset.
  assert.equal(baghdadTime('2026-07-01T09:00:00Z'), '12:00');
  assert.equal(baghdadTime('2026-01-15T09:00:00Z'), '12:00');
  assert.equal(baghdadDateKey('not-a-date'), null);
  assert.equal(baghdadTime('not-a-date'), null);
  const now = baghdadNow(new Date('2026-12-26T09:17:34Z'));
  assert.equal(now.date, '2026-12-26');
  assert.equal(now.time, '12:17');
});

test('date keys validate calendar dates and roll over month/year boundaries', () => {
  assert.equal(isDateKey('2026-02-28'), true);
  assert.equal(isDateKey('2026-02-30'), false);
  assert.equal(isDateKey('2026-13-01'), false);
  assert.equal(isDateKey('26-12-2026'), false);
  assert.equal(addDaysKey('2026-12-31', 1), '2027-01-01');
  assert.equal(addDaysKey('2026-03-01', -1), '2026-02-28');
});

test('provider timestamps are treated as UTC and kickoff is derived in Baghdad', () => {
  assert.equal(toUtcIso('2026-12-26T15:00:00'), '2026-12-26T15:00:00.000Z');
  assert.equal(toUtcIso('2026-12-26 15:00'), '2026-12-26T15:00:00.000Z');
  const fixture = fixtureFromEvent({
    idEvent: '1',
    strEvent: 'A vs B',
    strSport: 'Soccer',
    idLeague: '4328',
    strLeague: 'English Premier League',
    strHomeTeam: 'A',
    strAwayTeam: 'B',
    strTimestamp: '2026-12-26T15:00:00',
    strStatus: 'NS',
  });
  assert.equal(fixture.kickoffUtc, '2026-12-26T15:00:00.000Z');
  assert.deepEqual(fixture.kickoffBaghdad, { date: '2026-12-26', time: '18:00' });
  assert.equal(fixture.kickoffTimezone, 'Asia/Baghdad');
  assert.equal(fixture.status.state, 'scheduled');
  assert.equal(fixture.hasScore, false);
  assert.equal(fixture.home.score, null);
  assert.equal(fixture.minute, null);
});

test('status mapping covers not started, live, halftime, finished and postponed', () => {
  assert.equal(mapStatus('NS').state, 'scheduled');
  assert.equal(mapStatus('1H').state, 'live');
  assert.equal(mapStatus('2H').state, 'live');
  assert.equal(mapStatus('HT').state, 'halftime');
  assert.equal(mapStatus('FT').state, 'finished');
  assert.equal(mapStatus('PST').state, 'postponed');
  assert.equal(mapStatus(null).state, 'unknown');
  const postponed = fixtureFromEvent({
    idEvent: '2',
    strStatus: 'NS',
    strPostponed: 'yes',
    strTimestamp: '2026-12-26T10:00:00',
  });
  assert.equal(postponed.status.state, 'postponed');
});

test('live minute and progress come from provider data only', () => {
  assert.deepEqual(parseProgress('44'), { minute: 44, minuteLabel: '44' });
  assert.deepEqual(parseProgress('90+3'), { minute: 90, minuteLabel: '90+3' });
  assert.deepEqual(parseProgress(null), { minute: null, minuteLabel: null });
  const live = fixtureFromEvent({
    idEvent: '3',
    strStatus: '2H',
    strProgress: '67',
    strTimestamp: '2026-12-26T11:00:00',
    intHomeScore: '2',
    intAwayScore: '1',
  });
  assert.equal(live.status.state, 'live');
  assert.equal(live.minute, 67);
  assert.equal(live.minuteLabel, '67');
  assert.equal(live.hasScore, true);
  assert.equal(live.home.score, 2);
  assert.equal(live.away.score, 1);

  const half = fixtureFromEvent({ idEvent: '4', strStatus: 'HT', strTimestamp: '2026-12-26T11:00:00' });
  assert.equal(half.status.state, 'halftime');
  assert.equal(half.minute, 45);

  const scheduled = fixtureFromEvent({ idEvent: '5', strStatus: 'NS', strProgress: '0', strTimestamp: '2026-12-26T11:00:00' });
  assert.equal(scheduled.minute, null, 'no fabricated minute before kickoff');

  assert.equal(toScore(''), null);
  assert.equal(toScore('  '), null);
  assert.equal(toScore('abc'), null);
  assert.equal(toScore(0), 0);
});

test('livescore rows keep only soccer and keep provider live state', () => {
  assert.equal(fixtureFromLivescore({ idEvent: '9', strSport: 'Basketball' }), null);
  const row = fixtureFromLivescore({
    idEvent: '9',
    strSport: 'Soccer',
    idLeague: '4328',
    strLeague: 'English Premier League',
    strHomeTeam: 'H',
    strAwayTeam: 'A',
    strStatus: '1H',
    strProgress: '33',
    strTimestamp: '2026-12-26T12:00:00',
    intHomeScore: '1',
    intAwayScore: '0',
    updated: '2026-12-26 12:33:00',
    idLiveScore: '77',
  });
  assert.equal(row.status.state, 'live');
  assert.equal(row.minute, 33);
  assert.equal(row.providerUpdatedAt, '2026-12-26 12:33:00');
  assert.equal(row.liveScoreId, '77');
});

test('events, lineups and statistics normalize only when the provider returned them', () => {
  assert.deepEqual(normalizeTimeline(null), []);
  assert.deepEqual(normalizeTimeline({}), []);
  assert.equal(normalizeLineups({}), null);
  assert.equal(normalizeStatistics(null), null);

  const goals = parseGoalDetails({ strHomeGoalDetails: "Player One 12'; Player Two 45+2'", strAwayGoalDetails: 'Player X 80' });
  assert.equal(goals.length, 3);
  assert.deepEqual(
    goals.map((g) => [g.teamSide, g.minute, g.minuteLabel]),
    [
      ['home', 12, '12'],
      ['home', 45, '45+2'],
      ['away', 80, '80'],
    ],
  );

  const stats = normalizeStatistics([{ strStat: 'Shots', intHome: '7', intAway: '3' }]);
  assert.deepEqual(stats, [{ label: 'Shots', labelAr: 'Shots', home: 7, away: 3 }]);
});

test('cache serves fresh values, dedupes concurrent loads and falls back to stale on error', async () => {
  const cache = createCache();
  let calls = 0;
  let fail = false;
  const loader = async () => {
    calls += 1;
    if (fail) throw new Error('boom');
    return { value: calls };
  };
  const [a, b] = await Promise.all([
    cache.get('k', 50, loader),
    cache.get('k', 50, loader),
  ]);
  assert.equal(calls, 1, 'concurrent loads share one upstream call');
  assert.equal(a.value, b.value);
  const fresh = await cache.get('k', 50, loader);
  assert.equal(fresh.cached, true);
  assert.equal(calls, 1);

  cache.set('k', 'old', -1);
  fail = true;
  const stale = await cache.get('k', 50, loader);
  assert.equal(stale.value, 'old');
  assert.equal(stale.stale, true);
});

function fakeUpstream(data, { configured = true } = {}) {
  return {
    configured,
    keySource: configured ? 'env' : 'none',
    providerId: 'thesportsdb',
    async request(path) {
      if (!configured) {
        const { AppError } = await import('../errors.js');
        throw new AppError('NOT_CONFIGURED', 'not configured', 503);
      }
      return data(path);
    },
  };
}

test('repository never invents fixtures, and unconfigured provider fails loudly', async () => {
  const unconfigured = createRepository({ upstream: fakeUpstream(null, { configured: false }) });
  await assert.rejects(() => unconfigured.fixturesByDate('2026-12-26'), (err) => err.code === 'NOT_CONFIGURED' && err.status === 503);
  assert.equal(unconfigured.config().provider.configured, false);
  assert.equal(unconfigured.config().provider.keySource, 'none');

  const repo = createRepository({
    upstream: fakeUpstream(() => ({
      events: [
        { idEvent: '1', strSport: 'Soccer', idLeague: '4328', strLeague: 'English Premier League', strStatus: 'NS', strTimestamp: '2026-12-26T15:00:00' },
        { idEvent: '2', strSport: 'American Football', idLeague: '4391', strLeague: 'NFL', strStatus: 'NS', strTimestamp: '2026-12-26T15:00:00' },
      ],
    })),
    now: () => new Date('2026-12-26T09:00:00Z'),
  });
  const day = await repo.fixturesByDate('2026-12-26');
  assert.equal(day.timezone, 'Asia/Baghdad');
  assert.equal(day.isToday, true);
  assert.deepEqual(day.fixtures.map((f) => f.id), ['1']);
  assert.equal(day.meta.provider.id, 'thesportsdb');

  await assert.rejects(() => repo.fixturesByDate('26-12-2026'), (err) => err.code === 'INVALID_DATE' && err.status === 400);
  await assert.rejects(() => repo.fixturesByDate('2026-12-26', { leagueId: 'abc' }), (err) => err.code === 'INVALID_LEAGUE');

  const empty = createRepository({ upstream: fakeUpstream(() => ({ events: null })), now: () => new Date('2026-12-26T09:00:00Z') });
  const none = await empty.fixturesByDate('2026-12-20');
  assert.equal(none.fixtures.length, 0);
  assert.equal(none.isToday, false);
});

test('repository live feed only reports provider live/halftime matches', async () => {
  const repo = createRepository({
    upstream: fakeUpstream(() => ({
      livescore: [
        { idEvent: '10', strSport: 'Soccer', idLeague: '4328', strLeague: 'EPL', strHomeTeam: 'A', strAwayTeam: 'B', strStatus: '1H', strProgress: '20', strTimestamp: '2026-12-26T10:00:00' },
        { idEvent: '11', strSport: 'Soccer', idLeague: '4328', strLeague: 'EPL', strHomeTeam: 'C', strAwayTeam: 'D', strStatus: 'FT', strTimestamp: '2026-12-26T08:00:00' },
        { idEvent: '12', strSport: 'Soccer', idLeague: '4328', strLeague: 'EPL', strHomeTeam: 'E', strAwayTeam: 'F', strStatus: 'NS', strTimestamp: '2026-12-26T18:00:00' },
        { idEvent: '13', strSport: 'Soccer', idLeague: '4328', strLeague: 'EPL', strHomeTeam: 'G', strAwayTeam: 'H', strStatus: 'HT', strTimestamp: '2026-12-26T09:00:00' },
      ],
    })),
    now: () => new Date('2026-12-26T09:00:00Z'),
  });
  const live = await repo.liveFixtures();
  assert.deepEqual(live.fixtures.map((f) => f.id).sort(), ['10', '13']);
  assert.ok(live.fixtures.every((f) => f.status.state === 'live' || f.status.state === 'halftime'));
});

test('fixture details expose unavailability instead of fabricated events', async () => {
  const repo = createRepository({
    upstream: fakeUpstream((path) => {
      if (path === 'lookupevent.php?id=99') {
        return {
          events: [
            {
              idEvent: '99',
              strSport: 'Soccer',
              idLeague: '4328',
              strLeague: 'English Premier League',
              strHomeTeam: 'A',
              strAwayTeam: 'B',
              strTimestamp: '2026-12-26T15:00:00',
              strStatus: 'FT',
              intHomeScore: '1',
              intAwayScore: '0',
            },
          ],
        };
      }
      return {};
    }),
    now: () => new Date('2026-12-26T20:00:00Z'),
  });
  const details = await repo.fixtureDetails('99');
  assert.equal(details.fixture.id, '99');
  assert.deepEqual(details.events, []);
  assert.equal(details.eventsAvailable, false);
  assert.equal(details.lineups, null);
  assert.equal(details.statistics, null);
  assert.deepEqual(details.availability, { events: 'unavailable', lineups: 'unavailable', statistics: 'unavailable' });

  await assert.rejects(() => repo.fixtureDetails('abc'), (err) => err.code === 'INVALID_ID' && err.status === 400);
  await assert.rejects(() => repo.fixtureDetails('404404'), (err) => err.code === 'NOT_FOUND' && err.status === 404);
});

test('upstream never sends requests when the key is empty and reports configured state', async () => {
  const upstream = createUpstream({ key: '' });
  assert.equal(upstream.configured, false);
  await assert.rejects(() => upstream.request('all_leagues.php'), (err) => err.code === 'NOT_CONFIGURED');
  assert.equal(FREE_TEST_KEY, '123');
  assert.equal(createUpstream({ key: '  ' }).configured, false);
});

test('upstream maps rate limit, rejection, timeout and unreachable to Arabic user errors', async () => {
  const make = (fetchImpl) => createUpstream({ key: 'test-key', fetchImpl });
  const resp = (status) => ({ status, ok: status >= 200 && status < 300, text: async () => '{}' });

  await assert.rejects(() => make(async () => resp(429)).request('x'), (err) => err.code === 'RATE_LIMITED' && err.status === 429);
  await assert.rejects(() => make(async () => resp(403)).request('x'), (err) => err.code === 'PROVIDER_REJECTED' && err.status === 502);
  await assert.rejects(() => make(async () => resp(500)).request('x'), (err) => err.code === 'UPSTREAM_ERROR' && err.status === 502);
  await assert.rejects(
    () => make(async () => { throw new Error('network down'); }).request('x'),
    (err) => err.code === 'UPSTREAM_UNREACHABLE' && err.status === 502,
  );
  await assert.rejects(
    () =>
      make(async () => {
        const e = new Error('aborted');
        e.name = 'AbortError';
        throw e;
      }).request('x'),
    (err) => err.code === 'UPSTREAM_TIMEOUT' && err.status === 504,
  );
});

test('upstream honors Retry-After and stops calling the provider while rate-limit cooldown is active', async () => {
  let clock = 1_000_000;
  let calls = 0;
  const upstream = createUpstream({
    key: 'test-key',
    now: () => clock,
    fetchImpl: async () => {
      calls += 1;
      return {
        status: 429,
        ok: false,
        headers: { get: (name) => (String(name).toLowerCase() === 'retry-after' ? '45' : null) },
        text: async () => '{}',
      };
    },
  });

  await assert.rejects(
    () => upstream.request('x'),
    (err) => err.code === 'RATE_LIMITED' && err.status === 429 && err.details?.retryAfterSeconds === 45,
  );
  assert.equal(calls, 1);

  clock += 10_000;
  await assert.rejects(
    () => upstream.request('x'),
    (err) => err.code === 'RATE_LIMITED' && err.status === 429 && err.details?.retryAfterSeconds === 35,
  );
  assert.equal(calls, 1, 'no upstream calls are made during the cooldown window');

  clock += 40_000;
  await assert.rejects(() => upstream.request('x'), (err) => err.code === 'RATE_LIMITED');
  assert.equal(calls, 2, 'requests resume once the cooldown window has passed');
});

test('upstream uses a default cooldown when 429 has no Retry-After header', async () => {
  let clock = 5_000_000;
  let calls = 0;
  const upstream = createUpstream({
    key: 'test-key',
    now: () => clock,
    rateLimitCooldownMs: 20_000,
    fetchImpl: async () => {
      calls += 1;
      return { status: 429, ok: false, text: async () => '{}' };
    },
  });
  await assert.rejects(() => upstream.request('x'), (err) => err.code === 'RATE_LIMITED' && err.details?.retryAfterSeconds === 20);
  clock += 5_000;
  await assert.rejects(() => upstream.request('x'), (err) => err.code === 'RATE_LIMITED' && err.details?.retryAfterSeconds === 15);
  assert.equal(calls, 1);
});
