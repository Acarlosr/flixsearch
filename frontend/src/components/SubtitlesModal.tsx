import { useState } from 'react';
import { Download, ExternalLink, Loader2, Subtitles, X } from 'lucide-react';
import type { SubtitleSearchResponse } from '../types';

interface SubtitlesModalProps {
  open: boolean;
  title: string;
  lang: string;
  loading: boolean;
  error: string | null;
  data: SubtitleSearchResponse | null;
  onChangeLang: (lang: string) => void;
  onDownload: (fileId: number) => Promise<void>;
  onClose: () => void;
}

export function SubtitlesModal({
  open,
  title,
  lang,
  loading,
  error,
  data,
  onChangeLang,
  onDownload,
  onClose,
}: SubtitlesModalProps) {
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  if (!open) return null;

  const handleDownloadClick = async (fileId: number) => {
    setDownloadingId(fileId);
    try {
      await onDownload(fileId);
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl rounded-2xl border border-slate-800 bg-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
          <div className="min-w-0 pr-4">
            <div className="flex items-center gap-2">
              <Subtitles className="h-5 w-5 text-emerald-400" />
              <h2 className="truncate text-base font-semibold text-white">Legendas</h2>
            </div>
            <p className="mt-0.5 truncate text-xs text-slate-400" title={title}>
              {title}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={lang}
              onChange={(e) => onChangeLang(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              <option value="pt-br">Português (BR)</option>
              <option value="pt-pt">Português (PT)</option>
              <option value="en">Inglês</option>
              <option value="es">Espanhol</option>
            </select>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="max-h-[70vh] space-y-4 overflow-y-auto p-5">
          {loading ? (
            <div className="flex items-center justify-center py-12 text-slate-400">
              <Loader2 className="mr-2 h-5 w-5 animate-spin text-emerald-400" />
              Buscando legendas...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 text-sm text-rose-200">
              {error}
            </div>
          ) : (
            <>
              {data && !data.configured && (
                <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200">
                  Para baixar arquivos <code>.srt</code> com 1 clique aqui dentro, adicione sua
                  chave gratuita <code>OPENSUBTITLES_API_KEY</code> no <code>.env</code>. Enquanto
                  isso, use os atalhos diretos abaixo:
                </div>
              )}

              {data && data.items.length > 0 && (
                <ul className="space-y-2">
                  {data.items.map((sub) => (
                    <li
                      key={sub.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-slate-100">
                          {sub.release || sub.fileName}
                        </div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="uppercase text-emerald-400">{sub.language}</span>
                          <span>· {sub.downloadCount.toLocaleString('pt-BR')} downloads</span>
                          {sub.fps ? <span>· {sub.fps} fps</span> : null}
                          {sub.hearingImpaired ? <span>· HI</span> : null}
                        </div>
                      </div>

                      {sub.fileId ? (
                        <button
                          type="button"
                          disabled={downloadingId === sub.fileId}
                          onClick={() => void handleDownloadClick(sub.fileId!)}
                          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                        >
                          {downloadingId === sub.fileId ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Download className="h-3.5 w-3.5" />
                          )}
                          Baixar .srt
                        </button>
                      ) : sub.url ? (
                        <a
                          href={sub.url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 hover:border-emerald-500/50"
                        >
                          Abrir
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}

              {data && data.configured && data.items.length === 0 && (
                <p className="py-4 text-center text-sm text-slate-400">
                  Nenhuma legenda encontrada na API do OpenSubtitles para este idioma.
                </p>
              )}

              {data && data.externalLinks.length > 0 && (
                <div className="border-t border-slate-800 pt-3">
                  <p className="mb-2 text-xs font-medium text-slate-400">
                    Buscar legendas externamente:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {data.externalLinks.map((link) => (
                      <a
                        key={link.label}
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
                      >
                        {link.label}
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
