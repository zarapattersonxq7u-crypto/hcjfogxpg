import { AppError } from './errors.js';
import { createCache } from './cache.js';
import { addDaysKey, baghdadDateKey, baghdadNow, isDateKey, TIMEZONE } from './baghdad.js';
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
  catalogPartial: 10 * 60_000,
  search: 10 * 60_000,
  teamFixtures: 5 * 60_000,
  seasonFixtures: 2 * 60_000,
  nextLeague: 5 * 60_000,
  standings: 60 * 60_000,
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Current European-style season label for a Baghdad date key (fallback only). */
export function seasonForDate(dateKey) {
  const [year, month] = String(dateKey).split('-').map(Number);
  if (!year || !month) return null;
  return month >= 7 ? `${year}-${year + 1}` : `${year - 1}-${year}`;
}

export function previousSeason(season) {
  const match = /^(\d{4})-(\d{4})$/.exec(String(season || ''));
  return match ? `${Number(match[1]) - 1}-${Number(match[2]) - 1}` : null;
}

function emptySections() {
  return { live: [], today: [], tomorrow: [], upcoming: [], finished: [], postponed: [] };
}

function uniqueById(fixtures) {
  const seen = new Set();
  return fixtures.filter((fixture) => {
    if (!fixture || !fixture.id || seen.has(fixture.id)) return false;
    seen.add(fixture.id);
    return true;
  });
}

function normalizeStandingRow(row) {
  if (!row || typeof row !== 'object') return null;
  const team = row.strTeam ? String(row.strTeam).trim() : '';
  const rank = Number.parseInt(row.intRank, 10);
  if (!team || !Number.isFinite(rank)) return null;
  const num = (value) => {
    const parsed = Number.parseInt(value, 10);
    return Number.isFinite(parsed) ? parsed : null;
  };
  return {
    rank,
    teamId: row.idTeam ? String(row.idTeam) : null,
    team,
    badge: row.strTeamBadge || row.strBadge || null,
    played: num(row.intPlayed),
    win: num(row.intWin),
    draw: num(row.intDraw),
    loss: num(row.intLoss),
    goalsFor: num(row.intGoalsFor),
    goalsAgainst: num(row.intGoalsAgainst),
    goalDifference: num(row.intGoalDifference),
    points: num(row.intPoints),
    form: row.strForm || null,
    group: row.strGroup || null,
  };
}

function groupStandings(rows) {
  const groups = new Map();
  for (const row of rows) {
    const name = row.group || '';
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(row);
  }
  return [...groups.entries()].map(([name, list]) => ({
    name: name || null,
    rows: list.sort((a, b) => a.rank - b.rank),
  }));
}

