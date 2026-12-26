import type { IndexerInfo, SearchCategory, TorrentResult } from '../types/torrent.js';

type PublicProviderId = 'knaben' | 'torrentscsv' | 'yts' | 'apibay';

interface CircuitState {
  failures: number;
  cooldownUntil: number;
  lastError: string | null;
}

const circuits: Record<PublicProviderId, CircuitState> = {
  knaben: { failures: 0, cooldownUntil: 0, lastError: null },
  torrentscsv: { failures: 0, cooldownUntil: 0, lastError: null },
  yts: { failures: 0, cooldownUntil: 0, lastError: null },
  apibay: { failures: 0, cooldownUntil: 0, lastError: null },
};

const PROVIDER_META: Record<
  PublicProviderId,
  { name: string; categories: string[] }
> = {
  knaben: { name: 'Knaben', categories: ['Movies', 'TV', 'Music', 'Games', 'Software', 'Books'] },
  torrentscsv: { name: 'Torrents.csv', categories: ['Movies', 'TV', 'Music', 'Games', 'Software'] },
  yts: { name: 'YTS', categories: ['Movies'] },
  apibay: { name: 'The Pirate Bay (APIBay)', categories: ['Movies', 'TV', 'Music', 'Games', 'Software'] },
};

const TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://exodus.desync.com:6969/announce',
]
  .map((tr) => `&tr=${encodeURIComponent(tr)}`)
  .join('');

function buildMagnet(infoHash: string, title: string): string {
  return `magnet:?xt=urn:btih:${infoHash}&dn=${encodeURIComponent(title)}${TRACKERS}`;
}

function isInCooldown(id: PublicProviderId): boolean {
  return Date.now() < circuits[id].cooldownUntil;
}

function recordSuccess(id: PublicProviderId): void {
  circuits[id] = { failures: 0, cooldownUntil: 0, lastError: null };
}

function recordFailure(id: PublicProviderId, err: unknown): void {
  const prev = circuits[id];
  const failures = prev.failures + 1;
  // Backoff progressivo: 3 min -> 10 min -> 30 min
  const minutes = failures === 1 ? 3 : failures === 2 ? 10 : 30;
  circuits[id] = {
    failures,
    cooldownUntil: Date.now() + minutes * 60 * 1000,
    lastError: err instanceof Error ? err.message : 'erro desconhecido',
  };
}

export function resetPublicCircuits(): void {
  for (const key of Object.keys(circuits) as PublicProviderId[]) {
    circuits[key] = { failures: 0, cooldownUntil: 0, lastError: null };
  }
}

async function fetchKnaben(
  query: string,
  category: SearchCategory,
): Promise<TorrentResult[]> {
  const isXxx = category === 'xxx';
  const body: Record<string, unknown> = {
    search_type: '100%',
    search_field: 'title',
    query,
    size: 30,
    order_by: 'seeders',
    order_direction: 'desc',
    hide_unsafe: !isXxx,
  };
  if (isXxx) {
    body.categories = [5000000];
  }

  const res = await fetch('https://api.knaben.org/v1', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': 'FlixSearch/1.0',
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    hits?: Array<{
      id?: string;
      title?: string;
      hash?: string;
      magnetUrl?: string;
      bytes?: number;
      seeders?: number;
      peers?: number;
      date?: string;
      category?: string;
      tracker?: string;
      details?: string;
    }>;
  };

  return (data.hits ?? [])
    .filter((h) => h.title && (h.magnetUrl || h.hash))
    .map((h, idx) => {
      const title = h.title ?? 'Sem título';
      const infoHash = h.hash ? h.hash.toLowerCase() : null;
      return {
        id: `public:knaben:${infoHash ?? h.id ?? idx}`,
        title,
        source: 'public' as const,
        indexer: h.tracker ? `Knaben (${h.tracker})` : 'Knaben',
        size: Number(h.bytes) || 0,
        seeders: Number(h.seeders) || 0,
        leechers: Number(h.peers) || 0,
        publishDate: h.date ?? null,
        category: h.category ?? 'Outro',
        magnetUrl: h.magnetUrl || (infoHash ? buildMagnet(infoHash, title) : null),
        downloadUrl: null,
        infoHash,
        infoUrl: h.details ?? null,
      };
    });
}

async function fetchTorrentsCsv(query: string): Promise<TorrentResult[]> {
  const url = new URL('https://torrents-csv.com/service/search');
  url.searchParams.set('q', query);
  url.searchParams.set('size', '25');

  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'FlixSearch/1.0' },
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    torrents?: Array<{
      infohash: string;
      name: string;
      size_bytes?: number;
      seeders?: number;
      leechers?: number;
      created_unix?: number;
    }>;
  };

  return (data.torrents ?? [])
    .filter((t) => t.infohash && t.name)
    .map((t) => {
      const infoHash = t.infohash.toLowerCase();
      return {
        id: `public:torrentscsv:${infoHash}`,
        title: t.name,
        source: 'public' as const,
        indexer: 'Torrents.csv',
        size: Number(t.size_bytes) || 0,
        seeders: Number(t.seeders) || 0,
        leechers: Number(t.leechers) || 0,
        publishDate: t.created_unix ? new Date(t.created_unix * 1000).toISOString() : null,
        category: 'Outro',
        magnetUrl: buildMagnet(infoHash, t.name),
        downloadUrl: null,
        infoHash,
        infoUrl: null,
      };
    });
}

