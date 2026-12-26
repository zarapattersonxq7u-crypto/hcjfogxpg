import type {
  ConfigResponse,
  FixtureDetailsResponse,
  FixtureListResponse,
  LeagueOverviewResponse,
  LeagueResponse,
  LeaguesResponse,
  SearchResponse,
  TeamFixturesResponse,
} from '../types';

export class ApiRequestError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = 'ApiRequestError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, { headers: { accept: 'application/json' } });
  } catch {
    throw new ApiRequestError(
      'NETWORK_ERROR',
      'تعذّر الاتصال بالإنترنت أو بالخادم. تحقق من الاتصال ثم أعد المحاولة.',
      0,
    );
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = (payload as { error?: { code?: string; message?: string } } | null)?.error;
    throw new ApiRequestError(
      error?.code || `HTTP_${response.status}`,
      error?.message || 'تعذّر تحميل البيانات من الخادم. حاول مرة أخرى.',
      response.status,
    );
  }

  if (payload === null) {
    throw new ApiRequestError('BAD_RESPONSE', 'أعاد الخادم استجابة غير صالحة. حاول مرة أخرى.', response.status);
  }

  return payload as T;
}

export const api = {
  config: () => request<ConfigResponse>('/api/config'),
  fixtures: (date?: string, leagueId?: string | null) => {
    const params = new URLSearchParams();
    if (date) params.set('date', date);
    if (leagueId) params.set('leagueId', leagueId);
    const query = params.toString();
    return request<FixtureListResponse>(`/api/fixtures${query ? `?${query}` : ''}`);
  },
  live: () => request<FixtureListResponse>('/api/live'),
  fixture: (id: string) => request<FixtureDetailsResponse>(`/api/fixture/${encodeURIComponent(id)}`),
  leagues: () => request<LeaguesResponse>('/api/leagues'),
  league: (key: string) => request<LeagueResponse>(`/api/leagues/${encodeURIComponent(key)}`),
  leagueOverview: (key: string) =>
    request<LeagueOverviewResponse>(`/api/leagues/${encodeURIComponent(key)}/overview`),
  search: (query: string) => request<SearchResponse>(`/api/search?q=${encodeURIComponent(query)}`),
  teamFixtures: (teamId: string) =>
    request<TeamFixturesResponse>(`/api/team-fixtures?id=${encodeURIComponent(teamId)}`),
};
