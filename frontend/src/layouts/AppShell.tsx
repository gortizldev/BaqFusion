import { Outlet } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { DemoDataBanner } from '@/components/feedback/DemoDataBanner';
import { useSidebarState } from '@/hooks/useSidebarState';
import { MobileNavDrawer } from '@/layouts/MobileNavDrawer';
import { Sidebar } from '@/layouts/Sidebar';
import { TopHeader } from '@/layouts/TopHeader';

export function AppShell() {
  const { role, setRole } = useAppContext();
  const { isCollapsed, toggleCollapsed, isMobileOpen, openMobile, closeMobile } =
    useSidebarState();

  return (
    <div className="flex min-h-screen bg-canvas text-ink">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-petrol-800 focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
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

        <DemoDataBanner />

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:py-8"
        >
          <Outlet />
        </main>

        <footer className="border-t border-border bg-surface px-4 py-4 text-xs text-ink-muted sm:px-6">
          <div className="mx-auto flex max-w-7xl flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
            <p>
              <strong>BAQ Fusion 3.0</strong> · Prototipo académico de apoyo a la
              prevención territorial multiamenaza.
            </p>
            <p>
              Interfaz accesible (objetivo WCAG 2.2 AA) · Datos de demostración sintéticos
              y agregados.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
