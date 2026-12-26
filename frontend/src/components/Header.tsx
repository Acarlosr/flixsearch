import { Database, LogIn, LogOut, Star, User } from 'lucide-react';
import { BRANDING } from '../config/branding';

interface HeaderProps {
  authEnabled: boolean;
  isAuthenticated: boolean;
  userName?: string;
  userPicture?: string;
  favoritesCount: number;
  onLogin: () => void;
  onLogout: () => void;
  onOpenIndexers: () => void;
  onOpenFavorites: () => void;
  onResetHome: () => void;
}

export function Header({
  authEnabled,
  isAuthenticated,
  userName,
  userPicture,
  favoritesCount,
  onLogin,
  onLogout,
  onOpenIndexers,
  onOpenFavorites,
  onResetHome,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3.5 sm:px-6">
        <button
          type="button"
          onClick={onResetHome}
          className="group flex cursor-pointer items-center gap-3 text-left transition hover:opacity-90"
          title="Voltar para a página inicial"
        >
          <img
            src={BRANDING.logo}
            alt={BRANDING.name}
            className="h-9 w-9 rounded-xl shadow-md shadow-emerald-950/60 transition group-hover:scale-105"
          />
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-white transition group-hover:text-emerald-300">
              {BRANDING.name}
            </h1>
            <p className="text-xs text-slate-400">{BRANDING.tagline}</p>
          </div>
        </button>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenFavorites}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-amber-500/50 hover:text-amber-300"
          >
            <Star
              className={`h-4 w-4 ${
                favoritesCount > 0 ? 'fill-amber-400 text-amber-400' : 'text-amber-400'
              }`}
            />
            <span className="hidden sm:inline">Favoritos</span>
            {favoritesCount > 0 && (
              <span className="rounded-full bg-amber-500/20 px-1.5 py-0.2 text-[11px] font-semibold text-amber-300">
                {favoritesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenIndexers}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-200 transition hover:border-emerald-500/50 hover:text-emerald-300"
          >
            <Database className="h-4 w-4 text-emerald-400" />
            <span className="hidden sm:inline">Indexadores</span>
          </button>

          {authEnabled ? (
            isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div className="hidden items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5 sm:flex">
                  {userPicture ? (
                    <img
                      src={userPicture}
                      alt={userName || 'Usuário'}
                      className="h-5 w-5 rounded-full"
                    />
                  ) : (
                    <User className="h-4 w-4 text-emerald-400" />
                  )}
                  <span className="max-w-[140px] truncate text-xs text-slate-300">
                    {userName || 'Autenticado'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:border-rose-500/50 hover:text-rose-300"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Sair</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onLogin}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400"
              >
                <LogIn className="h-4 w-4" />
                Entrar
              </button>
            )
          ) : (
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-300">
              Modo Local
            </span>
          )}
        </div>
      </div>
    </header>
  );
}
