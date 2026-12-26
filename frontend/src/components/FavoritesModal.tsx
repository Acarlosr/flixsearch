import { useState } from 'react';
import { Check, Copy, Magnet, Star, Subtitles, Trash2, X } from 'lucide-react';
import type { TorrentResult } from '../types';

interface FavoritesModalProps {
  open: boolean;
  favorites: TorrentResult[];
  onRemove: (item: TorrentResult) => void;
  onSearchSubtitles: (title: string) => void;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i >= 2 ? 2 : 0)} ${units[i]}`;
}

export function FavoritesModal({
  open,
  favorites,
  onRemove,
  onSearchSubtitles,
  onClose,
}: FavoritesModalProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const handleCopy = async (id: string, magnetUrl: string) => {
    try {
      await navigator.clipboard.writeText(magnetUrl);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="flex items-center gap-2">
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            <div>
              <h2 className="text-base font-semibold text-white">
                Favoritos ({favorites.length})
              </h2>
              <p className="text-xs text-slate-400">
                Torrents salvos localmente no seu navegador
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-5">
          {favorites.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-400">
              Nenhum torrent favoritado ainda. Clique na estrela ☆ em qualquer resultado para salvar.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {favorites.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <div className="break-words text-sm font-medium text-slate-100">
                      {item.title}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                      <span className="text-emerald-300">{item.indexer}</span>
                      <span>· {formatBytes(item.size)}</span>
                      <span>· ↑ {item.seeders}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    {item.magnetUrl && (
                      <>
                        <a
                          href={item.magnetUrl}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25"
                        >
                          <Magnet className="h-3.5 w-3.5" />
                          Magnet
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.magnetUrl!)}
                          className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"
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
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSearchSubtitles(item.title);
                      }}
                      className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-emerald-500/50 hover:text-emerald-300"
                      title="Buscar legendas"
                    >
                      <Subtitles className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemove(item)}
                      className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300"
                      title="Remover favorito"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
