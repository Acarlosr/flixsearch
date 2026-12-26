import { X, CheckCircle2, XCircle, Loader2 } from 'lucide-react';
import type { IndexerInfo } from '../types';

interface IndexersPanelProps {
  open: boolean;
  loading: boolean;
  error: string | null;
  indexers: IndexerInfo[];
  onClose: () => void;
}

export function IndexersPanel({
  open,
  loading,
  error,
  indexers,
  onClose,
}: IndexersPanelProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-base font-semibold text-white">Indexadores Ativos</h2>
            <p className="text-xs text-slate-400">
              Fontes conectadas via Prowlarr e bitmagnet
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-10 text-slate-400">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" />
              Carregando indexadores...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : indexers.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-400">
              Nenhum indexador retornado. Configure sua API key do Prowlarr no <code>.env</code>.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {indexers.map((idx) => (
                <li
                  key={idx.id}
                  className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                >
                  <div>
                    <div className="font-medium text-slate-100">{idx.name}</div>
                    <div className="text-xs text-slate-500">
                      {idx.source} · {idx.privacy}
                    </div>
                  </div>
                  {idx.enabled ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Ativo
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-800 px-2.5 py-0.5 text-xs font-medium text-slate-400">
                      <XCircle className="h-3.5 w-3.5" />
                      Inativo
                    </span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
