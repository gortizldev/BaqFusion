import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import {
  PROPERTY_INTELLIGENCE_FIXTURES,
  getFixtureFichaById,
} from '@/mocks/propertyIntelligenceFixture';
import { ZONAS_OPERATIVAS_FIXTURE } from '@/mocks/territorialMapFixtures';
import { compareContractualRanking, clearPropertiesCache } from '@/services/propertiesService';
import type { UserRole } from '@/types/domain';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

const VALID_TOKEN = 'baq-prop-token-32-chars-xxxxxxxxxxxx';

function buildPropertiesFetchMock(opts?: { failStatus?: number; disconnect?: boolean }) {
  const allRows = PROPERTY_INTELLIGENCE_FIXTURES.flatMap((bundle) =>
    bundle.evaluaciones.map((ev) => ({
      inmueble: bundle.inmueble,
      evaluacion: ev,
      evaluaciones: bundle.evaluaciones,
    })),
  ).sort((a, b) => compareContractualRanking({ evaluacion: a.evaluacion }, { evaluacion: b.evaluacion }));

  const rankedRows = allRows.map((row, idx) => ({
    posicion: row.evaluacion.puntaje !== null ? idx + 1 : null,
    ...row,
  }));

  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl, 'http://127.0.0.1:8001');
    const path = url.pathname;
    const headers = new Headers(init?.headers);
    const auth = headers.get('Authorization');

    if (opts?.disconnect) throw new TypeError('Connection refused');
    if (opts?.failStatus) {
      return Response.json({ mensaje: `HTTP ${opts.failStatus}` }, { status: opts.failStatus });
    }
    if (auth !== `Bearer ${VALID_TOKEN}`) {
      return Response.json({ mensaje: 'Credencial requerida' }, { status: 401 });
    }

    if (path.endsWith('/zonas')) {
      return Response.json({
        ...ZONAS_OPERATIVAS_FIXTURE,
        features: ZONAS_OPERATIVAS_FIXTURE.features.slice(0, 6),
      });
    }

    if (path.endsWith('/indicadores')) {
      return Response.json({
        items: [],
        resumen: {
          inmuebles_unicos: PROPERTY_INTELLIGENCE_FIXTURES.length,
          personas: 36,
          personas_conocidas: 36,
          inmuebles_poblacion_desconocida: 1,
          evaluaciones: rankedRows.length,
          evaluaciones_calculadas: rankedRows.filter((r) => r.evaluacion.estado_evaluacion === 'evaluable').length,
          evaluaciones_no_evaluables: rankedRows.filter((r) => r.evaluacion.estado_evaluacion !== 'evaluable').length,
          evaluaciones_por_nivel: {
            bajo: rankedRows.filter((r) => r.evaluacion.nivel === 'bajo').length,
            moderado: rankedRows.filter((r) => r.evaluacion.nivel === 'moderado').length,
            alto: rankedRows.filter((r) => r.evaluacion.nivel === 'alto').length,
            critico: rankedRows.filter((r) => r.evaluacion.nivel === 'critico').length,
          },
          prioridades_inspeccion: {
            urgente: PROPERTY_INTELLIGENCE_FIXTURES.filter((b) => b.inmueble.calidad.prioridad_inspeccion === 'urgente').length,
            alta: 1,
            media: 2,
            baja: 2,
          },
        },
        paginacion: { pagina: 1, limite: 100, total: 0 },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/inmuebles')) {
      const items = PROPERTY_INTELLIGENCE_FIXTURES.map((b) => ({
        ...b.inmueble,
        evaluaciones: b.evaluaciones,
      }));
      return Response.json({
        items,
        paginacion: { pagina: 1, limite: 100, total: items.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/riesgos')) {
      const page = Number(url.searchParams.get('pagina') ?? '1');
      const limit = Number(url.searchParams.get('limite') ?? '6');
      const amenaza = url.searchParams.get('amenaza');
      const nivel = url.searchParams.get('nivel');

      const filtered = rankedRows.filter((r) => {
        if (amenaza && r.evaluacion.tipo_amenaza !== amenaza) return false;
        if (nivel && r.evaluacion.nivel !== nivel) return false;
        return true;
      });
      const slice = filtered.slice((page - 1) * limit, page * limit).map((r) => ({
        posicion: r.posicion,
        evaluacion: r.evaluacion,
      }));
      return Response.json({
        items: slice,
        paginacion: { pagina: page, limite: limit, total: filtered.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.includes('/inmuebles/')) {
      const id = decodeURIComponent(path.split('/').pop() ?? '');
      const ficha = getFixtureFichaById(id);
      if (!ficha) return Response.json({ mensaje: 'No encontrado' }, { status: 404 });
      return Response.json(ficha);
    }

    if (path.endsWith('/plan')) {
      return Response.json({
        items: [
          {
            id_zona: 'ZI-01',
            tipo_amenaza: 'inundacion',
            intervenciones: [
              {
                id_intervencion: 'ZI-01:drenaje:INM-0001',
                nombre: 'Drenaje pluvial en inmueble',
                categoria: 'mitigar',
                alcance: 'individual',
                tipo_amenaza: 'inundacion',
                inmuebles_objetivo: ['INM-0001', 'INM-0023'],
                costo_estimado_cop: 18500000,
                detalle_candidata: { estado: 'aplicable' },
              },
            ],
          },
        ],
      });
    }

    return Response.json({});
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function renderPropertiesRoute(
  initialEntry = '/inmuebles',
  initialRole: UserRole = 'funcionario',
  initialToken = VALID_TOKEN,
) {
  const view = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider initialRole={initialRole} initialToken={initialToken}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  if (initialRole === 'funcionario' && initialToken) {
    await screen.findByRole('table');
  }
  return view;
}

describe('Property Intelligence y BAQ Explain (/inmuebles) conectados a FastAPI', () => {
  afterEach(() => {
    cleanup();
    clearPropertiesCache();
    vi.unstubAllGlobals();
  });

  it('requiere sesión operativa compartida si falta token y carga ranking + paginación desde FastAPI', async () => {
    const fetchMock = buildPropertiesFetchMock();
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles', 'funcionario', '');

    await user.type(await screen.findByLabelText('Credencial de funcionario'), VALID_TOKEN);
    await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

    const table = await screen.findByRole('table');
    expect(within(table).getAllByText('INM-0001')).toHaveLength(2);
    expect(within(table).getByText('68.64')).toBeInTheDocument();
    expect(within(table).getByText('#1')).toBeInTheDocument();

    const kpiRegion = screen.getByRole('region', {
      name: /indicadores del alcance filtrado/i,
    });
    expect(within(kpiRegion).getAllByText('8')).toHaveLength(2);
    expect(within(kpiRegion).getByText(/de 10 pares en alcance/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /siguiente/i }));
    const tablePage2 = await screen.findByRole('table');
    expect(await within(tablePage2).findByText('INM-0023')).toBeInTheDocument();
    expect(within(tablePage2).getAllByText('Sin posición').length).toBeGreaterThanOrEqual(2);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/riesgos?'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${VALID_TOKEN}` }),
      }),
    );
  });

  it('filtra por búsqueda con debounce y construcciones recientes y restablece', async () => {
    buildPropertiesFetchMock();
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

    await user.click(screen.getByRole('checkbox', { name: /solo construcciones recientes/i }));
    await waitFor(() => {
      expect(screen.getByText('4 evaluaciones encontradas')).toBeInTheDocument();
    });
  });

  it('abre ficha individual con medidas PLAN-001, enlace a BAQ Planner, BAQ Explain y calidad', async () => {
    buildPropertiesFetchMock();
    const user = userEvent.setup();
    await renderPropertiesRoute('/inmuebles/INM-0023', 'funcionario');

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(/inmueble inm-0023/i)).toBeInTheDocument();
    expect(within(dialog).getAllByText('Desconocido').length).toBeGreaterThanOrEqual(2);
    expect(within(dialog).getByText(/drenaje pluvial en inmueble/i)).toBeInTheDocument();

    const plannerLink = within(dialog).getByRole('link', { name: /abrir en baq planner/i });
    expect(plannerLink).toHaveAttribute('href', expect.stringContaining('/planes-prevencion?zona='));

    await user.click(within(dialog).getByRole('tab', { name: /baq explain/i }));
    expect(within(dialog).getByText(/evaluación no disponible \(no evaluable\)/i)).toBeInTheDocument();
    expect(within(dialog).getByText(/prioridad de inspección: urgente/i)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('bloquea vista pública y limpia sesión en HTTP 401 o muestra ErrorState ante desconexión', async () => {
    buildPropertiesFetchMock();
    await renderPropertiesRoute('/inmuebles', 'publico', '');
    expect(
      screen.getByRole('heading', { name: /módulo reservado para funcionarios autorizados/i }),
    ).toBeInTheDocument();
    cleanup();

    clearPropertiesCache();
    buildPropertiesFetchMock({ failStatus: 401 });
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken={VALID_TOKEN}>
          <MemoryRouter initialEntries={['/inmuebles']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByLabelText('Credencial de funcionario')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(/inválida o expiró/i);
    cleanup();

    clearPropertiesCache();
    buildPropertiesFetchMock({ disconnect: true });
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken={VALID_TOKEN}>
          <MemoryRouter initialEntries={['/inmuebles']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/no fue posible cargar/i);
  });
});
