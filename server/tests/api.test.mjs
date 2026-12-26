import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../index.js';
import { createUpstream } from '../upstream.js';
import { createRepository } from '../repository.js';
import { createCache } from '../cache.js';

const SECRET_KEY = 'SUPER-SECRET-KEY-9f8e7d';
const NOW = () => new Date('2026-12-26T09:00:00Z');

function jsonResponse(body) {
  return {
    status: 200,
    ok: true,
    text: async () => JSON.stringify(body),
  };
}

/** Fake TheSportsDB responses keyed by the requested endpoint path. */
function fakeProvider() {
  return async (url) => {
    const pathname = url.replace(/^https?:\/\/[^/]+\/api\/v1\/json\/[^/]+\//, '');
    if (pathname.startsWith('eventsday.php')) {
      return jsonResponse({
        events: [
          {
            idEvent: '2478176',
            strSport: 'Soccer',
            idLeague: '4328',
            strLeague: 'English Premier League',
            strLeagueBadge: 'https://r2.thesportsdb.com/images/media/league/badge/epl.png',
            strHomeTeam: 'Arsenal',
            strAwayTeam: 'Chelsea',
            strHomeTeamBadge: 'https://r2.thesportsdb.com/images/media/team/badge/ars.png',
            strAwayTeamBadge: 'https://r2.thesportsdb.com/images/media/team/badge/che.png',
            strTimestamp: '2026-12-26T15:00:00',
            strStatus: 'NS',
            intHomeScore: null,
            intAwayScore: null,
            intRound: '18',
            strSeason: '2026-2027',
          },
          {
            idEvent: '2475601',
            strSport: 'American Football',
            idLeague: '4391',
            strLeague: 'NFL',
            strHomeTeam: 'Seahawks',
            strAwayTeam: 'Rams',
            strTimestamp: '2026-12-26T01:15:00',
            strStatus: 'NS',
          },
        ],
      });
    }
    if (pathname.startsWith('livescore.php')) {
      return jsonResponse({
        livescore: [
          {
            idEvent: '2558208',
            idLiveScore: '30546632',
            strSport: 'Soccer',
            idLeague: '4793',
            strLeague: 'Cambodian Premier League',
            strHomeTeam: 'Home FC',
            strAwayTeam: 'Away FC',
            strHomeTeamBadge: 'https://r2.thesportsdb.com/images/media/team/badge/h.png',
            strAwayTeamBadge: 'https://r2.thesportsdb.com/images/media/team/badge/a.png',
            strStatus: '1H',
            strProgress: '44',
            strTimestamp: '2026-12-26T08:30:00',
            intHomeScore: '1',
            intAwayScore: '0',
            updated: '2026-12-26 09:15:02',
          },
          {
            idEvent: '2559999',
            idLiveScore: '1',
            strSport: 'Soccer',
            idLeague: '4793',
            strLeague: 'Cambodian Premier League',
            strHomeTeam: 'Done FC',
            strAwayTeam: 'Finished FC',
            strStatus: 'FT',
            strTimestamp: '2026-12-26T05:00:00',
            intHomeScore: '2',
            intAwayScore: '2',
          },
        ],
      });
    }
    if (pathname === 'lookupevent.php?id=99') {
      return jsonResponse({
        events: [
          {
            idEvent: '99',
            strSport: 'Soccer',
            idLeague: '4328',
            strLeague: 'English Premier League',
            strHomeTeam: 'Arsenal',
            strAwayTeam: 'Chelsea',
            strTimestamp: '2026-12-26T15:00:00',
            strStatus: '1H',
            strProgress: '30',
            intHomeScore: '0',
            intAwayScore: '0',
          },
        ],
      });
    }
    if (pathname.startsWith('all_leagues.php')) {
      return jsonResponse({
        leagues: [
          { idLeague: '4328', strLeague: 'English Premier League', strSport: 'Soccer' },
          { idLeague: '4335', strLeague: 'Spanish La Liga', strSport: 'Soccer' },
        ],
      });
    }
    if (pathname.startsWith('searchteams.php')) {
      return jsonResponse({
        teams: [
          {
            idTeam: '133604',
            strTeam: 'Arsenal',
            strSport: 'Soccer',
            strTeamBadge: 'https://r2.thesportsdb.com/images/media/team/badge/ars.png',
            strLeague: 'English Premier League',
            strCountry: 'England',
          },
        ],
      });
    }
    if (pathname.startsWith('eventslast.php')) {
      return jsonResponse({ results: [] });
    }
    if (pathname.startsWith('eventsnext.php')) {
      return jsonResponse({
        events: [
          {
            idEvent: '555',
            strSport: 'Soccer',
            idLeague: '4328',
            strLeague: 'English Premier League',
            strHomeTeam: 'Arsenal',
            strAwayTeam: 'Liverpool',
            strTimestamp: '2026-12-30T15:00:00',
            strStatus: 'NS',
          },
        ],
      });
    }
    if (pathname.startsWith('lookupevent.php')) {
      return jsonResponse({ events: null });
    }
    return jsonResponse({});
  };
}

async function withServer(options, run) {
  const app = createApp(options);
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '0.0.0.0', () => resolve(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    await run(base);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

function makeRepo({ key = SECRET_KEY, fetchImpl = fakeProvider() } = {}) {
  const upstream = createUpstream({ key, fetchImpl });
  return createRepository({ upstream, cache: createCache(), now: NOW });
}

test('API serves real provider data and never leaks the secret API key', async () => {
  let upstreamSawKey = false;
  const provider = fakeProvider();
  const recordingFetch = async (url) => {
    if (String(url).includes(`/${SECRET_KEY}/`)) upstreamSawKey = true;
    return provider(url);
  };
  const repo = makeRepo({ fetchImpl: recordingFetch });
  await withServer({ repository: repo, staticDir: '/nonexistent-dir' }, async (base) => {
    const bodies = [];
    const configRes = await fetch(`${base}/api/config`);
    const configText = await configRes.text();
    bodies.push(configText);
    assert.equal(configRes.status, 200);
    const config = JSON.parse(configText);
    assert.equal(config.provider.id, 'thesportsdb');
    assert.equal(config.provider.configured, true);
    assert.equal(config.provider.keySource, 'option');
    assert.equal(config.provider.mode, 'custom-key');
    assert.equal(config.timezone, 'Asia/Baghdad');
    assert.equal(config.now.date, '2026-12-26');
    assert.equal(config.now.time, '12:00');
    assert.equal(JSON.stringify(config).includes(SECRET_KEY), false);

    const fixturesRes = await fetch(`${base}/api/fixtures?date=2026-12-26`);
    const fixturesText = await fixturesRes.text();
    bodies.push(fixturesText);
    assert.equal(fixturesRes.status, 200);
    const fixtures = JSON.parse(fixturesText);
    assert.equal(fixtures.timezone, 'Asia/Baghdad');
    assert.equal(fixtures.isToday, true);
    assert.equal(fixtures.fixtures.length, 1, 'non-soccer rows are filtered out');
    const [fx] = fixtures.fixtures;
    assert.equal(fx.id, '2478176');
    assert.equal(fx.home.name, 'Arsenal');
    assert.equal(fx.away.name, 'Chelsea');
    assert.match(fx.home.badge, /^https:\/\/r2\.thesportsdb\.com\//);
    assert.deepEqual(fx.kickoffBaghdad, { date: '2026-12-26', time: '18:00' });
    assert.equal(fx.status.state, 'scheduled');
    assert.equal(fx.status.labelAr, 'لم تبدأ');

    for (const body of bodies) {
      assert.equal(body.includes(SECRET_KEY), false, 'key must never reach the client');
    }
    assert.equal(upstreamSawKey, true, 'the key is used server-side with the provider');
  });
});

test('live, fixture details, leagues, search and team fixtures endpoints respond with provider data', async () => {
  const repo = makeRepo();
  await withServer({ repository: repo, staticDir: '/nonexistent-dir' }, async (base) => {
    const live = await (await fetch(`${base}/api/live`)).json();
    assert.equal(live.fixtures.length, 1);
    assert.equal(live.fixtures[0].id, '2558208');
    assert.equal(live.fixtures[0].status.state, 'live');
    assert.equal(live.fixtures[0].minute, 44);
    assert.equal(live.fixtures[0].minuteLabel, '44');
    assert.equal(live.fixtures[0].kickoffBaghdad.time, '11:30');

    const detailsRes = await fetch(`${base}/api/fixture/99`);
    assert.equal(detailsRes.status, 200);
    const details = await detailsRes.json();
    assert.equal(details.fixture.id, '99');
    assert.equal(details.fixture.status.state, 'live');
    assert.equal(details.fixture.minute, 30);
    assert.deepEqual(details.events, []);
    assert.equal(details.eventsAvailable, false);
    assert.equal(details.lineupsAvailable, false);
    assert.equal(details.statisticsAvailable, false);

    const leagues = await (await fetch(`${base}/api/leagues`)).json();
    assert.equal(leagues.leagues.length, 24);
    assert.deepEqual(
      leagues.leagues.map((l) => l.key),
      [
        'premier-league', 'la-liga', 'serie-a', 'bundesliga', 'ligue-1',
        'champions-league', 'europa-league', 'conference-league',
        'saudi-pro-league', 'iraqi-league',
        'world-cup', 'asian-cup', 'euro', 'copa-america', 'afcon',
        'english-fa-cup', 'english-league-cup', 'copa-del-rey', 'coppa-italia',
        'dfb-pokal', 'coupe-de-france', 'saudi-king-cup', 'iraq-fa-cup',
        'international',
      ],
    );
    const epl = leagues.leagues.find((l) => l.key === 'premier-league');
    assert.equal(epl.nameAr, 'الدوري الإنجليزي الممتاز');
    assert.equal(epl.available, true);
    assert.equal(epl.nameEn, 'English Premier League');
    assert.equal(epl.group, 'top');
    assert.equal(epl.badge, 'https://example.test/leagues.png');
    assert.ok(epl.season, 'league season resolved');
    const champions = leagues.leagues.find((l) => l.key === 'champions-league');
    assert.equal(champions.available, false, 'not advertised unless the provider returned it');
    assert.equal(champions.group, 'europe');
    const iraqi = leagues.leagues.find((l) => l.key === 'iraqi-league');
    assert.equal(iraqi.nameAr, 'الدوري العراقي الممتاز');
    assert.equal(iraqi.group, 'arab');

    const league = await (await fetch(`${base}/api/leagues/premier-league`)).json();
    assert.equal(league.league.key, 'premier-league');

    const overviewRes = await fetch(`${base}/api/leagues/premier-league/overview`);
    assert.equal(overviewRes.status, 200);
    const overview = await overviewRes.json();
    assert.equal(overview.league.key, 'premier-league');
    assert.ok(overview.season, 'overview carries the league season');
    assert.ok(overview.sections && typeof overview.sections === 'object');
    assert.equal(typeof overview.total, 'number');
    assert.ok(overview.standings && Array.isArray(overview.standings.groups));
    assert.ok(overview.meta.provider.name);

    const search = await (await fetch(`${base}/api/search?q=Arsenal`)).json();
    assert.equal(search.teams.length, 1);
    assert.equal(search.teams[0].name, 'Arsenal');
    assert.equal(search.teams[0].id, '133604');
    assert.ok(Array.isArray(search.matches), 'search exposes matching fixtures');

    const team = await (await fetch(`${base}/api/team-fixtures?id=133604`)).json();
    assert.deepEqual(team.fixtures.map((f) => f.id), ['555']);
    assert.deepEqual(team.fixtures[0].kickoffBaghdad, { date: '2026-12-30', time: '18:00' });
  });
});

test('validation and error responses are JSON with Arabic messages and no stack traces', async () => {
  const repo = makeRepo();
  await withServer({ repository: repo, staticDir: '/nonexistent-dir' }, async (base) => {
    const checks = [
      ['/api/fixtures?date=26-12-2026', 400, 'INVALID_DATE'],
      ['/api/fixtures?date=2026-12-26&leagueId=abc', 400, 'INVALID_LEAGUE'],
      ['/api/fixture/abc', 400, 'INVALID_ID'],
      ['/api/fixture/404404', 404, 'NOT_FOUND'],
      ['/api/leagues/does-not-exist', 404, 'NOT_FOUND'],
      ['/api/leagues/does-not-exist/overview', 404, 'NOT_FOUND'],
      ['/api/search?q=a', 400, 'INVALID_QUERY'],
      ['/api/team-fixtures?id=xyz', 400, 'INVALID_TEAM'],
      ['/api/does-not-exist', 404, 'NOT_FOUND'],
    ];
    for (const [url, status, code] of checks) {
      const res = await fetch(`${base}${url}`);
      const text = await res.text();
      assert.equal(res.status, status, url);
      const body = JSON.parse(text);
      assert.equal(body.error.code, code, url);
      assert.match(body.error.message, /[\u0600-\u06FF]/, `${url} message should be Arabic`);
      assert.equal(/at \w+ \(.*:\d+:\d+\)/.test(text), false, `${url} must not expose stack traces`);
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
      assert.equal(res.headers.get('x-frame-options'), 'DENY');
      assert.equal(res.headers.get('x-powered-by'), null);
    }
  });
});

test('unconfigured provider returns 503 NOT_CONFIGURED instead of fake matches', async () => {
  const repo = makeRepo({ key: '' });
  await withServer({ repository: repo, staticDir: '/nonexistent-dir' }, async (base) => {
    const health = await (await fetch(`${base}/api/health`)).json();
    assert.equal(health.ok, true);
    assert.equal(health.providerConfigured, false);

    const config = await (await fetch(`${base}/api/config`)).json();
    assert.equal(config.provider.configured, false);
    assert.equal(config.provider.keySource, 'none');

    const res = await fetch(`${base}/api/fixtures?date=2026-12-26`);
    assert.equal(res.status, 503);
    const body = await res.json();
    assert.equal(body.error.code, 'NOT_CONFIGURED');
    assert.match(body.error.message, /THESPORTSDB_KEY/);

    const liveRes = await fetch(`${base}/api/live`);
    assert.equal(liveRes.status, 503);
    assert.equal((await liveRes.json()).error.code, 'NOT_CONFIGURED');
  });
});

test('upstream failures surface as provider errors, and stale cache is flagged', async () => {
  const failing = makeRepo({
    fetchImpl: async () => {
      throw new Error('network down');
    },
  });
  await withServer({ repository: failing, staticDir: '/nonexistent-dir' }, async (base) => {
    const res = await fetch(`${base}/api/fixtures?date=2026-12-26`);
    assert.equal(res.status, 502);
    const body = await res.json();
    assert.equal(body.error.code, 'UPSTREAM_UNREACHABLE');
    assert.match(body.error.message, /[\u0600-\u06FF]/);
  });

  const rateLimited = makeRepo({
    fetchImpl: async () => ({ status: 429, ok: false, text: async () => '{}' }),
  });
  await withServer({ repository: rateLimited, staticDir: '/nonexistent-dir' }, async (base) => {
    const res = await fetch(`${base}/api/live`);
    assert.equal(res.status, 429);
    assert.equal((await res.json()).error.code, 'RATE_LIMITED');
  });

  // stale-on-error: prime the cache, expire it, then fail upstream.
  const cache = createCache();
  let fail = false;
  const provider = fakeProvider();
  const repo = createRepository({
    upstream: createUpstream({
      key: SECRET_KEY,
      fetchImpl: async (url) => {
        if (fail) throw new Error('network down');
        return provider(url);
      },
    }),
    cache,
    now: NOW,
  });
  await withServer({ repository: repo, staticDir: '/nonexistent-dir' }, async (base) => {
    const first = await (await fetch(`${base}/api/fixtures?date=2026-12-26`)).json();
    assert.equal(first.meta.stale, false);
    assert.equal(first.meta.cached, false);
    cache.set('fixtures:2026-12-26:all', cache.peek('fixtures:2026-12-26:all').value, -1);
    fail = true;
    const second = await (await fetch(`${base}/api/fixtures?date=2026-12-26`)).json();
    assert.equal(second.meta.stale, true);
    assert.equal(second.fixtures.length, 1, 'stale data is reused instead of failing');
  });
});

test('SPA routes fall back to index.html while /api routes stay JSON', async () => {
  const staticDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tvs-static-'));
  fs.writeFileSync(path.join(staticDir, 'index.html'), '<!doctype html><html lang="ar" dir="rtl"><body><div id="root">TV SPORTS</div></body></html>');
  try {
    const repo = makeRepo();
    await withServer({ repository: repo, staticDir }, async (base) => {
      for (const route of ['/', '/matches', '/live', '/leagues', '/favorites', '/fixture/2478176']) {
        const res = await fetch(`${base}${route}`);
        assert.equal(res.status, 200, route);
        assert.match(await res.text(), /TV SPORTS/, route);
        assert.equal(res.headers.get('cache-control'), 'no-cache', route);
      }
      const api = await fetch(`${base}/api/missing`);
      assert.equal(api.status, 404);
      assert.equal((await api.json()).error.code, 'NOT_FOUND');
    });
  } finally {
    fs.rmSync(staticDir, { recursive: true, force: true });
  }
});
