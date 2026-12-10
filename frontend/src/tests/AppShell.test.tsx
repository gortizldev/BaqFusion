import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NAV_MODULES } from '@/app/navigation';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import { mockServerSession } from './serverSessionMock';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

async function renderAtRoute(initialEntry = '/panorama', portal: 'government' | 'citizen' = 'government',
  route?: typeof fetch) {
  mockServerSession(route, { portal });
  const view = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  if (portal === 'citizen' && initialEntry === '/inmuebles') await screen.findByRole('heading', { name: 'Acceso denegado' });
  else await screen.findByRole('link', { name: 'Mi perfil' });
  return view;
}

describe('AppShell y navegación principal', () => {
  it('renderiza enlace para saltar al contenido, breadcrumbs y los módulos disponibles por permiso', async () => {
    await renderAtRoute('/panorama');

    expect(
      screen.getByRole('link', { name: /saltar al contenido principal/i }),
    ).toHaveAttribute('href', '#main-content');

    expect(
      screen.getByRole('navigation', { name: /ruta de navegación/i }),
    ).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    for (const mod of NAV_MODULES.filter((module) => module.requiredPermission && module.allowedRoles.includes('funcionario'))) {
      expect(within(nav).getByRole('link', { name: mod.label })).toBeInTheDocument();
    }
  });

  it('permite colapsar y expandir la barra lateral en escritorio actualizando aria-expanded', async () => {
    const user = userEvent.setup();
    await renderAtRoute('/panorama');

    const collapseBtn = screen.getByRole('button', { name: /contraer menú lateral/i });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(collapseBtn);

    const expandBtn = screen.getByRole('button', { name: /expandir menú lateral/i });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre y cierra el menú móvil con botón y tecla Escape', async () => {
    const user = userEvent.setup();
    await renderAtRoute('/panorama');

    const openMenuBtn = screen.getByRole('button', {
      name: /abrir menú de navegación/i,
    });
    await user.click(openMenuBtn);

    expect(
      screen.getByRole('dialog', { name: /menú de navegación/i }),
    ).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('dialog', { name: /menú de navegación/i }),
    ).not.toBeInTheDocument();
  });

  it('abre la administración de acceso al navegar desde la barra lateral', async () => {
    const user = userEvent.setup();
    const route = (async (input: RequestInfo | URL) => {
      const path = new URL(String(input), 'http://127.0.0.1:8002').pathname;
      if (path.endsWith('/admin/users')) {
        return Response.json({ items: [], total: 0, page: 1, limit: 20, roles: [] });
      }
      if (path.endsWith('/admin/audit')) return Response.json({ items: [], total: 0 });
      return Response.json({});
    }) as typeof fetch;
    await renderAtRoute('/panorama', 'government', route);

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    await user.click(
      within(nav).getByRole('link', { name: /^administración$/i }),
    );

    expect(await screen.findByRole('heading', { name: 'BAQ Access Control' })).toBeInTheDocument();
  });

  it('deniega al ciudadano la ruta directa de inmuebles', async () => {
    await renderAtRoute('/inmuebles', 'citizen');
    expect(await screen.findByRole('heading', { name: 'Acceso denegado' })).toBeInTheDocument();
    expect(screen.getByText(/no tiene permiso para abrir este módulo/i)).toBeInTheDocument();
  });
});
