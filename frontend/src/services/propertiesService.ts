import { fetchJson } from '@/services/apiClient';
import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EvaluacionRiesgoDTO,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPolygon,
  InmuebleDTO,
  MetaContratoDTO,
  PrioridadNivel,
  ZonasOperativasGeoJSON,
} from '@/types/contracts';
import type {
  IndicadoresOperativosResponseDTO,
  RankingItemDTO,
  RiesgosResponseDTO,
} from '@/types/dashboard';
import type {
  InmueblesResponseDTO,
  PropertyAssociatedMeasure,
  PropertyCatalogResponse,
  PropertyDetailResult,
  PropertyEvaluationRow,
  PropertyFilters,
  PropertyScopeKpis,
} from '@/types/properties';
import { buildBearerHeaders } from '@/types/session';

export const DEFAULT_PROPERTY_FILTERS: PropertyFilters = {
  search: '',
  amenaza: 'all',
  localidad: '',
  barrio: '',
  id_zona: '',
  nivel: 'all',
  estado_evaluacion: 'all',
  prioridad_inspeccion: 'all',
  calidad: 'all',
  soloRecientes: false,
  sortBy: 'ranking',
  sortDir: 'asc',
  page: 1,
  pageSize: 6,
};

const REQUIRED_INTELLIGENCE_ARTIFACTS = [
  'GET /api/v1/inmuebles',
  'GET /api/v1/riesgos',
  'GET /api/v1/inmuebles/{id}',
  'GET /api/v1/plan',
];

interface PlanCandidateApi {
  id_intervencion: string;
  nombre?: string;
  descripcion?: string;
  categoria?: string;
  tipo?: string;
  alcance?: string;
  tipo_amenaza: AmenazaCodigo;
  inmuebles_objetivo: string[];
  costo_estimado_cop: number | null;
  detalle_candidata?: {
    estado?: string;
  };
}

interface PlanPageApi {
  items: Array<{
    id_zona: string;
    tipo_amenaza: AmenazaCodigo;
    intervenciones: PlanCandidateApi[];
  }>;
}

// Caché en memoria acotada al token de sesión actual; nunca persiste en el navegador.
const zonesCache = new Map<string, ZonasOperativasGeoJSON>();
const inmueblesScopeCache = new Map<string, Map<string, InmuebleDTO & { evaluaciones?: EvaluacionRiesgoDTO[] }>>();
const riesgosScopeCache = new Map<string, RankingItemDTO[]>();

export function clearPropertiesCache(): void {
  zonesCache.clear();
  inmueblesScopeCache.clear();
  riesgosScopeCache.clear();
}

export function isPropertiesApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

/**
 * Construye query string para GET /api/v1/inmuebles respetando estrictamente
 * contracts/openapi.yaml (amenaza, localidad, id_zona, barrio, pagina, limite).
 */
export function buildInmueblesQuery(
  filters: Pick<PropertyFilters, 'amenaza' | 'localidad' | 'id_zona' | 'barrio' | 'page' | 'pageSize'>,
  incluirEvaluaciones = false,
): string {
  const params = new URLSearchParams();
  if (filters.amenaza !== 'all') params.append('amenaza', filters.amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.id_zona) params.set('id_zona', filters.id_zona);
  if (filters.barrio) params.set('barrio', filters.barrio);
  if (incluirEvaluaciones) params.set('incluir_evaluaciones', 'true');
  params.set('pagina', String(filters.page));
  params.set('limite', String(filters.pageSize));
  return `?${params.toString()}`;
}

/**
 * Construye query string para GET /api/v1/riesgos respetando estrictamente
 * contracts/openapi.yaml (incluye nivel y estado_evaluacion).
 */
export function buildRiesgosQuery(
  filters: Pick<
    PropertyFilters,
    'amenaza' | 'localidad' | 'id_zona' | 'barrio' | 'nivel' | 'estado_evaluacion' | 'page' | 'pageSize'
  >,
): string {
  const params = new URLSearchParams();
  if (filters.amenaza !== 'all') params.append('amenaza', filters.amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.id_zona) params.set('id_zona', filters.id_zona);
  if (filters.barrio) params.set('barrio', filters.barrio);
  if (filters.nivel !== 'all') params.set('nivel', filters.nivel);
  if (filters.estado_evaluacion !== 'all') {
    params.set('estado_evaluacion', filters.estado_evaluacion);
  }
  params.set('pagina', String(filters.page));
  params.set('limite', String(filters.pageSize));
  return `?${params.toString()}`;
}

