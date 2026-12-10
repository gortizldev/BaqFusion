import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EvaluacionRiesgoDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  MetaContratoDTO,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import type { HazardType, UserRole } from '@/types/domain';
import type { OperationalPropertyPointProperties } from '@/services/mapService';

export type DashboardConnectionStatus = 'connected' | 'demo_snapshot' | 'degraded';

export interface DashboardFilters {
  hazard: HazardType;
  localidad: string | null;
  zoneId: string | null;
}

export interface RiskLevelCounts {
  bajo: number;
  moderado: number;
  alto: number;
  critico: number;
  no_evaluable: number;
}

export interface ThreatBreakdownRow {
  amenaza: AmenazaCodigo;
  label: string;
  inmueblesUnicos: number;
  personasRegistradas: number;
  zonas: number;
  paresTotales: number;
  paresSecundarios: number;
  evaluables: number;
  riesgo: RiskLevelCounts;
  puntajeMaximo: number | null;
  inspeccionesUrgentes: number;
}

export interface PriorityZoneSnapshot {
  orden: number;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  localidad: string | null;
  inmuebles: number;
  personas: number;
  pares: number;
  pares_secundarios: number;
  discrepancias: number;
  inspecciones_urgentes: number;
  inspecciones_requeridas: number;
  riesgo: RiskLevelCounts;
  subtotal_conocido_cop: number;
  lineas_pendientes: number;
  costo_estado: string;
}

export interface InspectionPrioritySummary {
  urgente: number | null;
  alta: number | null;
  media: number | null;
  baja: number | null;
  construcciones_recientes: number | null;
  recientes_pendientes_inspeccion: number | null;
  estructura_incompleta: number | null;
  discrepancias_geograficas: number | null;
  inspeccion_vigente: number | null;
  inspeccion_vencida: number | null;
  inspeccion_sin_registro: number | null;
  inspeccion_invalida: number | null;
}

export interface DataQualitySummary {
  filas_entrada: number | null;
  registros_procesados: number | null;
  duplicados_eliminados: number | null;
  estructura_incompleta: number | null;
  estructura_sin_estado: number | null;
  estructura_sin_material: number | null;
  social_disponible: number | null;
  social_parcial: number | null;
  social_desconocido: number | null;
  social_no_aplica: number | null;
  discrepancias_fuera_zona: number | null;
  multiples_zonas: number | null;
  multiples_poligonos: number | null;
  nivel_declarado_no_coincide: number | null;
  coordenadas_corregidas: number | null;
  coordenadas_fuera_envolvente: number | null;
  revision_temporal: number | null;
  evaluaciones_no_evaluables: number | null;
  observaciones_lluvia: number | null;
  episodios_lluvia_activos: number | null;
  episodios_lluvia_finalizados: number | null;
  eventos_historicos_validos: number | null;
  eventos_excluidos_post_corte: number | null;
}

export interface DashboardKpis {
  inmueblesUnicos: number | null;
  hogaresRegistrados: number | null;
  personasRegistradas: number | null;
  zonasAmenaza: number | null;
  evaluacionesTotales: number | null;
  evaluacionesCalculadas: number | null;
  evaluacionesAltas: number | null;
  evaluacionesCriticas: number | null;
  evaluacionesNoEvaluables: number | null;
  inspeccionesUrgentes: number | null;
  paresSecundarios: number | null;
  poblacionNota: string;
}

export interface DashboardSourceMeta {
  id: string;
  label: string;
  fechaCorte: string;
}

export interface DashboardSnapshotResponse {
  role: UserRole;
  connectionStatus: DashboardConnectionStatus;
  connectionLabel: string;
  isSynthetic: boolean;
  fechaCorte: string;
  versionModelo: string;
  versionPlan: string;
  sources: DashboardSourceMeta[];
  filtersApplied: DashboardFilters;
  availableLocalidades: string[];
  localidadFilterAvailable: boolean;
  kpis: DashboardKpis;
  riskDistribution: RiskLevelCounts;
  threatComparison: ThreatBreakdownRow[];
  priorityZones: PriorityZoneSnapshot[];
  allZonesCatalog: PriorityZoneSnapshot[];
  inspectionPriority: InspectionPrioritySummary;
  dataQuality: DataQualitySummary;
  scopeNote: string | null;
  mapData: {
    zonesGeoJSON: ZonasOperativasGeoJSON | ZonasPublicasGeoJSON;
    caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
    propertiesGeoJSON: GeoJsonFeatureCollection<
      GeoJsonPoint,
      OperationalPropertyPointProperties
    > | null;
  };
}

export interface PaginacionDTO {
  pagina: number;
  limite: number;
  total: number;
}

export interface TerritorialSummaryApiDTO {
  inmuebles_unicos: number;
  personas: number | null;
  personas_conocidas: number;
  inmuebles_poblacion_desconocida: number;
  evaluaciones: number;
  evaluaciones_calculadas: number;
  evaluaciones_no_evaluables: number;
  evaluaciones_por_nivel: {
    bajo: number;
    moderado: number;
    alto: number;
    critico: number;
  };
  prioridades_inspeccion: {
    urgente: number;
    alta: number;
    media: number;
    baja: number;
  };
}

export interface IndicadoresOperativosResponseDTO {
  items: IndicadorOperativoItemDTO[];
  resumen?: TerritorialSummaryApiDTO;
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
}

export interface IndicadoresPublicosResponseDTO {
  items: IndicadorPublicoItemDTO[];
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
}

export interface RankingItemDTO {
  posicion: number | null;
  evaluacion: EvaluacionRiesgoDTO;
}

export interface RiesgosResponseDTO {
  items: RankingItemDTO[];
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
}

export type ZonasEndpointResponseDTO = ZonasOperativasGeoJSON | ZonasPublicasGeoJSON;
