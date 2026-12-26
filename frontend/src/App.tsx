import { useMemo, useState } from 'react';
import { useAuth0 } from '@auth0/auth0-react';
import { AlertCircle, Loader2 } from 'lucide-react';
import { BRANDING, isAuth0Enabled } from './config/branding';
import { classifyResults, fetchIndexers, searchTorrents } from './services/api';
import { Header } from './components/Header';
import { SearchBar } from './components/SearchBar';
import { ResultsTable } from './components/ResultsTable';
import {
  ResultsToolbar,
  type SortOption,
  type SourceFilter,
} from './components/ResultsToolbar';
import { IndexersPanel } from './components/IndexersPanel';
import type {
  ClassifiedTorrent,
  IndexerInfo,
  SearchCategory,
  TorrentResult,
} from './types';

const HISTORY_KEY = 'flixsearch_recent_searches';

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
  const [hasSearched, setHasSearched] = useState(false);

  const [sourceFilter, setSourceFilter] = useState<SourceFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('seeders');
  const [textFilter, setTextFilter] = useState('');
  const [hideFakes, setHideFakes] = useState(false);

  const [classifying, setClassifying] = useState(false);
  const [classifiedMap, setClassifiedMap] = useState<Record<string, ClassifiedTorrent>>({});

  const [indexersOpen, setIndexersOpen] = useState(false);
  const [indexersLoading, setIndexersLoading] = useState(false);
  const [indexersError, setIndexersError] = useState<string | null>(null);
  const [indexers, setIndexers] = useState<IndexerInfo[]>([]);

  const handleSearch = async (overrideQuery?: string) => {
    const term = (overrideQuery ?? query).trim();
    if (term.length < 2) return;

    setLoading(true);
    setError(null);
    setWarnings([]);
    setClassifiedMap({});
    setTextFilter('');
    setHideFakes(false);
    setHasSearched(true);
    setRecentSearches((curr) => saveRecentSearch(term, curr));

    try {
      const token = await getToken();
      const data = await searchTorrents(term, category, token);
      setResults(data.results);
      setWarnings(data.warnings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro ao realizar a busca.');
      setResults([]);
    } finally {
      setLoading(false);
    }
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

  const visibleResults = useMemo(() => {
    const filterLower = textFilter.trim().toLowerCase();

    const filtered = results.filter((item) => {
      if (sourceFilter !== 'all' && item.source !== sourceFilter) return false;

      const ai = classifiedMap[item.id];
      if (hideFakes && ai?.isLikelyFake) return false;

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
  }, [results, sourceFilter, textFilter, hideFakes, sortBy, classifiedMap]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <Header
        authEnabled={authEnabled}
        isAuthenticated={isAuthenticated}
        userName={userName}
        userPicture={userPicture}
        onLogin={onLogin}
        onLogout={onLogout}
        onOpenIndexers={handleOpenIndexers}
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
              recentSearches={recentSearches}
              onQueryChange={setQuery}
              onCategoryChange={setCategory}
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

            {results.length > 0 && (
              <ResultsToolbar
                totalCount={results.length}
                visibleCount={visibleResults.length}
                sourceFilter={sourceFilter}
                sortBy={sortBy}
                textFilter={textFilter}
                hideFakes={hideFakes}
                hasAiClassification={Object.keys(classifiedMap).length > 0}
                classifying={classifying}
                onSourceFilterChange={setSourceFilter}
                onSortByChange={setSortBy}
                onTextFilterChange={setTextFilter}
                onHideFakesChange={setHideFakes}
                onClassifyWithAI={handleClassifyWithAI}
              />
            )}

            <ResultsTable results={visibleResults} classifiedMap={classifiedMap} />

            {hasSearched && !loading && !error && visibleResults.length === 0 && (
              <div className="rounded-2xl border border-slate-800 bg-slate-900/40 py-14 text-center text-sm text-slate-400">
                {results.length > 0
                  ? 'Nenhum resultado corresponde aos filtros aplicados.'
                  : (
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