function buildTerritorialScopeKey(
  filters: Pick<PropertyFilters, 'amenaza' | 'localidad' | 'id_zona' | 'barrio'>,
): string {
  return [filters.amenaza, filters.localidad, filters.id_zona, filters.barrio].join('|');
}

function buildRiesgosScopeKey(
  filters: Pick<
    PropertyFilters,
    'amenaza' | 'localidad' | 'id_zona' | 'barrio' | 'nivel' | 'estado_evaluacion'
  >,
): string {
  return [
    filters.amenaza,
    filters.localidad,
    filters.id_zona,
    filters.barrio,
    filters.nivel,
    filters.estado_evaluacion,
  ].join('|');
}

/**
 * Orden contractual idéntico a intelligence/risk_engine/ranking.py:
 * 1) Evaluables antes que null
 * 2) puntaje descendente
 * 3) id_inmueble ascendente
 * 4) tipo_amenaza ascendente
 */
export function compareContractualRanking(
  a: Pick<PropertyEvaluationRow, 'evaluacion'>,
  b: Pick<PropertyEvaluationRow, 'evaluacion'>,
): number {
  const sa = a.evaluacion.puntaje;
  const sb = b.evaluacion.puntaje;
  if (sa === null && sb !== null) return 1;
  if (sa !== null && sb === null) return -1;
  if (sa !== null && sb !== null && sa !== sb) return sb - sa;
  const idCmp = a.evaluacion.id_inmueble.localeCompare(b.evaluacion.id_inmueble, 'es');
  if (idCmp !== 0) return idCmp;
  return a.evaluacion.tipo_amenaza.localeCompare(b.evaluacion.tipo_amenaza, 'es');
}

const INSPECTION_PRIORITY_RANK: Record<PrioridadNivel, number> = {
  urgente: 0,
  alta: 1,
  media: 2,
  baja: 3,
};

function hasQualityDiscrepancy(inm: InmuebleDTO): boolean {
  return (
    inm.calidad.estado_geoespacial !== 'zona_declarada_confirmada' ||
    inm.calidad.estado_coordenadas !== 'normal' ||
    inm.calidad.estado_temporal !== 'sin_inconsistencia_detectada' ||
    inm.cruce.multiples_zonas
  );
}

function getClientOnlyFiltersActive(filters: PropertyFilters): string[] {
  const active: string[] = [];
  if (filters.search.trim()) active.push('búsqueda por identificador/texto');
  if (filters.prioridad_inspeccion !== 'all') active.push('prioridad_inspeccion');
  if (filters.calidad !== 'all') active.push('calidad_informacion');
  if (filters.soloRecientes) active.push('construcciones_recientes');
  return active;
}

function computeScopeKpis(rows: PropertyEvaluationRow[]): PropertyScopeKpis {
  const uniqueInmuebles = new Map<string, InmuebleDTO>();
  let evaluacionesDisponibles = 0;
  let evaluacionesAltas = 0;
  let evaluacionesCriticas = 0;
  let evaluacionesNoEvaluables = 0;

  for (const row of rows) {
    uniqueInmuebles.set(row.inmueble.id_inmueble, row.inmueble);
    if (row.evaluacion.estado_evaluacion === 'evaluable') {
      evaluacionesDisponibles += 1;
      if (row.evaluacion.nivel === 'alto') evaluacionesAltas += 1;
      if (row.evaluacion.nivel === 'critico') evaluacionesCriticas += 1;
    } else {
      evaluacionesNoEvaluables += 1;
    }
  }

  let inspeccionesUrgentes = 0;
  for (const inm of uniqueInmuebles.values()) {
    if (inm.calidad.prioridad_inspeccion === 'urgente') {
      inspeccionesUrgentes += 1;
    }
  }

  return {
    inmueblesUnicos: uniqueInmuebles.size,
    evaluacionesTotales: rows.length,
    evaluacionesDisponibles,
    evaluacionesAltas,
    evaluacionesCriticas,
    evaluacionesNoEvaluables,
    inspeccionesUrgentes,
  };
}

