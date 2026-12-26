export type TorrentSource = 'prowlarr' | 'bitmagnet' | 'public';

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
  source: TorrentSource;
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

export interface IndexerInfo {
  id: string;
  name: string;
  source: TorrentSource;
  protocol: string;
  enabled: boolean;
  privacy: string;
  categories: string[];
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
