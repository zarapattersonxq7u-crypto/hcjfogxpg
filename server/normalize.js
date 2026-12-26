import { baghdadDateKey, baghdadTime, TIMEZONE } from './baghdad.js';

/**
 * Status mapping for TheSportsDB strStatus values.
 * Every fixture keeps the raw provider value so the UI never invents a state.
 */
const SCHEDULED = new Set(['NS', 'NOT STARTED', 'NOTSTARTED', 'TBD', 'SCHEDULED', 'TIME TO BE DEFINED']);
const FINISHED = new Set(['FT', 'AET', 'FT_PEN', 'FINISHED', 'MATCH FINISHED', 'AFTER EXTRA TIME', 'AFTER PENALTIES', 'AP']);
const POSTPONED = new Set(['PST', 'POSTP', 'POSTPONED']);
const CANCELLED = new Set(['CANC', 'CANCELLED', 'ABD', 'ABANDONED', 'AWD', 'AWARDED', 'WO', 'WALKOVER', 'DELAYED']);

const PERIOD_LABELS = {
  '1H': 'الشوط الأول',
  '2H': 'الشوط الثاني',
  ET: 'الوقت الإضافي',
  BT: 'استراحة الوقت الإضافي',
  PEN: 'ركلات الترجيح',
  LIVE: 'مباشر',
  '1ST HALF': 'الشوط الأول',
  '2ND HALF': 'الشوط الثاني',
  'EXTRA TIME': 'الوقت الإضافي',
  PENALTIES: 'ركلات الترجيح',
};

export function mapStatus(rawStatus) {
  const raw = rawStatus === null || rawStatus === undefined ? null : String(rawStatus).trim();
  const key = (raw || '').toUpperCase();
  if (!key) {
    return { state: 'unknown', labelAr: 'غير معروف', periodLabel: null, raw };
  }
  if (key === 'HT' || key === 'HALF TIME' || key === 'HALFTIME' || key === 'توقف') {
    return { state: 'halftime', labelAr: 'استراحة', periodLabel: 'بين الشوطين', raw };
  }
  if (SCHEDULED.has(key)) {
    return { state: 'scheduled', labelAr: 'لم تبدأ', periodLabel: null, raw };
  }
  if (FINISHED.has(key)) {
    return { state: 'finished', labelAr: 'انتهت', periodLabel: null, raw };
  }
  if (POSTPONED.has(key)) {
    return { state: 'postponed', labelAr: 'تأجلت', periodLabel: null, raw };
  }
  if (CANCELLED.has(key)) {
    return { state: 'cancelled', labelAr: 'ملغاة', periodLabel: null, raw };
  }
  if (PERIOD_LABELS[key] || /^(1H|2H|ET|PEN|BT)\b/.test(key) || key.includes('LIVE') || key.includes('INPLAY')) {
    return {
      state: 'live',
      labelAr: 'مباشر',
      periodLabel: PERIOD_LABELS[key] || (key.startsWith('1H') ? 'الشوط الأول' : key.startsWith('2H') ? 'الشوط الثاني' : 'مباشر'),
      raw,
    };
  }
  return { state: 'unknown', labelAr: 'غير معروف', periodLabel: null, raw };
}

/** Minute / progress exactly as provided by the provider. */
export function parseProgress(progress) {
  if (progress === null || progress === undefined) return { minute: null, minuteLabel: null };
  const text = String(progress).trim();
  if (!text) return { minute: null, minuteLabel: null };
  const match = /^(\d{1,3})(?:\s*\+\s*(\d{1,3}))?$/.exec(text);
  if (!match) return { minute: null, minuteLabel: text };
  return {
    minute: Number(match[1]),
    minuteLabel: match[2] ? `${match[1]}+${match[2]}` : String(Number(match[1])),
  };
}

export function toScore(value) {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const parsed = Number(trimmed);
    return Number.isFinite(parsed) ? parsed : null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

/**
 * Provider timestamps are UTC without a zone suffix ("2026-12-26T15:00:00").
 * We return a real UTC ISO instant; Baghdad display time is derived with Intl.
 */
export function toUtcIso(timestamp) {
  if (!timestamp) return null;
  let text = String(timestamp).trim().replace(' ', 'T');
  if (!text) return null;
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(text)) text += ':00';
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(text)) text += 'Z';
  const date = new Date(text);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function kickoffFields(kickoffUtc) {
  return {
    kickoffUtc,
    kickoffBaghdad: kickoffUtc ? { date: baghdadDateKey(kickoffUtc), time: baghdadTime(kickoffUtc) } : null,
    kickoffTimezone: TIMEZONE,
  };
}

