import type {
  AmenazaCodigo,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  GeoJsonPolygon,
  MetaContratoDTO,
  NivelRiesgoDTO,
  ZonaOperativaProperties,
} from '@/types/contracts';
import type { Profile, Strategy, StrategyPreview, TwinCatalog } from '@/features/simulation/types';
import type { PaginacionDTO } from '@/types/dashboard';

export interface PlanCandidateDetailDTO {
  estado: string;
  restricciones: string[];
  dependencias: string[];
  informacion_para_ejecucion: string[];
  revision_profesional: boolean;
  posicion_riesgo: number | null;
  estado_seleccion: string;
  estado_costo: string;
  costo_unitario_cop: number | null;
}

export interface PlanInterventionItemDTO {
  id_intervencion: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  tipo: string;
  descripcion: string;
  justificacion: string;
  inmuebles_objetivo: string[];
  personas_cubiertas: number | null;
  costo_estimado_cop: number | null;
  incompatible_con: string[];
  supuestos: string[];
  detalle_candidata?: PlanCandidateDetailDTO;
}

export interface PlanZoneItemDTO {
  id_plan: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  orden: number;
  justificacion: string;
  estado: string;
  intervenciones: PlanInterventionItemDTO[];
  inmuebles_cubiertos: number;
  personas_cubiertas: number | null;
}

export interface PlanesResponseDTO {
  items: PlanZoneItemDTO[];
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
}

export interface TerritorialSummaryDTO {
  inmuebles_unicos: number;
  personas: number | null;
  personas_conocidas: number;
  inmuebles_poblacion_desconocida: number;
  evaluaciones: number;
  evaluaciones_calculadas: number;
  evaluaciones_no_evaluables: number;
  evaluaciones_por_nivel: Record<NivelRiesgoDTO, number>;
  prioridades_inspeccion: Record<'urgente' | 'alta' | 'media' | 'baja', number>;
}

export interface IndicadoresWithSummaryDTO {
  items: Array<{
    id_zona: string;
    tipo_amenaza: AmenazaCodigo;
    inmuebles: number;
    personas: number | null;
    inmuebles_por_estado: Record<string, number | null>;
  }>;
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
  resumen?: TerritorialSummaryDTO;
}

export interface EnrichedPlanMeasure {
  id_intervencion: string;
  id_plan: string;
  planOrden: number;
  id_zona: string;
  localidad: string;
  barriosZona: string[];
  tipo_amenaza: AmenazaCodigo;
  categoria: string;
  alcance: string;
  id_medida: string;
  nombre: string;
  descripcion: string;
  justificacion: string;
  inmuebles_objetivo: string[];
  personas_cubiertas: number | null;
  costo_estimado_cop: number | null;
  costo_unitario_cop: number | null;
  estado_costo: string;
  estado_candidata: string;
  elegible: boolean;
  requiere_validacion: boolean;
  revision_profesional: boolean;
  posicion_riesgo: number | null;
  incompatible_con: string[];
  dependencias: string[];
  restricciones: string[];
  informacion_para_ejecucion: string[];
  supuestos: string[];
  componente_objetivo: string | null;
}

export interface PlannerBootstrapData {
  catalog: TwinCatalog;
  zonesGeoJSON: GeoJsonFeatureCollection<GeoJsonPolygon, ZonaOperativaProperties>;
  caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, { id_cauce?: string; nombre?: string }>;
  plans: PlanZoneItemDTO[];
  indicators: IndicadoresWithSummaryDTO['items'];
  summary: TerritorialSummaryDTO | null;
  meta: MetaContratoDTO;
  measuresCatalog: EnrichedPlanMeasure[];
}

export type PlannerEligibilityFilter =
  | 'all'
  | 'elegible'
  | 'requiere_revision_tecnica';

export type PlannerCostFilter = 'all' | 'conocido' | 'pendiente';

export type PlannerInspectionPriorityFilter = 'all' | 'con_alta_prioridad_riesgo' | 'urgente';

export interface PlannerFilters {
  search: string;
  localidad: string;
  barrio: string;
  id_zona: string;
  amenaza: AmenazaCodigo | 'all';
  nivelRiesgo: NivelRiesgoDTO | 'all';
  categoria: string;
  alcance: string;
  elegibilidad: PlannerEligibilityFilter;
  prioridad: PlannerInspectionPriorityFilter;
  disponibilidadCosto: PlannerCostFilter;
  page: number;
  pageSize: number;
}

export interface ExtendedStrategyPreview extends StrategyPreview {
  ids_plan: string[];
  limite_medidas: number;
  medidas: Array<
    StrategyPreview['medidas'][number] & {
      id_medida?: string;
      ids_estrategia?: string[];
      revision_profesional?: boolean;
      alcance?: string;
      tipo_amenaza?: AmenazaCodigo;
      id_zona?: string;
      costo_cop?: number | null;
    }
  >;
  costos: StrategyPreview['costos'] & {
    estado?: string;
    costo_total_cop?: number | null;
    lineas_no_aplicables?: number;
  };
  cobertura: StrategyPreview['cobertura'] & {
    personas_conocidas?: number;
    inmuebles_con_poblacion_desconocida?: number;
  };
}

export type PlannerSelectedDetail =
  | { kind: 'strategy'; strategy: Strategy }
  | { kind: 'measure'; measure: EnrichedPlanMeasure }
  | { kind: 'property'; id_inmueble: string }
  | null;

export interface PreviewRequestPayload {
  snapshot: string;
  id_zona: string | null;
  amenazas: AmenazaCodigo[];
  ids_intervencion: string[];
  ids_plan: string[];
  ids_estrategia: string[];
  perfil: Profile;
  aceptar_validacion_condicionada: boolean;
}

export type DraftMeasureStatus =
  | 'seleccionada_evaluacion'
  | 'pendiente_validacion'
  | 'incompatible';

export type MapPointFeature = GeoJsonFeatureCollection<
  GeoJsonPoint,
  {
    id_inmueble: string;
    id_zona: string;
    tipo_amenaza: AmenazaCodigo;
    puntaje: number | null;
    nivel: string;
    color_hex: string;
    highlighted: boolean;
  }
>;
