import { fetchJson } from '@/services/apiClient';
import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EvaluacionRiesgoDTO,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  InmuebleDTO,
  MapSearchResult,
  MetaContratoDTO,
  RiskFilterLevel,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import type { HazardType, UserRole } from '@/types/domain';
import { buildBearerHeaders } from '@/types/session';
import { hazardTypeToAmenazaCodigo, resolveDisplayRiskState } from '@/utils/contractMeta';
import { getPolygonCentroid } from '@/utils/mapGeometry';

export interface MapQueryFilters {
  hazard: HazardType;
  riskFilter?: RiskFilterLevel;
  localidad?: string;
  barrio?: string;
  zoneId?: string;
}

export interface OperationalPropertyPointProperties {
  id_inmueble: string;
  id_zona_declarada: string;
  barrio: string;
  localidad: string;
  tipo_amenaza: AmenazaCodigo;
  nivel_amenaza: string;
  puntaje: number | null;
  display_state: string;
  prioridad_inspeccion: string;
  prioridad_intervencion: string;
  color_hex: string;
  comparison_changed?: boolean;
  is_pending_inspection: boolean;
  has_quality_issue?: boolean;
}

export interface OperationalMapRecord {
  inmueble: InmuebleDTO;
  evaluacion: EvaluacionRiesgoDTO;
  todasEvaluaciones?: EvaluacionRiesgoDTO[];
}

export interface PublicMapDataResult {
  zonesGeoJSON: ZonasPublicasGeoJSON;
  indicators: IndicadorPublicoItemDTO[];
  meta: MetaContratoDTO;
}

export interface OperationalMapDataResult {
  zonesGeoJSON: ZonasOperativasGeoJSON;
  caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  indicators: IndicadorOperativoItemDTO[];
  records: OperationalMapRecord[];
  meta: MetaContratoDTO;
}

interface InmuebleConEvaluacionesDTO extends InmuebleDTO {
  evaluaciones?: EvaluacionRiesgoDTO[];
}

interface PaginatedResponse<T> {
  items: T[];
  paginacion: { pagina: number; limite: number; total: number };
  meta: MetaContratoDTO;
}

interface PlanMeasureLite {
  id_intervencion: string;
  nombre?: string;
  descripcion?: string;
  inmuebles_objetivo: string[];
}

interface PlanLite {
  id_zona: string;
  intervenciones: PlanMeasureLite[];
}

// Caché en memoria acotada al token de sesión actual; nunca persiste en el navegador.
const operationalCache = new Map<string, OperationalMapDataResult>();

export function clearMapServiceCache(): void {
  operationalCache.clear();
}

function buildMapQuery(
  filters: Pick<MapQueryFilters, 'hazard' | 'localidad' | 'barrio' | 'zoneId'>,
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams();
  const amenaza = hazardTypeToAmenazaCodigo(filters.hazard);
  if (amenaza) params.append('amenaza', amenaza);
  if (filters.localidad) params.set('localidad', filters.localidad);
  if (filters.barrio) params.set('barrio', filters.barrio);
  if (filters.zoneId) params.set('id_zona', filters.zoneId);
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      params.set(k, v);
    }
  }
  const qs = params.toString();
  return qs ? `?${qs}` : '';
}

