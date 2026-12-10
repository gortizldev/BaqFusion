import { ApiError, fetchJson } from '@/services/apiClient';
import type { TwinCatalog } from '@/features/simulation/types';
import type {
  AmenazaCodigo,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPolygon,
  ZonaOperativaProperties,
} from '@/types/contracts';
import type { RiesgosResponseDTO } from '@/types/dashboard';
import type { InmueblesResponseDTO } from '@/types/properties';
import { buildBearerHeaders } from '@/types/session';
import type {
  EnrichedPlanMeasure,
  ExtendedStrategyPreview,
  IndicadoresWithSummaryDTO,
  PlanZoneItemDTO,
  PlanesResponseDTO,
  PlannerBootstrapData,
  PlannerFilters,
  PreviewRequestPayload,
} from './types';

async function loadAllPlanPages(
  headers: Record<string, string>,
  signal: AbortSignal,
): Promise<PlanesResponseDTO> {
  const first = await fetchJson<PlanesResponseDTO>('/plan?incluir_detalle=true&limite=100', {
    headers,
    signal,
  });
  const items = [...first.items];
  for (let page = 2; (page - 1) * first.paginacion.limite < first.paginacion.total; page++) {
    const next = await fetchJson<PlanesResponseDTO>(
      `/plan?incluir_detalle=true&limite=100&pagina=${page}`,
      { headers, signal },
    );
    items.push(...next.items);
  }
  return { ...first, items };
}

async function loadAllIndicatorPages(
  headers: Record<string, string>,
  signal: AbortSignal,
  query = '',
): Promise<IndicadoresWithSummaryDTO> {
  const joiner = query ? '&' : '?';
  const basePath = `/indicadores${query}${joiner}incluir_resumen=true&limite=100`;
  const first = await fetchJson<IndicadoresWithSummaryDTO>(basePath, { headers, signal });
  const items = [...first.items];
  for (let page = 2; (page - 1) * first.paginacion.limite < first.paginacion.total; page++) {
    const next = await fetchJson<IndicadoresWithSummaryDTO>(
      `/indicadores${query}${joiner}limite=100&pagina=${page}`,
      { headers, signal },
    );
    items.push(...next.items);
  }
  return { ...first, items };
}

