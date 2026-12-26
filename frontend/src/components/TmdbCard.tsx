import { Clock, ExternalLink, Film, Star, Subtitles } from 'lucide-react';
import type { TmdbMediaDetails } from '../types';

interface TmdbCardProps {
  media: TmdbMediaDetails;
  onSearchSubtitles: (query: string, imdbId?: string | null) => void;
}

export function TmdbCard({ media, onSearchSubtitles }: TmdbCardProps) {
  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/70 shadow-xl shadow-black/25">
      <div className="flex flex-col gap-5 p-4 sm:flex-row sm:p-5">
        {media.posterUrl ? (
          <img
            src={media.posterUrl}
            alt={media.title}
            className="h-52 w-36 shrink-0 self-center rounded-xl object-cover shadow-lg sm:self-start"
          />
        ) : (
          <div className="flex h-52 w-36 shrink-0 items-center justify-center self-center rounded-xl bg-slate-800 text-slate-500 sm:self-start">
            <Film className="h-10 w-10" />
          </div>
        )}

        <div className="flex flex-1 flex-col justify-between space-y-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-bold text-white">
                {media.title}
                {media.year ? (
                  <span className="ml-2 text-base font-normal text-slate-400">
                    ({media.year})
                  </span>
                ) : null}
              </h2>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onSearchSubtitles(media.originalTitle || media.title, media.imdbId)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25"
                >
                  <Subtitles className="h-3.5 w-3.5" />
                  Legendas PT-BR
                </button>
                {media.imdbUrl && (
                  <a
                    href={media.imdbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-xs font-semibold text-amber-300 transition hover:bg-amber-500/25"
                  >
                    IMDb
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                {media.tmdbUrl && (
                  <a
                    href={media.tmdbUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs text-slate-300 transition hover:border-emerald-500/50 hover:text-white"
                  >
                    TMDB
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-300">
              {media.rating !== null && (
                <span className="inline-flex items-center gap-1 rounded-md bg-amber-500/15 px-2 py-0.5 font-semibold text-amber-300">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {media.rating.toFixed(1).replace('.', ',')}
                </span>
              )}
              {media.runtimeMinutes && (
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-800 px-2 py-0.5 text-slate-300">
                  <Clock className="h-3 w-3 text-slate-400" />
                  {media.runtimeMinutes} min
                </span>
              )}
              {media.genres.map((g) => (
                <span
                  key={g}
                  className="rounded-md border border-slate-700/80 bg-slate-800/60 px-2 py-0.5 text-slate-300"
                >
                  {g}
                </span>
              ))}
            </div>

            {media.overview && (
              <p className="text-sm leading-relaxed text-slate-300 line-clamp-4">
                {media.overview}
              </p>
            )}
          </div>

          {media.cast.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              {media.cast.slice(0, 8).map((actor) => (
                <span
                  key={actor}
                  className="rounded-full bg-slate-950/70 px-2.5 py-0.5 text-[11px] text-slate-400"
                >
                  {actor}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