function splitZonesAndCauces(geojson: ZonasOperativasGeoJSON | ZonasPublicasGeoJSON): {
  polygons: ZonasOperativasGeoJSON | ZonasPublicasGeoJSON;
  cauces: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
} {
  const zoneFeatures: ZonasOperativasGeoJSON['features'] = [];
  const cauceFeatures: GeoJsonFeatureCollection<
    GeoJsonLineString,
    CauceFeatureProperties
  >['features'] = [];

  for (const feature of geojson.features) {
    const geom = feature.geometry as unknown as GeoJsonPolygon | GeoJsonLineString;
    if (geom.type === 'Polygon') {
      zoneFeatures.push(feature as ZonasOperativasGeoJSON['features'][number]);
    } else if (geom.type === 'LineString') {
      const props = feature.properties as unknown as Record<string, unknown>;
      cauceFeatures.push({
        type: 'Feature',
        id: feature.id,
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
    polygons: {
      type: 'FeatureCollection',
      features: zoneFeatures,
      meta: geojson.meta,
    } as ZonasOperativasGeoJSON | ZonasPublicasGeoJSON,
    cauces: {
      type: 'FeatureCollection',
      features: cauceFeatures,
      meta: geojson.meta,
    },
  };
}

/**
 * Carga pública estricta: únicamente polígonos de zonas e indicadores agregados.
 * Nunca consulta /inmuebles ni expone coordenadas individuales.
 */
export async function loadPublicMapData(
  filters: Pick<MapQueryFilters, 'hazard' | 'localidad' | 'zoneId'>,
  signal?: AbortSignal,
): Promise<PublicMapDataResult> {
  const [zonasResp, indicadoresResp] = await Promise.all([
    fetchJson<ZonasPublicasGeoJSON>(`/public/zonas${buildMapQuery(filters)}`, { signal }),
    fetchJson<PaginatedResponse<IndicadorPublicoItemDTO>>(
      `/public/indicadores${buildMapQuery(filters, { limite: '100' })}`,
      { signal },
    ),
  ]);

  const { polygons } = splitZonesAndCauces(zonasResp);
  return {
    zonesGeoJSON: polygons as ZonasPublicasGeoJSON,
    indicators: indicadoresResp.items,
    meta: zonasResp.meta ?? indicadoresResp.meta,
  };
}

function selectEvaluationForMap(
  inm: InmuebleConEvaluacionesDTO,
  hazard: HazardType,
): EvaluacionRiesgoDTO | null {
  const evals = inm.evaluaciones ?? [];
  if (evals.length === 0) return null;
  const code = hazardTypeToAmenazaCodigo(hazard);
  if (code) {
    const match = evals.find((e) => e.tipo_amenaza === code);
    if (match) return match;
  }
  const declared = evals.find((e) => e.tipo_amenaza === inm.tipo_amenaza);
  if (declared) return declared;
  return evals[0];
}

/**
 * Carga operativa autorizada para Funcionario desde FastAPI (/zonas, /indicadores, /inmuebles).
 */
export async function loadOperationalMapData(
  token: string,
  filters: Pick<MapQueryFilters, 'hazard' | 'localidad' | 'barrio' | 'zoneId'>,
  signal?: AbortSignal,
): Promise<OperationalMapDataResult> {
  const cacheKey = `${token}::${buildMapQuery(filters)}`;
  const cached = operationalCache.get(cacheKey);
  if (cached) return cached;

  const headers = buildBearerHeaders(token);
  const [zonasResp, indicadoresResp, firstPropsPage] = await Promise.all([
    fetchJson<ZonasOperativasGeoJSON>(`/zonas${buildMapQuery(filters)}`, {
      headers,
      signal,
    }),
    fetchJson<PaginatedResponse<IndicadorOperativoItemDTO>>(
      `/indicadores${buildMapQuery(filters, { limite: '100' })}`,
      { headers, signal },
    ),
    fetchJson<PaginatedResponse<InmuebleConEvaluacionesDTO>>(
      `/inmuebles${buildMapQuery(filters, {
        incluir_evaluaciones: 'true',
        pagina: '1',
        limite: '100',
      })}`,
      { headers, signal },
    ),
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(firstPropsPage.paginacion.total / firstPropsPage.paginacion.limite),
  );
  let allInmuebles = firstPropsPage.items;
  if (totalPages > 1) {
    const remainingPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, idx) =>
        fetchJson<PaginatedResponse<InmuebleConEvaluacionesDTO>>(
          `/inmuebles${buildMapQuery(filters, {
            incluir_evaluaciones: 'true',
            pagina: String(idx + 2),
            limite: '100',
          })}`,
          { headers, signal },
        ),
      ),
    );
    allInmuebles = [firstPropsPage.items, ...remainingPages.map((p) => p.items)].flat();
  }

  const { polygons, cauces } = splitZonesAndCauces(zonasResp);
  const records: OperationalMapRecord[] = [];
  for (const inm of allInmuebles) {
    const ev = selectEvaluationForMap(inm, filters.hazard);
    if (!ev) continue;
    records.push({
      inmueble: inm,
      evaluacion: ev,
      todasEvaluaciones: inm.evaluaciones ?? [ev],
    });
  }

  const result: OperationalMapDataResult = {
    zonesGeoJSON: polygons as ZonasOperativasGeoJSON,
    caucesGeoJSON: cauces,
    indicators: indicadoresResp.items,
    records,
    meta: zonasResp.meta ?? indicadoresResp.meta,
  };

  operationalCache.set(cacheKey, result);
  return result;
}

export async function loadOperationalPropertyFicha(
  token: string,
  idInmueble: string,
  signal?: AbortSignal,
): Promise<FichaInmuebleDTO> {
  const headers = buildBearerHeaders(token);
  const ficha = await fetchJson<FichaInmuebleDTO>(
    `/inmuebles/${encodeURIComponent(idInmueble)}`,
    { headers, signal },
  );

  // Enriquecer con medidas asociadas en PLAN-001 para esa zona si están disponibles
  try {
    const plansResp = await fetchJson<{ items: PlanLite[] }>(
      `/plan?id_zona=${encodeURIComponent(ficha.inmueble.id_zona_declarada)}&limite=25`,
      { headers, signal },
    );
    const matches: string[] = [];
    for (const plan of plansResp.items) {
      for (const m of plan.intervenciones) {
        if (m.inmuebles_objetivo.includes(idInmueble)) {
          matches.push(`${m.nombre ?? m.descripcion ?? m.id_intervencion} (${m.id_intervencion})`);
        }
      }
    }
    return {
      ...ficha,
      intervenciones_sugeridas: matches.length > 0 ? matches : [],
      nota_intervenciones:
        matches.length > 0
          ? `${matches.length} medidas candidatas vinculadas directamente en PLAN-001 (requieren validación en terreno).`
          : 'Sin medidas individuales asignadas directamente a este predio en PLAN-001; revisa medidas zonales/compartidas en BAQ Planner.',
    };
  } catch {
    return ficha;
  }
}

export function filterOperationalRecords(
  records: OperationalMapRecord[],
  riskFilter: RiskFilterLevel = 'all',
): OperationalMapRecord[] {
  if (riskFilter === 'all') return records;
  return records.filter((record) => {
    const displayState = resolveDisplayRiskState(
      record.evaluacion.estado_evaluacion,
      record.evaluacion.nivel,
    );
    return displayState === riskFilter;
  });
}

export function getOperationalPropertiesGeoJSON(
  records: OperationalMapRecord[],
  colorResolver: (record: OperationalMapRecord) => string,
): GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> {
  return {
    type: 'FeatureCollection',
    features: records
      .filter((r) => r.inmueble.ubicacion !== null)
      .map((r) => {
        const displayState = resolveDisplayRiskState(
          r.evaluacion.estado_evaluacion,
          r.evaluacion.nivel,
        );
        const hasQualityIssue =
          r.inmueble.calidad.estado_estructural_datos !== 'completa' ||
          r.inmueble.calidad.estado_geoespacial !== 'zona_declarada_confirmada' ||
          r.inmueble.calidad.estado_coordenadas !== 'normal';

        return {
          type: 'Feature',
          id: r.inmueble.id_inmueble,
          geometry: r.inmueble.ubicacion!,
          properties: {
            id_inmueble: r.inmueble.id_inmueble,
            id_zona_declarada: r.inmueble.id_zona_declarada,
            barrio: r.inmueble.barrio,
            localidad: r.inmueble.localidad,
            tipo_amenaza: r.evaluacion.tipo_amenaza,
            nivel_amenaza: r.inmueble.nivel_amenaza,
            puntaje: r.evaluacion.puntaje,
            display_state: displayState,
            prioridad_inspeccion: r.inmueble.calidad.prioridad_inspeccion ?? 'baja',
            prioridad_intervencion: r.evaluacion.prioridad_intervencion ?? 'pendiente',
            color_hex: colorResolver(r),
            is_pending_inspection:
              r.inmueble.calidad.reciente_pendiente_inspeccion ||
              r.inmueble.calidad.estado_inspeccion === 'sin_registro',
            has_quality_issue: hasQualityIssue,
          },
        };
      }),
  };
}

function isGeoJsonZoneCollection(
  value: unknown,
): value is ZonasPublicasGeoJSON | ZonasOperativasGeoJSON {
  return Boolean(
    value &&
      typeof value === 'object' &&
      'features' in value &&
      Array.isArray((value as { features: unknown }).features),
  );
}

export function searchTerritorialEntities(
  query: string,
  role: UserRole,
  zonesOrFilters:
    | ZonasPublicasGeoJSON
    | ZonasOperativasGeoJSON
    | MapQueryFilters
    | null,
  records: OperationalMapRecord[] = [],
): MapSearchResult[] {
  const normalized = query.trim().toLowerCase();
  if (!normalized) return [];

  let resolvedZones: ZonasPublicasGeoJSON | ZonasOperativasGeoJSON | null = null;
  let resolvedRecords = records;

  if (isGeoJsonZoneCollection(zonesOrFilters)) {
    resolvedZones = zonesOrFilters;
  } else {
    // Permite búsquedas en CommandPalette reutilizando la última caché operativa cargada en memoria
    const firstCached = operationalCache.values().next().value;
    if (firstCached) {
      resolvedZones = firstCached.zonesGeoJSON;
      if (role === 'funcionario' && resolvedRecords.length === 0) {
        resolvedRecords = firstCached.records;
      }
    }
  }

  if (!resolvedZones) return [];

  const zonesGeoJSON = resolvedZones;
  const results: MapSearchResult[] = [];
  const seenBarrios = new Set<string>();

  for (const zone of zonesGeoJSON.features) {
    const p = zone.properties;
    const centroid = getPolygonCentroid(zone.geometry.coordinates);

    if (
      p.nombre_zona.toLowerCase().includes(normalized) ||
      p.id_zona.toLowerCase().includes(normalized) ||
      p.localidad.toLowerCase().includes(normalized)
    ) {
      results.push({
        kind: 'zona',
        id: p.id_zona,
        label: p.nombre_zona,
        subtitle: `${p.id_zona} · Localidad ${p.localidad}`,
        amenaza: p.tipo_amenaza,
        coordinates: centroid,
        zoom: 13.8,
      });
    }

    if (role === 'funcionario' && 'barrios' in p && Array.isArray(p.barrios)) {
      for (const barrio of p.barrios) {
        if (barrio.toLowerCase().includes(normalized) && !seenBarrios.has(`${p.id_zona}:${barrio}`)) {
          seenBarrios.add(`${p.id_zona}:${barrio}`);
          results.push({
            kind: 'barrio',
            id: p.id_zona,
            label: `Barrio ${barrio}`,
            subtitle: `${p.nombre_zona} · ${p.localidad}`,
            amenaza: p.tipo_amenaza,
            coordinates: centroid,
            zoom: 14.2,
          });
        }
      }
    }
  }

  if (role === 'funcionario') {
    for (const record of resolvedRecords) {
      const inm = record.inmueble;
      if (!inm.ubicacion) continue;
      if (
        inm.id_inmueble.toLowerCase().includes(normalized) ||
        inm.barrio.toLowerCase().includes(normalized) ||
        inm.id_zona_declarada.toLowerCase().includes(normalized)
      ) {
        results.push({
          kind: 'inmueble',
          id: inm.id_inmueble,
          label: inm.id_inmueble,
          subtitle: `${inm.barrio} · Zona ${inm.id_zona_declarada}`,
          amenaza: record.evaluacion.tipo_amenaza,
          coordinates: inm.ubicacion.coordinates,
          zoom: 16.0,
        });
      }
      if (results.length >= 25) break;
    }
  }

  return results.slice(0, 15);
}
