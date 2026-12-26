import { useMemo, useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { AlertCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { BRANDING, isAuth0Enabled } from './config/branding';
import {
  classifyResults,
  fetchIndexers,
  fetchTmdbMedia,
  requestSubtitleDownload,
  searchSubtitles,
  searchTorrents,
} from './services/api';
import { Header } from './components/Header';
import { SearchBar } from './components/SearchBar';
import { TmdbCard } from './components/TmdbCard';
import { ResultsTable } from './components/ResultsTable';
import {
  ResultsToolbar,
  type SortOption,
  type SourceFilter,
} from './components/ResultsToolbar';
import { IndexersPanel } from './components/IndexersPanel';
import { SubtitlesModal } from './components/SubtitlesModal';
import { FavoritesModal } from './components/FavoritesModal';
import type {
  ClassifiedTorrent,
  IndexerInfo,
  SearchCategory,
  SubtitleSearchResponse,
  TmdbMediaDetails,
  TorrentResult,
} from './types';

const HISTORY_KEY = 'flixsearch_recent_searches';
const FAVORITES_KEY = 'flixsearch_favorites';
const PTBR_REGEX = /\b(dublado|dual|pt-?br|portugu[eê]s|nacional|legendado|bludv|comando|vacatorrent|starck)\b/i;

function loadFavorites(): TorrentResult[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadRecentSearches(): string[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 8) : [];
  } catch {
    return [];
  }
}

function saveRecentSearch(term: string, current: string[]): string[] {
  const next = [term, ...current.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(
    0,
    8,
  );
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

function FlixSearchShell({
  authEnabled,
  isAuthenticated,
  userName,
  userPicture,
  getToken,
  onLogin,
  onLogout,
}: {
  authEnabled: boolean;
  isAuthenticated: boolean;
  userName?: string;
  userPicture?: string;
  getToken: () => Promise<string | null>;
  onLogin: () => void;
  onLogout: () => void;
}) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategory>('all');
  const [recentSearches, setRecentSearches] = useState<string[]>(loadRecentSearches);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [results, setResults] = useState<TorrentResult[]>([]);
  const [tmdbMedia, setTmdbMedia] = useState<TmdbMediaDetails | null>(null);
  const [showImdbSummary, setShowImdbSummary] = useState(true);
  const [hasSearched, setHasSearched] = useState(false);

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [indexerFilter, setIndexerFilter] = useState<string>('all');
  const [onlyPtBr, setOnlyPtBr] = useState(false);
  const [sortBy, setSortBy] = useState<SortOption>('seeders');
  const [pageSize, setPageSize] = useState(20);
  const [page, setPage] = useState(1);
  const [textFilter, setTextFilter] = useState('');
  const [hideFakes, setHideFakes] = useState(false);

  const [classifying, setClassifying] = useState(false);
  const [classifiedMap, setClassifiedMap] = useState<Record<string, ClassifiedTorrent>>({});

  const [indexersOpen, setIndexersOpen] = useState(false);
  const [indexersLoading, setIndexersLoading] = useState(false);
  const [indexersError, setIndexersError] = useState<string | null>(null);
  const [indexers, setIndexers] = useState<IndexerInfo[]>([]);

  const [subModalOpen, setSubModalOpen] = useState(false);
  const [subTitle, setSubTitle] = useState('');
  const [subImdbId, setSubImdbId] = useState<string | null>(null);
  const [subLang, setSubLang] = useState('pt-br');
  const [subLoading, setSubLoading] = useState(false);
  const [subError, setSubError] = useState<string | null>(null);
  const [subData, setSubData] = useState<SubtitleSearchResponse | null>(null);

  const [favorites, setFavorites] = useState<TorrentResult[]>(loadFavorites);
  const [favoritesOpen, setFavoritesOpen] = useState(false);

  const favoriteIds = useMemo(() => new Set(favorites.map((f) => f.id)), [favorites]);

  const handleToggleFavorite = (item: TorrentResult) => {
    setFavorites((curr) => {
      const exists = curr.some((f) => f.id === item.id);
      const next = exists ? curr.filter((f) => f.id !== item.id) : [item, ...curr];
      try {
        localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleSearch = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? query).trim();
    if (term.length < 2) return;

    setLoading(true);
    setError(null);
    setWarnings([]);
    setClassifiedMap({});
    setTextFilter('');
    setIndexerFilter('all');
    setHideFakes(false);
    setPage(1);
    setHasSearched(true);
    setRecentSearches((curr) => saveRecentSearch(term, curr));

    try {
      const token = await getToken();
      const [searchRes, tmdbRes] = await Promise.allSettled([
        searchTorrents(term, category, token),
        showImdbSummary ? fetchTmdbMedia(term, token) : Promise.resolve(null),
      ]);

      if (searchRes.status === 'fulfilled') {
        setResults(searchRes.value.results);
        setWarnings(searchRes.value.warnings);
      } else {
        throw searchRes.reason;
      }

      if (tmdbRes.status === 'fulfilled') {
        setTmdbMedia(tmdbRes.value);
      } else {
        setTmdbMedia(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao realizar a busca.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  };

  const handleResetHome = () => {
    setQuery('');
    setCategory('all');
    setResults([]);
    setTmdbMedia(null);
    setClassifiedMap({});
    setError(null);
    setWarnings([]);
    setSourceFilter('all');
    setIndexerFilter('all');
    setOnlyPtBr(false);
    setTextFilter('');
    setHideFakes(false);
    setPage(1);
    setHasSearched(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleClearHistory = () => {
    setRecentSearches([]);
    try {
      localStorage.removeItem(HISTORY_KEY);
    } catch {
      // ignore
    }
  };

  const handleClassifyWithAI = async () => {
    if (results.length === 0) return;
    setClassifying(true);
    setError(null);

    try {
      const token = await getToken();
      const data = await classifyResults(results, token);
      const map: Record<string, ClassifiedTorrent> = {};
      for (const item of data.items) {
        map[item.id] = item;
      }
      setClassifiedMap(map);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao classificar com IA.');
    } finally {
      setClassifying(false);
    }
  };

  const handleOpenIndexers = async () => {
    setIndexersOpen(true);
    setIndexersLoading(true);
    setIndexersError(null);

    try {
      const token = await getToken();
      const data = await fetchIndexers(token);
      setIndexers(data.indexers);
    } catch (err) {
      setIndexersError(
        err instanceof Error ? err.message : 'Não foi possível carregar os indexadores.',
      );
    } finally {
      setIndexersLoading(false);
    }
  };

  const runSubtitleSearch = async (term: string, imdbId: string | null, lang: string) => {
    setSubLoading(true);
    setSubError(null);

    try {
      const token = await getToken();
      const data = await searchSubtitles(term, imdbId, lang, token);
      setSubData(data);
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Erro ao buscar legendas.');
    } finally {
      setSubLoading(false);
    }
  };

  const handleOpenSubtitles = (term: string, imdbId?: string | null) => {
    const resolvedImdb = imdbId ?? tmdbMedia?.imdbId ?? null;
    setSubTitle(term);
    setSubImdbId(resolvedImdb);
    setSubModalOpen(true);
    void runSubtitleSearch(term, resolvedImdb, subLang);
  };

  const handleSubtitleLangChange = (nextLang: string) => {
    setSubLang(nextLang);
    void runSubtitleSearch(subTitle, subImdbId, nextLang);
  };

  const handleSubtitleDownload = async (fileId: number) => {
    try {
      const token = await getToken();
      const res = await requestSubtitleDownload(fileId, token);
      window.open(res.link, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setSubError(err instanceof Error ? err.message : 'Não foi possível baixar a legenda.');
    }
  };

  const indexerCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of results) {
      map.set(r.indexer, (map.get(r.indexer) ?? 0) + 1);
    }
    return [...map.entries()]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [results]);

  const visibleResults = useMemo(() => {
    const filterLower = textFilter.trim().toLowerCase();

    const filtered = results.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;
      if (indexerFilter !== 'all' && item.indexer !== indexerFilter) return false;

      const ai = classifiedMap[item.id];
      if (hideFakes && ai?.isLikelyFake) return false;

      if (onlyPtBr) {
        const isPt =
          PTBR_REGEX.test(item.title) ||
          PTBR_REGEX.test(item.indexer) ||
          ai?.language?.toLowerCase().includes('pt');
        if (!isPt) return false;
      }

      if (filterLower) {
        const haystack = [
          item.title,
          item.indexer,
          ai?.cleanTitle,
          ai?.quality,
          ai?.codec,
          ai?.language,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(filterLower)) return false;
      }

      return true;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'size_desc':
          return b.size - a.size;
        case 'size_asc':
          return a.size - b.size;
        case 'date': {
          const da = a.publishDate ? Date.parse(a.publishDate) : 0;
          const db = b.publishDate ? Date.parse(b.publishDate) : 0;
          return db - da;
        }
        case 'seeders':
        default:
          return b.seeders - a.seeders;
      }
    });
  }, [results, sourceFilter, indexerFilter, onlyPtBr, textFilter, hideFakes, sortBy, classifiedMap]);

  const totalPages = Math.max(1, Math.ceil(visibleResults.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginatedResults = visibleResults.slice((safePage - 1) * pageSize, safePage * pageSize);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header
        authEnabled={authEnabled}
        isAuthenticated={isAuthenticated}
        userName={userName}
        userPicture={userPicture}
        favoritesCount={favorites.length}
        onLogin={onLogin}
        onLogout={onLogout}
        onOpenIndexers={handleOpenIndexers}
        onOpenFavorites={() => setFavoritesOpen(true)}
        onResetHome={handleResetHome}
      />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        {authEnabled && !isAuthenticated ? (
          <div className="mx-auto my-16 max-w-md rounded-2xl border border-slate-800 bg-slate-900/70 p-8 text-center shadow-xl">
            <img
              src={BRANDING.logo}
              alt={BRANDING.name}
              className="mx-auto mb-4 h-14 w-14 rounded-2xl"
            />
            <h2 className="text-xl font-semibold text-white">Bem-vindo ao {BRANDING.name}</h2>
            <p className="mt-2 text-sm text-slate-400">
              Faça login com sua conta para buscar em todos os indexadores Prowlarr e bitmagnet.
            </p>
            <button
              type="button"
              onClick={onLogin}
              className="mt-6 w-full rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
            >
              Entrar com Auth0
            </button>
          </div>
        ) : (
          <>
            <SearchBar
              query={query}
              category={category}
              loading={loading}
              showImdbSummary={showImdbSummary}
              recentSearches={recentSearches}
              onQueryChange={setQuery}
              onCategoryChange={setCategory}
              onToggleImdbSummary={setShowImdbSummary}
              onSubmit={handleSearch}
              onClearHistory={handleClearHistory}
            />

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            {warnings.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                {warnings.map((w, i) => (
                  <p key={i}>• {w}</p>
                ))}
              </div>
            )}

            {showImdbSummary && tmdbMedia && (
              <TmdbCard media={tmdbMedia} onSearchSubtitles={handleOpenSubtitles} />
            )}

            {results.length > 0 && (
              <ResultsToolbar
                totalCount={results.length}
                visibleCount={visibleResults.length}
                sourceFilter={sourceFilter}
                indexerFilter={indexerFilter}
                indexerCounts={indexerCounts}
                onlyPtBr={onlyPtBr}
                sortBy={sortBy}
                pageSize={pageSize}
                textFilter={textFilter}
                hideFakes={hideFakes}
                hasAiClassification={Object.keys(classifiedMap).length > 0}
                classifying={classifying}
                onSourceFilterChange={(s) => {
                  setSourceFilter(s);
                  setPage(1);
                }}
                onIndexerFilterChange={(idx) => {
                  setIndexerFilter(idx);
                  setPage(1);
                }}
                onOnlyPtBrChange={(v) => {
                  setOnlyPtBr(v);
                  setPage(1);
                }}
                onSortByChange={setSortBy}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
                onTextFilterChange={(v) => {
                  setTextFilter(v);
                  setPage(1);
                }}
                onHideFakesChange={(v) => {
                  setHideFakes(v);
                  setPage(1);
                }}
                onClassifyWithAI={handleClassifyWithAI}
              />
            )}

            <ResultsTable
              results={paginatedResults}
              classifiedMap={classifiedMap}
              favoriteIds={favoriteIds}
              onToggleFavorite={handleToggleFavorite}
              onSearchSubtitles={(title) => handleOpenSubtitles(title)}
            />

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-1 text-xs text-slate-400">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-slate-200 transition hover:border-emerald-500/50 disabled:opacity-40"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                  Anterior
                </button>
                <span>
                  Página <strong className="text-white">{safePage}</strong> de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-slate-200 transition hover:border-emerald-500/50 disabled:opacity-40"
                >
                  Próxima
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {hasSearched && !loading && !error && visibleResults.length === 0 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 py-14 text-center text-sm text-slate-400">
                {results.length > 0 ? (
                  'Nenhum resultado corresponde aos filtros aplicados.'
                ) : (
                  <>
                    Nenhum torrent encontrado para{' '}
                    <strong className="text-slate-200">"{query}"</strong>.
                  </>
                )}
              </div>
            )}
          </>
        )}
      </main>

      <IndexersPanel
        open={indexersOpen}
        loading={indexersLoading}
        error={indexersError}
        indexers={indexers}
        onClose={() => setIndexersOpen(false)}
      />

      <SubtitlesModal
        open={subModalOpen}
        title={subTitle}
        lang={subLang}
        loading={subLoading}
        error={subError}
        data={subData}
        onChangeLang={handleSubtitleLangChange}
        onDownload={handleSubtitleDownload}
        onClose={() => setSubModalOpen(false)}
      />

      <FavoritesModal
        open={favoritesOpen}
        favorites={favorites}
        onRemove={handleToggleFavorite}
        onSearchSubtitles={(title) => handleOpenSubtitles(title)}
        onClose={() => setFavoritesOpen(false)}
      />
    </div>
  );
}

function AuthenticatedApp() {
  const { isAuthenticated, isLoading, user, loginWithRedirect, logout, getAccessTokenSilently } =
    useAuth0();

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-slate-300">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" />
        Carregando autenticação...
      </div>
    );
  }

  return (
    <FlixSearchShell
      authEnabled={true}
      isAuthenticated={isAuthenticated}
      userName={user?.name || user?.email}
      userPicture={user?.picture}
      getToken={async () => {
        try {
          return (await getAccessTokenSilently()) ?? null;
        } catch {
          return null;
        }
      }}
      onLogin={() => void loginWithRedirect()}
      onLogout={() =>
        void logout({ logoutParams: { returnTo: window.location.origin } })
      }
    />
  );
}

export default function App() {
  if (isAuth0Enabled) {
    return <AuthenticatedApp />;
  }

  return (
    <FlixSearchShell
      authEnabled={false}
      isAuthenticated={true}
      getToken={async () => null}
      onLogin={() => {}}
      onLogout={() => {}}
    />
  );
}
