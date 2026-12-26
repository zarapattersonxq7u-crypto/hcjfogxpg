import { useCallback, useSyncExternalStore } from 'react';

const STORAGE_KEY = 'tvsports:favorites:v1';

export interface FavoriteTeam {
  id: string;
  name: string;
  badge: string | null;
  league: string | null;
  country: string | null;
}

export interface FavoriteLeague {
  key: string;
  nameAr: string;
  badge: string | null;
}

export interface FavoritesSnapshot {
  teams: FavoriteTeam[];
  leagues: FavoriteLeague[];
}

const EMPTY: FavoritesSnapshot = { teams: [], leagues: [] };

function sanitizeTeam(value: unknown): FavoriteTeam | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || typeof item.name !== 'string' || !item.id || !item.name) return null;
  return {
    id: item.id,
    name: item.name,
    badge: typeof item.badge === 'string' ? item.badge : null,
    league: typeof item.league === 'string' ? item.league : null,
    country: typeof item.country === 'string' ? item.country : null,
  };
}

function sanitizeLeague(value: unknown): FavoriteLeague | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Record<string, unknown>;
  if (typeof item.key !== 'string' || typeof item.nameAr !== 'string' || !item.key) return null;
  return {
    key: item.key,
    nameAr: item.nameAr,
    badge: typeof item.badge === 'string' ? item.badge : null,
  };
}

function read(): FavoritesSnapshot {
  if (typeof window === 'undefined') return EMPTY;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as { teams?: unknown[]; leagues?: unknown[] };
    return {
      teams: Array.isArray(parsed.teams)
        ? parsed.teams.map(sanitizeTeam).filter((item): item is FavoriteTeam => item !== null)
        : [],
      leagues: Array.isArray(parsed.leagues)
        ? parsed.leagues.map(sanitizeLeague).filter((item): item is FavoriteLeague => item !== null)
        : [],
    };
  } catch {
    return EMPTY;
  }
}

let snapshot: FavoritesSnapshot = read();
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function persist(next: FavoritesSnapshot) {
  snapshot = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode / quota); state stays in memory.
  }
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot() {
  return snapshot;
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === STORAGE_KEY) {
      snapshot = read();
      emit();
    }
  });
}

export function toggleFavoriteTeam(team: FavoriteTeam) {
  const exists = snapshot.teams.some((item) => item.id === team.id);
  persist({
    ...snapshot,
    teams: exists ? snapshot.teams.filter((item) => item.id !== team.id) : [...snapshot.teams, team],
  });
}

export function toggleFavoriteLeague(league: FavoriteLeague) {
  const exists = snapshot.leagues.some((item) => item.key === league.key);
  persist({
    ...snapshot,
    leagues: exists
      ? snapshot.leagues.filter((item) => item.key !== league.key)
      : [...snapshot.leagues, league],
  });
}

export function useFavorites() {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => EMPTY);

  const isTeamFavorite = useCallback(
    (id: string | null | undefined) => Boolean(id) && state.teams.some((team) => team.id === id),
    [state.teams],
  );

  const isLeagueFavorite = useCallback(
    (key: string | null | undefined) => Boolean(key) && state.leagues.some((league) => league.key === key),
    [state.leagues],
  );

  return {
    teams: state.teams,
    leagues: state.leagues,
    isTeamFavorite,
    isLeagueFavorite,
    toggleTeam: toggleFavoriteTeam,
    toggleLeague: toggleFavoriteLeague,
  };
}