function liveMinute(status, progressRaw) {
  if (status.state === 'halftime') return { minute: 45, minuteLabel: '45' };
  if (status.state !== 'live') return { minute: null, minuteLabel: null };
  return parseProgress(progressRaw);
}

function text(value) {
  if (value === null || value === undefined) return null;
  const trimmed = String(value).trim();
  return trimmed.length ? trimmed : null;
}

/** Normalizes an eventsday / lookupevent / eventslast row. */
export function fixtureFromEvent(event) {
  if (!event || !event.idEvent) return null;
  const status = mapStatus(event.strStatus);
  const kickoffUtc = toUtcIso(event.strTimestamp);
  const postponed = String(event.strPostponed || '').toLowerCase() === 'yes';
  const effectiveStatus = postponed && status.state === 'scheduled' ? mapStatus('PST') : status;
  const progress = liveMinute(effectiveStatus, event.strProgress);
  const homeScore = toScore(event.intHomeScore);
  const awayScore = toScore(event.intAwayScore);

  return {
    id: String(event.idEvent),
    provider: 'thesportsdb',
    sport: text(event.strSport),
    league: {
      id: text(event.idLeague),
      name: text(event.strLeague),
      badge: text(event.strLeagueBadge),
      country: text(event.strCountry),
      season: text(event.strSeason),
      round: text(event.intRound),
    },
    home: {
      id: text(event.idHomeTeam),
      name: text(event.strHomeTeam) || 'صاحب الأرض',
      badge: text(event.strHomeTeamBadge),
      score: homeScore,
    },
    away: {
      id: text(event.idAwayTeam),
      name: text(event.strAwayTeam) || 'الفريق الضيف',
      badge: text(event.strAwayTeamBadge),
      score: awayScore,
    },
    hasScore: homeScore !== null && awayScore !== null,
    status: effectiveStatus,
    minute: progress.minute,
    minuteLabel: progress.minuteLabel,
    ...kickoffFields(kickoffUtc),
    // Provider "dateEvent" is the venue-local calendar date; only used as a
    // fallback label when no UTC timestamp exists.
    venueLocalDate: text(event.dateEvent),
    venue: text(event.strVenue),
    city: text(event.strCity),
    spectators: toScore(event.intSpectators),
  };
}

/** Normalizes a livescore.php row (includes strProgress and updated). */
export function fixtureFromLivescore(row) {
  if (!row || !row.idEvent) return null;
  if (text(row.strSport) && text(row.strSport).toLowerCase() !== 'soccer') return null;
  const base = fixtureFromEvent({
    ...row,
    strLeagueBadge: row.strLeagueBadge ?? null,
    strVenue: row.strVenue ?? null,
    strCountry: row.strCountry ?? null,
    strSeason: row.strSeason ?? null,
  });
  if (!base) return null;
  return {
    ...base,
    providerUpdatedAt: text(row.updated),
    liveScoreId: text(row.idLiveScore),
  };
}

export function isLiveState(state) {
  return state === 'live' || state === 'halftime';
}

export function sortFixtures(a, b) {
  const left = a.kickoffUtc || `${a.venueLocalDate || ''}T00:00:00.000Z`;
  const right = b.kickoffUtc || `${b.venueLocalDate || ''}T00:00:00.000Z`;
  if (left < right) return -1;
  if (left > right) return 1;
  const idLeft = Number(a.id);
  const idRight = Number(b.id);
  if (Number.isFinite(idLeft) && Number.isFinite(idRight)) return idLeft - idRight;
  return String(a.id).localeCompare(String(b.id));
}

const GOAL_DETAIL_PATTERN = /^(.*?)\s*(\d{1,3})(?:\s*\+\s*(\d{1,3}))?\s*'?\s*$/;

function parseGoalSide(details, side) {
  if (!details) return [];
  return String(details)
    .split(/[;|]/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk, index) => {
      const match = GOAL_DETAIL_PATTERN.exec(chunk);
      const player = match ? match[1].trim() : chunk;
      const minute = match ? Number(match[2]) : null;
      const extra = match && match[3] ? Number(match[3]) : null;
      return {
        id: `${side}-goal-${index}`,
        type: 'goal',
        teamSide: side,
        player: player || null,
        detail: 'هدف',
        minute,
        minuteLabel: minute === null ? null : extra ? `${minute}+${extra}` : String(minute),
        period: null,
      };
    });
}

