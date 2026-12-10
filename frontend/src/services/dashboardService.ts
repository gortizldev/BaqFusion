import { fetchJson } from '@/services/apiClient';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EvaluacionRiesgoDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  InmuebleDTO,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import type {
  DashboardFilters,
  DashboardSnapshotResponse,
  DashboardSourceMeta,
  DataQualitySummary,
  IndicadoresOperativosResponseDTO,
  IndicadoresPublicosResponseDTO,
  InspectionPrioritySummary,
  PriorityZoneSnapshot,
  RiesgosResponseDTO,
  RiskLevelCounts,
  ThreatBreakdownRow,
  ZonasEndpointResponseDTO,
} from '@/types/dashboard';
import type { UserRole } from '@/types/domain';
import { buildBearerHeaders } from '@/types/session';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  hazardTypeToAmenazaCodigo,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';

interface PlanApiIntervencion {
  id_intervencion: string;
  costo_estimado_cop?: number | null;
}

interface PlanApiItem {
  orden: number;
  id_plan: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  inmuebles_cubiertos?: number;
  personas_cubiertas?: number | null;
  intervenciones?: PlanApiIntervencion[];
  cobertura?: {
    inmuebles: number;
    personas: number | null;
  };
  costos?: {
    subtotal_conocido_cop: number;
    lineas_conocidas: number;
    lineas_pendientes: number;
    costo_total_cop: number | null;
  };
}

interface PlanPageApiDTO {
  items: PlanApiItem[];
  paginacion: { pagina: number; limite: number; total: number };
}

interface InmuebleConEvaluacionesDTO extends InmuebleDTO {
  evaluaciones?: EvaluacionRiesgoDTO[];
}

interface InmueblesPageApiDTO {
  items: InmuebleConEvaluacionesDTO[];
  paginacion: { pagina: number; limite: number; total: number };
}

const THREAT_CODES: AmenazaCodigo[] = ['inundacion', 'deslizamiento', 'incendio_forestal'];

const EMPTY_CAUCES: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties> = {
  type: 'FeatureCollection',
  features: [],
};

// Caché en memoria acotada al token de sesión actual; nunca persiste en almacenamiento del navegador.
const zonesCatalogCache = new Map<string, ZonasOperativasGeoJSON>();
const allPlansCache = new Map<string, PlanApiItem[]>();

export function clearDashboardCache(): void {
  zonesCatalogCache.clear();
  allPlansCache.clear();
}

export function isDashboardApiConfigured(): boolean {
  return Boolean(import.meta.env.VITE_API_BASE_URL);
}

/**
 * Formatea conteos opcionales preservando la distinción entre 0 real y ausencia de dato (null).
 * Nunca sustituye null por 0.
 */
export function formatOptionalCount(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return 'Sin información';
  }
  return formatNumber(value);
}

