import {
  SNAPSHOT_CUTOFF_DATE,
  SNAPSHOT_MODEL_VERSION,
  SNAPSHOT_PLAN_VERSION,
  SNAPSHOT_SOURCES,
  VERIFIED_DATA_QUALITY,
  VERIFIED_GLOBAL_UNIVERSE,
  VERIFIED_INSPECTION_SUMMARY,
  VERIFIED_PRIORITY_ZONES,
  VERIFIED_RISK_DISTRIBUTION,
  VERIFIED_THREAT_BREAKDOWN,
} from '@/mocks/dashboardSnapshotFixture';
import { fetchJson } from '@/services/apiClient';
import type {
  DashboardFilters,
  DashboardSnapshotResponse,
  IndicadoresOperativosResponseDTO,
  IndicadoresPublicosResponseDTO,
  PriorityZoneSnapshot,
  RiesgosResponseDTO,
  RiskLevelCounts,
  ZonasEndpointResponseDTO,
} from '@/types/dashboard';
import type { UserRole } from '@/types/domain';
import { hazardTypeToAmenazaCodigo } from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';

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

export function buildDashboardQueryParams(filters: DashboardFilters): string {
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
  const serialized = params.toString();
  return serialized ? `?${serialized}` : '';
}

export async function fetchDashboardIndicadores(
  filters: DashboardFilters,
  role: UserRole,
): Promise<IndicadoresOperativosResponseDTO | IndicadoresPublicosResponseDTO> {
  const query = buildDashboardQueryParams(filters);
  const path = role === 'publico' ? `/public/indicadores${query}` : `/indicadores${query}`;
  return fetchJson<IndicadoresOperativosResponseDTO | IndicadoresPublicosResponseDTO>(
    path,
  );
}

export async function fetchDashboardZonas(
  filters: DashboardFilters,
  role: UserRole,
): Promise<ZonasEndpointResponseDTO> {
  const query = buildDashboardQueryParams(filters);
  const path = role === 'publico' ? `/public/zonas${query}` : `/zonas${query}`;
  return fetchJson<ZonasEndpointResponseDTO>(path);
}

export async function fetchDashboardRiesgos(
  filters: DashboardFilters,
): Promise<RiesgosResponseDTO> {
  const query = buildDashboardQueryParams(filters);
  return fetchJson<RiesgosResponseDTO>(`/riesgos${query}`);
}

function sumRiskCounts(zones: PriorityZoneSnapshot[]): RiskLevelCounts {
  return zones.reduce<RiskLevelCounts>(
    (acc, z) => ({
      bajo: acc.bajo + z.riesgo.bajo,
      moderado: acc.moderado + z.riesgo.moderado,
      alto: acc.alto + z.riesgo.alto,
      critico: acc.critico + z.riesgo.critico,
      no_evaluable: acc.no_evaluable + z.riesgo.no_evaluable,
    }),
    { bajo: 0, moderado: 0, alto: 0, critico: 0, no_evaluable: 0 },
  );
}

