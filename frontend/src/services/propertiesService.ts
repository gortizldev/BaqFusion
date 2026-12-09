import {
  getFixtureFichaById,
  PROPERTY_FIXTURE_CUTOFF,
  PROPERTY_INTELLIGENCE_FIXTURES,
  PROPERTY_MODEL_VERSION,
  REQUIRED_INTELLIGENCE_ARTIFACTS,
} from '@/mocks/propertyIntelligenceFixture';
import { fetchJson } from '@/services/apiClient';
import type {
  FichaInmuebleDTO,
  InmuebleDTO,
  PrioridadNivel,
  ZonasOperativasGeoJSON,
} from '@/types/contracts';
import type { RiesgosResponseDTO } from '@/types/dashboard';
import type {
  InmueblesResponseDTO,
  PropertyCatalogResponse,
  PropertyDetailResult,
  PropertyEvaluationRow,
  PropertyFilters,
  PropertyScopeKpis,
} from '@/types/properties';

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

export function isPropertiesApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

/**
 * Construye query string para GET /api/v1/inmuebles respetando estrictamente
 * los parámetros admitidos por contracts/openapi.yaml (amenaza, localidad, id_zona, barrio, pagina, limite).
 */
export function buildInmueblesQuery(filters: PropertyFilters): string {
  const params = new URLSearchParams();
  if (filters.amenaza !== 'all') params.append('amenaza', filters.amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.id_zona) params.set('id_zona', filters.id_zona);
  if (filters.barrio) params.set('barrio', filters.barrio);
  params.set('pagina', String(filters.page));
  params.set('limite', String(filters.pageSize));
  return `?${params.toString()}`;
}

/**
 * Construye query string para GET /api/v1/riesgos respetando estrictamente
 * los parámetros de contracts/openapi.yaml (incluye nivel y estado_evaluacion).
 */