function extractMapAndFilterOptions(zonasGeoJSON: ZonasOperativasGeoJSON): {
  filterOptions: { localidades: string[]; barrios: string[]; zonas: string[] };
  mapContext: {
    zonesGeoJSON: ZonasOperativasGeoJSON;
    caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  };
} {
  const localidades = new Set<string>();
  const barrios = new Set<string>();
  const zonas = new Set<string>();
  const zoneFeatures: ZonasOperativasGeoJSON['features'] = [];
  const cauceFeatures: GeoJsonFeatureCollection<
    GeoJsonLineString,
    CauceFeatureProperties
  >['features'] = [];

  for (const f of zonasGeoJSON.features) {
    const geom = f.geometry as unknown as GeoJsonPolygon | GeoJsonLineString;
    if (geom.type === 'Polygon') {
      zoneFeatures.push(f);
      if (f.properties.localidad) localidades.add(f.properties.localidad);
      if (f.properties.id_zona) zonas.add(f.properties.id_zona);
      for (const b of f.properties.barrios ?? []) {
        if (b) barrios.add(b);
      }
    } else if (geom.type === 'LineString') {
      const props = f.properties as unknown as Record<string, unknown>;
      cauceFeatures.push({
        type: 'Feature',
        id: f.id,
        geometry: geom,
        properties: {
          id_cauce: String(props.id_cauce ?? props.id_zona ?? 'cauce'),
          nombre: String(props.nombre ?? props.nombre_zona ?? 'Cauce de estudio'),
          id_zona_asociada: String(props.id_zona_asociada ?? props.id_zona ?? ''),
        },
      });
    }
  }

  return {
    filterOptions: {
      localidades: Array.from(localidades).sort((a, b) => a.localeCompare(b, 'es')),
      barrios: Array.from(barrios).sort((a, b) => a.localeCompare(b, 'es')),
      zonas: Array.from(zonas).sort((a, b) => a.localeCompare(b, 'es')),
    },
    mapContext: {
      zonesGeoJSON: {
        type: 'FeatureCollection',
        features: zoneFeatures,
        meta: zonasGeoJSON.meta,
      },
      caucesGeoJSON: {
        type: 'FeatureCollection',
        features: cauceFeatures,
        meta: zonasGeoJSON.meta,
      },
    },
  };
}

async function fetchFullZonesForToken(
  token: string,
  signal?: AbortSignal,
): Promise<ZonasOperativasGeoJSON> {
  const cached = zonesCache.get(token);
  if (cached) return cached;
  const resp = await fetchJson<ZonasOperativasGeoJSON>('/zonas', {
    headers: buildBearerHeaders(token),
    signal,
  });
  zonesCache.set(token, resp);
  return resp;
}

async function fetchAllInmueblesForScope(
  filters: PropertyFilters,
  token: string,
  signal?: AbortSignal,
): Promise<Map<string, InmuebleDTO & { evaluaciones?: EvaluacionRiesgoDTO[] }>> {
  const cacheKey = `${token}::${buildTerritorialScopeKey(filters)}`;
  const cached = inmueblesScopeCache.get(cacheKey);
  if (cached) return cached;

  const headers = buildBearerHeaders(token);
  const first = await fetchJson<InmueblesResponseDTO>(
    `/inmuebles${buildInmueblesQuery({ ...filters, page: 1, pageSize: 100 }, true)}`,
    { headers, signal },
  );
  const totalPages = Math.max(1, Math.ceil(first.paginacion.total / first.paginacion.limite));
  let allItems = first.items;

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, idx) =>
        fetchJson<InmueblesResponseDTO>(
          `/inmuebles${buildInmueblesQuery(
            { ...filters, page: idx + 2, pageSize: 100 },
            true,
          )}`,
          { headers, signal },
        ),
      ),
    );
    allItems = [first.items, ...rest.map((r) => r.items)].flat();
  }

  const map = new Map<string, InmuebleDTO & { evaluaciones?: EvaluacionRiesgoDTO[] }>();
  for (const item of allItems) {
    map.set(item.id_inmueble, item);
  }
  inmueblesScopeCache.set(cacheKey, map);
  return map;
}

