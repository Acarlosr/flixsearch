import { env } from '../config/env.js';
import type { IndexerInfo, SearchCategory, TorrentResult } from '../types/torrent.js';

const BITMAGNET_CONTENT_TYPE: Partial<Record<SearchCategory, string>> = {
  movies: 'movie',
  tv: 'tv_show',
  music: 'music',
  games: 'game',
  software: 'software',
  books: 'ebook',
  xxx: 'xxx',
};

const SEARCH_QUERY = `
  query TorrentContentSearch($queryString: String, $limit: Int, $contentTypes: [ContentType!]) {
    torrentContent {
      search(
        input: {
          queryString: $queryString
          limit: $limit
          orderBy: [{ field: Seeders, descending: true }]
        }
        facets: {
          contentType: { filter: $contentTypes }
        }
      ) {
        items {
          infoHash
          title
          contentType
          publishedAt
          seeders
          leechers
          torrent {
            name
            size
            magnetUri
          }
        }
      }
    }
  }
`;

interface BitmagnetResponse {
  data?: {
    torrentContent?: {
      search?: {
        items?: Array<{
          infoHash: string;
          title?: string;
          contentType?: string;
          publishedAt?: string;
          seeders?: number;
          leechers?: number;
          torrent?: {
            name?: string;
            size?: number;
            magnetUri?: string;
          };
        }>;
      };
    };
  };
}

export async function searchBitmagnet(
  query: string,
  category: SearchCategory = 'all',
  limit = 30,
): Promise<TorrentResult[]> {
  const url = new URL('/graphql', env.BITMAGNET_URL);
  const contentType = BITMAGNET_CONTENT_TYPE[category];

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      query: SEARCH_QUERY,
      variables: {
        queryString: query,
        limit,
        contentTypes: contentType ? [contentType] : undefined,
      },
    }),
    signal: AbortSignal.timeout(10_000),
  });

  if (!response.ok) {
    throw new Error(`bitmagnet retornou HTTP ${response.status}`);
  }

  const payload = (await response.json()) as BitmagnetResponse;
  const items = payload.data?.torrentContent?.search?.items ?? [];

  return items.map((item) => {
    const title = item.torrent?.name || item.title || 'Sem título';
    return {
      id: `bitmagnet:${item.infoHash}`,
      title,
      source: 'bitmagnet',
      indexer: 'bitmagnet DHT',
      size: item.torrent?.size ?? 0,
      seeders: item.seeders ?? 0,
      leechers: item.leechers ?? 0,
      publishDate: item.publishedAt ?? null,
      category: item.contentType ?? 'Outro',
      magnetUrl:
        item.torrent?.magnetUri ||
        `magnet:?xt=urn:btih:${item.infoHash}&dn=${encodeURIComponent(title)}`,
      downloadUrl: null,
      infoHash: item.infoHash,
      infoUrl: null,
    };
  });
}

export async function getBitmagnetStatus(): Promise<IndexerInfo> {
  try {
    const response = await fetch(new URL('/status', env.BITMAGNET_URL), {
      signal: AbortSignal.timeout(4_000),
    });
    return {
      id: 'bitmagnet:dht',
      name: 'bitmagnet DHT Crawler',
      source: 'bitmagnet',
      protocol: 'torrent',
      enabled: response.ok,
      privacy: 'public',
      categories: ['Movies', 'TV', 'Music', 'Games', 'Software', 'Books'],
    };
  } catch {
    return {
      id: 'bitmagnet:dht',
      name: 'bitmagnet DHT Crawler',
      source: 'bitmagnet',
      protocol: 'torrent',
      enabled: false,
      privacy: 'public',
      categories: ['Movies', 'TV', 'Music', 'Games', 'Software', 'Books'],
    };
  }
}
