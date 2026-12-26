import { AppError } from './errors.js';
import { createCache } from './cache.js';
import { baghdadDateKey, baghdadNow, isDateKey, TIMEZONE } from './baghdad.js';
import { LEAGUE_CATALOG, resolveCatalog } from './catalog.js';
import {
  fixtureFromEvent,
  fixtureFromLivescore,
  isLiveState,
  normalizeLineups,
  normalizeStatistics,
  normalizeTimeline,
  parseGoalDetails,
  sortFixtures,
} from './normalize.js';

const PROVIDER_INFO = {
  id: 'thesportsdb',
  name: 'TheSportsDB',
  docsUrl: 'https://www.thesportsdb.com/free_sports_api',
  requiresKey: false,
  freeKey: true,
};

const COVERAGE_NOTE =
  'المصدر: TheSportsDB (واجهة v1 المجانية). تغطية المباريات والأحداث تختلف حسب الدوري والخطة، والأحداث والتشكيلات والإحصائيات تظهر فقط إذا أعادها المزوّد.';

const TTL = {
  live: 20_000,
  todayFixtures: 60_000,
  futureFixtures: 10 * 60_000,
  pastFixtures: 12 * 60 * 60_000,
  detailsLive: 45_000,
  detailsOther: 10 * 60_000,
  catalog: 12 * 60 * 60_000,
  search: 10 * 60_000,
  teamFixtures: 5 * 60_000,
};

