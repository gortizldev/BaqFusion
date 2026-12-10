import type {
  AmenazaCodigo,
  EstadoEvaluacionDTO,
  NivelRiesgoDTO,
  PrioridadNivel,
} from '@/types/contracts';

export interface FieldPaginationDTO {
  pagina: number;
  limite: number;
  total: number;
}

export type FieldVisitStatus =
  | 'pendiente'
  | 'programada'
  | 'realizada'
  | 'pendiente_revision'
  | 'revisada'
  | 'cancelada';

export type ObservationFieldName =
  | 'estado_fisico_observado'
  | 'material_predominante'
  | 'estado_estructural'
  | 'tiene_alcantarillado'
  | 'tiene_muro_contencion'
  | 'senales_amenaza';

export type HazardSignalCode =
  | 'socavacion_o_encharcamiento'
  | 'grietas_terreno_o_talud'
  | 'humedad_o_filtracion'
  | 'combustible_vegetal_cercano'
  | 'sin_senales_visibles'
  | 'no_observado';

export type QualityFilterValue =
  | ''
  | 'reciente_sin_inspeccion'
  | 'estructura_incompleta'
  | 'discrepancia_geoespacial'
  | 'inspeccion_no_vigente';

export interface FieldQualitySummary {
  estado_coordenadas: string;
  estado_estructural_datos: string;
  estado_social: string;
  estado_temporal: string;
  estado_geoespacial: string;
  motivos: string[];
  estado_inspeccion: string;
  construccion_reciente: boolean;
  reciente_pendiente_inspeccion: boolean;
  prioridad_inspeccion: PrioridadNivel | null;
}

export interface FieldIndicatorsDTO {
  meta: {
    version_contrato: string;
    datos_sinteticos: boolean;
    fecha_corte: string;
  };
  snapshot_id: string;
  resumen: {
    total_inmuebles: number;
    inmuebles_pendientes: number;
    visitas_programadas: number;
    visitas_realizadas: number;
    visitas_pendientes_revision: number;
    visitas_revisadas: number;
    visitas_canceladas: number;
    total_registros_visita: number;
  };
  prioridades: Record<PrioridadNivel, number>;
  calidad_datos: {
    recientes_sin_inspeccion: number;
    datos_estructurales_incompletos: number;
    discrepancias_geoespaciales: number;
    urgentes_con_riesgo_bajo_o_no_evaluable: number;
  };
}

export interface FieldPendingItem {
  id_inmueble: string;
  barrio: string;
  localidad: string;
  id_zona: string;
  amenazas: AmenazaCodigo[];
  tipo_amenaza_principal: AmenazaCodigo;
  prioridad_inspeccion: PrioridadNivel;
  motivo_inspeccion: string;
  motivos_codigo: string[];
  nivel_riesgo: NivelRiesgoDTO | null;
  puntaje_riesgo: number | null;
  estado_evaluacion_riesgo: EstadoEvaluacionDTO;
  ultima_visita_conocida: string | null;
  estado_gestion: FieldVisitStatus;
  visita_id: string | null;
  fecha_programada: string | null;
  fecha_realizada: string | null;
  calidad: FieldQualitySummary;
}

export interface FieldPendingResponse {
  items: FieldPendingItem[];
  meta: FieldIndicatorsDTO['meta'];
  paginacion: FieldPaginationDTO;
}

export interface FieldObservationDTO {
  id: string;
  visit_id: string;
  field_name: ObservationFieldName;
  previous_value: string | null;
  observed_value: string;
  observation: string;
  created_at: string;
}

export interface FieldVisitEventDTO {
  id: string;
  visit_id: string;
  event_type: string;
  actor_id: string;
  timestamp: string;
  reason: string;
}

export interface FieldVisitPropertySnapshot {
  id_inmueble: string;
  barrio: string | null;
  localidad: string | null;
  id_zona: string | null;
  tipo_amenaza: AmenazaCodigo | null;
  uso: string | null;
  material_predominante: string | null;
  estado_estructural: string | null;
  tiene_alcantarillado: boolean | null;
  tiene_muro_contencion: boolean | null;
  ultima_visita_conocida: string | null;
  nivel_riesgo: NivelRiesgoDTO | null;
  puntaje_riesgo: number | null;
  estado_evaluacion_riesgo: EstadoEvaluacionDTO;
  calidad: FieldQualitySummary | null;
}

export interface FieldVisitDTO {
  id: string;
  property_id: string;
  scheduled_at: string | null;
  visited_at: string | null;
  status: FieldVisitStatus;
  inspection_priority: PrioridadNivel;
  inspection_reason: string;
  objective: string;
  planning_notes: string;
  technical_notes: string;
  recommendations: string;
  needs_specialist_review: boolean;
  hazard_signals: HazardSignalCode[];
  created_by: string;
  created_at: string;
  updated_at: string;
  snapshot_id: string;
  observations?: FieldObservationDTO[];
  events?: FieldVisitEventDTO[];
  inmueble: FieldVisitPropertySnapshot;
}

export interface FieldVisitsListResponse {
  items: FieldVisitDTO[];
  meta: FieldIndicatorsDTO['meta'];
  paginacion: FieldPaginationDTO;
}

export interface FieldVisitDetailResponse {
  visita: FieldVisitDTO;
  meta: FieldIndicatorsDTO['meta'];
}

export interface FieldInboxFilters {
  buscar: string;
  localidad: string;
  barrio: string;
  id_zona: string;
  amenaza: AmenazaCodigo | '';
  prioridad: PrioridadNivel | '';
  estado: FieldVisitStatus | '';
  calidad_datos: QualityFilterValue;
  pagina: number;
  limite: number;
}
