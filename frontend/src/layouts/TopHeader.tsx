import { LogIn, Menu, Shield, Users } from 'lucide-react';
import { Link, useLocation } from 'react-router-dom';
import { getGroupForModule, getModuleByPath } from '@/app/navigation';
import { Badge } from '@/components/ui/badge';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ui/ThemeToggle';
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
  const currentGroup = currentModule ? getGroupForModule(currentModule) : undefined;

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-card/95 backdrop-blur-xs">
      <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-2 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobile}
            aria-expanded={isMobileOpen}
            aria-controls="mobile-nav-drawer"
            aria-label="Abrir menú de navegación"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-card text-foreground hover:bg-secondary lg:hidden"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div className="min-w-0 space-y-0.5">
            <Breadcrumb aria-label="Ruta de navegación">
              <BreadcrumbList className="text-xs">
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link to="/">Inicio</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                {currentGroup ? (
                  <>
                    <BreadcrumbSeparator className="hidden sm:inline-flex" />
                    <BreadcrumbItem className="hidden sm:inline-flex">
                      <span>{currentGroup.label}</span>
                    </BreadcrumbItem>
                  </>
                ) : null}
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage className="font-medium">
                    {currentModule ? currentModule.label : 'Página no encontrada'}
                  </BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>

            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-base font-semibold text-foreground sm:text-lg">
                {currentModule ? currentModule.label : 'Página no encontrada'}
              </h1>
              <Badge variant="petrol" className="hidden md:inline-flex">
                Demo · DATA-002
              </Badge>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div
            role="group"
            aria-label="Selector visual de rol"
            className="inline-flex items-center rounded-lg border border-border bg-secondary/70 p-0.5"
          >
            <button
              type="button"
              aria-pressed={role === 'funcionario'}
              onClick={() => onRoleChange('funcionario')}
              className={cn(
                'inline-flex min-h-8 items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                role === 'funcionario'
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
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
                  ? 'bg-primary text-primary-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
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

          <ThemeToggle compact className="hidden sm:inline-flex" />

          <Button
            asChild
            variant="outline"
            size="sm"
            className="hidden sm:inline-flex"
          >
            <Link to="/acceso" aria-label="Acceso institucional">
              <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Acceso</span>
            </Link>
          </Button>
        </div>
      </div>
    </header>
  );
}
