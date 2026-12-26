export type MatchState =
  | 'scheduled'
  | 'live'
  | 'halftime'
  | 'finished'
  | 'postponed'
  | 'cancelled'
  | 'unknown';

export interface FixtureTeam {
  id: string | null;
  name: string;
  badge: string | null;
  score: number | null;
}

export interface Fixture {
  id: string;
  provider: string;
  sport: string | null;
  league: {
    id: string | null;
    name: string | null;
    badge: string | null;
    country: string | null;
    season: string | null;
    round: string | null;
  };
  home: FixtureTeam;
  away: FixtureTeam;
  hasScore: boolean;
  status: {
    state: MatchState;
    labelAr: string;
    periodLabel: string | null;
    raw: string | null;
  };
  minute: number | null;
  minuteLabel: string | null;
  kickoffUtc: string | null;
  kickoffBaghdad: { date: string; time: string } | null;
  kickoffTimezone: string;
  venueLocalDate: string | null;
  venue: string | null;
  city: string | null;
  spectators: number | null;
  providerUpdatedAt?: string | null;
  liveScoreId?: string | null;
}

export interface ApiMeta {
  provider: { id: string; name: string };
  timezone: string;
  fetchedAt: string;
  coverageNote?: string;
  cached?: boolean;
  stale?: boolean;
}

export interface FixtureListResponse {
  date?: string;
  timezone: string;
  isToday?: boolean;
  fixtures: Fixture[];
  meta: ApiMeta;
}

export interface FixtureEvent {
  id: string;
  type: 'goal' | 'own-goal' | 'penalty-missed' | 'yellow-card' | 'red-card' | 'substitution' | 'var' | 'note' | string;
  teamSide: 'home' | 'away' | null;
  teamName?: string | null;
  player: string | null;
  detail: string;
  minute: number | null;
  minuteLabel: string | null;
  period?: string | null;
}

export interface LineupPlayer {
  name: string;
  number: number | null;
  position: string | null;
  positionLabel: string | null;
  isStarter: boolean;
}

export interface Lineups {
  homeFormation: string | null;
  awayFormation: string | null;
  home: LineupPlayer[];
  away: LineupPlayer[];
}

export interface StatRow {
  label: string;
  labelAr: string;
  home: number | null;
  away: number | null;
}

export interface FixtureDetailsResponse {
  fixture: Fixture;
  events: FixtureEvent[];
  eventsAvailable: boolean;
  lineups: Lineups | null;
  lineupsAvailable: boolean;
  statistics: StatRow[] | null;
  statisticsAvailable: boolean;
  availability: { events: string; lineups: string; statistics: string };
  meta: ApiMeta;
}

export interface League {
  key: string;
  nameAr: string;
  countryAr: string;
  group: string | null;
  kind: string;
  providerId: string | null;
  nameEn: string | null;
  badge: string | null;
  season: string | null;
  available: boolean;
  hidden?: boolean;
}

export interface StandingRow {
  rank: number;
  teamId: string | null;
  team: string;
  badge: string | null;
  played: number | null;
  win: number | null;
  draw: number | null;
  loss: number | null;
  goalsFor: number | null;
  goalsAgainst: number | null;
  goalDifference: number | null;
  points: number | null;
  form: string | null;
}

export interface StandingsGroup {
  name: string | null;
  rows: StandingRow[];
}

export interface Standings {
  available: boolean;
  season: string | null;
  groups: StandingsGroup[];
  note?: string | null;
}

export interface LeagueSections {
  live: Fixture[];
  today: Fixture[];
  tomorrow: Fixture[];
  upcoming: Fixture[];
  finished: Fixture[];
  postponed: Fixture[];
}

export interface LeagueOverviewResponse {
  league: League;
  available: boolean;
  todayKey: string;
  tomorrowKey: string;
  timezone: string;
  season: string | null;
  sections: LeagueSections;
  total: number;
  standings: Standings;
  meta: ApiMeta;
}

export interface LeaguesResponse {
  timezone: string;
  leagues: League[];
  meta: ApiMeta;
}

export interface LeagueResponse {
  league: League;
  meta: ApiMeta;
}

export interface SearchTeam {
  id: string;
  name: string;
  badge: string | null;
  league: string | null;
  country: string | null;
}

export interface SearchResponse {
  query: string;
  teams: SearchTeam[];
  leagues: League[];
  matches?: Fixture[];
  meta: ApiMeta;
}

export interface TeamFixturesResponse {
  teamId: string;
  timezone: string;
  fixtures: Fixture[];
  meta: ApiMeta;
}

export interface ConfigResponse {
  provider: {
    id: string;
    name: string;
    docsUrl: string;
    configured: boolean;
    keySource: string;
    mode: string;
  };
  timezone: string;
  now: { utc: string; date: string; time: string };
  features: Record<string, string | boolean>;
  coverageNote: string;
}
