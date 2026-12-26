import { env } from '../config/env.js';

export interface SubtitleItem {
  id: string;
  fileId: number | null;
  fileName: string;
  language: string;
  release: string;
  downloadCount: number;
  hearingImpaired: boolean;
  fps: number | null;
  url: string | null;
}

export interface SubtitleSearchResult {
  configured: boolean;
  query: string;
  language: string;
  items: SubtitleItem[];
  externalLinks: Array<{ label: string; url: string }>;
}

const OS_BASE = 'https://api.opensubtitles.com/api/v1';

function buildExternalLinks(query: string, imdbId?: string | null) {
  const encoded = encodeURIComponent(query);
  const links = [
    {
      label: 'OpenSubtitles (PT-BR)',
      url: imdbId
        ? `https://www.opensubtitles.org/pt/search/sublanguageid-pob/imdbid-${imdbId.replace(/^tt/, '')}`
        : `https://www.opensubtitles.org/pt/search2/sublanguageid-pob/moviename-${encoded}`,
    },
    {
      label: 'SubDL (PT-BR)',
      url: `https://subdl.com/search/${encoded}`,
    },
  ];
  return links;
}

export async function searchSubtitles(params: {
  query: string;
  imdbId?: string;
  language?: string;
}): Promise<SubtitleSearchResult> {
  const language = params.language || 'pt-br';
  const externalLinks = buildExternalLinks(params.query, params.imdbId);

  if (!env.OPENSUBTITLES_API_KEY) {
    return {
      configured: false,
      query: params.query,
      language,
      items: [],
      externalLinks,
    };
  }

  const url = new URL(`${OS_BASE}/subtitles`);
  url.searchParams.set('languages', language);
  url.searchParams.set('order_by', 'download_count');
  url.searchParams.set('order_direction', 'desc');
  if (params.imdbId) {
    url.searchParams.set('imdb_id', params.imdbId.replace(/^tt/, ''));
  } else {
    url.searchParams.set('query', params.query);
  }

  const response = await fetch(url, {
    headers: {
      'Api-Key': env.OPENSUBTITLES_API_KEY,
      'User-Agent': 'FlixSearch v1.0',
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`OpenSubtitles retornou HTTP ${response.status}`);
  }

  const data = (await response.json()) as {
    data?: Array<{
      id: string;
      attributes?: {
        language?: string;
        release?: string;
        download_count?: number;
        hearing_impaired?: boolean;
        fps?: number;
        url?: string;
        files?: Array<{ file_id: number; file_name: string }>;
      };
    }>;
  };

  const items: SubtitleItem[] = (data.data ?? []).slice(0, 15).map((entry) => {
    const attrs = entry.attributes ?? {};
    const firstFile = attrs.files?.[0];
    return {
      id: String(entry.id),
      fileId: firstFile?.file_id ?? null,
      fileName: firstFile?.file_name || attrs.release || 'legenda.srt',
      language: attrs.language || language,
      release: attrs.release || '',
      downloadCount: attrs.download_count ?? 0,
      hearingImpaired: Boolean(attrs.hearing_impaired),
      fps: attrs.fps ?? null,
      url: attrs.url ?? null,
    };
  });

  return {
    configured: true,
    query: params.query,
    language,
    items,
    externalLinks,
  };
}

export async function requestSubtitleDownload(fileId: number): Promise<{
  link: string;
  fileName: string;
  remaining: number | null;
}> {
  if (!env.OPENSUBTITLES_API_KEY) {
    throw new Error('OPENSUBTITLES_API_KEY não configurada no .env');
  }

  const response = await fetch(`${OS_BASE}/download`, {
    method: 'POST',
    headers: {
      'Api-Key': env.OPENSUBTITLES_API_KEY,
      'User-Agent': 'FlixSearch v1.0',
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({ file_id: fileId }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OpenSubtitles download HTTP ${response.status}: ${text.slice(0, 160)}`);
  }

  const data = (await response.json()) as {
    link: string;
    file_name?: string;
    remaining?: number;
  };

  return {
    link: data.link,
    fileName: data.file_name || 'legenda.srt',
    remaining: typeof data.remaining === 'number' ? data.remaining : null,
  };
}