async function fetchAllRiesgosForScope(
  filters: PropertyFilters,
  token: string,
  signal?: AbortSignal,
): Promise<{ items: RankingItemDTO[]; meta: MetaContratoDTO }> {
  const cacheKey = `${token}::${buildRiesgosScopeKey(filters)}`;
  const headers = buildBearerHeaders(token);
  const first = await fetchJson<RiesgosResponseDTO>(
    `/riesgos${buildRiesgosQuery({ ...filters, page: 1, pageSize: 100 })}`,
    { headers, signal },
  );

  const cached = riesgosScopeCache.get(cacheKey);
  if (cached) {
    return { items: cached, meta: first.meta };
  }

  const totalPages = Math.max(1, Math.ceil(first.paginacion.total / first.paginacion.limite));
  let allItems = first.items;
  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, idx) =>
        fetchJson<RiesgosResponseDTO>(
          `/riesgos${buildRiesgosQuery({ ...filters, page: idx + 2, pageSize: 100 })}`,
          { headers, signal },
        ),
      ),
    );
    allItems = [first.items, ...rest.map((r) => r.items)].flat();
  }
  riesgosScopeCache.set(cacheKey, allItems);
  return { items: allItems, meta: first.meta };
}

function buildJoinedRow(
  rankingItem: RankingItemDTO,
  inmueble: InmuebleDTO & { evaluaciones?: EvaluacionRiesgoDTO[] },
): PropertyEvaluationRow {
  const amenazas = Array.from(
    new Set(
      (inmueble.evaluaciones ?? [rankingItem.evaluacion]).map((e) => e.tipo_amenaza),
    ),
  );
  return {
    posicion: rankingItem.posicion,
    inmueble,
    evaluacion: rankingItem.evaluacion,
    totalEvaluacionesInmueble:
      inmueble.evaluaciones?.length ?? Math.max(1, amenazas.length),
    amenazasInmueble: amenazas,
  };
}

/**
 * Carga el catálogo de evaluaciones inmueble-amenaza (uso exclusivo Funcionario)
 * directamente desde FastAPI (/zonas, /indicadores, /riesgos e /inmuebles).
 * Nunca sustituye errores de red o autorización por fixtures locales.
 */
