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

async function renderAtRoute(
  initialEntry = '/panorama',
  initialRole: UserRole = 'funcionario',
) {
  const view = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider initialRole={initialRole}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  if (initialEntry === '/panorama') {
    await screen.findByRole('heading', { name: /indicadores clave del territorio/i });
  }
  return view;
}

describe('Dashboard de Inteligencia Territorial (/panorama) y Consulta Pública', () => {
  it('renderiza los indicadores verificados y separa 910 inmuebles únicos de 929 evaluaciones', async () => {
    await renderAtRoute('/panorama', 'funcionario');

    expect(
      screen.getByRole('heading', { name: /panorama territorial/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/corte: 2026-12-09/i)).toBeInTheDocument();
    expect(screen.getByText(/datos sintéticos · muestra validada/i)).toBeInTheDocument();

    const kpiSection = screen.getByRole('region', {
      name: /indicadores clave del territorio/i,
    });
    expect(within(kpiSection).getByText('910')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/1\.220 hogares agregados/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('4.560')).toBeInTheDocument();
    expect(within(kpiSection).getByText('14')).toBeInTheDocument();
    expect(within(kpiSection).getByText('929')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/891 calculadas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText(/28 altas/i)).toBeInTheDocument();
    // Ausencia de niveles críticos inventados: exactamente 0 críticas
    expect(within(kpiSection).getByText(/0 críticas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('38')).toBeInTheDocument();
    expect(within(kpiSection).getByText('39')).toBeInTheDocument();
    expect(
      within(kpiSection).getByText(/distinto de 929 evaluaciones/i),
    ).toBeInTheDocument();
  });

  it('muestra distribución de riesgo verificada (663/200/28/0 y 38 no evaluables) y las 14 zonas de PLAN-001', async () => {
    await renderAtRoute('/panorama', 'funcionario');

    expect(screen.getByText(/distribución de riesgo \(risk-001\)/i)).toBeInTheDocument();
    expect(screen.getByText('663')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText(/891 \/ 929 calculadas/i)).toBeInTheDocument();

    expect(
      screen.getByText(/zonas prioritarias \(ranking plan-001 · 14 de 14\)/i),
    ).toBeInTheDocument();
    const table = screen.getByRole('table');
    expect(within(table).getByText('ZI-05')).toBeInTheDocument();
    expect(within(table).getByText('ZD-01')).toBeInTheDocument();
    expect(within(table).getByText('ZF-02')).toBeInTheDocument();
    // Ninguna zona tiene críticos inventados (> 0)
    expect(within(table).getAllByText('0 crít.').length).toBe(14);
  });

  it('muestra prioridades de inspección independientes del riesgo y BAQ Data Confidence', async () => {
    await renderAtRoute('/panorama', 'funcionario');

    expect(
      screen.getByText(/la prioridad de inspección es independiente del nivel de riesgo/i),
    ).toBeInTheDocument();
    expect(screen.getByText('181')).toBeInTheDocument();
    expect(screen.getByText('623')).toBeInTheDocument();
    expect(screen.getByText('67')).toBeInTheDocument();
    expect(screen.getByText('39 de 41')).toBeInTheDocument();
    expect(screen.getAllByText('153').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('37').length).toBeGreaterThanOrEqual(1);

    expect(
      screen.getByText(
        /baq data confidence no es una probabilidad de seguridad ni de riesgo/i,
      ),
    ).toBeInTheDocument();
  });

  it('filtra por amenaza y zona mostrando "Sin información" para desgloses no publicados en lugar de 0', async () => {
    const user = userEvent.setup();
    await renderAtRoute('/panorama', 'funcionario');

    const hazardGroup = screen.getByRole('group', {
      name: /selector de amenaza territorial/i,
    });
    await user.click(
      within(hazardGroup).getByRole('button', { name: /inundaciones/i }),
    );
    const kpiSection = screen.getByRole('region', {
      name: /indicadores clave del territorio/i,
    });
    expect(await within(kpiSection).findByText('480')).toBeInTheDocument();
    expect(within(kpiSection).getByText('491')).toBeInTheDocument();
    expect(within(kpiSection).getByText('2.498')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/20 altas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText(/0 críticas/i)).toBeInTheDocument();

    // Seleccionar zona ZI-05 mediante el selector de zona
    const zoneSelect = screen.getByLabelText(/zona de amenaza \(plan-001\)/i);
    await user.selectOptions(zoneSelect, 'ZI-05');

    expect(await within(kpiSection).findByText('85')).toBeInTheDocument();
    expect(within(kpiSection).getByText('93')).toBeInTheDocument();
    expect(within(kpiSection).getByText('493')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/7 altas/i)).toBeInTheDocument();
    // Datos no publicados a nivel de zona muestran "Sin información" y no 0
    expect(screen.getAllByText('Sin información').length).toBeGreaterThanOrEqual(3);

    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    expect(await within(kpiSection).findByText('910')).toBeInTheDocument();
  });

  it('soporta estados de carga, error (con reintento) y vacío (con restablecer filtros)', async () => {
    const user = userEvent.setup();
    await renderAtRoute('/panorama', 'funcionario');

    await user.click(screen.getByRole('button', { name: /^cargando$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(
      /cargando panorama territorial/i,
    );

    await user.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /no pudimos cargar la información/i,
    );
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(
      await screen.findByRole('heading', { name: /indicadores clave del territorio/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sin datos$/i }));
    expect(
      screen.getByText(/no hay registros disponibles para esta selección/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    expect(
      await screen.findByRole('heading', { name: /indicadores clave del territorio/i }),
    ).toBeInTheDocument();
  });

  it('reutiliza el visor MapLibre (respaldo 2D en jsdom) e incluye los 6 accesos operativos', async () => {
    await renderAtRoute('/panorama', 'funcionario');

    expect(await screen.findByTestId('fallback-2d-map')).toBeInTheDocument();

    const actionsRegion = screen.getByRole('region', {
      name: /acciones operativas y módulos conectados/i,
    });
    const links = within(actionsRegion).getAllByRole('link');
    const hrefs = links.map((l) => l.getAttribute('href'));

    expect(hrefs).toEqual(
      expect.arrayContaining([
        '/mapa-riesgos',
        '/inmuebles',
        '/planes-prevencion',
        '/simulador',
        '/optimizacion',
        '/monitoreo',
      ]),
    );
  });

  it('protege privacidad operativa en modo consulta pública y en /consulta-publica', async () => {
    await renderAtRoute('/panorama', 'publico');

    expect(screen.getByText(/solo polígonos de zona/i)).toBeInTheDocument();
    expect(screen.getByText(/uso funcionario/i)).toBeInTheDocument();
    expect(
      screen.getByText(
        /la programación detallada de visitas e inspecciones por predio es un instrumento operativo reservado/i,
      ),
    ).toBeInTheDocument();

    await renderAtRoute('/consulta-publica', 'publico');
    expect(
      screen.getByRole('heading', {
        name: /consulta ciudadana agregada por zona y barrio/i,
      }),
    ).toBeInTheDocument();
  });
});
