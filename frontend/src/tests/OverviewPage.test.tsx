import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { appRoutes } from '@/app/router';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

function renderAtRoute(initialEntry = '/') {
  return render(
    <AppProvider>
      <MemoryRouter initialEntries={[initialEntry]}>
        <AppRoutesView />
      </MemoryRouter>
    </AppProvider>,
  );
}

describe('OverviewPage y PublicLookupPage', () => {
  it('comunica el propósito de BAQ Fusion y muestra aviso explícito de datos de demostración', () => {
    renderAtRoute('/');

    expect(
      screen.getByRole('heading', {
        name: /anticipa riesgos, entiende sus causas y prioriza medidas preventivas/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('region', { name: /aviso de datos de demostración/i }),
    ).toHaveTextContent(/datos de demostración/i);
  });

  it('actualiza indicadores y zonas prioritarias al cambiar entre las tres amenazas', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    await user.click(screen.getByRole('button', { name: /inundación/i }));
    expect(
      screen.getByRole('heading', {
        name: /panorama de riesgo · inundación por desbordamiento/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/sector cauce sur/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /deslizamiento/i }));
    expect(
      screen.getByRole('heading', {
        name: /panorama de riesgo · deslizamiento/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/ladera alta norte/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /incendio vegetal/i }));
    expect(
      screen.getByRole('heading', {
        name: /panorama de riesgo · incendio de cobertura vegetal/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/borde forestal oriente/i).length).toBeGreaterThan(0);
  });

  it('permite probar estados de carga, error (con recuperación) y ausencia de datos', async () => {
    const user = userEvent.setup();
    renderAtRoute('/');

    await user.click(screen.getByRole('button', { name: /^cargando$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(/cargando información territorial/i);

    await user.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(/no pudimos cargar la información/i);

    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(screen.getByText(/zonas monitoreadas/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sin datos/i }));
    expect(
      screen.getByText(/no hay registros disponibles para esta selección/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    expect(screen.getByText(/zonas monitoreadas/i)).toBeInTheDocument();
  });

  it('muestra consulta pública agregada por zona sin registros individuales de hogares', () => {
    renderAtRoute('/consulta-publica');

    expect(
      screen.getByRole('heading', {
        name: /consulta ciudadana agregada por zona y barrio/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/no incluye nombres, números telefónicos, direcciones exactas/i),
    ).toBeInTheDocument();
  });
});