export function createRepository({ upstream, cache = createCache(), now = () => new Date() }) {
  function assertConfigured() {
    if (!upstream.configured) {
      throw new AppError(
        'NOT_CONFIGURED',
        'مصدر بيانات المباريات غير مربوط بعد. أضف مفتاح المزوّد THESPORTSDB_KEY في إعدادات البيئة ليبدأ عرض المباريات الحقيقية.',
        503,
      );
    }
  }

  function meta(extra = {}) {
    return {
      provider: { id: PROVIDER_INFO.id, name: PROVIDER_INFO.name },
      timezone: TIMEZONE,
      fetchedAt: now().toISOString(),
      coverageNote: COVERAGE_NOTE,
      ...extra,
    };
  }

  /** Upstream call that degrades to null instead of failing the whole request. */
  async function optional(path) {
    try {
      return { json: await upstream.request(path), error: null };
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      return { json: null, error };
    }
  }

  function eventsOf(json, keys) {
    for (const key of keys) {
      if (Array.isArray(json?.[key])) return json[key];
    }
    return [];
  }

  async function fixturesByDate(rawDate, { leagueId = null } = {}) {
    assertConfigured();
    const todayKey = baghdadDateKey(now());
    const date = rawDate || todayKey;
    if (!isDateKey(date)) {
      throw new AppError('INVALID_DATE', 'صيغة التاريخ غير صحيحة، استخدم YYYY-MM-DD.', 400);
    }
    const normalizedLeagueId = leagueId ? String(leagueId) : null;
    if (normalizedLeagueId && !/^\d{1,10}$/.test(normalizedLeagueId)) {
      throw new AppError('INVALID_LEAGUE', 'معرّف الدوري غير صحيح.', 400);
    }

    const ttlMs =
      date === todayKey ? TTL.todayFixtures : date < todayKey ? TTL.pastFixtures : TTL.futureFixtures;
    const loader = async () => {
      const path = normalizedLeagueId
        ? `eventsday.php?d=${date}&l=${normalizedLeagueId}`
        : `eventsday.php?d=${date}&s=Soccer`;
      const json = await upstream.request(path);
      const rows = eventsOf(json, ['events']);
      return rows
        .filter((row) => !row.strSport || String(row.strSport).toLowerCase() === 'soccer')
        .map(fixtureFromEvent)
        .filter(Boolean)
        .filter((fixture) => !normalizedLeagueId || fixture.league.id === normalizedLeagueId)
        .sort(sortFixtures);
    };

    const result = await cache.get(`fixtures:${date}:${normalizedLeagueId || 'all'}`, ttlMs, loader);
    return {
      date,
      timezone: TIMEZONE,
      isToday: date === todayKey,
      fixtures: result.value,
      meta: meta({ cached: result.cached, stale: result.stale }),
    };
  }

  async function liveFixtures() {
    assertConfigured();
    const loader = async () => {
      const json = await upstream.request('livescore.php?s=Soccer');
      const rows = eventsOf(json, ['livescore']);
      return rows
        .map(fixtureFromLivescore)
        .filter(Boolean)
        .filter((fixture) => isLiveState(fixture.status.state))
        .sort(sortFixtures);
    };

    const result = await cache.get('live', TTL.live, loader);
    return {
      timezone: TIMEZONE,
      fixtures: result.value,
      meta: meta({ cached: result.cached, stale: result.stale }),
    };
  }

  async function fixtureDetails(id) {
    assertConfigured();
    const eventId = String(id || '').trim();
    if (!/^\d{1,15}$/.test(eventId)) {
      throw new AppError('INVALID_ID', 'معرّف المباراة غير صحيح.', 400);
    }

    const cacheKey = `details:${eventId}`;
    const peeked = cache.peek(cacheKey);
    if (peeked && peeked.expires > Date.now()) {
      return { ...peeked.value, meta: meta({ cached: true, stale: false }) };
    }

    try {
      const [eventRes, timelineRes, lineupRes, statsRes] = await Promise.all([
        optional(`lookupevent.php?id=${eventId}`),
        optional(`lookuptimeline.php?id=${eventId}`),
        optional(`lookuplineup.php?id=${eventId}`),
        optional(`lookupeventstats.php?id=${eventId}`),
      ]);

      const event = eventsOf(eventRes.json, ['events'])[0];
      if (!event) {
        if (eventRes.error) throw eventRes.error;
        throw new AppError('NOT_FOUND', 'لم يتم العثور على هذه المباراة لدى مزوّد البيانات.', 404);
      }

      const fixture = fixtureFromEvent(event);
      if (!fixture) {
        throw new AppError('NOT_FOUND', 'لم يتم العثور على هذه المباراة لدى مزوّد البيانات.', 404);
      }

      const timeline = normalizeTimeline(timelineRes.json?.timeline ?? timelineRes.json);
      const goalDetails = parseGoalDetails(event);
      const events = timeline.length ? timeline : goalDetails;
      const lineups = normalizeLineups(lineupRes.json?.lineup ?? lineupRes.json);
      const statistics = normalizeStatistics(statsRes.json?.eventstats ?? statsRes.json);

      const details = {
        fixture,
        events,
        eventsAvailable: events.length > 0,
        lineups,
        lineupsAvailable: Boolean(lineups),
        statistics,
        statisticsAvailable: Boolean(statistics),
        availability: {
          events: events.length ? 'provider' : 'unavailable',
          lineups: lineups ? 'provider' : 'unavailable',
          statistics: statistics ? 'provider' : 'unavailable',
        },
      };

      const ttlMs = isLiveState(fixture.status.state) ? TTL.detailsLive : TTL.detailsOther;
      cache.set(cacheKey, details, ttlMs);
      return { ...details, meta: meta({ cached: false, stale: false }) };
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      if (peeked) {
        return { ...peeked.value, meta: meta({ cached: true, stale: true }) };
      }
      throw error;
    }
  }

  function normalizeCandidate(item) {
    if (!item || typeof item !== 'object') return null;
    const id = item.idLeague ?? item.id;
    const name = item.strLeague ?? item.name ?? null;
    if (!id || !name) return null;
    return {
      id: String(id),
      name: String(name),
      badge: item.strBadge || item.strLeagueBadge || null,
      season: item.strCurrentSeason || item.strSeason || null,
    };
  }

  function mergeCandidates(...groups) {
    const map = new Map();
    for (const group of groups) {
      for (const raw of group) {
        const candidate = normalizeCandidate(raw);
        if (candidate && !map.has(candidate.id)) map.set(candidate.id, candidate);
      }
    }
    return [...map.values()];
  }

  async function leagues() {
    assertConfigured();
    const loader = async () => {
      const lookups = [
        optional('all_leagues.php'),
        optional('search_all_leagues.php?c=Iraq&s=Soccer'),
        optional('search_all_leagues.php?c=Europe&s=Soccer'),
        optional('search_all_leagues.php?c=World&s=Soccer'),
      ];
      const results = await Promise.all(lookups);
      if (results.every((entry) => entry.error)) throw results[0].error;

      const fromLists = mergeCandidates(
        eventsOf(results[0].json, ['leagues']),
        eventsOf(results[1].json, ['countries']),
        eventsOf(results[2].json, ['countries']),
        eventsOf(results[3].json, ['countries']),
      );

      const missing = LEAGUE_CATALOG.filter(
        (entry) => entry.providerId && !fromLists.some((item) => String(item.id) === String(entry.providerId)),
      );
      const extras = await Promise.all(
        missing.map(async (entry) => {
          const res = await optional(`lookupleague.php?id=${entry.providerId}`);
          const league = eventsOf(res.json, ['leagues'])[0];
          return league ? normalizeCandidate(league) : null;
        }),
      );

      return {
        leagues: resolveCatalog(mergeCandidates(fromLists, extras.filter(Boolean))),
      };
    };

    const result = await cache.get('catalog', TTL.catalog, loader);
    return {
      timezone: TIMEZONE,
      leagues: result.value.leagues,
      meta: meta({ cached: result.cached, stale: result.stale }),
    };
  }

  async function leagueByKey(key) {
    const result = await leagues();
    const league = result.leagues.find((item) => item.key === key);
    if (!league) {
      throw new AppError('NOT_FOUND', 'البطولة المطلوبة غير موجودة في القائمة.', 404);
    }
    return { league, meta: result.meta };
  }

  async function search(rawQuery) {
    assertConfigured();
    const query = String(rawQuery || '').trim();
    if (query.length < 2) {
      throw new AppError('INVALID_QUERY', 'أدخل حرفين على الأقل للبحث عن الفرق والبطولات.', 400);
    }
    const safeQuery = query.slice(0, 60).toLowerCase();

    const loader = async () => {
      const [teamsRes, catalogRes] = await Promise.all([
        optional(`searchteams.php?t=${encodeURIComponent(query.slice(0, 60))}`),
        leagues().catch((error) => ({ leagues: [], error })),
      ]);

      if (teamsRes.error && !catalogRes.leagues.length) throw teamsRes.error;

      const teams = eventsOf(teamsRes.json, ['teams'])
        .filter((team) => !team.strSport || String(team.strSport).toLowerCase() === 'soccer')
        .map((team) => ({
          id: String(team.idTeam),
          name: String(team.strTeam || '').trim(),
          badge: team.strTeamBadge || team.strBadge || null,
          league: team.strLeague || null,
          country: team.strCountry || null,
        }))
        .filter((team) => team.id && team.name)
        .slice(0, 20);

      const needle = query.toLowerCase();
      const leaguesMatched = (catalogRes.leagues || [])
        .filter((league) =>
          [league.nameAr, league.nameEn, league.countryAr].some((value) => value && value.toLowerCase().includes(needle)),
        )
        .slice(0, 10);

      return { query: query.slice(0, 60), teams, leagues: leaguesMatched };
    };

    const result = await cache.get(`search:${safeQuery}`, TTL.search, loader);
    return { ...result.value, meta: meta({ cached: result.cached, stale: result.stale }) };
  }

  async function teamFixtures(teamId) {
    assertConfigured();
    const id = String(teamId || '').trim();
    if (!/^\d{1,12}$/.test(id)) {
      throw new AppError('INVALID_TEAM', 'معرّف الفريق غير صحيح.', 400);
    }

    const loader = async () => {
      const [lastRes, nextRes] = await Promise.all([
        optional(`eventslast.php?id=${id}`),
        optional(`eventsnext.php?id=${id}`),
      ]);
      if (lastRes.error && nextRes.error) throw lastRes.error;
      const rows = [...eventsOf(lastRes.json, ['results']), ...eventsOf(nextRes.json, ['events'])];
      const seen = new Set();
      return rows
        .map(fixtureFromEvent)
        .filter(Boolean)
        .filter((fixture) => {
          if (seen.has(fixture.id)) return false;
          seen.add(fixture.id);
          return true;
        })
        .sort(sortFixtures);
    };

    const result = await cache.get(`team:${id}`, TTL.teamFixtures, loader);
    return { teamId: id, timezone: TIMEZONE, fixtures: result.value, meta: meta({ cached: result.cached, stale: result.stale }) };
  }

  function config() {
    return {
      provider: {
        id: PROVIDER_INFO.id,
        name: PROVIDER_INFO.name,
        docsUrl: PROVIDER_INFO.docsUrl,
        configured: upstream.configured,
        keySource: upstream.configured ? upstream.keySource : 'none',
        mode: upstream.keySource === 'env' || upstream.keySource === 'option' ? 'custom-key' : 'public-free-key',
      },
      timezone: TIMEZONE,
      now: baghdadNow(now()),
      features: {
        liveScores: true,
        minute: true,
        events: 'when-provider-returns',
        lineups: 'when-provider-returns',
        statistics: 'when-provider-returns',
      },
      coverageNote: COVERAGE_NOTE,
    };
  }

  return { config, fixturesByDate, liveFixtures, fixtureDetails, leagues, leagueByKey, search, teamFixtures };
}
