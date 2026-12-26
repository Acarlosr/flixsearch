export type SearchCategory = 'all' | 'movies' | 'tv' | 'music' | 'games' | 'software' | 'books';

export interface TorrentResult {
  id: string;
  title: string;
  source: 'prowlarr' | 'bitmagnet';
  indexer: string;
  size: number;
  seeders: number;
  leechers: number;
  publishDate: string | null;
  category: string;
  magnetUrl: string | null;
  downloadUrl: string | null;
  infoHash: string | null;
  infoUrl: string | null;
}

export interface SearchResponse {
  query: string;
  category: SearchCategory;
  total: number;
  sources: {
    prowlarr: number;
    bitmagnet: number;
  };
  warnings: string[];
  results: TorrentResult[];
}

export interface IndexerInfo {
  id: string;
  name: string;
  source: 'prowlarr' | 'bitmagnet';
  protocol: string;
  enabled: boolean;
  privacy: string;
  categories: string[];
}

export interface IndexersResponse {
  total: number;
  active: number;
  warnings: string[];
  indexers: IndexerInfo[];
}

export interface ClassifiedTorrent {
  id: string;
  originalTitle: string;
  cleanTitle: string;
  year: number | null;
  quality: string | null;
  codec: string | null;
  audio: string | null;
  language: string | null;
  category: string;
  isLikelyFake: boolean;
  score: number;
}

export interface ClassifyResponse {
  provider: string;
  items: ClassifiedTorrent[];
}
