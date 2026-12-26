import { ArrowDownWideNarrow, Filter, Loader2, Sparkles } from 'lucide-react';

export type SortOption = 'seeders' | 'size_desc' | 'size_asc' | 'date';
export type SourceFilter = 'all' | 'prowlarr' | 'public' | 'bitmagnet';

interface ResultsToolbarProps {
  totalCount: number;
  visibleCount: number;
  sourceFilter: SourceFilter;
  indexerFilter: string;
  indexerCounts: Array<{ name: string; count: number }>;
  onlyPtBr: boolean;
  sortBy: SortOption;
  pageSize: number;
  textFilter: string;
  hideFakes: boolean;
  hasAiClassification: boolean;
  classifying: boolean;
  onSourceFilterChange: (source: SourceFilter) => void;
  onIndexerFilterChange: (indexer: string) => void;
  onOnlyPtBrChange: (value: boolean) => void;
  onSortByChange: (sort: SortOption) => void;
  onPageSizeChange: (size: number) => void;
  onTextFilterChange: (value: string) => void;
  onHideFakesChange: (value: boolean) => void;
  onClassifyWithAI: () => void;
}

export function ResultsToolbar({
  totalCount,
  visibleCount,
  sourceFilter,
  indexerFilter,
  indexerCounts,
  onlyPtBr,
  sortBy,
  pageSize,
  textFilter,
  hideFakes,
  hasAiClassification,
  classifying,
  onSourceFilterChange,
  onIndexerFilterChange,
  onOnlyPtBrChange,
  onSortByChange,
  onPageSizeChange,
  onTextFilterChange,
  onHideFakesChange,
  onClassifyWithAI,
}: ResultsToolbarProps) {
  return (
    <div className="space-y-3 rounded-2xl border border-slate-800/80 bg-slate-900/50 p-3.5">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-slate-400">
            <strong className="text-white">{visibleCount}</strong>
            {visibleCount !== totalCount ? ` de ${totalCount}` : ''} resultados
          </span>

          <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950/70 p-0.5 text-xs">
            {(['all', 'prowlarr', 'public', 'bitmagnet'] as const).map((src) => (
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
                {src === 'all'
                  ? 'Todas'
                  : src === 'prowlarr'
                    ? 'Prowlarr'
                    : src === 'public'
                      ? 'Públicas'
                      : 'bitmagnet'}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onOnlyPtBrChange(!onlyPtBr)}
            className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
              onlyPtBr
                ? 'bg-emerald-500 text-slate-950'
                : 'border border-slate-800 bg-slate-950/80 text-slate-300 hover:border-emerald-500/40'
            }`}
          >
            🇧🇷 PT-BR / Dublado
          </button>

          <div className="relative">
            <Filter className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={textFilter}
              onChange={(e) => onTextFilterChange(e.target.value)}
              placeholder="Filtrar (1080p, x265)..."
              className="w-40 rounded-lg border border-slate-800 bg-slate-950/80 py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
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

          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none"
            title="Resultados por página"
          >
            <option value={10} className="bg-slate-900">
              10 / pág
            </option>
            <option value={20} className="bg-slate-900">
              20 / pág
            </option>
            <option value={50} className="bg-slate-900">
              50 / pág
            </option>
          </select>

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

      {indexerCounts.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/70 pt-2.5">
          <button
            type="button"
            onClick={() => onIndexerFilterChange('all')}
            className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
              indexerFilter === 'all'
                ? 'bg-emerald-500/20 text-emerald-300'
                : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            Todos trackers ({totalCount})
          </button>
          {indexerCounts.map((idx) => (
            <button
              key={idx.name}
              type="button"
              onClick={() =>
                onIndexerFilterChange(indexerFilter === idx.name ? 'all' : idx.name)
              }
              className={`rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                indexerFilter === idx.name
                  ? 'bg-emerald-500 text-slate-950'
                  : 'bg-slate-950/70 text-slate-400 hover:text-slate-200'
              }`}
            >
              {idx.name} · {idx.count}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
