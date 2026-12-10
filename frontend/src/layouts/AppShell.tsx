import { useCallback, useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { DemoDataBanner } from '@/components/feedback/DemoDataBanner';
import { CommandPalette } from '@/components/shell/CommandPalette';
import { SystemStatusDrawer } from '@/components/shell/SystemStatusDrawer';
import { useSidebarState } from '@/hooks/useSidebarState';
import { MobileNavDrawer } from '@/layouts/MobileNavDrawer';
import { Sidebar } from '@/layouts/Sidebar';
import { TopHeader } from '@/layouts/TopHeader';
import { cn } from '@/utils/cn';

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const isMapExplorer = location.pathname === '/mapa-riesgos';
  const isObservationPage = ['/monitoreo', '/analisis-historico'].includes(location.pathname);
  const isCopilotPage = location.pathname === '/copilot';
  const isReportsPage = location.pathname === '/informes';
  const { role, permissions } = useAppContext();
  const [commandOpen, setCommandOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const closeCommand = useCallback(() => setCommandOpen(false), []);
  const { isCollapsed, toggleCollapsed, isMobileOpen, openMobile, closeMobile } =
    useSidebarState();

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen((current) => !current);
      }
    };
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, []);

  useEffect(() => {
    const handleAccessDenied = () => navigate('/acceso-denegado');
    window.addEventListener('baq:access-denied', handleAccessDenied);
    return () => window.removeEventListener('baq:access-denied', handleAccessDenied);
  }, [navigate]);

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      <Sidebar
        isCollapsed={isCollapsed}
        onToggleCollapse={toggleCollapsed}
        role={role}
        permissions={permissions}
      />

      <MobileNavDrawer isOpen={isMobileOpen} onClose={closeMobile} role={role} permissions={permissions} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          isMobileOpen={isMobileOpen}
          onOpenMobile={openMobile}
          onOpenCommand={() => setCommandOpen(true)}
          onOpenDiagnostics={() => setDiagnosticsOpen(true)}
        />

        {!isMapExplorer && !isReportsPage ? <DemoDataBanner message={isCopilotPage
          ? 'BAQ Copilot consulta el snapshot sintético DATA-002 mediante FastAPI. Consulta la disponibilidad de QVAC en el módulo.'
          : isObservationPage
            ? 'Muestra sintética DATA-002 consultada mediante FastAPI. Las fechas corresponden a los registros de origen.'
            : undefined} /> : null}

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'flex-1 motion-enter',
            isMapExplorer
              ? 'flex min-h-0 w-full flex-col p-0'
              : 'mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:py-8',
          )}
        >
          <Outlet />
        </main>

        {!isMapExplorer ? (
          <footer className="border-t border-border bg-card px-4 py-4 text-xs text-muted-foreground sm:px-6">
            <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
              <p>
                <strong className="text-foreground">BAQ Fusion 3.0</strong> · Prototipo
                académico de apoyo a la prevención territorial multiamenaza.
              </p>
              <p>
                Objetivo WCAG 2.2 AA{isReportsPage ? '.' : ' · Referencia estática DATA-002 y filas demo agregadas.'}
              </p>
            </div>
          </footer>
        ) : null}
      </div>
      <CommandPalette
        open={commandOpen}
        onClose={closeCommand}
        onOpenDiagnostics={() => setDiagnosticsOpen(true)}
      />
      <SystemStatusDrawer open={diagnosticsOpen} onClose={() => setDiagnosticsOpen(false)} />
    </div>
  );
}
