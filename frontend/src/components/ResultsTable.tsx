import { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Download,
  Magnet,
  Sparkles,
  Star,
  Subtitles,
} from 'lucide-react';
import type { ClassifiedTorrent, TorrentResult } from '../types';

interface ResultsTableProps {
  results: TorrentResult[];
  classifiedMap: Record<string, ClassifiedTorrent>;
  favoriteIds: Set<string>;
  onToggleFavorite: (item: TorrentResult) => void;
  onSearchSubtitles: (title: string) => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i >= 2 ? 2 : 0)} ${units[i]}`;
}

function formatDate(dateStr: string | null): string | null {
  if (!dateStr) return null;
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function ResultsTable({
  results,
  classifiedMap,
  favoriteIds,
  onToggleFavorite,
  onSearchSubtitles,
}: ResultsTableProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopyMagnet = async (id: string, magnetUrl: string) => {
    try {
      await navigator.clipboard.writeText(magnetUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Clipboard API indisponível
    }
  };

  if (results.length === 0) {
    return null;
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-xl shadow-black/20">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-800 bg-slate-900/90 text-xs uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3.5 font-medium">Título</th>
              <th className="px-4 py-3.5 font-medium">Fonte</th>
              <th className="px-4 py-3.5 font-medium">Tamanho</th>
              <th className="px-4 py-3.5 text-center font-medium">Seeds / Leech</th>
              <th className="px-4 py-3.5 text-right font-medium">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {results.map((item) => {
              const ai = classifiedMap[item.id];
              return (
                <tr
                  key={item.id}
                  className={`transition hover:bg-slate-800/40 ${
                    ai?.isLikelyFake ? 'bg-rose-950/20' : ''
                  }`}
                >
                  <td className="max-w-md px-4 py-3.5">
                    <div className="font-medium text-slate-100 break-words">
                      {ai ? ai.cleanTitle : item.title}
                      {ai?.year ? (
                        <span className="ml-1.5 text-xs text-slate-400">({ai.year})</span>
                      ) : null}
                    </div>
                    {ai && (
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-300">
                          <Sparkles className="h-3 w-3" />
                          IA {ai.score}%
                        </span>
                        {ai.quality && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-200">
                            {ai.quality}
                          </span>
                        )}
                        {ai.codec && (
                          <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[11px] text-slate-300">
                            {ai.codec}
                          </span>
                        )}
                        {ai.language && (
                          <span className="rounded bg-sky-500/15 px-1.5 py-0.5 text-[11px] text-sky-300">
                            {ai.language}
                          </span>
                        )}
                        {ai.isLikelyFake && (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-1.5 py-0.5 text-[11px] font-medium text-rose-300">
                            <AlertTriangle className="h-3 w-3" />
                            Suspeito
                          </span>
                        )}
                      </div>
                    )}
                    {ai && (
                      <p className="mt-1 truncate text-xs text-slate-500" title={item.title}>
                        {item.title}
                      </p>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5">
                    <div className="flex flex-col gap-1">
                      <span
                        className={`inline-flex w-fit rounded-md px-2 py-0.5 text-xs font-medium ${
                          item.source === 'prowlarr'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : item.source === 'public'
                              ? 'bg-sky-500/15 text-sky-300'
                              : 'bg-violet-500/15 text-violet-300'
                        }`}
                      >
                        {item.indexer}
                      </span>
                      <span className="text-xs text-slate-500">{item.category}</span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-300">
                    <div>{formatBytes(item.size)}</div>
                    {formatDate(item.publishDate) && (
                      <div className="mt-0.5 text-[11px] font-sans text-slate-500">
                        {formatDate(item.publishDate)}
                      </div>
                    )}
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5">
                    <div className="flex items-center justify-center gap-3 font-mono text-xs">
                      <span className="inline-flex items-center gap-0.5 font-semibold text-emerald-400">
                        <ArrowUp className="h-3.5 w-3.5" />
                        {item.seeders}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-rose-400/90">
                        <ArrowDown className="h-3.5 w-3.5" />
                        {item.leechers}
                      </span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-4 py-3.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      {item.magnetUrl && (
                        <>
                          <a
                            href={item.magnetUrl}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
                            title="Abrir link magnet"
                          >
                            <Magnet className="h-3.5 w-3.5" />
                            Magnet
                          </a>
                          <button
                            type="button"
                            onClick={() => handleCopyMagnet(item.id, item.magnetUrl!)}
                            className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                            title="Copiar magnet"
                          >
                            {copiedId === item.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </>
                      )}
                      {item.downloadUrl && (
                        <a
                          href={item.downloadUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                          title="Baixar arquivo .torrent"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => onSearchSubtitles(ai?.cleanTitle || item.title)}
                        className="inline-flex items-center rounded-lg border border-slate-700/80 bg-slate-800/80 p-1.5 text-slate-300 transition hover:border-emerald-500/50 hover:text-emerald-300"
                        title="Buscar legendas"
                      >
                        <Subtitles className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleFavorite(item)}
                        className={`inline-flex items-center rounded-lg border p-1.5 transition ${
                          favoriteIds.has(item.id)
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-slate-700/80 bg-slate-800/80 text-slate-400 hover:border-amber-500/50 hover:text-amber-300'
                        }`}
                        title={
                          favoriteIds.has(item.id)
                            ? 'Remover dos favoritos'
                            : 'Salvar nos favoritos'
                        }
                      >
                        <Star
                          className={`h-3.5 w-3.5 ${
                            favoriteIds.has(item.id) ? 'fill-amber-400 text-amber-400' : ''
                          }`}
                        />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