async function fetchYts(query: string, category: SearchCategory): Promise<TorrentResult[]> {
  if (category !== 'all' && category !== 'movies') {
    return [];
  }

  const url = new URL('https://yts.mx/api/v2/list_movies.json');
  url.searchParams.set('query_term', query);
  url.searchParams.set('limit', '15');
  url.searchParams.set('sort_by', 'seeds');

  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'FlixSearch/1.0' },
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    data?: {
      movies?: Array<{
        title_long?: string;
        title?: string;
        year?: number;
        url?: string;
        torrents?: Array<{
          hash: string;
          quality?: string;
          type?: string;
          size_bytes?: number;
          seeds?: number;
          peers?: number;
          date_uploaded?: string;
          url?: string;
        }>;
      }>;
    };
  };

  const results: TorrentResult[] = [];
  for (const movie of data.data?.movies ?? []) {
    const baseTitle = movie.title_long || `${movie.title ?? 'Movie'} (${movie.year ?? ''})`;
    for (const t of movie.torrents ?? []) {
      if (!t.hash) continue;
      const infoHash = t.hash.toLowerCase();
      const title = `${baseTitle} [${t.quality ?? 'HD'}] [${t.type ?? 'WEB'}] [YTS]`;
      results.push({
        id: `public:yts:${infoHash}`,
        title,
        source: 'public',
        indexer: 'YTS',
        size: Number(t.size_bytes) || 0,
        seeders: Number(t.seeds) || 0,
        leechers: Number(t.peers) || 0,
        publishDate: t.date_uploaded ? new Date(t.date_uploaded).toISOString() : null,
        category: 'Movies',
        magnetUrl: buildMagnet(infoHash, title),
        downloadUrl: t.url ?? null,
        infoHash,
        infoUrl: movie.url ?? null,
      });
    }
  }

  return results;
}

const APIBAY_CAT: Record<SearchCategory, string> = {
  all: '0',
  movies: '201,207',
  tv: '205,208',
  music: '100',
  games: '400',
  software: '300',
  books: '601',
  xxx: '500',
};

async function fetchApiBay(query: string, category: SearchCategory): Promise<TorrentResult[]> {
  const url = new URL('https://apibay.org/q.php');
  url.searchParams.set('q', query);
  const cat = APIBAY_CAT[category];
  if (cat && cat !== '0') {
    url.searchParams.set('cat', cat);
  }

  const res = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'FlixSearch/1.0' },
    signal: AbortSignal.timeout(8_000),
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  const items = (await res.json()) as Array<{
    id: string;
    name: string;
    info_hash: string;
    size: string;
    seeders: string;
    leechers: string;
    added: string;
    category: string;
  }>;

  if (!Array.isArray(items)) return [];

  return items
    .filter((item) => item.id !== '0' && item.info_hash && item.info_hash !== '0000000000000000000000000000000000000000')
    .slice(0, 25)
    .map((item) => {
      const infoHash = item.info_hash.toLowerCase();
      return {
        id: `public:apibay:${infoHash}`,
        title: item.name,
        source: 'public' as const,
        indexer: 'The Pirate Bay',
        size: Number(item.size) || 0,
        seeders: Number(item.seeders) || 0,
        leechers: Number(item.leechers) || 0,
        publishDate: item.added ? new Date(Number(item.added) * 1000).toISOString() : null,
        category: category === 'all' ? 'Outro' : category,
        magnetUrl: buildMagnet(infoHash, item.name),
        downloadUrl: null,
        infoHash,
        infoUrl: null,
      };
    });
}

async function runWithCircuit(
  id: PublicProviderId,
  fn: () => Promise<TorrentResult[]>,
): Promise<{ results: TorrentResult[]; warning?: string }> {
  if (isInCooldown(id)) {
    const minsLeft = Math.max(1, Math.ceil((circuits[id].cooldownUntil - Date.now()) / 60_000));
    return {
      results: [],
      warning: `${PROVIDER_META[id].name} em descanso (~${minsLeft} min após falha anterior)`,
    };
  }

  try {
    const results = await fn();
    recordSuccess(id);
    return { results };
  } catch (err) {
    recordFailure(id, err);
    const msg = err instanceof Error ? err.message : 'erro desconhecido';
    return {
      results: [],
      warning: `${PROVIDER_META[id].name} indisponível (${msg})`,
    };
  }
}

export async function searchPublicSources(
  query: string,
  category: SearchCategory = 'all',
): Promise<{ results: TorrentResult[]; warnings: string[] }> {
  const runs = await Promise.all([
    runWithCircuit('knaben', () => fetchKnaben(query, category)),
    runWithCircuit('torrentscsv', () => fetchTorrentsCsv(query)),
    runWithCircuit('yts', () => fetchYts(query, category)),
    runWithCircuit('apibay', () => fetchApiBay(query, category)),
  ]);

  const results: TorrentResult[] = [];
  const warnings: string[] = [];

  for (const run of runs) {
    results.push(...run.results);
    if (run.warning) warnings.push(run.warning);
  }

  return { results, warnings };
}

export function getPublicSourcesStatus(): IndexerInfo[] {
  return (Object.keys(PROVIDER_META) as PublicProviderId[]).map((id) => ({
    id: `public:${id}`,
    name: PROVIDER_META[id].name,
    source: 'public',
    protocol: 'torrent',
    enabled: !isInCooldown(id),
    privacy: 'public',
    categories: PROVIDER_META[id].categories,
  }));
}
