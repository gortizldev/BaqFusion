import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { ThemeProvider } from '@/app/providers/ThemeContext';
import { appRoutes } from '@/app/router';
import {
  CAUCES_FIXTURE,
  OPERATIONAL_INDICATORS_FIXTURE,
  OPERATIONAL_PROPERTIES_FIXTURE,
  PUBLIC_INDICATORS_FIXTURE,
  ZONAS_OPERATIVAS_FIXTURE,
} from '@/mocks/territorialMapFixtures';
import { clearMapServiceCache } from '@/services/mapService';
import type { UserRole } from '@/types/domain';

function AppRoutesView() {
  return useRoutes(appRoutes);
}

const VALID_TOKEN = 'baq-map-token-32-chars-xxxxxxxxxxxxx';

function buildMapFetchMock(opts?: { failStatus?: number; disconnect?: boolean }) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const rawUrl = typeof input === 'string' ? input : input.toString();
    const url = new URL(rawUrl, 'http://127.0.0.1:8001');
    const path = url.pathname;
    const headers = new Headers(init?.headers);
    const auth = headers.get('Authorization');

    if (opts?.disconnect) throw new TypeError('Network failure');
    if (opts?.failStatus && !path.includes('/public/')) {
      return Response.json({ mensaje: `HTTP ${opts.failStatus}` }, { status: opts.failStatus });
    }

    if (path.endsWith('/public/zonas')) {
      return Response.json({
        type: 'FeatureCollection',
        features: ZONAS_OPERATIVAS_FIXTURE.features.map((f) => ({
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

    if (path.endsWith('/public/indicadores')) {
      return Response.json({
        items: PUBLIC_INDICATORS_FIXTURE,
        paginacion: { pagina: 1, limite: 100, total: PUBLIC_INDICATORS_FIXTURE.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (auth !== `Bearer ${VALID_TOKEN}`) {
      return Response.json({ mensaje: 'No autorizado' }, { status: 401 });
    }

    const amenazaParam = url.searchParams.get('amenaza');
    const zonaParam = url.searchParams.get('id_zona');
    const locParam = url.searchParams.get('localidad');
    const barrioParam = url.searchParams.get('barrio');

    const matchingZones = ZONAS_OPERATIVAS_FIXTURE.features.filter((f) => {
      if (amenazaParam && f.properties.tipo_amenaza !== amenazaParam) return false;
      if (zonaParam && f.properties.id_zona !== zonaParam) return false;
      if (locParam && f.properties.localidad !== locParam) return false;
      if (barrioParam && !f.properties.barrios.includes(barrioParam)) return false;
      return true;
    });

    const matchingProps = OPERATIONAL_PROPERTIES_FIXTURE.filter((r) => {
      if (amenazaParam && r.inmueble.tipo_amenaza !== amenazaParam) return false;
      if (zonaParam && r.inmueble.id_zona_declarada !== zonaParam) return false;
      if (locParam && r.inmueble.localidad !== locParam) return false;
      if (barrioParam && r.inmueble.barrio !== barrioParam) return false;
      return true;
    });

    if (path.endsWith('/zonas')) {
      return Response.json({
        type: 'FeatureCollection',
        features: [...matchingZones, ...CAUCES_FIXTURE.features],
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/indicadores')) {
      const zoneIds = new Set(matchingZones.map((z) => z.properties.id_zona));
      const items = OPERATIONAL_INDICATORS_FIXTURE.filter((i) => zoneIds.has(i.id_zona));
      return Response.json({
        items,
        paginacion: { pagina: 1, limite: 100, total: items.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/inmuebles')) {
      const page = Number(url.searchParams.get('pagina') ?? '1');
      const limit = Number(url.searchParams.get('limite') ?? '100');
      const slice = matchingProps.slice((page - 1) * limit, page * limit).map((r) => ({
        ...r.inmueble,
        evaluaciones: [r.evaluacion],
      }));
      return Response.json({
        items: slice,
        paginacion: { pagina: page, limite: limit, total: matchingProps.length },
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.includes('/inmuebles/')) {
      const id = decodeURIComponent(path.split('/').pop() ?? '');
      const found = OPERATIONAL_PROPERTIES_FIXTURE.find((r) => r.inmueble.id_inmueble === id);
      if (!found) return Response.json({ mensaje: 'No encontrado' }, { status: 404 });
      return Response.json({
        inmueble: found.inmueble,
        evaluaciones: [found.evaluacion],
        intervenciones_sugeridas: null,
        nota_intervenciones: 'Consulta PLAN-001.',
        meta: { version_contrato: '1.0.0', datos_sinteticos: true, fecha_corte: '2026-12-09' },
      });
    }

    if (path.endsWith('/plan')) {
      return Response.json({
        items: [
          {
            id_zona: zonaParam ?? 'ZONA-01',
            intervenciones: [
              {
                id_intervencion: 'INT-MAP-001',
                nombre: 'Limpieza preventiva de cauce',
                inmuebles_objetivo: ['INM-0023'],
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

async function renderMapExplorer(
  initialRole: UserRole = 'funcionario',
  initialEntry = '/mapa-riesgos',
  initialToken = VALID_TOKEN,
) {
  const rendered = render(
    <ThemeProvider defaultTheme="light">
      <AppProvider initialRole={initialRole} initialToken={initialToken}>
        <MemoryRouter initialEntries={[initialEntry]}>
          <AppRoutesView />
        </MemoryRouter>
      </AppProvider>
    </ThemeProvider>,
  );
  if (initialToken || initialRole === 'publico') {
    await screen.findByTestId('fallback-2d-map', {}, { timeout: 5000 });
  }
  return rendered;
}

describe('MapExplorerPage (/mapa-riesgos) conectado a FastAPI', () => {
  afterEach(() => {
    cleanup();
    clearMapServiceCache();
    vi.unstubAllGlobals();
  });

  it('requiere sesión en memoria si falta token y carga 14 zonas y 910 inmuebles desde FastAPI', async () => {
    const fetchMock = buildMapFetchMock();
    const user = userEvent.setup();
    await renderMapExplorer('funcionario', '/mapa-riesgos', '');

    await user.type(await screen.findByLabelText('Credencial de funcionario'), VALID_TOKEN);
    await user.click(screen.getByRole('button', { name: 'Conectar con FastAPI' }));

    expect(await screen.findByTestId('fallback-2d-map')).toBeInTheDocument();
    expect(screen.getByText(/14 zonas/i)).toBeInTheDocument();
    expect(screen.getByText(/910 inmuebles/i)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining('/zonas'),
      expect.objectContaining({
        headers: expect.objectContaining({ Authorization: `Bearer ${VALID_TOKEN}` }),
      }),
    );
  });

  it('selecciona una zona y abre el panel contextual con cierre por Escape', async () => {
    buildMapFetchMock();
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

  it('busca inmueble en modo funcionario, consulta GET /inmuebles/{id} + /plan y enlaza a BAQ Planner', async () => {
    buildMapFetchMock();
    const user = userEvent.setup();
    await renderMapExplorer('funcionario');

    const searchInput = screen.getByRole('searchbox', {
      name: /buscador territorial/i,
    });
    await user.type(searchInput, 'INM-0023');

    const option = await screen.findByRole('button', { name: /INM-0023/i });
    await user.click(option);

    const panel = await screen.findByRole('region', {
      name: /panel contextual del elemento seleccionado/i,
    });
    expect(await within(panel).findByText('INM-0023')).toBeInTheDocument();
    expect(within(panel).getByText(/baq data confidence/i)).toBeInTheDocument();
    expect(within(panel).getByText(/limpieza preventiva de cauce/i)).toBeInTheDocument();
    expect(within(panel).getByRole('link', { name: /ficha completa/i })).toHaveAttribute(
      'href',
      '/inmuebles/INM-0023',
    );
    expect(within(panel).getByRole('link', { name: /baq planner/i })).toHaveAttribute(
      'href',
      expect.stringContaining('/planes-prevencion?zona='),
    );
  });

  it('mantiene 2D activo cuando WebGL no está disponible y permite alternar capas', async () => {
    buildMapFetchMock();
    const user = userEvent.setup();
    await renderMapExplorer('funcionario', '/mapa-riesgos?view=3d');

    expect(screen.getByRole('button', { name: /^2D$/i })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: /^3D$/i })).toBeDisabled();

    await user.click(screen.getByRole('button', { name: /^capas$/i }));
    const layersRegion = screen.getByRole('region', {
      name: /selector de capas territoriales/i,
    });
    expect(within(layersRegion).getByLabelText(/vulnerabilidad social por zona/i)).toBeDisabled();
  });

  it('aísla vista pública llamando solo /public/* y maneja desconexión sin caer en demo', async () => {
    const fetchMock = buildMapFetchMock();
    await renderMapExplorer('publico', '/mapa-riesgos', '');

    expect(screen.getByText(/consulta pública agregada/i)).toBeInTheDocument();
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.every((u) => u.includes('/public/'))).toBe(true);
    expect(screen.queryByRole('combobox', { name: /nivel de riesgo/i })).not.toBeInTheDocument();
    cleanup();

    clearMapServiceCache();
    buildMapFetchMock({ disconnect: true });
    render(
      <ThemeProvider defaultTheme="light">
        <AppProvider initialRole="funcionario" initialToken={VALID_TOKEN}>
          <MemoryRouter initialEntries={['/mapa-riesgos']}>
            <AppRoutesView />
          </MemoryRouter>
        </AppProvider>
      </ThemeProvider>,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent(/network failure|no se pudo/i);
  });
});
