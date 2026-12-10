/**
 * Tipos de contrato alineados con ARCH-001 (contracts/openapi.yaml y contracts/README.md).
 * Todas las geometrías GeoJSON utilizan EPSG:4326 en orden [longitud, latitud].
 */

export type AmenazaCodigo = 'inundacion' | 'deslizamiento' | 'incendio_forestal';

export type NivelAmenaza = 'alta' | 'media' | 'baja';

export type NivelRiesgoDTO = 'bajo' | 'moderado' | 'alto' | 'critico';

export type EstadoEvaluacionDTO = 'evaluable' | 'pendiente' | 'no_evaluable';

export type PrioridadNivel = 'urgente' | 'alta' | 'media' | 'baja';

export interface ProcedenciaDTO {
  conjunto: string;
  version: string;
  fecha_corte: string;
}

export interface MetaContratoDTO {
  version_contrato: string;
  datos_sinteticos: boolean;
  fecha_corte: string;
  fuentes?: ProcedenciaDTO[];
}

export interface GeoJsonPoint {
  type: 'Point';
  coordinates: [number, number]; // [lon, lat] EPSG:4326
}

export interface GeoJsonPolygon {
  type: 'Polygon';
  coordinates: [number, number][][];
}

export interface GeoJsonLineString {
  type: 'LineString';
  coordinates: [number, number][];
}

export interface PoblacionAgregadaDTO {
  num_hogares: number | null;
  num_personas: number | null;
  menores_5: number | null;
  adultos_mayores: number | null;
  personas_discapacidad: number | null;
  estado_poblacion: 'disponible' | 'parcial' | 'desconocido' | 'no_aplica';
}

export interface CruceEspacialDTO {
  estado_cruce: 'zona_declarada_confirmada' | 'solo_otras_zonas' | 'sin_coincidencia';
  poligonos_coincidentes: string[];
  multiples_poligonos: boolean;
  multiples_zonas: boolean;
  nivel_declarado_coincide: boolean | null;
  distancia_cauce_calculada_m: number | null;
  estado_distancia_cauce_calculada: string;
}

export interface CalidadInformacionDTO {
  estado_coordenadas: 'normal' | 'corregida' | 'fuera_de_envolvente';
  estado_estructural_datos: 'completa' | 'incompleta';
  estado_social: 'disponible' | 'parcial' | 'desconocido' | 'no_aplica';
  estado_inspeccion: 'vigente' | 'vencida' | 'sin_registro' | 'invalida';
  estado_temporal: 'sin_inconsistencia_detectada' | 'requiere_revision';
  estado_geoespacial: 'zona_declarada_confirmada' | 'solo_otras_zonas' | 'sin_coincidencia';
  construccion_reciente: boolean;
  reciente_pendiente_inspeccion: boolean;
  motivos: string[];
  prioridad_inspeccion: PrioridadNivel | null;
}

export interface InmuebleDTO {
  id_inmueble: string;
  tipo_amenaza: AmenazaCodigo;
  id_zona_declarada: string;
  localidad: string;
  barrio: string;
  nivel_amenaza: NivelAmenaza;
  ubicacion: GeoJsonPoint | null;
  uso: string;
  material_predominante: string | null;
  estado_estructural: string | null;
  num_pisos: number | null;
  area_construida_m2: number | null;
  anio_construccion_aprox: number | null;
  fecha_ultima_visita: string | null;
  tiene_alcantarillado: boolean | null;
  tiene_muro_contencion: boolean | null;
  pendiente_terreno_pct: number | null;
  distancia_cauce_m: number | null;
  distancia_vegetacion_m: number | null;
  poblacion: PoblacionAgregadaDTO;
  cruce: CruceEspacialDTO;
  calidad: CalidadInformacionDTO;
}

export interface ComponentesRiesgoDTO {
  amenaza: number | null;
  vulnerabilidad_fisica: number | null;
  vulnerabilidad_social: number | null;
  vulnerabilidad: number | null;
  exposicion: number | null;
}

export interface FactorExplicativoDTO {
  codigo: string;
  componente: 'amenaza' | 'vulnerabilidad_fisica' | 'vulnerabilidad_social' | 'exposicion';
  descripcion: string;
  estado: 'disponible' | 'faltante';
  valor_normalizado: number | null;
  peso: number | null;
  fuente: ProcedenciaDTO;
}