export async function loadPropertiesCatalog(
  filters: PropertyFilters,
  token: string,
  signal?: AbortSignal,
): Promise<PropertyCatalogResponse> {
  const headers = buildBearerHeaders(token);
  const clientFiltersActive = getClientOnlyFiltersActive(filters);
  const needsFullScan =
    clientFiltersActive.length > 0 ||
    filters.sortBy !== 'ranking' ||
    filters.sortDir !== 'asc';

  const indParams = new URLSearchParams();
  if (filters.amenaza !== 'all') indParams.append('amenaza', filters.amenaza);
  if (filters.localidad) indParams.set('localidad', filters.localidad);
  if (filters.id_zona) indParams.set('id_zona', filters.id_zona);
  if (filters.barrio) indParams.set('barrio', filters.barrio);
  indParams.set('incluir_resumen', 'true');
  indParams.set('limite', '100');

  const [fullZonesGeoJSON, indicadoresResp, inmuebleById] = await Promise.all([
    fetchFullZonesForToken(token, signal),
    fetchJson<IndicadoresOperativosResponseDTO>(`/indicadores?${indParams.toString()}`, {
      headers,
      signal,
    }),
    fetchAllInmueblesForScope(filters, token, signal),
  ]);

  const { filterOptions, mapContext } = extractMapAndFilterOptions(fullZonesGeoJSON);

  if (!needsFullScan) {
    const riesgosResp = await fetchJson<RiesgosResponseDTO>(
      `/riesgos${buildRiesgosQuery(filters)}`,
      { headers, signal },
    );

    const rows: PropertyEvaluationRow[] = [];
    for (const r of riesgosResp.items) {
      const inm = inmuebleById.get(r.evaluacion.id_inmueble);
      if (!inm) continue;
      rows.push(buildJoinedRow(r, inm));
    }

    const totalRows = riesgosResp.paginacion.total;
    const totalPages = Math.max(1, Math.ceil(totalRows / filters.pageSize));
    const resumen = indicadoresResp.resumen;

    // Cuando hay filtros de nivel o estado_evaluacion, usamos el conteo de riesgos filtrado si resumen es de otro alcance
    const kpis: PropertyScopeKpis =
      resumen && filters.nivel === 'all' && filters.estado_evaluacion === 'all'
        ? {
            inmueblesUnicos: resumen.inmuebles_unicos,
            evaluacionesTotales: resumen.evaluaciones,
            evaluacionesDisponibles: resumen.evaluaciones_calculadas,
            evaluacionesAltas: resumen.evaluaciones_por_nivel.alto,
            evaluacionesCriticas: resumen.evaluaciones_por_nivel.critico,
            evaluacionesNoEvaluables: resumen.evaluaciones_no_evaluables,
            inspeccionesUrgentes: resumen.prioridades_inspeccion.urgente,
          }
        : computeScopeKpis(rows);

    return {
      connectionStatus: 'connected',
      connectionLabel: 'API FastAPI conectada',
      isSynthetic: riesgosResp.meta.datos_sinteticos,
      fechaCorte: riesgosResp.meta.fecha_corte,
      versionModelo:
        rows[0]?.evaluacion.version_modelo ??
        riesgosResp.meta.fuentes?.find((f) => f.conjunto === 'RISK-001')?.version ??
        'RISK-001',
      requiredArtifacts: REQUIRED_INTELLIGENCE_ARTIFACTS,
      clientOnlyFiltersActive: clientFiltersActive,
      rows,
      totalRows,
      page: riesgosResp.paginacion.pagina,
      pageSize: riesgosResp.paginacion.limite,
      totalPages,
      kpis,
      filterOptions,
      mapContext,
    };
  }

  // Ruta con búsqueda textual, filtros de calidad/inspección u orden personalizado sobre datos reales de FastAPI
  const allRiesgos = await fetchAllRiesgosForScope(filters, token, signal);
  const joinedAll: PropertyEvaluationRow[] = [];
  for (const r of allRiesgos.items) {
    const inm = inmuebleById.get(r.evaluacion.id_inmueble);
    if (!inm) continue;
    joinedAll.push(buildJoinedRow(r, inm));
  }

  const normalizedQuery = filters.search.trim().toLowerCase();
  const filtered = joinedAll.filter(({ inmueble: inm }) => {
    if (
      filters.prioridad_inspeccion !== 'all' &&
      inm.calidad.prioridad_inspeccion !== filters.prioridad_inspeccion
    ) {
      return false;
    }
    if (
      filters.calidad === 'completa' &&
      inm.calidad.estado_estructural_datos !== 'completa'
    ) {
      return false;
    }
    if (
      filters.calidad === 'incompleta' &&
      inm.calidad.estado_estructural_datos !== 'incompleta'
    ) {
      return false;
    }
    if (filters.calidad === 'con_discrepancia' && !hasQualityDiscrepancy(inm)) {
      return false;
    }
    if (filters.soloRecientes && !inm.calidad.construccion_reciente) {
      return false;
    }
    if (normalizedQuery) {
      const matches =
        inm.id_inmueble.toLowerCase().includes(normalizedQuery) ||
        inm.barrio.toLowerCase().includes(normalizedQuery) ||
        inm.localidad.toLowerCase().includes(normalizedQuery) ||
        inm.id_zona_declarada.toLowerCase().includes(normalizedQuery);
      if (!matches) return false;
    }
    return true;
  });

  const sorted = [...filtered].sort((a, b) => {
    const dir = filters.sortDir === 'asc' ? 1 : -1;
    switch (filters.sortBy) {
      case 'ranking':
        return filters.sortDir === 'desc'
          ? compareContractualRanking(b, a)
          : compareContractualRanking(a, b);
      case 'id_inmueble':
        return dir * a.inmueble.id_inmueble.localeCompare(b.inmueble.id_inmueble, 'es');
      case 'barrio':
        return dir * a.inmueble.barrio.localeCompare(b.inmueble.barrio, 'es');
      case 'personas': {
        const pa = a.inmueble.poblacion.num_personas ?? -1;
        const pb = b.inmueble.poblacion.num_personas ?? -1;
        return dir * (pa - pb);
      }
      case 'inspeccion': {
        const ia = a.inmueble.calidad.prioridad_inspeccion
          ? INSPECTION_PRIORITY_RANK[a.inmueble.calidad.prioridad_inspeccion]
          : 99;
        const ib = b.inmueble.calidad.prioridad_inspeccion
          ? INSPECTION_PRIORITY_RANK[b.inmueble.calidad.prioridad_inspeccion]
          : 99;
        return dir * (ia - ib);
      }
    }
  });

  const kpis = computeScopeKpis(sorted);
  const totalRows = sorted.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / filters.pageSize));
  const safePage = Math.min(Math.max(1, filters.page), totalPages);
  const start = (safePage - 1) * filters.pageSize;

  return {
    connectionStatus: 'connected',
    connectionLabel: 'API FastAPI conectada',
    isSynthetic: allRiesgos.meta.datos_sinteticos,
    fechaCorte: allRiesgos.meta.fecha_corte,
    versionModelo:
      sorted[0]?.evaluacion.version_modelo ??
      allRiesgos.meta.fuentes?.find((f) => f.conjunto === 'RISK-001')?.version ??
      'RISK-001',
    requiredArtifacts: REQUIRED_INTELLIGENCE_ARTIFACTS,
    clientOnlyFiltersActive: clientFiltersActive,
    rows: sorted.slice(start, start + filters.pageSize),
    totalRows,
    page: safePage,
    pageSize: filters.pageSize,
    totalPages,
    kpis,
    filterOptions,
    mapContext,
  };
}