function buildTerritorialQueryParams(filters: Pick<PlannerFilters, 'amenaza' | 'localidad' | 'barrio' | 'id_zona'>): string {
  const params = new URLSearchParams();
  if (filters.amenaza !== 'all') params.append('amenaza', filters.amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.id_zona) params.set('id_zona', filters.id_zona);
  if (filters.barrio) params.set('barrio', filters.barrio);
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function combineMeasuresCatalog(
  plans: PlanZoneItemDTO[],
  catalog: TwinCatalog,
  zoneLookup: Map<string, ZonaOperativaProperties>,
): EnrichedPlanMeasure[] {
  const candidateMap = new Map(
    catalog.candidates.map((c) => [c.id_intervencion, c] as const),
  );
  const strategyInfoByMeasureCode = new Map<
    string,
    { nombre: string; componente: string | null }
  >();
  for (const strategy of catalog.estrategias) {
    for (const type of strategy.tipos) {
      if (!strategyInfoByMeasureCode.has(type.id_medida)) {
        strategyInfoByMeasureCode.set(type.id_medida, {
          nombre: type.nombre,
          componente: type.componente,
        });
      }
    }
  }

  const enriched: EnrichedPlanMeasure[] = [];
  for (const plan of plans) {
    const zoneMeta = zoneLookup.get(plan.id_zona);
    for (const item of plan.intervenciones) {
      const twinCand = candidateMap.get(item.id_intervencion);
      const detail = item.detalle_candidata;
      const idMedida = twinCand?.id_medida ?? item.id_intervencion.split('_')[0] ?? 'medida';
      const measureInfo = strategyInfoByMeasureCode.get(idMedida);
      const estadoCand = detail?.estado ?? twinCand?.estado ?? 'aplicable';
      const elegible =
        (estadoCand === 'aplicable' || estadoCand === 'requiere_revision_tecnica') &&
        item.inmuebles_objetivo.length > 0;
      const requiereValidacion = Boolean(
        detail?.revision_profesional ||
          estadoCand === 'requiere_revision_tecnica' ||
          (detail?.informacion_para_ejecucion?.length ?? 0) > 0 ||
          (detail?.dependencias?.length ?? 0) > 0 ||
          idMedida === 'reubicacion',
      );

      enriched.push({
        id_intervencion: item.id_intervencion,
        id_plan: plan.id_plan,
        planOrden: plan.orden,
        id_zona: item.id_zona,
        localidad: zoneMeta?.localidad ?? 'Sin información',
        barriosZona: zoneMeta?.barrios ?? [],
        tipo_amenaza: item.tipo_amenaza,
        categoria: item.tipo,
        alcance: twinCand?.alcance ?? 'individual',
        id_medida: idMedida,
        nombre: measureInfo?.nombre ?? idMedida.replaceAll('_', ' '),
        descripcion: item.descripcion,
        justificacion: item.justificacion,
        inmuebles_objetivo: item.inmuebles_objetivo,
        personas_cubiertas: item.personas_cubiertas,
        costo_estimado_cop: item.costo_estimado_cop,
        costo_unitario_cop:
          detail?.costo_unitario_cop ?? twinCand?.costo.costo_unitario_cop ?? null,
        estado_costo: detail?.estado_costo ?? twinCand?.costo.estado ?? 'desconocido',
        estado_candidata: estadoCand,
        elegible,
        requiere_validacion: requiereValidacion,
        revision_profesional: Boolean(detail?.revision_profesional),
        posicion_riesgo: detail?.posicion_riesgo ?? null,
        incompatible_con: item.incompatible_con,
        dependencias: detail?.dependencias ?? [],
        restricciones: detail?.restricciones ?? [],
        informacion_para_ejecucion:
          detail?.informacion_para_ejecucion ?? twinCand?.informacion_para_ejecucion ?? [],
        supuestos: item.supuestos,
        componente_objetivo: measureInfo?.componente ?? null,
      });
    }
  }
  return enriched;
}

export async function loadPlannerBootstrap(
  token: string,
  signal: AbortSignal,
): Promise<PlannerBootstrapData> {
  const headers = buildBearerHeaders(token);
  const timeoutSignal = AbortSignal.any([signal, AbortSignal.timeout(20000)]);

  const [catalog, territory, plansResp, indicatorsResp] = await Promise.all([
    fetchJson<TwinCatalog>('/simular/catalogo', { headers, signal: timeoutSignal }),
    fetchJson<
      GeoJsonFeatureCollection<
        GeoJsonPolygon | GeoJsonLineString,
        ZonaOperativaProperties
      >
    >('/zonas', { headers, signal: timeoutSignal }),
    loadAllPlanPages(headers, timeoutSignal),
    loadAllIndicatorPages(headers, timeoutSignal),
  ]);

  const polygonFeatures: GeoJsonFeatureCollection<
    GeoJsonPolygon,
    ZonaOperativaProperties
  >['features'] = [];
  const lineFeatures: GeoJsonFeatureCollection<
    GeoJsonLineString,
    { id_cauce?: string; nombre?: string }
  >['features'] = [];

  for (const feature of territory.features) {
    if (feature.geometry.type === 'Polygon') {
      polygonFeatures.push({
        type: 'Feature',
        id: feature.properties.id_zona,
        geometry: feature.geometry,
        properties: feature.properties,
      });
    } else if (feature.geometry.type === 'LineString') {
      lineFeatures.push({
        type: 'Feature',
        geometry: feature.geometry,
        properties: feature.properties as unknown as { id_cauce?: string; nombre?: string },
      });
    }
  }

  const zoneLookup = new Map<string, ZonaOperativaProperties>(
    polygonFeatures.map((f) => [f.properties.id_zona, f.properties]),
  );

  const measuresCatalog = combineMeasuresCatalog(plansResp.items, catalog, zoneLookup);

  return {
    catalog,
    zonesGeoJSON: {
      type: 'FeatureCollection',
      features: polygonFeatures,
      meta: territory.meta,
    },
    caucesGeoJSON: {
      type: 'FeatureCollection',
      features: lineFeatures,
      meta: territory.meta,
    },
    plans: plansResp.items,
    indicators: indicatorsResp.items,
    summary: indicatorsResp.resumen ?? null,
    meta: plansResp.meta,
    measuresCatalog,
  };
}

export async function fetchScopedSummary(
  token: string,
  filters: Pick<PlannerFilters, 'amenaza' | 'localidad' | 'barrio' | 'id_zona' | 'nivelRiesgo'>,
  signal: AbortSignal,
) {
  const headers = buildBearerHeaders(token);
  const timeoutSignal = AbortSignal.any([signal, AbortSignal.timeout(15000)]);
  const query = buildTerritorialQueryParams(filters);
  const risksParams = new URLSearchParams(query.replace(/^\?/, ''));
  if (filters.nivelRiesgo !== 'all') {
    risksParams.set('nivel', filters.nivelRiesgo);
  }
  risksParams.set('limite', '25');
  const risksQs = `?${risksParams.toString()}`;

  const [indicatorsResp, risksResp] = await Promise.all([
    loadAllIndicatorPages(headers, timeoutSignal, query),
    fetchJson<RiesgosResponseDTO>(`/riesgos${risksQs}`, {
      headers,
      signal: timeoutSignal,
    }),
  ]);

  return {
    summary: indicatorsResp.resumen ?? null,
    indicators: indicatorsResp.items,
    totalRankedEvaluations: risksResp.paginacion.total,
    rankedSample: risksResp.items,
  };
}

export async function fetchScopedProperties(
  token: string,
  filters: Pick<PlannerFilters, 'amenaza' | 'localidad' | 'barrio' | 'id_zona'>,
  signal: AbortSignal,
): Promise<InmueblesResponseDTO> {
  const headers = buildBearerHeaders(token);
  const qs = buildTerritorialQueryParams(filters);
  const joiner = qs ? '&' : '?';
  return fetchJson<InmueblesResponseDTO>(`/inmuebles${qs}${joiner}limite=50`, {
    headers,
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
}

export async function fetchPlannerPropertyDetail(
  token: string,
  idInmueble: string,
  signal: AbortSignal,
): Promise<FichaInmuebleDTO> {
  return fetchJson<FichaInmuebleDTO>(`/inmuebles/${encodeURIComponent(idInmueble)}`, {
    headers: buildBearerHeaders(token),
    signal: AbortSignal.any([signal, AbortSignal.timeout(12000)]),
  });
}

export async function previewPlannerSelection(
  token: string,
  payload: PreviewRequestPayload,
  signal: AbortSignal,
): Promise<ExtendedStrategyPreview> {
  return fetchJson<ExtendedStrategyPreview>('/simular/previsualizar', {
    method: 'POST',
    headers: buildBearerHeaders(token),
    body: JSON.stringify(payload),
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  });
}

export function formatPlannerError(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.status) {
      case 401:
        return 'La credencial operativa es inválida o expiró (HTTP 401). Ingresa una credencial válida.';
      case 403:
        return 'Acceso denegado (HTTP 403). Esta operación está reservada para funcionarios autorizados.';
      case 422:
        return error.detail || 'La combinación de zona, amenazas o medidas supera los límites contractuales o es inválida (HTTP 422).';
      case 429:
        return 'El servidor tiene operaciones concurrentes en curso (HTTP 429). Intenta nuevamente en unos segundos.';
      case 503:
        return 'El snapshot territorial de FastAPI no está listo o se encuentra temporalmente indisponible (HTTP 503).';
      default:
        return error.detail || `Error al consultar FastAPI (código ${error.status}).`;
    }
  }
  return error instanceof Error
    ? error.message
    : 'No fue posible completar la operación con FastAPI.';
}

export function extractAmenazasForZone(
  plans: PlanZoneItemDTO[],
  zoneId: string,
): AmenazaCodigo[] {
  const set = new Set<AmenazaCodigo>();
  for (const plan of plans) {
    if (!zoneId || plan.id_zona === zoneId) {
      set.add(plan.tipo_amenaza);
      for (const item of plan.intervenciones) {
        set.add(item.tipo_amenaza);
      }
    }
  }
  return Array.from(set);
}
