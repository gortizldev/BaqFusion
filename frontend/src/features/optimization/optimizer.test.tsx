import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppProvider } from '@/app/providers/AppContext';
import { MemoryRouter } from 'react-router-dom';
import { ApiError } from '@/services/apiClient';
import { OptimizationPage } from './OptimizationPage';
import { formatCOP, groupByCost, isStale, MAX_BUDGET, objectives, parseBudget, solverLabel, type OptimizeRequest, type SelectedMeasure } from './model';
import { loadOptimizer, optimizerError, runOptimizer } from './service';
import { mockServerSession } from '@/tests/serverSessionMock';

vi.mock('./InvestmentMap', () => ({ InvestmentMap: () => <div>Mapa de inversión</div> }));

function renderOptimizer() {
  return render(<MemoryRouter><AppProvider><OptimizationPage /></AppProvider></MemoryRouter>);
}

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const request: OptimizeRequest = {
  id_plan: 'plan-a', presupuesto_cop: 0, objetivo: 'maximizar_inmuebles_bajan_nivel', version_configuracion: '1.0.0',
};

describe('Contrato de Optimizer', () => {
  it('admite cero, pesos enteros y miles colombianos hasta el máximo de la API', () => {
    expect(parseBudget('0')).toBe(0);
    expect(parseBudget('250.000.000')).toBe(250_000_000);
    expect(parseBudget(String(MAX_BUDGET))).toBe(MAX_BUDGET);
    expect(formatCOP(250_000_000)).toContain('250.000.000');
    for (const invalid of ['', '-1', '1.5', '1e7', '12.90.000', '1,000', String(MAX_BUDGET + 1)]) {
      expect(parseBudget(invalid)).toBeNull();
    }
    expect(Object.keys(objectives)).toEqual(['maximizar_inmuebles_bajan_nivel', 'maximizar_personas_bajan_nivel']);
  });

  it('identifica un resultado obsoleto y diferencia costos compartidos de medidas', () => {
    expect(isStale(request, request)).toBe(false);
    expect(isStale({ ...request, presupuesto_cop: 1 }, request)).toBe(true);
    expect(isStale({ ...request, id_plan: 'plan-b' }, request)).toBe(true);
    expect(isStale(null, request)).toBe(true);
    const shared = ['a', 'b'].map((id_intervencion) => ({ id_intervencion, clave_costo: 'cost' }) as SelectedMeasure);
    expect([...groupByCost(shared).values()]).toHaveLength(1);
    expect(groupByCost(shared).get('cost')).toHaveLength(2);
    expect(formatCOP(null)).toBe('Costo pendiente');
  });

  it('distingue optimalidad, factibilidad, infactibilidad y límites de tiempo', () => {
    expect(solverLabel('optima_lineal')).toMatch(/Óptima/);
    expect(solverLabel('factible')).toMatch(/sin optimalidad/);
    expect(optimizerError(new ApiError(503, 'Sin resultado (inviable).'))).toMatch(/infactible/);
    expect(optimizerError(new ApiError(503, 'Sin resultado (limite_sin_incumbente).'))).toMatch(/sin solución/);
    expect(solverLabel('limite_con_incumbente')).toMatch(/con solución/);
    expect(optimizerError(new ApiError(503, 'Sin resultado (error_solver).'))).toMatch(/Error del solucionador/);
  });

  it('envía el cuerpo con cookie y CSRF al endpoint detallado, y permite abortar', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response('{}'));
    mockServerSession(fetch);
    await runOptimizer(request, ' token ', new AbortController().signal);
    const call = fetch.mock.calls.find(([url]) => String(url).includes('/optimizar?incluir_detalle=true'));
    expect(call).toBeDefined();
    expect(call?.[1]).toMatchObject({
      method: 'POST', body: JSON.stringify(request),
      credentials: 'include',
      signal: expect.any(AbortSignal),
    });
    expect(new Headers(call?.[1]?.headers).has('X-CSRF-Token')).toBe(true);
    expect(new Headers(call?.[1]?.headers).has('Authorization')).toBe(false);
  });

  it('carga los cuatro recursos autorizados y descarta cauces de la capa de polígonos', async () => {
    const fetch = vi.fn(async (input: RequestInfo | URL) => Response.json(
      String(input).endsWith('/zonas') ? {
        type: 'FeatureCollection',
        features: [
          { geometry: { type: 'LineString' }, properties: { elemento: 'cauce' } },
          { geometry: { type: 'Polygon' }, properties: { elemento: 'zona' } },
        ],
      } : { items: [], paginacion: { total: 0, limite: 100 } },
    ));
    mockServerSession(fetch);
    const loaded = await loadOptimizer('credential', new AbortController().signal);
    expect(loaded.zones.features.map(({ geometry }) => geometry.type)).toEqual(['Polygon']);
    expect(fetch).toHaveBeenCalledTimes(4);
    for (const path of ['/simular/catalogo', '/indicadores?', '/plan?', '/zonas']) {
      expect(fetch.mock.calls.some(([url]) => String(url).includes(path))).toBe(true);
    }
  });

  it('filtra planes, anuncia validación con foco y cancela solo la espera del navegador', async () => {
    const plans = [
      { id_plan: 'plan-a', id_zona: 'A', intervenciones: [] },
      { id_plan: 'plan-b', id_zona: 'B', intervenciones: [] },
    ];
    const calls: RequestInit[] = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      const requestInit = init ?? {};
      if (url.includes('/optimizar?')) {
        calls.push(requestInit);
        return new Promise<Response>((_, reject) => requestInit.signal?.addEventListener('abort', () =>
          reject(new DOMException('Cancelado', 'AbortError')), { once: true }));
      }
      if (url.endsWith('/zonas')) return Response.json({
        type: 'FeatureCollection',
        features: plans.map(({ id_zona }) => ({
          geometry: { type: 'Polygon', coordinates: [] },
          properties: { id_zona, nombre_zona: id_zona, localidad: `Localidad ${id_zona}` },
        })),
      });
      return Response.json({ items: url.includes('/plan?') ? plans : [], paginacion: { total: 2, limite: 100 } });
    });
    mockServerSession(fetch);
    renderOptimizer();
    const locality = await screen.findByLabelText('Localidad');
    fireEvent.change(locality, { target: { value: 'Localidad B' } });
    expect(screen.getByLabelText('Zona y plan')).toHaveValue('plan-b');
    expect(screen.queryByRole('option', { name: 'A · A' })).toBeNull();
    const budget = screen.getByLabelText('Presupuesto disponible (COP)');
    fireEvent.change(budget, { target: { value: '-1' } });
    const execute = screen.getByRole('button', { name: 'Optimizar presupuesto' });
    fireEvent.click(execute);
    expect(budget).toHaveFocus();
    expect(budget).toHaveAttribute('aria-invalid', 'true');
    fireEvent.click(screen.getByRole('button', { name: '$0' }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Entiendo que la cartera/ }));
    expect(calls).toHaveLength(0);
    fireEvent.click(execute);
    expect(screen.getByRole('button', { name: 'Optimizando…' })).toBeDisabled();
    await vi.waitFor(() => expect(calls).toHaveLength(1));
    expect(JSON.parse(String(calls[0].body))).toMatchObject({ presupuesto_cop: 0, id_plan: 'plan-b' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar espera' }));
    await screen.findByText(/Espera cancelada en este navegador/);
    expect(calls[0].signal?.aborted).toBe(true);
  });

  it.each([401, 403])('distingue sesión expirada de permiso denegado: HTTP %s', async (code) => {
    const fetch = vi.fn(async () => new Response('{}', { status: code }));
    const api = mockServerSession(fetch);
    renderOptimizer();
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    if (code === 401) {
      expect(await screen.findByText(/El módulo requiere acceso operativo de funcionario/i)).toBeInTheDocument();
    } else {
      expect(await screen.findByRole('alert')).toHaveTextContent(/acceso está reservado/i);
      expect(api.mock.calls.some(([url]) => String(url).endsWith('/auth/logout'))).toBe(false);
    }
  });

  it('da una salida de reintento ante una desconexión', async () => {
    mockServerSession(vi.fn().mockRejectedValue(new TypeError('offline')));
    renderOptimizer();
    expect(await screen.findByRole('alert')).toHaveTextContent(/No se pudo conectar|offline|conexión/i);
  });
});