export function buildDashboardQueryParams(
  filters: DashboardFilters,
  extra?: Record<string, string>,
): string {
  const params = new URLSearchParams();
  const amenaza = hazardTypeToAmenazaCodigo(filters.hazard);
  if (amenaza) {
    params.append('amenaza', amenaza);
  }
  if (filters.localidad) {
    params.set('localidad', filters.localidad);
  }
  if (filters.zoneId) {
    params.set('id_zona', filters.zoneId);
  }
  if (extra) {
    for (const [k, v] of Object.entries(extra)) {
      params.set(k, v);
    }
  }
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export async function fetchDashboardIndicadores(
  filters: DashboardFilters,
  role: UserRole,
  token = '',
  signal?: AbortSignal,
): Promise<IndicadoresOperativosResponseDTO | IndicadoresPublicosResponseDTO> {
  const extra: Record<string, string> = { limite: '100' };
  if (role === 'funcionario') {
    extra.incluir_resumen = 'true';
  }
  const query = buildDashboardQueryParams(filters, extra);
  const path = role === 'publico' ? `/public/indicadores${query}` : `/indicadores${query}`;
  return fetchJson<IndicadoresOperativosResponseDTO | IndicadoresPublicosResponseDTO>(path, {
    headers: role === 'funcionario' ? buildBearerHeaders(token) : undefined,
    signal,
  });
}

export async function fetchDashboardZonas(
  filters: DashboardFilters,
  role: UserRole,
  token = '',
  signal?: AbortSignal,
): Promise<ZonasEndpointResponseDTO> {
  const query = buildDashboardQueryParams(filters);
  const path = role === 'publico' ? `/public/zonas${query}` : `/zonas${query}`;
  return fetchJson<ZonasEndpointResponseDTO>(path, {
    headers: role === 'funcionario' ? buildBearerHeaders(token) : undefined,
    signal,
  });
}

export async function fetchDashboardRiesgos(
  filters: DashboardFilters,
  token = '',
  signal?: AbortSignal,
): Promise<RiesgosResponseDTO> {
  const query = buildDashboardQueryParams(filters, { limite: '100' });
  return fetchJson<RiesgosResponseDTO>(`/riesgos${query}`, {
    headers: buildBearerHeaders(token),
    signal,
  });
}

async function fetchAllInmueblesInScope(
  filters: DashboardFilters,
  token: string,
  signal?: AbortSignal,
): Promise<InmuebleConEvaluacionesDTO[]> {
  const headers = buildBearerHeaders(token);
  const firstQuery = buildDashboardQueryParams(filters, {
    incluir_evaluaciones: 'true',
    pagina: '1',
    limite: '100',
  });
  const first = await fetchJson<InmueblesPageApiDTO>(`/inmuebles${firstQuery}`, {
    headers,
    signal,
  });

  const totalPages = Math.max(1, Math.ceil(first.paginacion.total / first.paginacion.limite));
  if (totalPages === 1) return first.items;

  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, idx) => {
      const q = buildDashboardQueryParams(filters, {
        incluir_evaluaciones: 'true',
        pagina: String(idx + 2),
        limite: '100',
      });
      return fetchJson<InmueblesPageApiDTO>(`/inmuebles${q}`, { headers, signal });
    }),
  );

  return [first.items, ...rest.map((r) => r.items)].flat();
}

function emptyRiskCounts(): RiskLevelCounts {
  return { bajo: 0, moderado: 0, alto: 0, critico: 0, no_evaluable: 0 };
}

