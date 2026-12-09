import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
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

describe('OverviewPage (/panorama) y PublicLookupPage', () => {
  it('muestra el panorama territorial con conteos DATA-002, BAQ Data Confidence y aviso demo', () => {
    renderAtRoute('/panorama');

    expect(
      screen.getByRole('heading', { name: /panorama territorial/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('region', { name: /aviso de datos de demostración/i }),
    ).toHaveTextContent(/data-002/i);

    expect(screen.getByText('910')).toBeInTheDocument();
    expect(screen.getByText('4.560')).toBeInTheDocument();
    expect(screen.getByText('865')).toBeInTheDocument();
    expect(screen.getByText('431')).toBeInTheDocument();
    expect(screen.getByText('85')).toBeInTheDocument();
    expect(screen.getByText(/139 eventos/i)).toBeInTheDocument();
    expect(screen.getByText(/2\.880 obs\. de lluvia/i)).toBeInTheDocument();

    expect(
      screen.getByText(/baq data confidence · calidad e integridad de datos/i),
    ).toBeInTheDocument();
    expect(screen.getByText('37')).toBeInTheDocument();
    expect(screen.getByText('41')).toBeInTheDocument();
    expect(screen.getByText('39')).toBeInTheDocument();
    expect(screen.getByText('153')).toBeInTheDocument();
    expect(screen.getByText('13')).toBeInTheDocument();
    expect(
      screen.getByText(/no representan probabilidad de desastre ni un nivel de riesgo/i),
    ).toBeInTheDocument();
  });

  it('actualiza el contexto de amenaza y las filas de demostración al cambiar entre las tres amenazas', async () => {
    const user = userEvent.setup();
    renderAtRoute('/panorama');

    await user.click(screen.getByRole('button', { name: /inundaciones/i }));
    expect(screen.getByText(/amenaza seleccionada: inundaciones/i)).toBeInTheDocument();
    expect(screen.getAllByText(/sector cauce sur/i).length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: /deslizamientos/i }));
    expect(
      screen.getByText(/amenaza seleccionada: deslizamientos/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/ladera alta norte/i).length).toBeGreaterThan(0);

    await user.click(
      screen.getByRole('button', { name: /incendios de cobertura vegetal/i }),
    );
    expect(
      screen.getByText(/amenaza seleccionada: incendios de cobertura vegetal/i),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/borde forestal oriente/i).length).toBeGreaterThan(0);
  });

  it('permite probar estados de carga, error, sin datos e información insuficiente', async () => {
    const user = userEvent.setup();
    renderAtRoute('/panorama');

    await user.click(screen.getByRole('button', { name: /^cargando$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(
      /cargando información territorial/i,
    );

    await user.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /no pudimos cargar la información/i,
    );
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(screen.getByText(/^inmuebles evaluados$/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /sin datos/i }));
    expect(
      screen.getByText(/no hay registros disponibles para esta selección/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    expect(screen.getByText(/^inmuebles evaluados$/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /info\. insuficiente/i }));
    expect(
      screen.getByText(/información insuficiente para calcular o mostrar esta vista/i),
    ).toBeInTheDocument();
  });

  it('muestra consulta pública agregada por zona sin registros individuales de hogares', () => {
    renderAtRoute('/consulta-publica');

    expect(
      screen.getByRole('heading', {
        name: /consulta ciudadana agregada por zona y barrio/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/datos visibles son sintéticos: no representan riesgo real en barranquilla/i),
    ).toBeInTheDocument();
  });
});
