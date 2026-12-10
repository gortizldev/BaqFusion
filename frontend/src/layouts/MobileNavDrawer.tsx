import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { LogIn, LogOut, UserRound, X } from 'lucide-react';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { isModuleAllowedForSession, NAV_GROUPS, NAV_MODULES } from '@/app/navigation';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
import type { UserRole } from '@/types/domain';
import { useAppContext } from '@/app/providers/AppContext';
import { cn } from '@/utils/cn';

interface MobileNavDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  role: UserRole;
  permissions: ReadonlySet<string>;
}

export function MobileNavDrawer({ isOpen, onClose, role, permissions }: MobileNavDrawerProps) {
  const { session, logout } = useAppContext();
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;

    const previousFocus = document.activeElement as HTMLElement | null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex lg:hidden">
      <div
        className="fixed inset-0 bg-petrol-950/50 backdrop-blur-[1px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div
        id="mobile-nav-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Menú de navegación"
        className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground shadow-xl"
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-4">
          <Link to="/" onClick={onClose} className="flex items-center gap-3">
            <BaqFusionMark className="h-8 w-8 shrink-0" />
            <div>
              <p className="text-sm font-bold text-sidebar-foreground">BAQ Fusion 3.0</p>
              <p className="text-xs text-muted-foreground">Centro territorial</p>
            </div>
          </Link>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Cerrar menú de navegación"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Navegación móvil"
          className="flex-1 space-y-5 overflow-y-auto px-3 py-4"
        >
          {NAV_GROUPS.map((group) => {
            const items = NAV_MODULES.filter(
              (mod) => mod.group === group.id && isModuleAllowedForSession(mod, role, permissions),
            );

            if (items.length === 0) {
              return null;
            }

            return (
              <div key={group.id} className="space-y-1.5">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  {group.label}
                </p>
                <ul className="space-y-1">
                  {items.map((item) => (
                    <li key={item.id}>
                      <NavLink
                        to={item.path}
                        aria-label={item.label}
                        aria-description={
                          item.status === 'pending'
                            ? 'Módulo pendiente de implementación'
                            : undefined
                        }
                        onClick={onClose}
                        className={({ isActive }) =>
                          cn(
                            'flex min-h-11 items-center justify-between gap-2 rounded-lg border-l-4 px-3 py-2 text-sm transition-colors',
                            isActive
                              ? 'border-l-sidebar-primary bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                              : 'border-l-transparent text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                          )
                        }
                      >
                        <span className="flex items-center gap-2.5">
                          <ModuleIcon name={item.iconName} className="h-4 w-4 shrink-0" />
                          <span>{item.label}</span>
                        </span>
                        {item.status === 'pending' ? (
                          <span
                            aria-hidden="true"
                            className="rounded-full border border-sidebar-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            Pendiente
                          </span>
                        ) : null}
                      </NavLink>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-sidebar-border p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-muted-foreground">Apariencia</span>
            <ThemeToggle compact />
          </div>
          {session ? <>
            <Link to="/perfil" onClick={onClose} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-accent">
              <UserRound className="size-4" aria-hidden="true" /> Mi perfil
            </Link>
            <button type="button" onClick={() => { onClose(); void logout().catch(() => undefined); }} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-accent">
              <LogOut className="size-4" aria-hidden="true" /> Cerrar sesión
            </button>
          </> : <Link to="/acceso" onClick={onClose} className="flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium text-foreground hover:bg-accent">
            <LogIn className="h-4 w-4" aria-hidden="true" /> Iniciar sesión
          </Link>}
        </div>
      </div>
    </div>
  );
}