export interface EvaluacionRiesgoDTO {
  id_inmueble: string;
  tipo_amenaza: AmenazaCodigo;
  puntaje: number | null;
  nivel: NivelRiesgoDTO | null;
  estado_evaluacion: EstadoEvaluacionDTO;
  componentes: ComponentesRiesgoDTO;
  factores: FactorExplicativoDTO[];
  prioridad_intervencion: PrioridadNivel | null;
  motivo_evaluacion: string | null;
  calidad: CalidadInformacionDTO;
  version_modelo: string;
  version_configuracion: string;
  fecha_evaluacion: string | null;
  procedencia: ProcedenciaDTO[];
}

export interface FichaInmuebleDTO {
  inmueble: InmuebleDTO;
  evaluaciones: EvaluacionRiesgoDTO[];
  intervenciones_sugeridas: string[] | null;
  nota_intervenciones: string;
  meta: MetaContratoDTO;
}

export interface ZonaPublicaProperties {
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  nombre_zona: string;
  localidad: string;
  elemento: 'zona';
  nivel_amenaza: NivelAmenaza;
  thematic_color?: string;
  thematic_label?: string;
}

export interface ZonaOperativaProperties extends ZonaPublicaProperties {
  barrios: string[];
  fuente: string;
  umbral_lluvia_mm_h: number | null;
  estado_umbral_lluvia: string;
}

export interface GeoJsonFeature<G, P> {
  type: 'Feature';
  id?: string | number;
  geometry: G;
  properties: P;
}

export interface GeoJsonFeatureCollection<G, P> {
  type: 'FeatureCollection';
  features: GeoJsonFeature<G, P>[];
  meta?: MetaContratoDTO;
}

export type ZonasPublicasGeoJSON = GeoJsonFeatureCollection<GeoJsonPolygon, ZonaPublicaProperties>;
export type ZonasOperativasGeoJSON = GeoJsonFeatureCollection<GeoJsonPolygon, ZonaOperativaProperties>;

export interface CauceFeatureProperties {
  id_cauce: string;
  nombre: string;
  tipo?: 'arroyo' | 'cano';
  id_zona_asociada: string;
}

export interface EstacionLluviaFeatureProperties {
  id_estacion: string;
  nombre: string;
  localidad?: string;
  umbral_alerta_mm_h?: number;
  estado_serie?: string;
  observation_label?: string;
}

export interface InmueblesPorEstadoDTO {
  bajo: number | null;
  moderado: number | null;
  alto: number | null;
  critico: number | null;
  pendiente: number | null;
  no_evaluable: number | null;
}

export interface IndicadorPublicoItemDTO {
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  nombre_zona: string;
  localidad: string;
  estado: 'publicado' | 'suprimido';
  inmuebles: number | null;
  personas: number | null;
  inmuebles_por_estado: InmueblesPorEstadoDTO;
}

export interface IndicadorOperativoItemDTO {
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  inmuebles: number;
  personas: number | null;
  inmuebles_por_estado: InmueblesPorEstadoDTO;
  menores_5_en_critico: number | null;
  adultos_mayores_en_critico: number | null;
  personas_discapacidad_en_critico: number | null;
}

export type MapViewDimension = '2d' | '3d';

export type MapVisualizationMode =
  | 'riesgo'
  | 'amenazas'
  | 'concentracion'
  | 'inspecciones'
  | 'vulnerabilidad'
  | 'comparacion';

export type BasemapStyleId = 'local' | 'osm_carto';

export type TerritorialLayerId =
  | 'zonas_amenaza'
  | 'inmuebles'
  | 'cauces'
  | 'inundaciones'
  | 'deslizamientos'
  | 'incendios'
  | 'estaciones_lluvia'
  | 'vulnerabilidad_social'
  | 'calidad_informacion'
  | 'inspecciones_pendientes'
  | 'intervenciones_preventivas';

export type RiskFilterLevel = 'all' | NivelRiesgoDTO | 'pendiente' | 'no_evaluable';

export type SelectedMapEntity =
  | { kind: 'inmueble'; id: string }
  | { kind: 'zona'; id: string }
  | null;

export interface MapSearchResult {
  kind: 'inmueble' | 'zona' | 'barrio';
  id: string;
  label: string;
  subtitle: string;
  amenaza: AmenazaCodigo;
  coordinates: [number, number]; // [lon, lat]
  zoom: number;
}
