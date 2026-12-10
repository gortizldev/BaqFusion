import { ApiError, fetchJson } from '@/services/apiClient';
import type { TwinCatalog } from '@/features/simulation/types';
import type { GeoJsonFeatureCollection, GeoJsonLineString, GeoJsonPolygon, ZonaOperativaProperties } from '@/types/contracts';
import { solverLabels, type OptimizeRequest, type OptimizeResult, type Page, type Plan, type TerritorialIndicator } from './model';

export function optimizerAuthorization(token: string) {
  return { Authorization: `Bearer ${token.trim()}` };
}

async function loadPages<T>(path: string, init: RequestInit): Promise<Page<T>> {
  const joiner = path.includes('?') ? '&' : '?';
  const first = await fetchJson<Page<T>>(`${path}${joiner}limite=100`, init);
  const items = [...first.items];
  for (let page = 2; (page - 1) * first.paginacion.limite < first.paginacion.total; page++) {
    const next = await fetchJson<Page<T>>(`${path}${joiner}limite=100&pagina=${page}`, init);
    items.push(...next.items);
  }
  return { ...first, items };
}

export async function loadOptimizer(token: string, signal: AbortSignal) {
  const init = { headers: optimizerAuthorization(token), signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]) };
  const [catalog, territory, plans, indicators] = await Promise.all([
    fetchJson<TwinCatalog>('/simular/catalogo', init),
    fetchJson<GeoJsonFeatureCollection<GeoJsonPolygon | GeoJsonLineString, ZonaOperativaProperties>>('/zonas', init),
    loadPages<Plan>('/plan?incluir_detalle=true', init),
    loadPages<TerritorialIndicator>('/indicadores', init),
  ]);
  const zones = {
    ...territory,
    features: territory.features.flatMap((feature) => feature.geometry.type === 'Polygon'
      ? [{ ...feature, geometry: feature.geometry }] : []),
  };
  return { catalog, zones, plans: plans.items, indicators: indicators.items, meta: plans.meta };
}

export function runOptimizer(request: OptimizeRequest, token: string, signal: AbortSignal) {
  return fetchJson<OptimizeResult>('/optimizar?incluir_detalle=true', {
    method: 'POST',
    headers: optimizerAuthorization(token),
    body: JSON.stringify(request),
    signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  });
}

export function isAuthorizationError(error: unknown) {
  return error instanceof ApiError && (error.status === 401 || error.status === 403);
}

export function optimizerError(error: unknown) {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401: return 'La credencial es inválida o expiró. Vuelve a autenticarte.';
      case 403: return 'El acceso está reservado a funcionarios autorizados.';
      case 422: return 'FastAPI rechazó el plan, el presupuesto o la versión. Revisa la configuración.';
      case 429: return 'Hay una optimización en curso en el servidor. Espera un momento y vuelve a intentar.';
      case 503: {
        const code = /\(([a-z_]+)\)/.exec(error.detail)?.[1];
        return (code && solverLabels[code]) || 'El servicio de optimización o el lote no está disponible.';
      }
      default: return 'FastAPI devolvió un error al procesar la solicitud.';
    }
  }
  return error instanceof Error ? error.message : 'Ocurrió un error al consultar el optimizador.';
}

export type OptimizerData = Awaited<ReturnType<typeof loadOptimizer>>;
