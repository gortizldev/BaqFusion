import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EstadoEvaluacionDTO,
  EvaluacionRiesgoDTO,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  InmuebleDTO,
  MetaContratoDTO,
  NivelRiesgoDTO,
  PrioridadNivel,
  ZonasOperativasGeoJSON,
} from '@/types/contracts';
import type { PaginacionDTO } from '@/types/dashboard';

export type PropertyQualityFilter =
  | 'all'
  | 'completa'
  | 'incompleta'
  | 'con_discrepancia';

export type PropertySortField =
  | 'ranking'
  | 'id_inmueble'
  | 'barrio'
  | 'personas'
  | 'inspeccion';

export interface PropertyFilters {
  search: string;
  amenaza: AmenazaCodigo | 'all';
  localidad: string;
  barrio: string;
  id_zona: string;
  nivel: NivelRiesgoDTO | 'all';
  estado_evaluacion: EstadoEvaluacionDTO | 'all';
  prioridad_inspeccion: PrioridadNivel | 'all';
  calidad: PropertyQualityFilter;
  soloRecientes: boolean;
  sortBy: PropertySortField;
  sortDir: 'asc' | 'desc';
  page: number;
  pageSize: number;
}

export interface InmueblesResponseDTO {
  items: InmuebleDTO[];
  paginacion: PaginacionDTO;
  meta: MetaContratoDTO;
}

export interface PropertyEvaluationRow {
  posicion: number | null;
  inmueble: InmuebleDTO;
  evaluacion: EvaluacionRiesgoDTO;
  totalEvaluacionesInmueble: number;
  amenazasInmueble: AmenazaCodigo[];
}

export interface PropertyScopeKpis {
  inmueblesUnicos: number;
  evaluacionesTotales: number;
  evaluacionesDisponibles: number;
  evaluacionesAltas: number;
  evaluacionesCriticas: number;
  evaluacionesNoEvaluables: number;
  inspeccionesUrgentes: number;
}

export interface PropertyCatalogResponse {
  connectionStatus: 'connected' | 'contract_fixture' | 'degraded';
  connectionLabel: string;
  isSynthetic: boolean;
  fechaCorte: string;
  versionModelo: string;
  requiredArtifacts: string[];
  clientOnlyFiltersActive: string[];
  rows: PropertyEvaluationRow[];
  totalRows: number;
  page: number;
  pageSize: number;
  totalPages: number;
  kpis: PropertyScopeKpis;
  filterOptions: {
    localidades: string[];
    barrios: string[];
    zonas: string[];
  };
  mapContext?: {
    zonesGeoJSON: ZonasOperativasGeoJSON;
    caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  };
}

export interface PropertyAssociatedMeasure {
  id_intervencion: string;
  nombre: string;
  categoria: string;
  alcance: string;
  tipo_amenaza: AmenazaCodigo;
  costo_estimado_cop: number | null;
  estado: string;
  elegible: boolean;
  directoEnInmueble: boolean;
}

export interface PropertyDetailResult {
  ficha: FichaInmuebleDTO;
  connectionStatus: 'connected' | 'contract_fixture' | 'degraded';
  connectionLabel: string;
  associatedMeasures?: PropertyAssociatedMeasure[];
}
