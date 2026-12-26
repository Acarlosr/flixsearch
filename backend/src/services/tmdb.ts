import { env } from '../config/env.js';

export interface TmdbMediaDetails {
  id: number | string;
  source: 'tmdb' | 'imdb';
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
  imdbUrl: string | null;
  tmdbUrl: string | null;
}

const TMDB_BASE = 'https://api.themoviedb.org/3';
const IMAGE_BASE = 'https://image.tmdb.org/t/p';

function buildTmdbHeaders(): Record<string, string> {
  if (env.TMDB_API_KEY.length > 40) {
    return {
      Authorization: `Bearer ${env.TMDB_API_KEY}`,
      Accept: 'application/json',
    };
  }
  return { Accept: 'application/json' };
}

function withTmdbApiKey(url: URL): URL {
  if (env.TMDB_API_KEY && env.TMDB_API_KEY.length <= 40) {
    url.searchParams.set('api_key', env.TMDB_API_KEY);
  }
  return url;
}

async function fetchFromTmdb(query: string): Promise<TmdbMediaDetails | null> {
  if (!env.TMDB_API_KEY) {
    return null;
  }

  const searchUrl = withTmdbApiKey(new URL(`${TMDB_BASE}/search/multi`));
  searchUrl.searchParams.set('query', query);
  searchUrl.searchParams.set('language', 'pt-BR');
  searchUrl.searchParams.set('include_adult', 'false');

  const searchRes = await fetch(searchUrl, {
    headers: buildTmdbHeaders(),
    signal: AbortSignal.timeout(6_000),
  });

  if (!searchRes.ok) {
    throw new Error(`TMDB retornou HTTP ${searchRes.status}`);
  }

  const searchData = (await searchRes.json()) as {
    results?: Array<{ id: number; media_type: string }>;
  };

  const match = searchData.results?.find(
    (item) => item.media_type === 'movie' || item.media_type === 'tv',
  );
  if (!match) return null;

  const mediaType = match.media_type as 'movie' | 'tv';
  const detailUrl = withTmdbApiKey(new URL(`${TMDB_BASE}/${mediaType}/${match.id}`));
  detailUrl.searchParams.set('language', 'pt-BR');
  detailUrl.searchParams.set('append_to_response', 'credits,external_ids');

  const detailRes = await fetch(detailUrl, {
    headers: buildTmdbHeaders(),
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
  const imdbId = d.imdb_id || d.external_ids?.imdb_id || null;

  return {
    id: d.id,
    source: 'tmdb',
    mediaType,
    title: d.title || d.name || query,
    originalTitle: d.original_title || d.original_name || d.title || d.name || query,
    year,
    rating:
      typeof d.vote_average === 'number' && d.vote_average > 0
        ? Math.round(d.vote_average * 10) / 10
        : null,
    runtimeMinutes: d.runtime || d.episode_run_time?.[0] || null,
    genres: (d.genres ?? []).map((g) => g.name),
    overview: d.overview || '',
    posterUrl: d.poster_path ? `${IMAGE_BASE}/w342${d.poster_path}` : null,
    backdropUrl: d.backdrop_path ? `${IMAGE_BASE}/w780${d.backdrop_path}` : null,
    cast: (d.credits?.cast ?? []).slice(0, 12).map((c) => c.name),
    imdbId,
    imdbUrl: imdbId ? `https://www.imdb.com/title/${imdbId}/` : null,
    tmdbUrl: `https://www.themoviedb.org/${mediaType}/${d.id}`,
  };
}

async function fetchWikipediaSummary(
  title: string,
  year: string | null,
  lang: 'pt' | 'en' = 'pt',
): Promise<string> {
  const searchHint = lang === 'pt' ? `${title} ${year ?? ''} filme` : `${title} ${year ?? ''} film`;
  const searchUrl = new URL(`https://${lang}.wikipedia.org/w/api.php`);
  searchUrl.searchParams.set('action', 'query');
  searchUrl.searchParams.set('list', 'search');
  searchUrl.searchParams.set('srsearch', searchHint.trim());
  searchUrl.searchParams.set('format', 'json');
  searchUrl.searchParams.set('srlimit', '1');

  const searchRes = await fetch(searchUrl, {
    headers: { 'User-Agent': 'FlixSearch/1.0' },
    signal: AbortSignal.timeout(4_500),
  });
  if (!searchRes.ok) return '';

  const searchData = (await searchRes.json()) as {
    query?: { search?: Array<{ title: string }> };
  };
  const pageTitle = searchData.query?.search?.[0]?.title;
  if (!pageTitle) return '';

  const summaryUrl = `https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`;
  const summaryRes = await fetch(summaryUrl, {
    headers: { 'User-Agent': 'FlixSearch/1.0', Accept: 'application/json' },
    signal: AbortSignal.timeout(4_500),
  });
  if (!summaryRes.ok) return '';

  const summaryData = (await summaryRes.json()) as { extract?: string };
  return summaryData.extract?.trim() || '';
}

async function fetchFromImdbPublic(query: string): Promise<TmdbMediaDetails | null> {
  const cleanQuery = query.trim();
  const encoded = encodeURIComponent(cleanQuery);
  const url = `https://v3.sg.media-imdb.com/suggestion/x/${encoded}.json`;

  const res = await fetch(url, {
    headers: {
      Accept: 'application/json',
      'User-Agent': 'FlixSearch/1.0',
    },
    signal: AbortSignal.timeout(6_000),
  });

  if (!res.ok) {
    throw new Error(`IMDb suggestion retornou HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    d?: Array<{
      id: string;
      l: string;
      q?: string;
      qid?: string;
      s?: string;
      y?: number;
      i?: { imageUrl?: string };
    }>;
  };

  const match = (data.d ?? []).find(
    (item) =>
      item.id?.startsWith('tt') &&
      (item.qid === 'movie' ||
        item.qid === 'tvSeries' ||
        item.qid === 'tvMiniSeries' ||
        item.qid === 'tvMovie' ||
        !item.qid),
  );

  if (!match) return null;

  const mediaType: 'movie' | 'tv' =
    match.qid === 'tvSeries' || match.qid === 'tvMiniSeries' ? 'tv' : 'movie';
  const year = match.y ? String(match.y) : null;
  const cast = match.s
    ? match.s
        .split(',')
        .map((c) => c.trim())
        .filter(Boolean)
    : [];

  // Busca resumo em português (com fallback para inglês) sem precisar de API Key
  let overview = await fetchWikipediaSummary(match.l, year, 'pt').catch(() => '');
  if (!overview && cleanQuery.toLowerCase() !== match.l.toLowerCase()) {
    overview = await fetchWikipediaSummary(cleanQuery, year, 'pt').catch(() => '');
  }
  if (!overview) {
    overview = await fetchWikipediaSummary(match.l, year, 'en').catch(() => '');
  }

  return {
    id: match.id,
    source: 'imdb',
    mediaType,
    title: match.l,
    originalTitle: match.l,
    year,
    rating: null,
    runtimeMinutes: null,
    genres: match.q ? [match.q] : [],
    overview,
    posterUrl: match.i?.imageUrl ?? null,
    backdropUrl: null,
    cast,
    imdbId: match.id,
    imdbUrl: `https://www.imdb.com/title/${match.id}/`,
    tmdbUrl: null,
  };
}

export async function searchTmdbMedia(query: string): Promise<TmdbMediaDetails | null> {
  // 1) Tenta TMDB (se chave configurada — traz nota, sinopse oficial pt-BR e gêneros)
  if (env.TMDB_API_KEY) {
    try {
      const tmdb = await fetchFromTmdb(query);
      if (tmdb) return tmdb;
    } catch (err) {
      console.warn('[FlixSearch Media] TMDB falhou, usando fallback IMDb:', err);
    }
  }

  // 2) Fallback automático sem chave via IMDb + Wikipedia PT-BR
  try {
    return await fetchFromImdbPublic(query);
  } catch (err) {
    console.warn('[FlixSearch Media] IMDb fallback falhou:', err);
    return null;
  }
}
