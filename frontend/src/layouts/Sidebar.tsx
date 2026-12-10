import { useEffect } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { isModuleAllowedForSession, NAV_GROUPS, NAV_MODULES } from '@/app/navigation';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  role: UserRole;
  permissions: ReadonlySet<string>;
}

export function Sidebar({ isCollapsed, onToggleCollapse, role, permissions }: SidebarProps) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 'b' && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        onToggleCollapse();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onToggleCollapse]);

  return (
    <TooltipProvider delayDuration={150}>
      <aside
        aria-label="Barra lateral de navegación"
        className={cn(
          'hidden shrink-0 border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-[width] duration-200 lg:flex lg:flex-col',
          isCollapsed ? 'w-[68px]' : 'w-[232px]',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-sidebar-border px-3.5">
          <Link
            to="/"
            className={cn(
              'flex min-w-0 items-center gap-3 rounded-lg p-1 transition-colors hover:bg-sidebar-accent/70',
              isCollapsed && 'justify-center',
            )}
            aria-label="Ir al inicio de BAQ Fusion 3.0"
          >
            <BaqFusionMark className="h-8 w-8 shrink-0" />
            {!isCollapsed ? (
              <div className="min-w-0">
                <p className="truncate text-sm font-bold tracking-tight text-sidebar-foreground">
                  BAQ Fusion 3.0
                </p>
                <p className="truncate text-xs text-muted-foreground">
                  Centro territorial
                </p>
              </div>
            ) : null}
          </Link>

          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-expanded={!isCollapsed}
                aria-label={
                  isCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'
                }
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </TooltipTrigger>
            <TooltipContent side="right">
              {isCollapsed ? 'Expandir barra (Ctrl+B)' : 'Contraer barra (Ctrl+B)'}
            </TooltipContent>
          </Tooltip>
        </div>

        <nav
          aria-label="Navegación principal"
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
                {!isCollapsed ? (
                  <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                    {group.label}
                  </p>
                ) : (
                  <div className="mx-auto h-px w-8 bg-sidebar-border" aria-hidden="true" />
                )}

                <ul className="space-y-1">
                  {items.map((item) => {
                    const linkElement = (
                      <NavLink
                        to={item.path}
                        aria-label={item.label}
                        aria-description={
                          item.status === 'pending'
                            ? 'Módulo pendiente de implementación'
                            : undefined
                        }
                        className={({ isActive }) =>
                          cn(
                            'group flex min-h-9 items-center justify-between gap-2 rounded-md border-l-2 px-2.5 py-2 text-[13px] transition-colors',
                            isCollapsed && 'justify-center px-2',
                            isActive
                              ? 'border-l-sidebar-primary bg-sidebar-accent font-semibold text-sidebar-accent-foreground'
                              : 'border-l-transparent text-muted-foreground hover:bg-sidebar-accent/50 hover:text-sidebar-foreground',
                          )
                        }
                      >
                        <span className="flex min-w-0 items-center gap-2.5">
                          <ModuleIcon
                            name={item.iconName}
                            className="h-4 w-4 shrink-0"
                          />
                          {!isCollapsed ? (
                            <span className="truncate">{item.label}</span>
                          ) : null}
                        </span>

                        {!isCollapsed && item.status === 'pending' ? (
                          <span
                            aria-hidden="true"
                            className="shrink-0 rounded-full border border-sidebar-border bg-background px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                          >
                            Pendiente
                          </span>
                        ) : null}
                      </NavLink>
                    );

                    return (
                      <li key={item.id}>
                        {isCollapsed ? (
                          <Tooltip>
                            <TooltipTrigger asChild>{linkElement}</TooltipTrigger>
                            <TooltipContent side="right">
                              {item.label}
                              {item.status === 'pending' ? ' · Pendiente' : ''}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          linkElement
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            );
          })}
        </nav>

        {!isCollapsed ? (
          <div className="border-t border-sidebar-border bg-secondary/40 px-4 py-3 text-xs text-muted-foreground">
            <p className="font-semibold text-sidebar-foreground">
              {role === 'funcionario' ? 'Vista: Funcionario' : 'Vista: Consulta pública'}
            </p>
            <p className="mt-0.5 leading-snug">
              {role === 'publico'
                ? 'Solo módulos con información agregada por zona.'
                : 'Incluye módulos operativos y de planificación.'}
            </p>
          </div>
        ) : null}
      </aside>
    </TooltipProvider>
  );
}
