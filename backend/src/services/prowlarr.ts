import { env } from '../config/env.js';
import type { IndexerInfo, SearchCategory, TorrentResult } from '../types/torrent.js';

const CATEGORY_MAP: Record<SearchCategory, number[]> = {
  all: [],
  movies: [2000],
  tv: [5000],
  music: [3000],
  games: [1000, 4050],
  software: [4000],
  books: [7000],
  xxx: [6000],
};

interface ProwlarrSearchItem {
  guid?: string;
  title?: string;
  indexer?: string;
  size?: number;
  seeders?: number;
  leechers?: number;
  publishDate?: string;
  categories?: Array<{ id: number; name: string }>;
  magnetUrl?: string;
  downloadUrl?: string;
  infoHash?: string;
  infoUrl?: string;
}

interface ProwlarrIndexerItem {
  id: number;
  name: string;
  protocol: string;
  enable: boolean;
  privacy: string;
  capabilities?: {
    categories?: Array<{ id: number; name: string }>;
  };
}

export async function searchProwlarr(
  query: string,
  category: SearchCategory = 'all',
  limit = 50,
): Promise<TorrentResult[]> {
  if (!env.PROWLARR_API_KEY) {
    return [];
  }

  const url = new URL('/api/v1/search', env.PROWLARR_URL);
  url.searchParams.set('query', query);
  url.searchParams.set('type', 'search');
  url.searchParams.set('limit', String(limit));

  const categoryIds = CATEGORY_MAP[category] ?? [];
  for (const catId of categoryIds) {
    url.searchParams.append('categories', String(catId));
  }

  const response = await fetch(url, {
    headers: {
      'X-Api-Key': env.PROWLARR_API_KEY,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12_000),
  });

  if (!response.ok) {
    throw new Error(`Prowlarr retornou HTTP ${response.status}`);
  }

  const items = (await response.json()) as ProwlarrSearchItem[];

  return items.map((item, idx) => {
    const infoHash = item.infoHash ?? null;
    const magnetUrl =
      item.magnetUrl ||
      (infoHash ? `magnet:?xt=urn:btih:${infoHash}&dn=${encodeURIComponent(item.title ?? '')}` : null);

    return {
      id: `prowlarr:${item.guid ?? infoHash ?? idx}`,
      title: item.title ?? 'Sem título',
      source: 'prowlarr',
      indexer: item.indexer ?? 'Prowlarr',
      size: item.size ?? 0,
      seeders: item.seeders ?? 0,
      leechers: item.leechers ?? 0,
      publishDate: item.publishDate ?? null,
      category: item.categories?.[0]?.name ?? 'Outro',
      magnetUrl,
      downloadUrl: item.downloadUrl ?? null,
      infoHash,
      infoUrl: item.infoUrl ?? null,
    };
  });
}

export async function getProwlarrIndexers(): Promise<IndexerInfo[]> {
  if (!env.PROWLARR_API_KEY) {
    return [];
  }

  const url = new URL('/api/v1/indexer', env.PROWLARR_URL);
  const response = await fetch(url, {
    headers: {
      'X-Api-Key': env.PROWLARR_API_KEY,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(8_000),
  });

  if (!response.ok) {
    throw new Error(`Prowlarr retornou HTTP ${response.status}`);
  }

  const items = (await response.json()) as ProwlarrIndexerItem[];

  return items.map((item) => ({
    id: `prowlarr:${item.id}`,
    name: item.name,
    source: 'prowlarr',
    protocol: item.protocol,
    enabled: item.enable,
    privacy: item.privacy,
    categories: (item.capabilities?.categories ?? []).slice(0, 6).map((c) => c.name),
  }));
}