function classifyTimelineType(detail, card) {
  const value = `${detail || ''} ${card || ''}`.toLowerCase();
  if (value.includes('own goal')) return { type: 'goal', labelAr: 'هدف عكسي' };
  if (value.includes('penalty') && value.includes('miss')) return { type: 'penalty-missed', labelAr: 'ركلة جزاء مهدرة' };
  if (value.includes('goal')) return { type: 'goal', labelAr: 'هدف' };
  if (value.includes('red')) return { type: 'red-card', labelAr: 'بطاقة حمراء' };
  if (value.includes('yellow')) return { type: 'yellow-card', labelAr: 'بطاقة صفراء' };
  if (value.includes('subst')) return { type: 'substitution', labelAr: 'تبديل' };
  if (value.includes('var')) return { type: 'var', labelAr: 'مراجعة VAR' };
  return { type: 'note', labelAr: text(detail) || 'حدث' };
}

/** Normalizes lookuptimeline.php rows (paid plans); returns [] when absent. */
export function normalizeTimeline(raw) {
  const rows = Array.isArray(raw) ? raw : Array.isArray(raw?.timeline) ? raw.timeline : [];
  const homeName = rows.find((row) => row.strHomeTeam)?.strHomeTeam || null;
  const events = rows.map((row, index) => {
    if (!row || typeof row !== 'object') return null;
    const detail = row.strTimelineDetail ?? row.strTimelineDetailAlternate ?? row.strEvent ?? null;
    const { type, labelAr } = classifyTimelineType(detail, row.strCard);
    const progress = parseProgress(row.strTimeline ?? row.intTime ?? row.strMinute ?? null);
    const teamName = text(row.strTeam) || text(row.strHomeTeam) && text(row.strHomeTeam) === text(row.strHomeTeam) ? text(row.strTeam) : text(row.strTeam);
    let teamSide = null;
    if (teamName && homeName) teamSide = teamName === homeName ? 'home' : 'away';
    else if (row.strTeam === row.strHomeTeam) teamSide = 'home';
    return {
      id: text(row.idTimeline) || `timeline-${index}`,
      type,
      teamSide,
      teamName: teamName || null,
      player: text(row.strPlayer ?? row.strTimelinePlayer ?? row.strPlayerName),
      detail: labelAr,
      minute: progress.minute,
      minuteLabel: progress.minuteLabel,
      period: text(row.strPeriod),
    };
  });
  return events.filter(Boolean);
}

/** Parses strHomeGoalDetails / strAwayGoalDetails into goal events. */
export function parseGoalDetails(event) {
  const home = parseGoalSide(event?.strHomeGoalDetails, 'home');
  const away = parseGoalSide(event?.strAwayGoalDetails, 'away');
  return [...home, ...away].sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999));
}

function normalizePlayerRows(rows) {
  if (!Array.isArray(rows)) return [];
  return rows
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const name = text(row.strPlayer ?? row.strPlayerName ?? row.name);
      if (!name) return null;
      return {
        name,
        number: toScore(row.strNumber ?? row.intSquadNo ?? row.intNumber),
        position: text(row.strPos ?? row.strPosition ?? row.strPosShort),
        positionLabel: text(row.strPosition ?? row.strPos),
        isStarter: row.strSubstitute === 'yes' || row.strSubstitute === true ? false : true,
      };
    })
    .filter(Boolean);
}

/** Normalizes lookuplineup.php (paid plans); returns null when absent. */
export function normalizeLineups(raw) {
  const entry = Array.isArray(raw) ? raw[0] : raw;
  if (!entry || typeof entry !== 'object') return null;
  const home = normalizePlayerRows(entry.home);
  const away = normalizePlayerRows(entry.away);
  if (!home.length && !away.length) return null;
  return {
    homeFormation: text(entry.strHomeFormation),
    awayFormation: text(entry.strAwayFormation),
    home,
    away,
  };
}

/** Normalizes lookupeventstats.php (paid plans); returns null when absent. */
export function normalizeStatistics(raw) {
  const rows = Array.isArray(raw) ? raw : [];
  const stats = rows
    .map((row) => {
      if (!row || typeof row !== 'object') return null;
      const label = text(row.strStat ?? row.strStatName ?? row.strName);
      if (!label) return null;
      return {
        label,
        labelAr: text(row.strStatAr) || label,
        home: toScore(row.intHome ?? row.strHome ?? row.home),
        away: toScore(row.intAway ?? row.strAway ?? row.away),
      };
    })
    .filter(Boolean);
  return stats.length ? stats : null;
}