function buildVerifiedSnapshotResponse(
  filters: DashboardFilters,
  role: UserRole,
  connectionStatus: DashboardSnapshotResponse['connectionStatus'],
  connectionLabel: string,
): DashboardSnapshotResponse {
  const amenazaCode = hazardTypeToAmenazaCodigo(filters.hazard);

  const zonesByHazard = amenazaCode
    ? VERIFIED_PRIORITY_ZONES.filter((z) => z.tipo_amenaza === amenazaCode)
    : VERIFIED_PRIORITY_ZONES;

  const selectedZone = filters.zoneId
    ? zonesByHazard.find((z) => z.id_zona === filters.zoneId) ??
      VERIFIED_PRIORITY_ZONES.find((z) => z.id_zona === filters.zoneId) ??
      null
    : null;

  // Caso especial: si se filtra por localidad en modo snapshot sin API-001, no inventar cifras
  if (filters.localidad) {
    return {
      role,
      connectionStatus,
      connectionLabel,
      isSynthetic: true,
      fechaCorte: SNAPSHOT_CUTOFF_DATE,
      versionModelo: SNAPSHOT_MODEL_VERSION,
      versionPlan: SNAPSHOT_PLAN_VERSION,
      sources: SNAPSHOT_SOURCES,
      filtersApplied: filters,
      availableLocalidades: [],
      localidadFilterAvailable: false,
      kpis: {
        inmueblesUnicos: null,
        hogaresRegistrados: null,
        personasRegistradas: null,
        zonasAmenaza: null,
        evaluacionesTotales: null,
        evaluacionesCalculadas: null,
        evaluacionesAltas: null,
        evaluacionesCriticas: null,
        evaluacionesNoEvaluables: null,
        inspeccionesUrgentes: null,
        paresSecundarios: null,
        poblacionNota:
          'La segmentación por localidad no está publicada en los artefactos estáticos; se habilitará al conectar GET /api/v1/indicadores.',
      },
      riskDistribution: { bajo: 0, moderado: 0, alto: 0, critico: 0, no_evaluable: 0 },
      threatComparison: VERIFIED_THREAT_BREAKDOWN,
      priorityZones: [],
      allZonesCatalog: zonesByHazard,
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
      dataQuality: VERIFIED_DATA_QUALITY,
      scopeNote:
        'El snapshot estático validado (DATA-002 / PLAN-001) no incluye desagregación por localidad. Selecciona una amenaza o zona específica, o conecta el backend FastAPI (API-001).',
    };
  }

  // Caso 1: Zona específica seleccionada (cifras exactas de PLAN-001; campos no publicados en null)
  if (selectedZone) {
    const evaluablesZona =
      selectedZone.riesgo.bajo +
      selectedZone.riesgo.moderado +
      selectedZone.riesgo.alto +
      selectedZone.riesgo.critico;

    return {
      role,
      connectionStatus,
      connectionLabel,
      isSynthetic: true,
      fechaCorte: SNAPSHOT_CUTOFF_DATE,
      versionModelo: SNAPSHOT_MODEL_VERSION,
      versionPlan: SNAPSHOT_PLAN_VERSION,
      sources: SNAPSHOT_SOURCES,
      filtersApplied: { ...filters, zoneId: selectedZone.id_zona },
      availableLocalidades: [],
      localidadFilterAvailable: false,
      kpis: {
        inmueblesUnicos: selectedZone.inmuebles,
        hogaresRegistrados: null,
        personasRegistradas: selectedZone.personas,
        zonasAmenaza: 1,
        evaluacionesTotales: selectedZone.pares,
        evaluacionesCalculadas: evaluablesZona,
        evaluacionesAltas: selectedZone.riesgo.alto,
        evaluacionesCriticas: selectedZone.riesgo.critico,
        evaluacionesNoEvaluables: selectedZone.riesgo.no_evaluable,
        inspeccionesUrgentes:
          role === 'funcionario' ? selectedZone.inspecciones_urgentes : null,
        paresSecundarios: selectedZone.pares_secundarios,
        poblacionNota:
          selectedZone.pares_secundarios > 0
            ? `Esta zona incluye ${selectedZone.pares_secundarios} pares secundarios procedentes de otra amenaza declarada (${selectedZone.inmuebles} inmuebles declarados frente a ${selectedZone.pares} evaluaciones).`
            : 'Conteos verificados de PLAN-001 para la zona seleccionada. Los desgloses no publicados por zona se muestran como "Sin información".',
      },
      riskDistribution: selectedZone.riesgo,
      threatComparison: VERIFIED_THREAT_BREAKDOWN.filter(
        (t) => t.amenaza === selectedZone.tipo_amenaza,
      ),
      priorityZones: [selectedZone],
      allZonesCatalog: zonesByHazard,
      inspectionPriority: {
        urgente: selectedZone.inspecciones_urgentes,
        alta: null,
        media: null,
        baja: null,
        construcciones_recientes: null,
        recientes_pendientes_inspeccion: null,
        estructura_incompleta: null,
        discrepancias_geograficas: selectedZone.discrepancias,
        inspeccion_vigente: null,
        inspeccion_vencida: null,
        inspeccion_sin_registro: null,
        inspeccion_invalida: null,
      },
      dataQuality: VERIFIED_DATA_QUALITY,
      scopeNote: `Vista filtrada a zona ${selectedZone.id_zona} (orden #${selectedZone.orden} en PLAN-001). Los indicadores globales sin desglose zonal publicado permanecen como "Sin información".`,
    };
  }

  // Caso 2: Filtro por una sola amenaza (cifras exactas de DATA-002 + RISK-001 + PLAN-001)
  if (amenazaCode) {
    const threat = VERIFIED_THREAT_BREAKDOWN.find((t) => t.amenaza === amenazaCode)!;
    return {
      role,
      connectionStatus,
      connectionLabel,
      isSynthetic: true,
      fechaCorte: SNAPSHOT_CUTOFF_DATE,
      versionModelo: SNAPSHOT_MODEL_VERSION,
      versionPlan: SNAPSHOT_PLAN_VERSION,
      sources: SNAPSHOT_SOURCES,
      filtersApplied: filters,
      availableLocalidades: [],
      localidadFilterAvailable: false,
      kpis: {
        inmueblesUnicos: threat.inmueblesUnicos,
        hogaresRegistrados: null,
        personasRegistradas: threat.personasRegistradas,
        zonasAmenaza: threat.zonas,
        evaluacionesTotales: threat.paresTotales,
        evaluacionesCalculadas: threat.evaluables,
        evaluacionesAltas: threat.riesgo.alto,
        evaluacionesCriticas: threat.riesgo.critico,
        evaluacionesNoEvaluables: threat.riesgo.no_evaluable,
        inspeccionesUrgentes:
          role === 'funcionario' ? threat.inspeccionesUrgentes : null,
        paresSecundarios: threat.paresSecundarios,
        poblacionNota: `${formatNumber(threat.inmueblesUnicos)} inmuebles con amenaza declarada frente a ${formatNumber(threat.paresTotales)} pares inmueble–amenaza evaluados (${formatNumber(threat.paresSecundarios)} secundarios).`,
      },
      riskDistribution: threat.riesgo,
      threatComparison: VERIFIED_THREAT_BREAKDOWN,
      priorityZones: zonesByHazard,
      allZonesCatalog: zonesByHazard,
      inspectionPriority: {
        urgente: threat.inspeccionesUrgentes,
        alta: null,
        media: null,
        baja: null,
        construcciones_recientes: null,
        recientes_pendientes_inspeccion: null,
        estructura_incompleta: null,
        discrepancias_geograficas: zonesByHazard.reduce((s, z) => s + z.discrepancias, 0),
        inspeccion_vigente: null,
        inspeccion_vencida: null,
        inspeccion_sin_registro: null,
        inspeccion_invalida: null,
      },
      dataQuality: VERIFIED_DATA_QUALITY,
      scopeNote: `Filtro activo por amenaza (${threat.label}): los desgloses globales que no se publican segmentados por amenaza se indican como "Sin información".`,
    };
  }

  // Caso 3: Snapshot consolidado completo (todas las amenazas y 14 zonas)
  const riskFromZones = sumRiskCounts(VERIFIED_PRIORITY_ZONES);
  return {
    role,
    connectionStatus,
    connectionLabel,
    isSynthetic: true,
    fechaCorte: SNAPSHOT_CUTOFF_DATE,
    versionModelo: SNAPSHOT_MODEL_VERSION,
    versionPlan: SNAPSHOT_PLAN_VERSION,
    sources: SNAPSHOT_SOURCES,
    filtersApplied: filters,
    availableLocalidades: [],
    localidadFilterAvailable: false,
    kpis: {
      inmueblesUnicos: VERIFIED_GLOBAL_UNIVERSE.inmueblesUnicos,
      hogaresRegistrados:
        role === 'funcionario' ? VERIFIED_GLOBAL_UNIVERSE.hogaresRegistrados : null,
      personasRegistradas: VERIFIED_GLOBAL_UNIVERSE.personasRegistradas,
      zonasAmenaza: VERIFIED_GLOBAL_UNIVERSE.zonasAmenaza,
      evaluacionesTotales: VERIFIED_GLOBAL_UNIVERSE.evaluacionesTotales,
      evaluacionesCalculadas: VERIFIED_GLOBAL_UNIVERSE.evaluacionesCalculadas,
      evaluacionesAltas: VERIFIED_RISK_DISTRIBUTION.alto,
      evaluacionesCriticas: VERIFIED_RISK_DISTRIBUTION.critico,
      evaluacionesNoEvaluables: VERIFIED_GLOBAL_UNIVERSE.evaluacionesNoEvaluables,
      inspeccionesUrgentes:
        role === 'funcionario' ? VERIFIED_INSPECTION_SUMMARY.urgente : null,
      paresSecundarios: VERIFIED_GLOBAL_UNIVERSE.paresSecundarios,
      poblacionNota: VERIFIED_GLOBAL_UNIVERSE.poblacionNota,
    },
    riskDistribution: riskFromZones,
    threatComparison: VERIFIED_THREAT_BREAKDOWN,
    priorityZones: VERIFIED_PRIORITY_ZONES,
    allZonesCatalog: VERIFIED_PRIORITY_ZONES,
    inspectionPriority: VERIFIED_INSPECTION_SUMMARY,
    dataQuality: VERIFIED_DATA_QUALITY,
    scopeNote: null,
  };
}

