import { Outlet, useLocation } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { DemoDataBanner } from '@/components/feedback/DemoDataBanner';
import { useSidebarState } from '@/hooks/useSidebarState';
import { MobileNavDrawer } from '@/layouts/MobileNavDrawer';
import { Sidebar } from '@/layouts/Sidebar';
import { TopHeader } from '@/layouts/TopHeader';
import { cn } from '@/utils/cn';

export function AppShell() {
  const location = useLocation();
  const isMapExplorer = location.pathname === '/mapa-riesgos';
  const { role, setRole } = useAppContext();
  const { isCollapsed, toggleCollapsed, isMobileOpen, openMobile, closeMobile } =
    useSidebarState();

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
      />

      <MobileNavDrawer isOpen={isMobileOpen} onClose={closeMobile} role={role} />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopHeader
          role={role}
          onRoleChange={setRole}
          isMobileOpen={isMobileOpen}
          onOpenMobile={openMobile}
        />

        {!isMapExplorer ? <DemoDataBanner /> : null}

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            'flex-1',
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
                Objetivo WCAG 2.2 AA · Referencia estática DATA-002 y filas demo
                agregadas.
              </p>
            </div>
          </footer>
        ) : null}
      </div>
    </div>
  );
}
