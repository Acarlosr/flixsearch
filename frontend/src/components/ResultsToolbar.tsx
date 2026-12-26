import { ArrowDownWideNarrow, Filter, Loader2, Sparkles } from 'lucide-react';

export type SortOption = 'seeders' | 'size_desc' | 'size_asc' | 'date';
export type SourceFilter = 'all' | 'prowlarr' | 'bitmagnet';

interface ResultsToolbarProps {
  totalCount: number;
  visibleCount: number;
  sourceFilter: SourceFilter;
  sortBy: SortOption;
  textFilter: string;
  hideFakes: boolean;
  hasAiClassification: boolean;
  classifying: boolean;
  onSourceFilterChange: (source: SourceFilter) => void;
  onSortByChange: (sort: SortOption) => void;
  onTextFilterChange: (value: string) => void;
  onHideFakesChange: (value: boolean) => void;
  onClassifyWithAI: () => void;
}

export function ResultsToolbar({
  totalCount,
  visibleCount,
  sourceFilter,
  sortBy,
  textFilter,
  hideFakes,
  hasAiClassification,
  classifying,
  onSourceFilterChange,
  onSortByChange,
  onTextFilterChange,
  onHideFakesChange,
  onClassifyWithAI,
}: ResultsToolbarProps) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-sm text-slate-400">
          <strong className="text-white">{visibleCount}</strong>
          {visibleCount !== totalCount ? ` de ${totalCount}` : ''} resultados
        </span>

        <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 text-xs">
          {(['all', 'prowlarr', 'bitmagnet'] as const).map((src) => (
            <button
              key={src}
              type="button"
              onClick={() => onSourceFilterChange(src)}
              className={`rounded-md px-2.5 py-1 font-medium transition ${
                sourceFilter === src
                  ? 'bg-emerald-500 text-slate-950'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {src === 'all' ? 'Todas' : src === 'prowlarr' ? 'Prowlarr' : 'bitmagnet'}
            </button>
          ))}
        </div>

        <div className="relative">
          <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={textFilter}
            onChange={(e) => onTextFilterChange(e.target.value)}
            placeholder="Filtrar (ex: 1080p, x265)..."
            className="w-44 rounded-lg border border-slate-800 bg-slate-950/80 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
          />
        </div>

        {hasAiClassification && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={hideFakes}
              onChange={(e) => onHideFakesChange(e.target.checked)}
              className="rounded border-slate-700 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
            />
            Ocultar suspeitos
          </label>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-300">
          <ArrowDownWideNarrow className="h-3.5 w-3.5 text-emerald-400" />
          <select
            value={sortBy}
            onChange={(e) => onSortByChange(e.target.value as SortOption)}
            className="bg-transparent text-xs text-slate-200 focus:outline-none"
          >
            <option value="seeders" className="bg-slate-900">
              Mais seeders
            </option>
            <option value="size_desc" className="bg-slate-900">
              Maior tamanho
            </option>
            <option value="size_asc" className="bg-slate-900">
              Menor tamanho
            </option>
            <option value="date" className="bg-slate-900">
              Mais recentes
            </option>
          </select>
        </div>

        <button
          type="button"
          onClick={onClassifyWithAI}
          disabled={classifying}
          className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50"
        >
          {classifying ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Classificando...
            </>
          ) : (
            <>
              <Sparkles className="h-3.5 w-3.5" />
              Classificar com IA
            </>
          )}
        </button>
      </div>
    </div>
  );
}