export async function loadPropertyDetail(
  idInmueble: string,
  token: string,
  signal?: AbortSignal,
): Promise<PropertyDetailResult> {
  const headers = buildBearerHeaders(token);
  const ficha = await fetchJson<FichaInmuebleDTO>(
    `/inmuebles/${encodeURIComponent(idInmueble)}`,
    { headers, signal },
  );

  // Asociar medidas preventivas reales de PLAN-001 para la zona del inmueble
  let associatedMeasures: PropertyAssociatedMeasure[] = [];
  try {
    const planResp = await fetchJson<PlanPageApi>(
      `/plan?id_zona=${encodeURIComponent(ficha.inmueble.id_zona_declarada)}&incluir_detalle=true&limite=50`,
      { headers, signal },
    );

    const seenIds = new Set<string>();
    for (const plan of planResp.items) {
      for (const m of plan.intervenciones) {
        if (seenIds.has(m.id_intervencion)) continue;
        const directo = m.inmuebles_objetivo.includes(idInmueble);
        const alcance =
          m.alcance ??
          (m.inmuebles_objetivo.length <= 1 ? 'individual' : 'zonal/compartida');
        const zonalOCompartida =
          alcance === 'zonal' ||
          alcance === 'compartida' ||
          alcance === 'zonal/compartida';
        if (!directo && !zonalOCompartida) continue;
        seenIds.add(m.id_intervencion);
        const estado = m.detalle_candidata?.estado ?? 'requiere_revision_tecnica';
        associatedMeasures.push({
          id_intervencion: m.id_intervencion,
          nombre: m.nombre ?? m.descripcion ?? m.id_intervencion,
          categoria: m.categoria ?? m.tipo ?? 'mitigar',
          alcance,
          tipo_amenaza: m.tipo_amenaza,
          costo_estimado_cop: m.costo_estimado_cop,
          estado,
          elegible: estado !== 'no_elegible' && estado !== 'requiere_inspeccion',
          directoEnInmueble: directo,
        });
      }
    }
  } catch {
    associatedMeasures = [];
  }

  const enrichedFicha: FichaInmuebleDTO = {
    ...ficha,
    intervenciones_sugeridas: associatedMeasures.map((m) => m.nombre),
    nota_intervenciones:
      associatedMeasures.length > 0
        ? `${associatedMeasures.length} medidas candidatas en PLAN-001 para este predio o su zona (no aprobadas automáticamente; requieren validación y revisión en BAQ Planner).`
        : 'Sin medidas candidatas registradas en PLAN-001 para este inmueble.',
  };

  return {
    ficha: enrichedFicha,
    connectionStatus: 'connected',
    connectionLabel: 'API FastAPI conectada',
    associatedMeasures,
  };
}
