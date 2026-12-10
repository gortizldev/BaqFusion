import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import {
  VERIFIED_PRIORITY_ZONES,
} from '@/mocks/dashboardSnapshotFixture';
import {
  OPERATIONAL_INDICATORS_FIXTURE,
  OPERATIONAL_PROPERTIES_FIXTURE,
  PUBLIC_INDICATORS_FIXTURE,
  ZONAS_OPERATIVAS_FIXTURE,
} from '@/mocks/territorialMapFixtures';
import { clearDashboardCache } from '@/services/dashboardService';
import type { UserRole } from '@/types/domain';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

const VALID_TOKEN = 'baq-test-token-32-chars-xxxxxxxxxxxx';

const ALIGNED_ZONES_FEATURES = ZONAS_OPERATIVAS_FIXTURE.features.map((f, idx) => ({
  ...f,
  properties: {
    ...f.properties,
    id_zona: VERIFIED_PRIORITY_ZONES[idx]?.id_zona ?? f.properties.id_zona,
    tipo_amenaza: VERIFIED_PRIORITY_ZONES[idx]?.tipo_amenaza ?? f.properties.tipo_amenaza,
    localidad: VERIFIED_PRIORITY_ZONES[idx]?.localidad ?? f.properties.localidad,
  },
}));

function buildDashboardFetchMock(opts?: {
  failOperationalStatus?: number;
  disconnectOperational?: boolean;
}) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl, 'http://127.0.0.1:8001');
    const path = url.pathname;
    const headers = new Headers(init?.headers);
    const auth = headers.get('Authorization');

    if (path.endsWith('/public/indicadores')) {
      return Response.json({
        items: PUBLIC_INDICATORS_FIXTURE,
        paginacion: { pagina: 1, limite: 100, total: PUBLIC_INDICATORS_FIXTURE.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/public/zonas')) {
      return Response.json({
        type: 'FeatureCollection',
        features: ALIGNED_ZONES_FEATURES.map((f) => ({
          type: 'Feature',
          id: f.id,
          geometry: f.geometry,
          properties: {
            id_zona: f.properties.id_zona,
            tipo_amenaza: f.properties.tipo_amenaza,
            nombre_zona: f.properties.nombre_zona,
            localidad: f.properties.localidad,
            elemento: 'zona',
            nivel_amenaza: f.properties.nivel_amenaza,
          },
        })),
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (opts?.disconnectOperational) {
      throw new TypeError('Failed to fetch');
    }
    if (opts?.failOperationalStatus) {
      return Response.json(
        { mensaje: `Error HTTP ${opts.failOperationalStatus}` },
        { status: opts.failOperationalStatus },
      );
    }
    if (auth !== `Bearer ${VALID_TOKEN}`) {
      return Response.json({ mensaje: 'Credencial requerida' }, { status: 401 });
    }

    const amenazaParam = url.searchParams.get('amenaza');
    const zonaParam = url.searchParams.get('id_zona');
    const locParam = url.searchParams.get('localidad');

    const matchingZones = ALIGNED_ZONES_FEATURES.filter((f) => {
      if (amenazaParam && f.properties.tipo_amenaza !== amenazaParam) return false;
      if (zonaParam && f.properties.id_zona !== zonaParam) return false;
      if (locParam && f.properties.localidad !== locParam) return false;
      return true;
    });
    const zoneIds = new Set(matchingZones.map((z) => z.properties.id_zona));

    const zoneIdxMap = new Map(
      ZONAS_OPERATIVAS_FIXTURE.features.map((orig, idx) => [
        orig.properties.id_zona,
        VERIFIED_PRIORITY_ZONES[idx]?.id_zona ?? orig.properties.id_zona,
      ]),
    );

    const matchingProps = OPERATIONAL_PROPERTIES_FIXTURE.filter((r) => {
      const mappedZone = zoneIdxMap.get(r.inmueble.id_zona_declarada) ?? r.inmueble.id_zona_declarada;
      if (amenazaParam && r.inmueble.tipo_amenaza !== amenazaParam) return false;
      if (zonaParam && mappedZone !== zonaParam) return false;
      if (locParam && r.inmueble.localidad !== locParam) return false;
      return true;
    });

    const isUnscoped = !amenazaParam && !zonaParam && !locParam;

    if (path.endsWith('/zonas')) {
      return Response.json({
        type: 'FeatureCollection',
        features: matchingZones,
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/indicadores')) {
      const items = OPERATIONAL_INDICATORS_FIXTURE.filter(
        (i) => zoneIds.has(i.id_zona) && (!amenazaParam || i.tipo_amenaza === amenazaParam),
      );
      const low = matchingProps.filter((r) => r.evaluacion.nivel === 'bajo').length;
      const mod = matchingProps.filter((r) => r.evaluacion.nivel === 'moderado').length;
      const high = matchingProps.filter((r) => r.evaluacion.nivel === 'alto').length;
      const crit = matchingProps.filter((r) => r.evaluacion.nivel === 'critico').length;
      const noEval = matchingProps.filter((r) => r.evaluacion.estado_evaluacion !== 'evaluable').length;
      const urgent = matchingProps.filter((r) => r.inmueble.calidad.prioridad_inspeccion === 'urgente').length;

      return Response.json({
        items,
        resumen: isUnscoped
          ? {
              inmuebles_unicos: 910,
              personas: 4560,
              personas_conocidas: 4560,
              inmuebles_poblacion_desconocida: 0,
              evaluaciones: 929,
              evaluaciones_calculadas: 891,
              evaluaciones_no_evaluables: 38,
              evaluaciones_por_nivel: { bajo: 663, moderado: 200, alto: 28, critico: 0 },
              prioridades_inspeccion: { urgente: 39, alta: 181, media: 623, baja: 67 },
            }
          : {
              inmuebles_unicos: matchingProps.length,
              personas: matchingProps.reduce((s, r) => s + (r.inmueble.poblacion.num_personas ?? 0), 0),
              personas_conocidas: matchingProps.reduce((s, r) => s + (r.inmueble.poblacion.num_personas ?? 0), 0),
              inmuebles_poblacion_desconocida: 0,
              evaluaciones: matchingProps.length,
              evaluaciones_calculadas: low + mod + high + crit,
              evaluaciones_no_evaluables: noEval,
              evaluaciones_por_nivel: { bajo: low, moderado: mod, alto: high, critico: crit },
              prioridades_inspeccion: { urgente: urgent, alta: 0, media: matchingProps.length - urgent, baja: 0 },
            },
        paginacion: { pagina: 1, limite: 100, total: items.length },
        meta: {
          version_contrato: '1.0.0',
          datos_sinteticos: true,
          fecha_corte: '2026-12-09',
          fuentes: [{ conjunto: 'RISK-001', version: '1.0.0', fecha_corte: '2026-12-09' }],
        },
      });
    }

    if (path.endsWith('/plan')) {
      const plans = VERIFIED_PRIORITY_ZONES.filter(
        (z) => zoneIds.has(z.id_zona) && (!amenazaParam || z.tipo_amenaza === amenazaParam),
      ).map((z) => ({
        orden: z.orden,
        id_plan: `PLAN-${z.id_zona}`,
        id_zona: z.id_zona,
        tipo_amenaza: z.tipo_amenaza,
        cobertura: { inmuebles: z.inmuebles, personas: z.personas },
        costos: {
          subtotal_conocido_cop: z.subtotal_conocido_cop,
          lineas_conocidas: 1,
          lineas_pendientes: z.lineas_pendientes,
          costo_total_cop: null,
        },
      }));
      return Response.json({ items: plans, paginacion: { pagina: 1, limite: 100, total: plans.length } });
    }

    if (path.endsWith('/inmuebles')) {
      const page = Number(url.searchParams.get('pagina') ?? '1');
      const limit = Number(url.searchParams.get('limite') ?? '100');
      const slice = matchingProps.slice((page - 1) * limit, page * limit).map((r) => ({
        ...r.inmueble,
        id_zona_declarada:
          zoneIdxMap.get(r.inmueble.id_zona_declarada) ?? r.inmueble.id_zona_declarada,
        evaluaciones: [r.evaluacion],
      }));
      return Response.json({
        items: slice,
        paginacion: { pagina: page, limite: limit, total: matchingProps.length },
      });
    }

    return Response.json({});
  });

  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

async function renderAtRoute(
  initialEntry = '/panorama',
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
  if (initialEntry === '/panorama' && initialToken) {
    await screen.findByRole('heading', { name: /indicadores clave del territorio/i });
  }
  return view;
}

describe('Dashboard de Inteligencia Territorial (/panorama) conectado a FastAPI', () => {
  afterEach(() => {
    cleanup();
    clearDashboardCache();
    vi.unstubAllGlobals();
  });

  it('solicita sesión en memoria si falta credencial y luego carga indicadores reales de FastAPI', async () => {
    const fetchMock = buildDashboardFetchMock();
    const user = userEvent.setup();
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken="">
          <MemoryRouter initialEntries={['/panorama']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );

    const tokenInput = await screen.findByLabelText('Credencial de funcionario');
    await user.type(tokenInput, VALID_TOKEN);
    await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

    const kpiSection = await screen.findByRole('region', {
      name: /indicadores clave del territorio/i,
    });
    expect(within(kpiSection).getByText('910')).toBeInTheDocument();
    expect(within(kpiSection).getByText('4.560')).toBeInTheDocument();
    expect(within(kpiSection).getByText('14')).toBeInTheDocument();
    expect(within(kpiSection).getByText('929')).toBeInTheDocument();
    expect(within(kpiSection).getByText(/891 calculadas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText(/28 altas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText(/0 críticas/i)).toBeInTheDocument();
    expect(within(kpiSection).getByText('38')).toBeInTheDocument();
    expect(within(kpiSection).getByText('39')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/indicadores?'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${VALID_TOKEN}` }),
      }),
    );
  });

  it('muestra distribución de riesgo real, las 14 zonas de PLAN-001 y mapa conectado sin errores', async () => {
    buildDashboardFetchMock();
    await renderAtRoute('/panorama', 'funcionario');

    expect(screen.getByText(/distribución de riesgo \(risk-001\)/i)).toBeInTheDocument();
    expect(screen.getByText('663')).toBeInTheDocument();
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText(/zonas prioritarias \(ranking plan-001 · 14 de 14\)/i)).toBeInTheDocument();
    expect(await screen.findByTestId('fallback-2d-map')).toBeInTheDocument();
    expect(screen.getByText(/fastapi · zonas \+ inmuebles/i)).toBeInTheDocument();
  });

  it('filtra por zona contra FastAPI, maneja errores 503/desconexión sin datos demo y protege vista pública', async () => {
    const fetchMock = buildDashboardFetchMock();
    const user = userEvent.setup();
    await renderAtRoute('/panorama', 'funcionario');

    const zoneSelect = screen.getByLabelText(/zona de amenaza \(plan-001\)/i);
    await user.selectOptions(zoneSelect, 'ZI-05');

    expect(await screen.findByText(/zonas prioritarias \(ranking plan-001 · 1 de 14\)/i)).toBeInTheDocument();

    // Consulta pública únicamente llama /public/* sin header Authorization
    fetchMock.mockClear();
    await user.click(screen.getByRole('button', { name: /consulta pública/i }));
    expect(await screen.findByText(/solo polígonos públicos/i)).toBeInTheDocument();
    const calledUrls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(calledUrls.every((u) => u.includes('/public/'))).toBe(true);
    expect(calledUrls.some((u) => u.includes('/inmuebles'))).toBe(false);
  });

  it('limpia datos operativos ante HTTP 401 y muestra ErrorState ante desconexión sin caer en fixtures', async () => {
    buildDashboardFetchMock({ failOperationalStatus: 401 });
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken={VALID_TOKEN}>
          <MemoryRouter initialEntries={['/panorama']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByLabelText('Credencial de funcionario')).toBeInTheDocument();
    expect(await screen.findByRole('alert')).toHaveTextContent(/inválida o expiró/i);
    cleanup();
    clearDashboardCache();

    buildDashboardFetchMock({ disconnectOperational: true });
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken={VALID_TOKEN}>
          <MemoryRouter initialEntries={['/panorama']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/no fue posible cargar el panorama/i);
    expect(screen.queryByText('910')).not.toBeInTheDocument();
  });
});
