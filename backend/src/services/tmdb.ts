import { env } from '../config/env.js';

export interface TmdbMediaDetails {
  id: number;
  mediaType: 'movie' | 'tv';
  title: string;
  originalTitle: string;
  year: string | null;
  rating: number | null;
  runtimeMinutes: number | null;
  genres: string[];
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  cast: string[];
  imdbId: string | null;
  tmdbUrl: string;
}

const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

function buildHeaders(): Record<string, string> {
  // Aceita tanto Bearer Read Access Token quanto API Key v3
  if (env.TMDB_API_KEY.length > 40) {
    return {
      Authorization: `Bearer ${env.TMDB_API_KEY}`,
      Accept: 'application/json',
    };
  }
  return { Accept: 'application/json' };
}

function withApiKey(url: URL): URL {
  if (env.TMDB_API_KEY && env.TMDB_API_KEY.length <= 40) {
    url.searchParams.set('api_key', env.TMDB_API_KEY);
  }
  return url;
}

export async function searchTmdbMedia(query: string): Promise<TmdbMediaDetails | null> {
  if (!env.TMDB_API_KEY) {
    return null;
  }

  const searchUrl = withApiKey(new URL(`${TMDB_BASE}/search/multi`));
  searchUrl.searchParams.set('query', query);
  searchUrl.searchParams.set('language', 'pt-BR');
  searchUrl.searchParams.set('include_adult', 'false');

  const searchRes = await fetch(searchUrl, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(6_000),
  });

  if (!searchRes.ok) {
    throw new Error(`TMDB retornou HTTP ${searchRes.status}`);
  }

  const searchData = (await searchRes.json()) as {
    results?: Array<{
      id: number;
      media_type: string;
      title?: string;
      name?: string;
    }>;
  };

  const match = searchData.results?.find(
    (item) => item.media_type === 'movie' || item.media_type === 'tv',
  );
  if (!match) {
    return null;
  }

  const mediaType = match.media_type as 'movie' | 'tv';
  const detailUrl = withApiKey(new URL(`${TMDB_BASE}/${mediaType}/${match.id}`));
  detailUrl.searchParams.set('language', 'pt-BR');
  detailUrl.searchParams.set('append_to_response', 'credits,external_ids');

  const detailRes = await fetch(detailUrl, {
    headers: buildHeaders(),
    signal: AbortSignal.timeout(6_000),
  });

  if (!detailRes.ok) {
    throw new Error(`TMDB details retornou HTTP ${detailRes.status}`);
  }

  const d = (await detailRes.json()) as {
    id: number;
    title?: string;
    name?: string;
    original_title?: string;
    original_name?: string;
    release_date?: string;
    first_air_date?: string;
    vote_average?: number;
    runtime?: number;
    episode_run_time?: number[];
    genres?: Array<{ name: string }>;
    overview?: string;
    poster_path?: string | null;
    backdrop_path?: string | null;
    credits?: { cast?: Array<{ name: string }> };
    external_ids?: { imdb_id?: string | null };
    imdb_id?: string | null;
  };

  const dateStr = d.release_date || d.first_air_date || '';
  const year = dateStr ? dateStr.slice(0, 4) : null;

  return {
    id: d.id,
    mediaType,
    title: d.title || d.name || query,
    originalTitle: d.original_title || d.original_name || d.title || d.name || query,
    year,
    rating: typeof d.vote_average === 'number' && d.vote_average > 0
      ? Math.round(d.vote_average * 10) / 10
      : null,
    runtimeMinutes: d.runtime || d.episode_run_time?.[0] || null,
    genres: (d.genres ?? []).map((g) => g.name),
    overview: d.overview || '',
    posterUrl: d.poster_path ? `${IMAGE_BASE}/w342${d.poster_path}` : null,
    backdropUrl: d.backdrop_path ? `${IMAGE_BASE}/w780${d.backdrop_path}` : null,
    cast: (d.credits?.cast ?? []).slice(0, 12).map((c) => c.name),
    imdbId: d.imdb_id || d.external_ids?.imdb_id || null,
    tmdbUrl: `https://www.themoviedb.org/${mediaType}/${d.id}`,
  };
}
