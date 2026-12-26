import { BRANDING } from '../config/branding';
import type {
  ClassifyResponse,
  IndexersResponse,
  SearchCategory,
  SearchResponse,
  SubtitleSearchResponse,
  TmdbMediaDetails,
  TorrentResult,
} from '../types';

const baseUrl = BRANDING.apiUrl.replace(/\/$/, '');

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers,
  });

  if (!response.ok) {
    const errBody = await response.json().catch(() => ({}));
    const message =
      (errBody as { message?: string; error?: string }).message ||
      (errBody as { error?: string }).error ||
      `Erro HTTP ${response.status}`;
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function searchTorrents(
  query: string,
  category: SearchCategory,
  token?: string | null,
): Promise<SearchResponse> {
  const params = new URLSearchParams({ q: query, category });
  return apiFetch<SearchResponse>(`/api/search?${params.toString()}`, {}, token);
}

export function fetchIndexers(token?: string | null): Promise<IndexersResponse> {
  return apiFetch<IndexersResponse>('/api/indexers', {}, token);
}

export function classifyResults(
  items: TorrentResult[],
  token?: string | null,
): Promise<ClassifyResponse> {
  const payload = {
    items: items.slice(0, 25).map((item) => ({
      id: item.id,
      title: item.title,
      size: item.size,
      seeders: item.seeders,
    })),
  };

  return apiFetch<ClassifyResponse>(
    '/api/ai/classify',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
    token,
  );
}

export async function fetchTmdbMedia(
  query: string,
  token?: string | null,
): Promise<TmdbMediaDetails | null> {
  const params = new URLSearchParams({ q: query });
  const res = await apiFetch<{ media: TmdbMediaDetails | null }>(
    `/api/tmdb?${params.toString()}`,
    {},
    token,
  );
  return res.media;
}

export function searchSubtitles(
  query: string,
  imdbId?: string | null,
  lang = 'pt-br',
  token?: string | null,
): Promise<SubtitleSearchResponse> {
  const params = new URLSearchParams({ q: query, lang });
  if (imdbId) params.set('imdbId', imdbId);
  return apiFetch<SubtitleSearchResponse>(`/api/subtitles?${params.toString()}`, {}, token);
}

export function requestSubtitleDownload(
  fileId: number,
  token?: string | null,
): Promise<{ link: string; fileName: string; remaining: number | null }> {
  return apiFetch<{ link: string; fileName: string; remaining: number | null }>(
    '/api/subtitles/download',
    {
      method: 'POST',
      body: JSON.stringify({ fileId }),
    },
    token,
  );
}
