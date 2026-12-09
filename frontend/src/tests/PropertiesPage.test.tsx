import { render, screen, waitFor, within } from '@testing-library/react';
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

async function renderPropertiesRoute(
  initialEntry = '/inmuebles',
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
  if (initialRole === 'funcionario') {
    await screen.findByRole('table');
  }
  return view;
}

describe('Property Intelligence y BAQ Explain (/inmuebles)', () => {
  it('renderiza catálogo contractual, KPIs del alcance sin mezclar denominadores y orden contractual con paginación', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles', 'funcionario');

    const kpiRegion = screen.getByRole('region', {
      name: /indicadores del alcance filtrado/i,
    });
    // 8 inmuebles únicos y 8 evaluaciones disponibles (de 10 pares)
    expect(within(kpiRegion).getAllByText('8')).toHaveLength(2);
    expect(within(kpiRegion).getByText(/de 10 pares en alcance/i)).toBeInTheDocument();
    expect(within(kpiRegion).getAllByText('3')).toHaveLength(2);
    expect(within(kpiRegion).getByText('2')).toBeInTheDocument();
    expect(within(kpiRegion).getByText('0')).toBeInTheDocument();

    // Página 1 muestra las primeras 6 filas de 10 (INM-0001 aparece 2 veces: inundación + deslizamiento)
    const table = screen.getByRole('table');
    expect(within(table).getAllByText('INM-0001')).toHaveLength(2);
    expect(within(table).getByText('68.64')).toBeInTheDocument();
    expect(within(table).getByText('#1')).toBeInTheDocument();

    // Navegar a página 2 donde aparecen los no evaluables / pendientes al final
    await user.click(screen.getByRole('button', { name: /siguiente/i }));
    expect(await within(table).findByText('INM-0023')).toBeInTheDocument();
    expect(within(table).getByText('SINT-I1')).toBeInTheDocument();
    expect(within(table).getAllByText('Sin posición').length).toBeGreaterThanOrEqual(2);
  });

  it('filtra por búsqueda con debounce, filtros contractuales/cliente y restablece filtros', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles', 'funcionario');

    const searchBox = screen.getByRole('searchbox', {
      name: /buscar inmueble, barrio o zona/i,
    });
    await user.type(searchBox, 'INM-0023');

    await waitFor(
      () => {
        expect(screen.getByText('1 evaluación encontrada')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );

    const table = screen.getByRole('table');
    expect(within(table).getByText('INM-0023')).toBeInTheDocument();
    expect(within(table).getAllByText(/no evaluable/i).length).toBeGreaterThanOrEqual(1);

    await user.click(screen.getByRole('button', { name: /restablecer filtros/i }));
    await waitFor(
      () => {
        expect(screen.getByText('10 evaluaciones encontradas')).toBeInTheDocument();
      },
      { timeout: 1500 },
    );

    // Filtrar por solo construcciones recientes
    await user.click(
      screen.getByRole('checkbox', { name: /solo construcciones recientes/i }),
    );
    await waitFor(() => {
      expect(screen.getByText('4 evaluaciones encontradas')).toBeInTheDocument();
    });
  });

  it('abre ficha individual con atributos desconocidos, población agregada y mapa compacto reutilizando MapCanvas', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles/INM-0023', 'funcionario');

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/inmueble inm-0023/i)).toBeInTheDocument();
    // Valores nulos explícitos como Desconocido
    expect(within(dialog).getAllByText('Desconocido').length).toBeGreaterThanOrEqual(2);
    // Aviso demográfico de no sumar subgrupos solapados
    expect(
      within(dialog).getByText(/no deben sumarse como personas diferentes/i),
    ).toBeInTheDocument();

    // Enlace hacia mapa y mapa compacto
    const mapLink = within(dialog).getByRole('link', {
      name: /localizar en mapa 2d\/3d/i,
    });
    expect(mapLink).toHaveAttribute('href', '/mapa-riesgos?focus=inmueble:INM-0023');
    expect(await within(dialog).findByTestId('fallback-2d-map')).toBeInTheDocument();

    // Cierre accesible por Escape
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('muestra BAQ Explain con R = 100 × A × V × E, factores reales y cambio entre amenazas en inmueble multiamenaza', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles', 'funcionario');

    const explainButtons = screen.getAllByRole('button', { name: /baq explain/i });
    await user.click(explainButtons[0]);

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/baq explain · explicación del modelo de riesgo/i),
    ).toBeInTheDocument();
    expect(within(dialog).getAllByText(/r = 100 × a × v × e/i).length).toBeGreaterThanOrEqual(1);
    expect(
      within(dialog).getByText(/no porcentajes aditivos de contribución ni valores shap/i),
    ).toBeInTheDocument();

    // Componentes multiplicativos
    expect(within(dialog).getAllByText('Amenaza (A)').length).toBeGreaterThanOrEqual(1);
    expect(
      within(dialog).getAllByText('Vulnerabilidad física (Vf)').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      within(dialog).getAllByText('Vulnerabilidad social (Vs)').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      within(dialog).getAllByText('Vulnerabilidad combinada (V)').length,
    ).toBeGreaterThanOrEqual(1);
    expect(within(dialog).getAllByText('Exposición (E)').length).toBeGreaterThanOrEqual(
      1,
    );

    // Factores explicativos reales de inundación
    expect(within(dialog).getByText('distancia_cauce_m')).toBeInTheDocument();
    expect(within(dialog).getByText('68.64')).toBeInTheDocument();

    // Cambiar a la segunda evaluación (Deslizamientos) en el mismo inmueble INM-0001
    await user.click(within(dialog).getByRole('tab', { name: /deslizamientos/i }));
    expect(within(dialog).getByText('41.18')).toBeInTheDocument();
    expect(within(dialog).getByText('pendiente_terreno_pct')).toBeInTheDocument();
    expect(within(dialog).getByText('Faltante')).toBeInTheDocument();
  });

  it('explica evaluación no evaluable sin inventar índice y separa riesgo de prioridad de inspección', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles/INM-0023', 'funcionario');

    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('tab', { name: /baq explain/i }));

    expect(
      within(dialog).getByText(/evaluación no disponible \(no evaluable\)/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/no se asigna puntaje 0 ni índice inventado/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByText(/prioridad de inspección: urgente/i),
    ).toBeInTheDocument();

    await user.click(
      within(dialog).getByRole('tab', { name: /calidad e inspección/i }),
    );
    expect(
      within(dialog).getByText(/la calidad de información \(baq data confidence\), la prioridad de inspección y el nivel de riesgo son métricas separadas/i),
    ).toBeInTheDocument();
    expect(
      within(dialog).getByRole('link', { name: /ir a visitas de campo/i }),
    ).toHaveAttribute('href', '/visitas-campo');
  });

  it('soporta estados loading, error y empty y bloquea acceso en consulta pública', async () => {
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles', 'funcionario');

    await user.click(screen.getByRole('button', { name: /^cargando$/i }));
    expect(screen.getByRole('status')).toHaveTextContent(
      /cargando inmuebles y evaluaciones risk-001/i,
    );

    await user.click(screen.getByRole('button', { name: /^error$/i }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      /no pudimos cargar la información/i,
    );
    await user.click(screen.getByRole('button', { name: /reintentar/i }));
    expect(await screen.findByRole('table')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^sin datos$/i }));
    expect(
      screen.getByText(/no hay evaluaciones de inmuebles que coincidan/i),
    ).toBeInTheDocument();

    // Privacidad: modo consulta pública no puede ver fichas individuales ni tabla
    await renderPropertiesRoute('/inmuebles', 'publico');
    expect(
      screen.getByRole('heading', {
        name: /módulo reservado para funcionarios autorizados/i,
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/la autorización efectiva deberá aplicarse en fastapi/i),
    ).toBeInTheDocument();
  });
});