export function createRepository({
  upstream,
  cache = createCache(),
  now = () => new Date(),
  enrichDelayMs = 220,
}) {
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
        .filter((fixture) => !normalizedLeagueId || !fixture.league.id || fixture.league.id === normalizedLeagueId)
        .sort(sortFixtures);
    };

    const result = await cache.get(`fixtures:${date}:${normalizedLeagueId || 'all'}`, ttlMs, loader);
    return {
      date,
      timezone: TIMEZONE,
      isToday: date === todayKey,
      fixtures: uniqueById(result.value),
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

  /**
   * Enrich the resolved catalog with provider league details (badge, canonical
   * name, current season). Calls are serialized with a small delay because the
   * free key is aggressively rate limited; on a rate-limit error the lookup
   * stops and the remaining entries keep whatever the list endpoint returned.
   */
  async function enrichCatalog(candidates) {
    const byId = new Map(candidates.map((item) => [String(item.id), item]));
    let partial = false;
    let calls = 0;

    async function lookup(id) {
      if (calls > 0 && enrichDelayMs > 0) await sleep(enrichDelayMs);
      calls += 1;
      return optional(`lookupleague.php?id=${id}`);
    }

    for (const entry of LEAGUE_CATALOG) {
      if (entry.hidden) continue;
      const resolved = resolveCatalog(candidates).find((item) => item.key === entry.key);
      const id = resolved?.providerId;
      if (!id || !/^\d{1,10}$/.test(String(id))) continue;
      const existing = byId.get(String(id));
      const needsDetails = !existing || !existing.badge || !existing.season;
      if (!needsDetails) continue;
      const res = await lookup(String(id));
      if (res.error) {
        if (res.error instanceof AppError && res.error.code === 'RATE_LIMITED') {
          partial = true;
          break;
        }
        continue;
      }
      const league = eventsOf(res.json, ['leagues'])[0];
      const candidate = normalizeCandidate(league);
      if (candidate) {
        byId.set(candidate.id, { ...existing, ...candidate, badge: candidate.badge || existing?.badge || null });
      }
    }

    return { candidates: [...byId.values()], partial };
  }

  async function leagues() {
    assertConfigured();
    const cached = cache.peek('catalog');
    if (cached && cached.expires > Date.now()) {
      return {
        timezone: TIMEZONE,
        leagues: cached.value.leagues,
        meta: meta({ cached: true, stale: false }),
      };
    }

    try {
      const res = await optional('all_leagues.php');
      if (res.error) throw res.error;
      const fromList = mergeCandidates(eventsOf(res.json, ['leagues']));
      const enriched = await enrichCatalog(fromList);
      const value = { leagues: resolveCatalog(enriched.candidates) };
      cache.set('catalog', value, enriched.partial ? TTL.catalogPartial : TTL.catalog);
      return { timezone: TIMEZONE, leagues: value.leagues, meta: meta({ cached: false, stale: false }) };
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      if (cached) {
        return {
          timezone: TIMEZONE,
          leagues: cached.value.leagues,
          meta: meta({ cached: true, stale: true }),
        };
      }
      throw error;
    }
  }

  async function leagueByKey(key) {
    const result = await leagues();
    const league = result.leagues.find((item) => item.key === key);
    if (!league) {
      throw new AppError('NOT_FOUND', 'البطولة المطلوبة غير موجودة في القائمة.', 404);
    }
    return { league, meta: result.meta };
  }

  async function seasonEvents(leagueId, season) {
    const loader = async () => {
      const res = await optional(`eventsseason.php?id=${leagueId}&s=${encodeURIComponent(season)}`);
      if (res.error) throw res.error;
      return uniqueById(
        eventsOf(res.json, ['events'])
          .map(fixtureFromEvent)
          .filter(Boolean)
          .filter((fixture) => !fixture.league.id || fixture.league.id === leagueId)
          .sort(sortFixtures),
      );
    };
    const result = await cache.get(`season:${leagueId}:${season}`, TTL.seasonFixtures, loader);
    return { list: result.value, cached: result.cached, stale: result.stale };
  }

  async function nextLeagueEvents(leagueId) {
    const loader = async () => {
      const res = await optional(`eventsnextleague.php?id=${leagueId}`);
      if (res.error) throw res.error;
      return uniqueById(
        eventsOf(res.json, ['events'])
          .map(fixtureFromEvent)
          .filter(Boolean)
          .filter((fixture) => !fixture.league.id || fixture.league.id === leagueId)
          .sort(sortFixtures),
      );
    };
    const result = await cache.get(`next-league:${leagueId}`, TTL.nextLeague, loader);
    return { list: result.value, cached: result.cached, stale: result.stale };
  }

  async function loadStandings(leagueId, season) {
    const loader = async () => {
      const res = await optional(`lookuptable.php?l=${leagueId}&s=${encodeURIComponent(season)}`);
      if (res.error) throw res.error;
      return eventsOf(res.json, ['table']).map(normalizeStandingRow).filter(Boolean);
    };
    const result = await cache.get(`standings:${leagueId}:${season}`, TTL.standings, loader);
    return result.value;
  }

  async function leagueStandings(leagueId, season) {
    try {
      let usedSeason = season;
      let rows = usedSeason ? await loadStandings(leagueId, usedSeason) : [];
      if (!rows.length) {
        const prev = previousSeason(usedSeason);
        if (prev) {
          rows = await loadStandings(leagueId, prev);
          if (rows.length) usedSeason = prev;
        }
      }
      if (!rows.length) {
        return {
          available: false,
          season: usedSeason,
          groups: [],
          note: 'جدول الترتيب غير متوفر لهذه البطولة أو الموسم من المزوّد.',
        };
      }
      const groups = groupStandings(rows);
      return {
        available: true,
        season: usedSeason,
        groups,
        note: groups.length > 1 || groups.some((group) => group.name)
          ? 'الترتيب مقسّم حسب المجموعات كما يعيده المزوّد.'
          : null,
      };
    } catch (error) {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      const rateLimited = error instanceof AppError && error.code === 'RATE_LIMITED';
      return {
        available: false,
        season,
        groups: [],
        note: rateLimited
          ? 'تعذّر جلب الترتيب الآن بسبب حد الطلبات لدى المزوّد؛ أعد المحاولة بعد قليل.'
          : 'تعذّر جلب جدول الترتيب من المزوّد حالياً.',
      };
    }
  }

  function buildSections({ todayKey, lists }) {
    const tomorrowKey = addDaysKey(todayKey, 1);
    const all = uniqueById(lists.flat()).sort(sortFixtures);
    const sections = emptySections();
    for (const fixture of all) {
      const state = fixture.status.state;
      if (isLiveState(state)) {
        sections.live.push(fixture);
        continue;
      }
      if (state === 'finished') {
        sections.finished.push(fixture);
        continue;
      }
      if (state === 'postponed' || state === 'cancelled' || state === 'unknown') {
        sections.postponed.push(fixture);
        continue;
      }
      const dayKey = fixture.kickoff ? baghdadDateKey(new Date(fixture.kickoff)) : null;
      if (dayKey === todayKey) sections.today.push(fixture);
      else if (dayKey === tomorrowKey) sections.tomorrow.push(fixture);
      else if (dayKey && dayKey > tomorrowKey) sections.upcoming.push(fixture);
      else if (dayKey && dayKey < todayKey) sections.upcoming.unshift(fixture);
      else sections.postponed.push(fixture);
    }
    sections.finished.sort((a, b) => String(b.kickoff || '').localeCompare(String(a.kickoff || '')));
    sections.finished = sections.finished.slice(0, 20);
    sections.upcoming = sections.upcoming.slice(0, 20);
    sections.postponed = sections.postponed.slice(0, 20);
    return { sections, total: all.length };
  }

  async function leagueOverview(key) {
    assertConfigured();
    const { league, meta: catalogMeta } = await leagueByKey(key);
    const todayKey = baghdadDateKey(now());
    const tomorrowKey = addDaysKey(todayKey, 1);
    const season = league.season || seasonForDate(todayKey);
    const base = {
      league,
      todayKey,
      tomorrowKey,
      timezone: TIMEZONE,
      season: league.season || null,
    };

    if (!league.available || !league.providerId) {
      return {
        ...base,
        available: false,
        sections: emptySections(),
        total: 0,
        standings: {
          available: false,
          season: null,
          groups: [],
          note: 'هذه البطولة غير متوفرة لدى مزوّد البيانات حالياً، لذا لا توجد مباريات حقيقية لعرضها.',
        },
        meta: meta({ cached: catalogMeta.cached, stale: catalogMeta.stale, available: false }),
      };
    }

    const leagueId = league.providerId;
    let anyError = null;
    let anyStale = false;
    const dayPromise = fixturesByDate(todayKey, { leagueId }).catch((error) => {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      anyError = anyError || error;
      return { fixtures: [], meta: { stale: false } };
    });
    const nextPromise = nextLeagueEvents(leagueId).catch((error) => {
      if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
      anyError = anyError || error;
      return { list: [], stale: false };
    });
    const seasonPromise = season
      ? seasonEvents(leagueId, season).catch((error) => {
          if (error instanceof AppError && error.code === 'NOT_CONFIGURED') throw error;
          anyError = anyError || error;
          return { list: [], stale: false };
        })
      : Promise.resolve({ list: [], stale: false });

    const [dayList, nextList, seasonList] = await Promise.all([dayPromise, nextPromise, seasonPromise]);
    if (dayList.meta?.stale || nextList.stale || seasonList.stale) anyStale = true;

    const { sections, total } = buildSections({
      todayKey,
      lists: [dayList.fixtures, nextList.list, seasonList.list],
    });

    const standings = await leagueStandings(leagueId, season);
    if (!total && anyError) throw anyError;

    return {
      ...base,
      available: true,
      sections,
      total,
      standings,
      meta: meta({
        cached: Boolean(dayList.meta?.cached),
        stale: anyStale,
        available: true,
      }),
    };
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
        .filter(
          (league) =>
            !league.hidden &&
            [league.nameAr, league.nameEn, league.countryAr].some(
              (value) => value && value.toLowerCase().includes(needle),
            ),
        )
        .slice(0, 10);

      const todayKey = baghdadDateKey(now());
      const [todayRes, liveRes] = await Promise.all([
        fixturesByDate(todayKey).catch(() => ({ fixtures: [] })),
        liveFixtures().catch(() => ({ fixtures: [] })),
      ]);
      const matches = uniqueById([...liveRes.fixtures, ...todayRes.fixtures])
        .filter((fixture) =>
          [fixture.home.name, fixture.away.name, fixture.league.name]
            .filter(Boolean)
            .some((value) => String(value).toLowerCase().includes(needle)),
        )
        .slice(0, 10);

      return { query: query.slice(0, 60), teams, leagues: leaguesMatched, matches };
    };

    const result = await cache.get(`search:${safeQuery}`, TTL.search, loader);
    return {
      query: result.value.query,
      teams: result.value.teams,
      leagues: result.value.leagues,
      matches: result.value.matches || [],
      meta: meta({ cached: result.cached, stale: result.stale }),
    };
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
      return uniqueById(rows.map(fixtureFromEvent).filter(Boolean).sort(sortFixtures));
    };

    const result = await cache.get(`team:${id}`, TTL.teamFixtures, loader);
    return {
      teamId: id,
      timezone: TIMEZONE,
      fixtures: result.value,
      meta: meta({ cached: result.cached, stale: result.stale }),
    };
  }

  function config() {
    return {
      provider: {
        id: PROVIDER_INFO.id,
        name: PROVIDER_INFO.name,
        docsUrl: PROVIDER_INFO.docsUrl,
        configured: upstream.configured,
        keySource: upstream.configured ? upstream.keySource : 'none',
        mode:
          upstream.keySource === 'env' || upstream.keySource === 'option' ? 'custom-key' : 'public-free-key',
      },
      timezone: TIMEZONE,
      now: baghdadNow(now()),
      features: {
        liveScores: true,
        minute: true,
        standings: 'when-provider-returns',
        events: 'when-provider-returns',
        lineups: 'when-provider-returns',
        statistics: 'when-provider-returns',
      },
      coverageNote: COVERAGE_NOTE,
    };
  }

  return {
    config,
    fixturesByDate,
    liveFixtures,
    fixtureDetails,
    leagues,
    leagueByKey,
    leagueOverview,
    search,
    teamFixtures,
  };
}
