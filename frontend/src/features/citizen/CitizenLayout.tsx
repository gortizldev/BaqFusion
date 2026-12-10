import { Bell, Home, Map, ShieldCheck, User, Wifi, WifiOff, X } from 'lucide-react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/utils/cn';
import { useCitizenSession } from './CitizenSessionContext';

const CITIZEN_NAV = [
  { to: '/ciudadano', label: 'Inicio', icon: Home, end: true },
  { to: '/ciudadano/mapa', label: 'Mapa público', icon: Map, end: false },
  { to: '/ciudadano/alertas', label: 'Alertas', icon: Bell, end: false },
  { to: '/ciudadano/perfil', label: 'Perfil', icon: User, end: false },
];

export function CitizenLayout() {
  const { unreadCount, sseState, latestIncoming, dismissIncoming, markAsRead, selectedLocality } =
    useCitizenSession();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground pb-20 sm:pb-0">
      {/* Encabezado independiente BAQ Citizen */}
      <header className="sticky top-0 z-40 border-b border-petrol-800/30 bg-[#0F4C5C] text-white shadow-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
              <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-sm font-bold leading-tight">BAQ Citizen</p>
              <p className="text-[11px] text-white/80">
                Portal ciudadano · {selectedLocality}
              </p>
            </div>
          </div>

          {/* Navegación escritorio */}
          <nav aria-label="Navegación portal ciudadano" className="hidden items-center gap-1 sm:flex">
            {CITIZEN_NAV.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition',
                      isActive ? 'bg-white text-[#0F4C5C]' : 'text-white/90 hover:bg-white/10',
                    )
                  }
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.to === '/ciudadano/alertas' && unreadCount > 0 ? (
                    <span className="ml-0.5 rounded-full bg-amber-400 px-1.5 py-0.2 text-[10px] font-bold text-slate-950">
                      {unreadCount}
                    </span>
                  ) : null}
                </NavLink>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <span
              title={`Canal en tiempo real SSE: ${sseState}`}
              className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2.5 py-1 text-[11px] font-medium"
            >
              {sseState === 'connected' ? (
                <Wifi className="h-3 w-3 text-emerald-300" aria-hidden="true" />
              ) : (
                <WifiOff className="h-3 w-3 text-amber-200" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {sseState === 'connected'
                  ? 'SSE en vivo'
                  : sseState === 'reconnecting'
                    ? 'Reconectando…'
                    : sseState === 'revoked'
                      ? 'Revocada'
                      : 'Sin canal'}
              </span>
            </span>
            <ThemeToggle />
          </div>
        </div>
      </header>

      {/* Aviso visual inmediato cuando llega una alerta por SSE */}
      {latestIncoming ? (
        <div
          role="alert"
          className="mx-auto mt-3 w-full max-w-5xl px-4"
        >
          <div className="flex flex-col gap-2 rounded-xl border-2 border-amber-500 bg-amber-50 p-4 text-slate-950 shadow-md dark:border-amber-600 dark:bg-amber-950/70 dark:text-amber-50 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="pending" className="whitespace-normal text-left leading-snug">
                  {latestIncoming.alert.drill_label}
                </Badge>
                <span className="text-xs font-semibold uppercase">
                  {latestIncoming.alert.locality}
                </span>
              </div>
              <p className="text-sm font-bold">{latestIncoming.alert.title}</p>
              <p className="text-xs">{latestIncoming.alert.message}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={() => void markAsRead(latestIncoming.alert.id)}
              >
                Marcar como leída
              </Button>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                aria-label="Cerrar aviso"
                onClick={dismissIncoming}
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-5">
        <Outlet />
      </main>

      <footer className="hidden border-t border-border bg-card/60 py-3 text-center text-[11px] text-muted-foreground sm:block">
        BAQ Citizen · Información territorial agregada y simulacros educativos. No reemplaza líneas oficiales 123 / UNGRD.{' '}
        <Link to="/panorama" className="underline hover:text-foreground">
          Acceso funcionarios
        </Link>
      </footer>

      {/* Barra inferior fija para dispositivos móviles */}
      <nav
        aria-label="Navegación móvil ciudadana"
        className="fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-border bg-card/95 backdrop-blur sm:hidden"
      >
        {CITIZEN_NAV.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-medium',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )
              }
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              <span>{item.label}</span>
              {item.to === '/ciudadano/alertas' && unreadCount > 0 ? (
                <span className="absolute right-4 top-1.5 rounded-full bg-amber-500 px-1.5 text-[10px] font-bold text-slate-950">
                  {unreadCount}
                </span>
              ) : null}
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
