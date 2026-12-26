import { Search, Loader2, History, X } from 'lucide-react';
import type { FormEvent } from 'react';
import type { SearchCategory } from '../types';

const CATEGORIES: Array<{ id: SearchCategory; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'movies', label: 'Filmes' },
  { id: 'tv', label: 'Séries' },
  { id: 'music', label: 'Músicas' },
  { id: 'games', label: 'Jogos' },
  { id: 'software', label: 'Software' },
  { id: 'books', label: 'Livros' },
  { id: 'xxx', label: '18+ / XXX' },
];

interface SearchBarProps {
  query: string;
  category: SearchCategory;
  loading: boolean;
  showImdbSummary: boolean;
  recentSearches: string[];
  onQueryChange: (value: string) => void;
  onCategoryChange: (cat: SearchCategory) => void;
  onToggleImdbSummary: (value: boolean) => void;
  onSubmit: (overrideQuery?: string) => void;
  onClearHistory: () => void;
}

export function SearchBar({
  query,
  category,
  loading,
  showImdbSummary,
  recentSearches,
  onQueryChange,
  onCategoryChange,
  onToggleImdbSummary,
  onSubmit,
  onClearHistory,
}: SearchBarProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (query.trim().length >= 2) {
      onSubmit();
    }
  };

  return (
    <section className="space-y-3.5">
      <form onSubmit={handleSubmit} className="relative flex items-center">
        <Search className="pointer-events-none absolute left-4 h-5 w-5 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder="Buscar filmes, séries, músicas, jogos..."
          className="w-full rounded-2xl border border-slate-800 bg-slate-900/90 py-4 pl-12 pr-32 text-base text-white placeholder-slate-500 shadow-lg shadow-black/20 transition focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
        />
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="absolute right-2 inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Buscando
            </>
          ) : (
            'Buscar'
          )}
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => onCategoryChange(cat.id)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-emerald-500 text-slate-950 shadow-sm shadow-emerald-500/30'
                    : 'border border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1.5 text-xs text-slate-300 transition hover:border-amber-500/40">
          <input
            type="checkbox"
            checked={showImdbSummary}
            onChange={(e) => onToggleImdbSummary(e.target.checked)}
            className="rounded border-slate-700 bg-slate-950 text-amber-400 focus:ring-amber-400"
          />
          <span>Resumo IMDb</span>
        </label>
      </div>

      {recentSearches.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs text-slate-400">
          <span className="inline-flex items-center gap-1 text-slate-500">
            <History className="h-3.5 w-3.5" />
            Recentes:
          </span>
          {recentSearches.map((term) => (
            <button
              key={term}
              type="button"
              onClick={() => {
                onQueryChange(term);
                onSubmit(term);
              }}
              className="rounded-md border border-slate-800/80 bg-slate-900/50 px-2 py-0.5 text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300"
            >
              {term}
            </button>
          ))}
          <button
            type="button"
            onClick={onClearHistory}
            className="inline-flex items-center gap-0.5 text-slate-500 transition hover:text-rose-300"
            title="Limpar histórico"
          >
            <X className="h-3.5 w-3.5" />
            Limpar
          </button>
        </div>
      )}
    </section>
  );
}
