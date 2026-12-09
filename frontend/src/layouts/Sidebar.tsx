import { NavLink } from 'react-router-dom';
import { PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { isModuleAllowedForRole, NAV_GROUPS, NAV_MODULES } from '@/app/navigation';
import { ModuleIcon } from '@/components/ui/ModuleIcon';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';

interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  role: UserRole;
}

export function Sidebar({ isCollapsed, onToggleCollapse, role }: SidebarProps) {
  return (
    <aside
      aria-label="Barra lateral de navegación"
      className={cn(
        'hidden shrink-0 border-r border-border bg-surface transition-[width] duration-200 lg:flex lg:flex-col',
        isCollapsed ? 'w-20' : 'w-80',
      )}
    >
      <div className="flex h-16 items-center justify-between border-b border-border px-4">
        <div className={cn('flex items-center gap-3 overflow-hidden', isCollapsed && 'justify-center')}>
          <BaqFusionMark className="h-9 w-9 shrink-0" />
          {!isCollapsed ? (
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-petrol-900">
                BAQ Fusion 3.0
              </p>
              <p className="truncate text-xs text-ink-muted">Prevención territorial</p>
            </div>
          ) : null}
        </div>

        <button
          type="button"
          onClick={onToggleCollapse}
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          title={isCollapsed ? 'Expandir menú lateral' : 'Contraer menú lateral'}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors hover:bg-canvas-subtle hover:text-ink"
        >
          {isCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV_GROUPS.map((group) => {
          const items = NAV_MODULES.filter(
            (mod) => mod.group === group.id && isModuleAllowedForRole(mod, role),
          );

          if (items.length === 0) {
            return null;
          }

          return (
            <div key={group.id} className="space-y-1.5">
              {!isCollapsed ? (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-ink-muted">
                  {group.label}
                </p>
              ) : (
                <div className="mx-auto h-px w-8 bg-border" aria-hidden="true" />
              )}

              <ul className="space-y-1">
                {items.map((item) => (
                  <li key={item.id}>
                    <NavLink
                      to={item.path}
                      end={item.path === '/'}
                      title={
                        isCollapsed
                          ? `${item.label}${item.status === 'pending' ? ' (Pendiente)' : ''}`
                          : undefined
                      }
                      aria-label={item.label}
                      aria-description={
                        item.status === 'pending'
                          ? 'Módulo pendiente de implementación'
                          : undefined
                      }
                      className={({ isActive }) =>
                        cn(
                          'group flex min-h-10 items-center justify-between gap-2 rounded-lg border-l-4 px-2.5 py-2 text-sm transition-colors',
                          isCollapsed && 'justify-center px-2',
                          isActive
                            ? 'border-l-petrol-800 bg-petrol-50 font-semibold text-petrol-950'
                            : 'border-l-transparent text-ink-muted hover:bg-canvas hover:text-ink',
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
                          className="shrink-0 rounded-full border border-border bg-canvas px-2 py-0.5 text-[10px] font-medium text-ink-muted"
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

      {!isCollapsed ? (
        <div className="border-t border-border bg-canvas/70 px-4 py-3 text-xs text-ink-muted">
          <p className="font-medium text-ink">
            {role === 'funcionario' ? 'Vista: Funcionario' : 'Vista: Consulta pública'}
          </p>
          <p className="mt-0.5 leading-snug">
            {role === 'publico'
              ? 'Solo se muestran módulos con información agregada por zona.'
              : 'Incluye módulos operativos y de planificación territorial.'}
          </p>
        </div>
      ) : null}
    </aside>
  );
}
