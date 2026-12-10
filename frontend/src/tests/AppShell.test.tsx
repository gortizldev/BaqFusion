import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { NAV_MODULES } from '@/app/navigation';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

function renderAtRoute(initialEntry = '/panorama') {
  return render(
    <ThemeProvider defaultTheme="light">
      <AppProvider>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
}

describe('AppShell y navegación principal', () => {
  it('renderiza enlace para saltar al contenido, breadcrumbs y los 12 módulos agrupados en modo funcionario', () => {
    renderAtRoute('/panorama');

    expect(
      screen.getByRole('link', { name: /saltar al contenido principal/i }),
    ).toHaveAttribute('href', '#main-content');

    expect(
      screen.getByRole('navigation', { name: /ruta de navegación/i }),
    ).toBeInTheDocument();

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    for (const mod of NAV_MODULES) {
      expect(within(nav).getByRole('link', { name: mod.label })).toBeInTheDocument();
    }
  });

  it('permite colapsar y expandir la barra lateral en escritorio actualizando aria-expanded', async () => {
    const user = userEvent.setup();
    renderAtRoute('/panorama');

    const collapseBtn = screen.getByRole('button', { name: /contraer menú lateral/i });
    expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(collapseBtn);

    const expandBtn = screen.getByRole('button', { name: /expandir menú lateral/i });
    expect(expandBtn).toHaveAttribute('aria-expanded', 'false');
  });

  it('abre y cierra el menú móvil con botón y tecla Escape', async () => {
    const user = userEvent.setup();
    renderAtRoute('/panorama');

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

  it('marca claramente los módulos pendientes al navegar hacia ellos', async () => {
    const user = userEvent.setup();
    renderAtRoute('/panorama');

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    await user.click(
      within(nav).getByRole('link', { name: /^informes$/i }),
    );

    expect(screen.getByText(/pendiente de implementación/i)).toBeInTheDocument();
    expect(screen.getByText(/tarea ui-003 \/ qa-001/i)).toBeInTheDocument();
  });

  it('oculta módulos internos en vista de consulta pública y protege rutas restringidas', async () => {
    const user = userEvent.setup();
    renderAtRoute('/inmuebles');

    expect(
      await screen.findByRole('heading', {
        name: /property intelligence · inmuebles y baq explain/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /consulta pública/i }));

    const nav = screen.getByRole('navigation', { name: /navegación principal/i });
    expect(
      within(nav).queryByRole('link', { name: /^inmuebles$/i }),
    ).not.toBeInTheDocument();
    expect(
      within(nav).queryByRole('link', { name: /visitas de campo/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(/módulo reservado para funcionarios autorizados/i),
    ).toBeInTheDocument();
  });
});