export function buildRiesgosQuery(filters: PropertyFilters): string {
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

export async function fetchInmuebles(
  filters: PropertyFilters,
): Promise<InmueblesResponseDTO> {
  return fetchJson<InmueblesResponseDTO>(`/inmuebles${buildInmueblesQuery(filters)}`);
}

export async function fetchFichaInmueble(id: string): Promise<FichaInmuebleDTO> {
  return fetchJson<FichaInmuebleDTO>(`/inmuebles/${encodeURIComponent(id)}`);
}

export async function fetchRiesgos(
  filters: PropertyFilters,
): Promise<RiesgosResponseDTO> {
  return fetchJson<RiesgosResponseDTO>(`/riesgos${buildRiesgosQuery(filters)}`);
}

export async function fetchZonasOperativas(
  filters: PropertyFilters,
): Promise<ZonasOperativasGeoJSON> {
  const params = new URLSearchParams();
  if (filters.amenaza !== 'all') params.append('amenaza', filters.amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.id_zona) params.set('id_zona', filters.id_zona);
  const qs = params.toString();
  return fetchJson<ZonasOperativasGeoJSON>(`/zonas${qs ? `?${qs}` : ''}`);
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

function buildFilterOptionsFromFixtures() {
  const localidades = Array.from(
    new Set(PROPERTY_INTELLIGENCE_FIXTURES.map((f) => f.inmueble.localidad)),
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const barrios = Array.from(
    new Set(PROPERTY_INTELLIGENCE_FIXTURES.map((f) => f.inmueble.barrio)),
  ).sort((a, b) => a.localeCompare(b, 'es'));

  const zonas = Array.from(
    new Set(PROPERTY_INTELLIGENCE_FIXTURES.map((f) => f.inmueble.id_zona_declarada)),
  ).sort((a, b) => a.localeCompare(b, 'es'));

  return { localidades, barrios, zonas };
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

function resolveFromFixtures(
  filters: PropertyFilters,
  connectionStatus: PropertyCatalogResponse['connectionStatus'],
  connectionLabel: string,
): PropertyCatalogResponse {
  // Expandir granularidad inmueble-amenaza (un inmueble puede tener múltiples evaluaciones)
  const allRows: PropertyEvaluationRow[] = [];
  for (const bundle of PROPERTY_INTELLIGENCE_FIXTURES) {
    const amenazasInmueble = bundle.evaluaciones.map((e) => e.tipo_amenaza);
    for (const ev of bundle.evaluaciones) {
      allRows.push({
        posicion: null,
        inmueble: bundle.inmueble,
        evaluacion: ev,
        totalEvaluacionesInmueble: bundle.evaluaciones.length,
        amenazasInmueble,
      });
    }
  }

  const normalizedQuery = filters.search.trim().toLowerCase();

  const filtered = allRows.filter((row) => {
    const { inmueble: inm, evaluacion: ev } = row;
    if (filters.amenaza !== 'all' && ev.tipo_amenaza !== filters.amenaza) return false;
    if (filters.localidad && inm.localidad !== filters.localidad) return false;
    if (filters.barrio && inm.barrio !== filters.barrio) return false;
    if (filters.id_zona && inm.id_zona_declarada !== filters.id_zona) return false;
    if (filters.nivel !== 'all' && ev.nivel !== filters.nivel) return false;
    if (
      filters.estado_evaluacion !== 'all' &&
      ev.estado_evaluacion !== filters.estado_evaluacion
    ) {
      return false;
    }
    if (
      filters.prioridad_inspeccion !== 'all' &&
      inm.calidad.prioridad_inspeccion !== filters.prioridad_inspeccion
    ) {
      return false;
    }
    if (filters.calidad === 'completa' && inm.calidad.estado_estructural_datos !== 'completa') {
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
    if (filters.soloRecientes && !inm.calidad.construccion_reciente) return false;

    if (normalizedQuery) {
      const hayMatch =
        inm.id_inmueble.toLowerCase().includes(normalizedQuery) ||
        inm.barrio.toLowerCase().includes(normalizedQuery) ||
        inm.localidad.toLowerCase().includes(normalizedQuery) ||
        inm.id_zona_declarada.toLowerCase().includes(normalizedQuery);
      if (!hayMatch) return false;
    }

    return true;
  });

  // Calcular posiciones contractuales sobre el conjunto ya filtrado (como ranking.py)
  const contractualOrdered = [...filtered].sort(compareContractualRanking);
  const rankedWithPositions = contractualOrdered.map((row, idx) => ({
    ...row,
    posicion: row.evaluacion.puntaje !== null ? idx + 1 : null,
  }));

  // Aplicar ordenamiento solicitado para visualización manteniendo la posición contractual de cada fila
  const sorted = [...rankedWithPositions].sort((a, b) => {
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
  const pageRows = sorted.slice(start, start + filters.pageSize);

  return {
    connectionStatus,
    connectionLabel,
    isSynthetic: true,
    fechaCorte: PROPERTY_FIXTURE_CUTOFF,
    versionModelo: PROPERTY_MODEL_VERSION,
    requiredArtifacts: REQUIRED_INTELLIGENCE_ARTIFACTS,
    clientOnlyFiltersActive: getClientOnlyFiltersActive(filters),
    rows: pageRows,
    totalRows,
    page: safePage,
    pageSize: filters.pageSize,
    totalPages,
    kpis,
    filterOptions: buildFilterOptionsFromFixtures(),
  };
}

/**
 * Carga el catálogo de evaluaciones inmueble-amenaza (uso exclusivo Funcionario).
 * Cuando FastAPI (API-001) responde en /api/v1/inmuebles y /api/v1/riesgos, combina
 * ambos contratos; en ausencia de backend activo, opera de forma transparente sobre
 * ejemplos contractuales verificables sin inventar registros aleatorios.
 */
export async function loadPropertiesCatalog(
  filters: PropertyFilters,
): Promise<PropertyCatalogResponse> {
  if (!isPropertiesApiConfigured()) {
    return resolveFromFixtures(
      filters,
      'contract_fixture',
      'Ejemplos contractuales verificables · API-001 pendiente',
    );
  }

  try {
    const [inmueblesResp, riesgosResp] = await Promise.all([
      fetchInmuebles(filters),
      fetchRiesgos(filters),
    ]);

    const inmuebleById = new Map<string, InmuebleDTO>(
      inmueblesResp.items.map((item) => [item.id_inmueble, item]),
    );

    const amenazasPorInmueble = new Map<string, Set<InmuebleDTO['tipo_amenaza']>>();
    for (const r of riesgosResp.items) {
      const id = r.evaluacion.id_inmueble;
      if (!amenazasPorInmueble.has(id)) {
        amenazasPorInmueble.set(id, new Set());
      }
      amenazasPorInmueble.get(id)!.add(r.evaluacion.tipo_amenaza);
    }

    const joinedRows: PropertyEvaluationRow[] = [];
    for (const r of riesgosResp.items) {
      const inm = inmuebleById.get(r.evaluacion.id_inmueble);
      if (!inm) continue;
      const amenazas = Array.from(
        amenazasPorInmueble.get(inm.id_inmueble) ?? [r.evaluacion.tipo_amenaza],
      );
      joinedRows.push({
        posicion: r.posicion,
        inmueble: inm,
        evaluacion: r.evaluacion,
        totalEvaluacionesInmueble: amenazas.length,
        amenazasInmueble: amenazas,
      });
    }

    const kpis = computeScopeKpis(joinedRows);
    const totalRows = riesgosResp.paginacion.total;
    const totalPages = Math.max(1, Math.ceil(totalRows / filters.pageSize));

    return {
      connectionStatus: 'connected',
      connectionLabel: 'API FastAPI conectada',
      isSynthetic: riesgosResp.meta.datos_sinteticos,
      fechaCorte: riesgosResp.meta.fecha_corte,
      versionModelo: joinedRows[0]?.evaluacion.version_modelo ?? PROPERTY_MODEL_VERSION,
      requiredArtifacts: REQUIRED_INTELLIGENCE_ARTIFACTS,
      clientOnlyFiltersActive: getClientOnlyFiltersActive(filters),
      rows: joinedRows,
      totalRows,
      page: riesgosResp.paginacion.pagina,
      pageSize: riesgosResp.paginacion.limite,
      totalPages,
      kpis,
      filterOptions: buildFilterOptionsFromFixtures(),
    };
  } catch {
    return resolveFromFixtures(
      filters,
      'degraded',
      'API sin respuesta · Ejemplos contractuales verificables',
    );
  }
}

export async function loadPropertyDetail(
  idInmueble: string,
): Promise<PropertyDetailResult | null> {
  if (isPropertiesApiConfigured()) {
    try {
      const ficha = await fetchFichaInmueble(idInmueble);
      return {
        ficha,
        connectionStatus: 'connected',
        connectionLabel: 'API FastAPI conectada',
      };
    } catch {
      // Respaldo controlado al fixture contractual
    }
  }

  const fallback = getFixtureFichaById(idInmueble);
  if (!fallback) return null;
  return {
    ficha: fallback,
    connectionStatus: isPropertiesApiConfigured() ? 'degraded' : 'contract_fixture',
    connectionLabel: isPropertiesApiConfigured()
      ? 'API sin respuesta · Ficha contractual verificable'
      : 'Ficha contractual verificable · API-001 pendiente',
  };
}