/**
 * Carga indicadores y agregados del Dashboard.
 * Cuando VITE_API_BASE_URL está configurada, consulta /api/v1/indicadores, /zonas y /riesgos
 * según el rol activo; mientras backend/FastAPI no esté desplegado, resuelve sobre el
 * snapshot validado por Intelligence con etiquetado explícito de demostración.
 */
export async function loadDashboardSnapshot(
  filters: DashboardFilters,
  role: UserRole,
): Promise<DashboardSnapshotResponse> {
  if (!isDashboardApiConfigured()) {
    return buildVerifiedSnapshotResponse(
      filters,
      role,
      'demo_snapshot',
      'Snapshot validado · API-001 pendiente',
    );
  }

  try {
    const [indicadoresResp, zonasResp] = await Promise.all([
      fetchDashboardIndicadores(filters, role),
      fetchDashboardZonas(filters, role),
      role === 'funcionario' ? fetchDashboardRiesgos(filters) : Promise.resolve(null),
    ]);

    const base = buildVerifiedSnapshotResponse(
      filters,
      role,
      'connected',
      'API FastAPI conectada',
    );

    const localidades = Array.from(
      new Set(
        zonasResp.features
          .map((f) => f.properties.localidad)
          .filter((loc): loc is string => Boolean(loc && loc.trim())),
      ),
    ).sort();

    if (indicadoresResp.items.length === 0) {
      return {
        ...base,
        availableLocalidades: localidades,
        localidadFilterAvailable: localidades.length > 0,
        priorityZones: [],
      };
    }

    const sumInmuebles = indicadoresResp.items.reduce(
      (acc, item) => acc + (item.inmuebles ?? 0),
      0,
    );
    const hasPersonas = indicadoresResp.items.some((i) => i.personas !== null);
    const sumPersonas = hasPersonas
      ? indicadoresResp.items.reduce((acc, item) => acc + (item.personas ?? 0), 0)
      : null;

    const aggregatedRisk: RiskLevelCounts = indicadoresResp.items.reduce(
      (acc, item) => ({
        bajo: acc.bajo + (item.inmuebles_por_estado.bajo ?? 0),
        moderado: acc.moderado + (item.inmuebles_por_estado.moderado ?? 0),
        alto: acc.alto + (item.inmuebles_por_estado.alto ?? 0),
        critico: acc.critico + (item.inmuebles_por_estado.critico ?? 0),
        no_evaluable: acc.no_evaluable + (item.inmuebles_por_estado.no_evaluable ?? 0),
      }),
      { bajo: 0, moderado: 0, alto: 0, critico: 0, no_evaluable: 0 },
    );

    return {
      ...base,
      fechaCorte: indicadoresResp.meta.fecha_corte || base.fechaCorte,
      isSynthetic: indicadoresResp.meta.datos_sinteticos,
      availableLocalidades: localidades,
      localidadFilterAvailable: localidades.length > 0,
      kpis: {
        ...base.kpis,
        inmueblesUnicos: sumInmuebles,
        personasRegistradas: sumPersonas,
        zonasAmenaza: zonasResp.features.length,
        evaluacionesAltas: aggregatedRisk.alto,
        evaluacionesCriticas: aggregatedRisk.critico,
        evaluacionesNoEvaluables: aggregatedRisk.no_evaluable,
        evaluacionesCalculadas:
          aggregatedRisk.bajo +
          aggregatedRisk.moderado +
          aggregatedRisk.alto +
          aggregatedRisk.critico,
      },
      riskDistribution: aggregatedRisk,
    };
  } catch {
    return buildVerifiedSnapshotResponse(
      filters,
      role,
      'degraded',
      'API sin respuesta · Respaldo snapshot Intelligence',
    );
  }
}
