import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import type { UserRole } from '@/types/domain';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

async function renderMapExplorer(
  initialRole: UserRole = 'funcionario',
  initialEntry = '/mapa-riesgos',
) {
  const rendered = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider initialRole={initialRole}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  await screen.findByTestId('fallback-2d-map', {}, { timeout: 4000 });
  return rendered;
}

describe('MapExplorerPage (/mapa-riesgos)', () => {
  it('renderiza el explorador con respaldo 2D automático sin errores en entorno sin WebGL', async () => {
    await renderMapExplorer('funcionario');

    expect(screen.getByTestId('fallback-2d-map')).toBeInTheDocument();
    expect(screen.getByText(/14 zonas/i)).toBeInTheDocument();
    expect(screen.getByText(/910 inmuebles/i)).toBeInTheDocument();
  });

  it('selecciona una zona y abre el panel contextual con cierre por Escape', async () => {
    const user = userEvent.setup();
    await renderMapExplorer('funcionario');

    await user.click(screen.getByRole('button', { name: /ZONA-01/i }));

    const panel = screen.getByRole('region', {
      name: /panel contextual del elemento seleccionado/i,
    });
    expect(within(panel).getByText(/sector cauce sur/i)).toBeInTheDocument();
    expect(within(panel).getByText(/las brisas/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('region', {
        name: /panel contextual del elemento seleccionado/i,
      }),
    ).not.toBeInTheDocument();
  });

  it('busca un inmueble en modo funcionario y muestra sus 14 campos operativos y BAQ Data Confidence', async () => {
    const user = userEvent.setup();
    await renderMapExplorer('funcionario');

    const searchInput = screen.getByRole('searchbox', {
      name: /buscador territorial/i,
    });
    await user.type(searchInput, 'INM-0023');

    const option = await screen.findByRole('button', { name: /INM-0023/i });
    await user.click(option);

    const panel = screen.getByRole('region', {
      name: /panel contextual del elemento seleccionado/i,
    });
    expect(within(panel).getByText('INM-0023')).toBeInTheDocument();
    expect(within(panel).getByText(/baq data confidence/i)).toBeInTheDocument();
    expect(within(panel).getByText(/prioridad intervención/i)).toBeInTheDocument();
    expect(within(panel).getByText(/prioridad inspección/i)).toBeInTheDocument();
    expect(within(panel).getByText(/población agregada autorizada/i)).toBeInTheDocument();
    expect(within(panel).getByText(/pendiente plan-001/i)).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /ficha completa/i })).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /simulador/i })).toBeInTheDocument();
  });

  it('desactiva el modo 3D cuando está activo el respaldo sin WebGL', async () => {
    await renderMapExplorer('funcionario');

    expect(screen.getByRole('button', { name: /^3D$/i })).toBeDisabled();
    expect(screen.getByTestId('fallback-2d-map')).toBeInTheDocument();
  });

  it('mantiene 2D activo si una URL solicita 3D pero WebGL no está disponible', async () => {
    await renderMapExplorer('funcionario', '/mapa-riesgos?view=3d');

    expect(screen.getByRole('button', { name: /^2D$/i })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: /^3D$/i })).toBeDisabled();
    expect(screen.getByText(/respaldo 2d/i)).toBeInTheDocument();
  });

  it('permite abrir selector de capas, alternar capas activas y distinguir capas pendientes', async () => {
    const user = userEvent.setup();
    await renderMapExplorer('funcionario');

    await user.click(screen.getByRole('button', { name: /^capas$/i }));

    const layersRegion = screen.getByRole('region', {
      name: /selector de capas territoriales/i,
    });
    expect(within(layersRegion).getByText(/estaciones de lluvia/i)).toBeInTheDocument();
    expect(within(layersRegion).getByText(/vulnerabilidad social por zona/i)).toBeInTheDocument();

    const vulnCheckbox = within(layersRegion).getByLabelText(
      /vulnerabilidad social por zona/i,
    );
    expect(vulnCheckbox).toBeDisabled();
  });

  it('aplica privacidad en consulta pública: sin puntos de inmuebles y muestra Dato protegido en zonas suprimidas', async () => {
    const user = userEvent.setup();
    await renderMapExplorer('funcionario');

    // Cambiar a rol Consulta pública desde TopHeader
    await user.click(screen.getByRole('button', { name: /consulta pública/i }));

    expect(screen.queryByText(/910 inmuebles/i)).not.toBeInTheDocument();
    expect(screen.getByText(/vista pública agregada · sin puntos/i)).toBeInTheDocument();

    // Buscar un inmueble en consulta pública no debe arrojar puntos individuales
    const searchInput = screen.getByRole('searchbox', {
      name: /buscador territorial/i,
    });
    await user.type(searchInput, 'INM-0001');
    expect(screen.getByText(/sin coincidencias para "inm-0001"/i)).toBeInTheDocument();
    await user.clear(searchInput);

    // Seleccionar ZONA-12 (suprimida en vista pública)
    await user.click(screen.getByRole('button', { name: /ZONA-12/i }));
    const panel = screen.getByRole('region', {
      name: /panel contextual del elemento seleccionado/i,
    });
    expect(within(panel).getByText(/dato protegido/i)).toBeInTheDocument();
  });
});