function extractZonePolygonsAndCauces(geojson: ZonasEndpointResponseDTO): {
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

function pickPrimaryEvaluation(inm: InmuebleConEvaluacionesDTO): EvaluacionRiesgoDTO | null {
  const evals = inm.evaluaciones ?? [];
  if (evals.length === 0) return null;
  const matching = evals.find((e) => e.tipo_amenaza === inm.tipo_amenaza);
  if (matching) return matching;
  return evals[0];
}

function buildPropertiesGeoJSON(
  inmuebles: InmuebleConEvaluacionesDTO[],
): GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> {
  const features: GeoJsonFeatureCollection<
    GeoJsonPoint,
    OperationalPropertyPointProperties
  >['features'] = [];

  for (const inm of inmuebles) {
    if (!inm.ubicacion) continue;
    const ev = pickPrimaryEvaluation(inm);
    const displayState = ev
      ? resolveDisplayRiskState(ev.estado_evaluacion, ev.nivel)
      : 'no_evaluable';
    features.push({
      type: 'Feature',
      id: inm.id_inmueble,
      geometry: inm.ubicacion,
      properties: {
        id_inmueble: inm.id_inmueble,
        id_zona_declarada: inm.id_zona_declarada,
        barrio: inm.barrio,
        localidad: inm.localidad,
        tipo_amenaza: ev?.tipo_amenaza ?? inm.tipo_amenaza,
        nivel_amenaza: inm.nivel_amenaza,
        puntaje: ev?.puntaje ?? null,
        display_state: displayState,
        prioridad_inspeccion: inm.calidad.prioridad_inspeccion ?? 'baja',
        prioridad_intervencion: ev?.prioridad_intervencion ?? 'pendiente',
        color_hex: DISPLAY_RISK_META[displayState].colorHex,
        is_pending_inspection:
          inm.calidad.reciente_pendiente_inspeccion ||
          inm.calidad.estado_inspeccion === 'sin_registro',
      },
    });
  }

  return { type: 'FeatureCollection', features };
}

function buildSourcesMeta(meta?: {
  version_snapshot?: string;
  fecha_corte?: string;
  fuentes?: Array<{ conjunto: string; version: string; fecha_corte: string }>;
}): DashboardSourceMeta[] {
  if (!meta?.fuentes || meta.fuentes.length === 0) {
    return [
      {
        id: 'API-001',
        label: meta?.version_snapshot
          ? `FastAPI · Snapshot ${meta.version_snapshot.slice(0, 12)}`
          : 'FastAPI Territorial',
        fechaCorte: meta?.fecha_corte ?? 'Sin fecha',
      },
    ];
  }
  return meta.fuentes.map((f) => ({
    id: f.conjunto,
    label: `${f.conjunto} (${f.version.slice(0, 16)})`,
    fechaCorte: f.fecha_corte,
  }));
}

function buildPriorityZonesFromApi(
  plans: PlanApiItem[],
  indicatorsItems: IndicadoresOperativosResponseDTO['items'],
  zonesById: Map<string, { localidad: string }>,
  inmuebles: InmuebleConEvaluacionesDTO[],
): PriorityZoneSnapshot[] {
  const indicatorMap = new Map(
    indicatorsItems.map((item) => [`${item.id_zona}::${item.tipo_amenaza}`, item]),
  );

  // Conteos auxiliares por zona desde inmuebles reales
  const statsByZone = new Map<
    string,
    {
      pares: number;
      secundarios: number;
      discrepancias: number;
      urgentes: number;
      requeridas: number;
    }
  >();

  for (const inm of inmuebles) {
    const evals = inm.evaluaciones ?? [];
    const discrepancia = inm.calidad.estado_geoespacial !== 'zona_declarada_confirmada';
    const urgente = inm.calidad.prioridad_inspeccion === 'urgente';
    const requerida =
      inm.calidad.prioridad_inspeccion === 'urgente' ||
      inm.calidad.prioridad_inspeccion === 'alta';

    const cur = statsByZone.get(inm.id_zona_declarada) ?? {
      pares: 0,
      secundarios: 0,
      discrepancias: 0,
      urgentes: 0,
      requeridas: 0,
    };
    cur.pares += evals.length;
    cur.secundarios += Math.max(0, evals.length - 1);
    if (discrepancia) cur.discrepancias += 1;
    if (urgente) cur.urgentes += 1;
    if (requerida) cur.requeridas += 1;
    statsByZone.set(inm.id_zona_declarada, cur);
  }

  return [...plans]
    .sort((a, b) => a.orden - b.orden)
    .map((plan) => {
      const ind = indicatorMap.get(`${plan.id_zona}::${plan.tipo_amenaza}`);
      const zStats = statsByZone.get(plan.id_zona);
      const states = ind?.inmuebles_por_estado;
      const riesgo: RiskLevelCounts = {
        bajo: states?.bajo ?? 0,
        moderado: states?.moderado ?? 0,
        alto: states?.alto ?? 0,
        critico: states?.critico ?? 0,
        no_evaluable: (states?.no_evaluable ?? 0) + (states?.pendiente ?? 0),
      };

      let subtotalConocido = plan.costos?.subtotal_conocido_cop ?? 0;
      let lineasConocidas = plan.costos?.lineas_conocidas ?? 0;
      let lineasPendientes = plan.costos?.lineas_pendientes ?? 0;

      if (!plan.costos && Array.isArray(plan.intervenciones)) {
        for (const item of plan.intervenciones) {
          if (typeof item.costo_estimado_cop === 'number') {
            subtotalConocido += item.costo_estimado_cop;
            lineasConocidas += 1;
          } else {
            lineasPendientes += 1;
          }
        }
      }

      const costoEstado =
        lineasPendientes > 0
          ? lineasConocidas > 0
            ? 'parcial'
            : 'pendiente'
          : 'completo';

      return {
        orden: plan.orden,
        id_zona: plan.id_zona,
        tipo_amenaza: plan.tipo_amenaza,
        localidad: zonesById.get(plan.id_zona)?.localidad ?? null,
        inmuebles: ind?.inmuebles ?? plan.cobertura?.inmuebles ?? plan.inmuebles_cubiertos ?? 0,
        personas: ind?.personas ?? plan.cobertura?.personas ?? plan.personas_cubiertas ?? 0,
        pares:
          riesgo.bajo +
          riesgo.moderado +
          riesgo.alto +
          riesgo.critico +
          riesgo.no_evaluable || (zStats?.pares ?? 0),
        pares_secundarios: zStats?.secundarios ?? 0,
        discrepancias: zStats?.discrepancias ?? 0,
        inspecciones_urgentes: zStats?.urgentes ?? 0,
        inspecciones_requeridas: zStats?.requeridas ?? 0,
        riesgo,
        subtotal_conocido_cop: subtotalConocido,
        lineas_pendientes: lineasPendientes,
        costo_estado: costoEstado,
      };
    });
}

function buildThreatBreakdownFromInmuebles(
  inmuebles: InmuebleConEvaluacionesDTO[],
  zonesGeoJSON: ZonasOperativasGeoJSON,
): ThreatBreakdownRow[] {
  return THREAT_CODES.map((amenaza) => {
    const zonasSet = new Set(
      zonesGeoJSON.features
        .filter((f) => f.properties.tipo_amenaza === amenaza)
        .map((f) => f.properties.id_zona),
    );

    const uniqueProps = new Set<string>();
    const riesgo = emptyRiskCounts();
    let personasRegistradas = 0;
    let paresTotales = 0;
    let paresSecundarios = 0;
    let evaluables = 0;
    let puntajeMax: number | null = null;
    let inspeccionesUrgentes = 0;

    for (const inm of inmuebles) {
      const matchingEvals = (inm.evaluaciones ?? []).filter((e) => e.tipo_amenaza === amenaza);
      if (matchingEvals.length === 0 && inm.tipo_amenaza !== amenaza) continue;

      if (inm.tipo_amenaza === amenaza) {
        uniqueProps.add(inm.id_inmueble);
        personasRegistradas += inm.poblacion.num_personas ?? 0;
        if (inm.calidad.prioridad_inspeccion === 'urgente') {
          inspeccionesUrgentes += 1;
        }
      } else {
        paresSecundarios += matchingEvals.length;
      }

      for (const ev of matchingEvals) {
        paresTotales += 1;
        const st = resolveDisplayRiskState(ev.estado_evaluacion, ev.nivel);
        if (st === 'bajo') {
          riesgo.bajo += 1;
          evaluables += 1;
        } else if (st === 'moderado') {
          riesgo.moderado += 1;
          evaluables += 1;
        } else if (st === 'alto') {
          riesgo.alto += 1;
          evaluables += 1;
        } else if (st === 'critico') {
          riesgo.critico += 1;
          evaluables += 1;
        } else {
          riesgo.no_evaluable += 1;
        }
        if (ev.puntaje !== null && (puntajeMax === null || ev.puntaje > puntajeMax)) {
          puntajeMax = ev.puntaje;
        }
      }
    }

    return {
      amenaza,
      label: AMENAZA_CONTRACT_META[amenaza].label,
      inmueblesUnicos: uniqueProps.size,
      personasRegistradas,
      zonas: zonasSet.size,
      paresTotales,
      paresSecundarios,
      evaluables,
      riesgo,
      puntajeMaximo: puntajeMax,
      inspeccionesUrgentes,
    };
  });
}

function buildInspectionAndQuality(
  inmuebles: InmuebleConEvaluacionesDTO[],
  resumen: IndicadoresOperativosResponseDTO['resumen'],
): {
  hogaresRegistrados: number | null;
  inspectionPriority: InspectionPrioritySummary;
  dataQuality: DataQualitySummary;
} {
  if (inmuebles.length === 0) {
    return {
      hogaresRegistrados: 0,
      inspectionPriority: {
        urgente: resumen?.prioridades_inspeccion.urgente ?? 0,
        alta: resumen?.prioridades_inspeccion.alta ?? 0,
        media: resumen?.prioridades_inspeccion.media ?? 0,
        baja: resumen?.prioridades_inspeccion.baja ?? 0,
        construcciones_recientes: 0,
        recientes_pendientes_inspeccion: 0,
        estructura_incompleta: 0,
        discrepancias_geograficas: 0,
        inspeccion_vigente: 0,
        inspeccion_vencida: 0,
        inspeccion_sin_registro: 0,
        inspeccion_invalida: 0,
      },
      dataQuality: {
        filas_entrada: null,
        registros_procesados: 0,
        duplicados_eliminados: null,
        estructura_incompleta: 0,
        estructura_sin_estado: 0,
        estructura_sin_material: 0,
        social_disponible: 0,
        social_parcial: 0,
        social_desconocido: 0,
        social_no_aplica: 0,
        discrepancias_fuera_zona: 0,
        multiples_zonas: 0,
        multiples_poligonos: 0,
        nivel_declarado_no_coincide: 0,
        coordenadas_corregidas: 0,
        coordenadas_fuera_envolvente: 0,
        revision_temporal: 0,
        evaluaciones_no_evaluables: resumen?.evaluaciones_no_evaluables ?? 0,
        observaciones_lluvia: null,
        episodios_lluvia_activos: null,
        episodios_lluvia_finalizados: null,
        eventos_historicos_validos: null,
        eventos_excluidos_post_corte: null,
      },
    };
  }

  let hogaresKnown = true;
  let hogaresSum = 0;
  let recientes = 0;
  let recientesPend = 0;
  let estIncomp = 0;
  let estSinEstado = 0;
  let estSinMaterial = 0;
  let discFueraZona = 0;
  let multiplesZonas = 0;
  let multiplesPoligonos = 0;
  let nivelNoCoincide = 0;
  let coordCorregidas = 0;
  let coordFuera = 0;
  let revTemporal = 0;
  let inspVigente = 0;
  let inspVencida = 0;
  let inspSinRegistro = 0;
  let inspInvalida = 0;
  let socialDisp = 0;
  let socialParcial = 0;
  let socialDesc = 0;
  let socialNoAplica = 0;

  for (const inm of inmuebles) {
    if (inm.poblacion.num_hogares === null) {
      hogaresKnown = false;
    } else {
      hogaresSum += inm.poblacion.num_hogares;
    }
    if (inm.calidad.construccion_reciente) recientes += 1;
    if (inm.calidad.reciente_pendiente_inspeccion) recientesPend += 1;
    if (inm.calidad.estado_estructural_datos === 'incompleta') estIncomp += 1;
    if (!inm.estado_estructural) estSinEstado += 1;
    if (!inm.material_predominante) estSinMaterial += 1;
    if (inm.calidad.estado_geoespacial !== 'zona_declarada_confirmada') discFueraZona += 1;
    if (inm.cruce.multiples_zonas) multiplesZonas += 1;
    if (inm.cruce.multiples_poligonos) multiplesPoligonos += 1;
    if (inm.cruce.nivel_declarado_coincide === false) nivelNoCoincide += 1;
    if (inm.calidad.estado_coordenadas === 'corregida') coordCorregidas += 1;
    if (inm.calidad.estado_coordenadas === 'fuera_de_envolvente') coordFuera += 1;
    if (inm.calidad.estado_temporal !== 'sin_inconsistencia_detectada') revTemporal += 1;

    switch (inm.calidad.estado_inspeccion) {
      case 'vigente':
        inspVigente += 1;
        break;
      case 'vencida':
        inspVencida += 1;
        break;
      case 'sin_registro':
        inspSinRegistro += 1;
        break;
      case 'invalida':
        inspInvalida += 1;
        break;
    }

    switch (inm.poblacion.estado_poblacion) {
      case 'disponible':
        socialDisp += 1;
        break;
      case 'parcial':
        socialParcial += 1;
        break;
      case 'desconocido':
        socialDesc += 1;
        break;
      case 'no_aplica':
        socialNoAplica += 1;
        break;
    }
  }

  return {
    hogaresRegistrados: hogaresKnown ? hogaresSum : null,
    inspectionPriority: {
      urgente: resumen?.prioridades_inspeccion.urgente ?? null,
      alta: resumen?.prioridades_inspeccion.alta ?? null,
      media: resumen?.prioridades_inspeccion.media ?? null,
      baja: resumen?.prioridades_inspeccion.baja ?? null,
      construcciones_recientes: recientes,
      recientes_pendientes_inspeccion: recientesPend,
      estructura_incompleta: estIncomp,
      discrepancias_geograficas: discFueraZona,
      inspeccion_vigente: inspVigente,
      inspeccion_vencida: inspVencida,
      inspeccion_sin_registro: inspSinRegistro,
      inspeccion_invalida: inspInvalida,
    },
    dataQuality: {
      filas_entrada: null,
      registros_procesados: inmuebles.length,
      duplicados_eliminados: null,
      estructura_incompleta: estIncomp,
      estructura_sin_estado: estSinEstado,
      estructura_sin_material: estSinMaterial,
      social_disponible: socialDisp,
      social_parcial: socialParcial,
      social_desconocido: socialDesc,
      social_no_aplica: socialNoAplica,
      discrepancias_fuera_zona: discFueraZona,
      multiples_zonas: multiplesZonas,
      multiples_poligonos: multiplesPoligonos,
      nivel_declarado_no_coincide: nivelNoCoincide,
      coordenadas_corregidas: coordCorregidas,
      coordenadas_fuera_envolvente: coordFuera,
      revision_temporal: revTemporal,
      evaluaciones_no_evaluables: resumen?.evaluaciones_no_evaluables ?? null,
      observaciones_lluvia: null,
      episodios_lluvia_activos: null,
      episodios_lluvia_finalizados: null,
      eventos_historicos_validos: null,
      eventos_excluidos_post_corte: null,
    },
  };
}

/**
 * Carga el panorama territorial conectado en vivo a FastAPI.
 * En rol 'publico' consume exclusivamente /api/v1/public/indicadores y /api/v1/public/zonas.
 * En rol 'funcionario' consume /indicadores, /zonas, /plan e /inmuebles con Bearer token.
 * Nunca sustituye fallos de red o autorización con datos demo.
 */
export async function loadDashboardSnapshot(
  filters: DashboardFilters,
  role: UserRole,
  token = '',
  signal?: AbortSignal,
): Promise<DashboardSnapshotResponse> {
  if (role === 'publico') {
    const [indResp, zonasResp] = await Promise.all([
      fetchDashboardIndicadores(filters, 'publico', '', signal) as Promise<IndicadoresPublicosResponseDTO>,
      fetchDashboardZonas(filters, 'publico', '', signal),
    ]);

    const { polygons } = extractZonePolygonsAndCauces(zonasResp);
    const localidades = Array.from(
      new Set(
        polygons.features
          .map((f) => f.properties.localidad)
          .filter((loc): loc is string => Boolean(loc && loc.trim())),
      ),
    ).sort((a, b) => a.localeCompare(b, 'es'));

    const catalogZonesMap = new Map<string, PriorityZoneSnapshot>();
    for (const f of polygons.features) {
      if (!catalogZonesMap.has(f.properties.id_zona)) {
        catalogZonesMap.set(f.properties.id_zona, {
          orden: catalogZonesMap.size + 1,
          id_zona: f.properties.id_zona,
          tipo_amenaza: f.properties.tipo_amenaza,
          localidad: f.properties.localidad,
          inmuebles: 0,
          personas: 0,
          pares: 0,
          pares_secundarios: 0,
          discrepancias: 0,
          inspecciones_urgentes: 0,
          inspecciones_requeridas: 0,
          riesgo: emptyRiskCounts(),
          subtotal_conocido_cop: 0,
          lineas_pendientes: 0,
          costo_estado: 'pendiente',
        });
      }
    }
    const catalogZones = Array.from(catalogZonesMap.values());
    const uniqueZonesCount = catalogZones.length;

    return {
      role: 'publico',
      connectionStatus: 'connected',
      connectionLabel: 'FastAPI pública conectada',
      isSynthetic: indResp.meta.datos_sinteticos,
      fechaCorte: indResp.meta.fecha_corte,
      versionModelo:
        indResp.meta.fuentes?.find((f) => f.conjunto === 'RISK-001')?.version ?? '1.0.0',
      versionPlan: 'PLAN-001',
      sources: [
        {
          id: 'API-PUBLIC',
          label: 'FastAPI · Consulta pública agregada',
          fechaCorte: indResp.meta.fecha_corte,
        },
      ],
      filtersApplied: filters,
      availableLocalidades: localidades,
      localidadFilterAvailable: localidades.length > 0,
      kpis: {
        inmueblesUnicos: null,
        hogaresRegistrados: null,
        personasRegistradas: null,
        zonasAmenaza: uniqueZonesCount,
        evaluacionesTotales: null,
        evaluacionesCalculadas: null,
        evaluacionesAltas: null,
        evaluacionesCriticas: null,
        evaluacionesNoEvaluables: null,
        inspeccionesUrgentes: null,
        paresSecundarios: null,
        poblacionNota:
          'Los conteos individuales por inmueble, hogares e inspecciones están suprimidos en consulta pública por política de privacidad (PRIV-001).',
      },
      riskDistribution: emptyRiskCounts(),
      threatComparison: [],
      priorityZones: catalogZones,
      allZonesCatalog: catalogZones,
      inspectionPriority: {
        urgente: null,
        alta: null,
        media: null,
        baja: null,
        construcciones_recientes: null,
        recientes_pendientes_inspeccion: null,
        estructura_incompleta: null,
        discrepancias_geograficas: null,
        inspeccion_vigente: null,
        inspeccion_vencida: null,
        inspeccion_sin_registro: null,
        inspeccion_invalida: null,
      },
      dataQuality: {
        filas_entrada: null,
        registros_procesados: null,
        duplicados_eliminados: null,
        estructura_incompleta: null,
        estructura_sin_estado: null,
        estructura_sin_material: null,
        social_disponible: null,
        social_parcial: null,
        social_desconocido: null,
        social_no_aplica: null,
        discrepancias_fuera_zona: null,
        multiples_zonas: null,
        multiples_poligonos: null,
        nivel_declarado_no_coincide: null,
        coordenadas_corregidas: null,
        coordenadas_fuera_envolvente: null,
        revision_temporal: null,
        evaluaciones_no_evaluables: null,
        observaciones_lluvia: null,
        episodios_lluvia_activos: null,
        episodios_lluvia_finalizados: null,
        eventos_historicos_validos: null,
        eventos_excluidos_post_corte: null,
      },
      scopeNote:
        'Consulta pública conectada a GET /api/v1/public/zonas y GET /api/v1/public/indicadores. Únicamente expone geometrías zonales agregadas.',
      mapData: {
        zonesGeoJSON: polygons,
        caucesGeoJSON: EMPTY_CAUCES,
        propertiesGeoJSON: null,
      },
    };
  }

  // Rol funcionario: requiere credencial operativa en memoria
  const headers = buildBearerHeaders(token);
  const fullZonesPromise = zonesCatalogCache.get(token)
    ? Promise.resolve(zonesCatalogCache.get(token)!)
    : fetchJson<ZonasOperativasGeoJSON>('/zonas', { headers, signal }).then((res) => {
        zonesCatalogCache.set(token, res);
        return res;
      });

  const fullPlansPromise = allPlansCache.get(token)
    ? Promise.resolve(allPlansCache.get(token)!)
    : fetchJson<PlanPageApiDTO>('/plan?limite=100', { headers, signal }).then((res) => {
        allPlansCache.set(token, res.items);
        return res.items;
      });

  const [indResp, scopedZonasResp, fullZonesResp, scopedPlansResp, allPlans, inmuebles] =
    await Promise.all([
      fetchDashboardIndicadores(filters, 'funcionario', token, signal) as Promise<IndicadoresOperativosResponseDTO>,
      fetchDashboardZonas(filters, 'funcionario', token, signal) as Promise<ZonasOperativasGeoJSON>,
      fullZonesPromise,
      fetchJson<PlanPageApiDTO>(
        `/plan${buildDashboardQueryParams(filters, { limite: '100' })}`,
        { headers, signal },
      ),
      fullPlansPromise,
      fetchAllInmueblesInScope(filters, token, signal),
    ]);

  const { polygons: scopedPolygons, cauces: scopedCauces } =
    extractZonePolygonsAndCauces(scopedZonasResp);
  const { polygons: fullPolygons } = extractZonePolygonsAndCauces(fullZonesResp);

  const zonesById = new Map<string, { localidad: string }>();
  const localidadesSet = new Set<string>();
  for (const f of fullPolygons.features) {
    zonesById.set(f.properties.id_zona, { localidad: f.properties.localidad });
    if (f.properties.localidad) {
      localidadesSet.add(f.properties.localidad);
    }
  }
  const availableLocalidades = Array.from(localidadesSet).sort((a, b) =>
    a.localeCompare(b, 'es'),
  );

  // Cuando hay filtro de localidad/zona/amenaza, filtrar planes si backend /plan solo admite zona/amenaza/localidad
  const activeZoneIds = new Set(scopedPolygons.features.map((f) => f.properties.id_zona));
  const filteredPlans = scopedPlansResp.items.filter(
    (p) => activeZoneIds.size === 0 || activeZoneIds.has(p.id_zona),
  );

  const allZonesCatalog = buildPriorityZonesFromApi(allPlans, [], zonesById, []);
  const priorityZones = buildPriorityZonesFromApi(
    filteredPlans,
    indResp.items,
    zonesById,
    inmuebles,
  );

  const resumen = indResp.resumen;
  const riskDistribution: RiskLevelCounts = resumen
    ? {
        bajo: resumen.evaluaciones_por_nivel.bajo,
        moderado: resumen.evaluaciones_por_nivel.moderado,
        alto: resumen.evaluaciones_por_nivel.alto,
        critico: resumen.evaluaciones_por_nivel.critico,
        no_evaluable: resumen.evaluaciones_no_evaluables,
      }
    : indResp.items.reduce<RiskLevelCounts>(
        (acc, item) => ({
          bajo: acc.bajo + (item.inmuebles_por_estado.bajo ?? 0),
          moderado: acc.moderado + (item.inmuebles_por_estado.moderado ?? 0),
          alto: acc.alto + (item.inmuebles_por_estado.alto ?? 0),
          critico: acc.critico + (item.inmuebles_por_estado.critico ?? 0),
          no_evaluable:
            acc.no_evaluable +
            (item.inmuebles_por_estado.no_evaluable ?? 0) +
            (item.inmuebles_por_estado.pendiente ?? 0),
        }),
        emptyRiskCounts(),
      );

  const totalEvals =
    resumen?.evaluaciones ??
    riskDistribution.bajo +
      riskDistribution.moderado +
      riskDistribution.alto +
      riskDistribution.critico +
      riskDistribution.no_evaluable;

  const evalsCalculadas =
    resumen?.evaluaciones_calculadas ??
    riskDistribution.bajo +
      riskDistribution.moderado +
      riskDistribution.alto +
      riskDistribution.critico;

  const { hogaresRegistrados, inspectionPriority, dataQuality } =
    buildInspectionAndQuality(inmuebles, resumen);

  const threatComparison = buildThreatBreakdownFromInmuebles(
    inmuebles,
    scopedPolygons as ZonasOperativasGeoJSON,
  );

  const propertiesGeoJSON = buildPropertiesGeoJSON(inmuebles);

  const uniqueCount = resumen?.inmuebles_unicos ?? inmuebles.length;
  const uniqueZonesCount = new Set(
    scopedPolygons.features.map((f) => f.properties.id_zona),
  ).size;
  const personasCount =
    resumen !== undefined
      ? (resumen.personas ?? resumen.personas_conocidas)
      : null;

  const paresSecundarios = Math.max(0, totalEvals - uniqueCount);

  return {
    role: 'funcionario',
    connectionStatus: 'connected',
    connectionLabel: 'FastAPI conectada',
    isSynthetic: indResp.meta.datos_sinteticos,
    fechaCorte: indResp.meta.fecha_corte,
    versionModelo:
      inmuebles[0]?.evaluaciones?.[0]?.version_modelo ??
      indResp.meta.fuentes?.find((f) => f.conjunto === 'RISK-001')?.version ??
      '1.0.0',
    versionPlan:
      indResp.meta.fuentes?.find((f) => f.conjunto === 'PLAN-001')?.version ?? 'PLAN-001',
    sources: buildSourcesMeta(indResp.meta),
    filtersApplied: filters,
    availableLocalidades,
    localidadFilterAvailable: availableLocalidades.length > 0,
    kpis: {
      inmueblesUnicos: uniqueCount,
      hogaresRegistrados,
      personasRegistradas: personasCount,
      zonasAmenaza: uniqueZonesCount,
      evaluacionesTotales: totalEvals,
      evaluacionesCalculadas: evalsCalculadas,
      evaluacionesAltas: riskDistribution.alto,
      evaluacionesCriticas: riskDistribution.critico,
      evaluacionesNoEvaluables: riskDistribution.no_evaluable,
      inspeccionesUrgentes: inspectionPriority.urgente,
      paresSecundarios,
      poblacionNota:
        resumen && resumen.inmuebles_poblacion_desconocida > 0
          ? `${formatNumber(resumen.inmuebles_poblacion_desconocida)} inmuebles sin población conocida; se reportan ${formatNumber(resumen.personas_conocidas)} personas registradas.`
          : `${formatNumber(uniqueCount)} inmuebles únicos frente a ${formatNumber(totalEvals)} evaluaciones inmueble–amenaza en el alcance actual.`,
    },
    riskDistribution,
    threatComparison,
    priorityZones,
    allZonesCatalog,
    inspectionPriority,
    dataQuality,
    scopeNote:
      filters.zoneId || filters.localidad || filters.hazard !== 'all'
        ? 'Indicadores recalculados en vivo por FastAPI según los filtros territoriales activos.'
        : null,
    mapData: {
      zonesGeoJSON: scopedPolygons,
      caucesGeoJSON: scopedCauces,
      propertiesGeoJSON,
    },
  };
}
