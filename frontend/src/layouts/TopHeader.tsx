import { Menu, Shield, Users } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import { getModuleByPath } from '@/app/navigation';
import { TooltipHint } from '@/components/ui/TooltipHint';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';

interface TopHeaderProps {
  role: UserRole;
  onRoleChange: (role: UserRole) => void;
  isMobileOpen: boolean;
  onOpenMobile: () => void;
}

export function TopHeader({
  role,
  onRoleChange,
  isMobileOpen,
  onOpenMobile,
}: TopHeaderProps) {
  const location = useLocation();
  const currentModule = getModuleByPath(location.pathname);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-surface/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-expanded={isMobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Abrir menú de navegación"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-ink hover:bg-canvas lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wider text-petrol-800">
              BAQ Fusion · Plataforma territorial
            </p>
            <h1 className="truncate text-base font-semibold text-ink sm:text-lg">
              {currentModule ? currentModule.label : 'Página no encontrada'}
            </h1>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label="Selector visual de rol"
            className="inline-flex items-center rounded-lg border border-border bg-canvas p-1"
          >
            <button
              type="button"
              aria-pressed={role === 'funcionario'}
              onClick={() => onRoleChange('funcionario')}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                role === 'funcionario'
                  ? 'bg-petrol-800 text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              <Shield className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Funcionario</span>
            </button>
            <button
              type="button"
              aria-pressed={role === 'publico'}
              onClick={() => onRoleChange('publico')}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                role === 'publico'
                  ? 'bg-petrol-800 text-white shadow-xs'
                  : 'text-ink-muted hover:text-ink',
              )}
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Consulta pública</span>
            </button>
          </div>

          <TooltipHint
            label="Selector de rol"
            content="Permite previsualizar la interfaz en modo Funcionario o Consulta pública agregada. La autorización definitiva se aplicará en el servidor (FastAPI en API-001)."
          />
        </div>
      </div>
    </header>
  );
}
