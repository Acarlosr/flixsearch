export type SearchCategory =
  | 'all'
  | 'movies'
  | 'tv'
  | 'music'
  | 'games'
  | 'software'
  | 'books'
  | 'xxx';

export interface TorrentResult {
  id: string;
  title: string;
  source: 'prowlarr' | 'bitmagnet' | 'public';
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
  source: 'prowlarr' | 'bitmagnet' | 'public';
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

export interface TmdbMediaDetails {
  id: number | string;
  source?: 'tmdb' | 'imdb';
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
  imdbUrl?: string | null;
  tmdbUrl: string | null;
}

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

export interface SubtitleSearchResponse {
  configured: boolean;
  query: string;
  language: string;
  items: SubtitleItem[];
  externalLinks: Array<{ label: string; url: string }>;
}
