import type { AmenazaCodigo, MetaContratoDTO, NivelRiesgoDTO, ZonasPublicasGeoJSON } from '@/types/contracts';

export const profiles = ['conservador', 'intermedio', 'optimista'] as const;
export const levels = ['bajo', 'moderado', 'alto', 'critico', 'no_evaluable'] as const;
export type Profile = typeof profiles[number];
export type Level = typeof levels[number];

export interface Configuration {
  zone: string;
  hazards: AmenazaCodigo[];
  measures: string[];
  strategies?: string[];
  acceptConditions?: boolean;
  profile: Profile;
}

export interface TwinRequestV1 {
  id_plan: string;
  ids_intervencion: string[];
  version_configuracion: string;
}

export interface RiskChange {
  id_inmueble: string;
  tipo_amenaza: AmenazaCodigo;
  puntaje_antes: number | null;
  puntaje_despues: number | null;
  nivel_antes: NivelRiesgoDTO | null;
  nivel_despues: NivelRiesgoDTO | null;
}

export interface TwinResponseV1 {
  escenario_hipotetico: true;
  solicitud: TwinRequestV1;
  supuestos: string[];
  cambios: RiskChange[];
  inmuebles_bajan_nivel: number;
  personas_bajan_nivel: number | null;
  inmuebles_criticos_antes: number;
  inmuebles_criticos_despues: number;
  meta: MetaContratoDTO;
}

export interface Comparison extends RiskChange {
  id_zona: string;
  motivo_evaluacion: string | null;
  componentes_modificados: Record<string, { antes: number; despues: number }>;
  intervenciones: string[];
  supuestos_aplicados: { id_intervencion: string; componente: string }[];
}

export interface Measure {
  id_intervencion: string;
  id_medida: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  alcance: string;
  estado: string;
  incompatible_con: string[];
  inmuebles_objetivo: string[];
  informacion_para_ejecucion: string[];
  costo: {
    estado: string;
    cantidad: number | null;
    unidad: string | null;
    costo_unitario_cop: number | null;
    costo_estimado_cop: number | null;
  };
}

export interface Metadata {
  id_escenario: string;
  nombre: string;
  perfil: Profile;
  zonas: string[];
  planes: string[];
  intervenciones: Measure[];
  restricciones: string[];
  dependencias_hipoteticas: string[];
  supuestos: Record<string, { componente: string; justificacion: string; valor: number; modo: string }>;
  version_efectos: string;
}

type Distribution = Partial<Record<Level, number>>;

export interface Indicators {
  antes: { pares: Distribution };
  despues: { pares: Distribution };
  matriz_pares: Record<Level, Record<Level, number>>;
  indice: {
    pares_comparables: number;
    media_antes: number | null;
    media_despues: number | null;
    reduccion_absoluta: number | null;
    reduccion_relativa_pct: number | null;
  };
  inmuebles_bajan: number;
  reduccion_criticas: { absoluta: number; relativa_pct: number | null };
  cobertura_potencial: { inmuebles: number; personas: number | null; inmuebles_con_poblacion_desconocida: number };
  costos: {
    subtotal_conocido_cop: number;
    costo_total_cop: number | null;
    lineas_pendientes: number;
    lineas_conocidas: number;
  };
  poblacion: { trasladada_con_destino_desconocido: number };
}

interface FixtureResult {
  metadata: Metadata;
  indicators: Indicators;
  overrides: Comparison[];
}

export type Sensitivity = Record<Profile, {
  reduccion_indice: number | null;
  inmuebles_bajan: number;
  altas_reducidas: number;
}>;

export interface TwinFixture {
  snapshot: string;
  manifest: string;
  cutoff: string;
  baseline: Comparison[];
  scenarios: Record<string, { profiles: Record<Profile, FixtureResult>; sensitivity: Sensitivity }>;
  coordinates: Record<string, [number, number] | undefined>;
  zones: ZonasPublicasGeoJSON;
}

export interface LocalResult {
  metadata: Metadata;
  indicators: Indicators;
  comparisons: Comparison[];
  sensitivity: Sensitivity;
}

export interface TwinCatalog {
  snapshot: string;
  cutoff: string;
  baseline: Comparison[];
  estrategias: Strategy[];
  candidates: (Measure & { id_plan: string })[];
  coordinates: TwinFixture['coordinates'];
  zones: ZonasPublicasGeoJSON;
}

interface StrategySummary {
  cobertura: { inmuebles: number; personas: number | null };
  costos: { subtotal_conocido_cop: number; lineas_pendientes: number; lineas_conocidas: number };
}

export interface Strategy extends StrategySummary {
  id_estrategia: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  categoria: string;
  alcance: string;
  nombre: string;
  tipos: { id_medida: string; nombre: string; descripcion: string; componente: string | null }[];
  candidatas: number;
  elegibles: number;
  requieren_validacion: number;
  restricciones: string[];
  validaciones: string[];
}

export interface StrategyPreview extends StrategySummary {
  medidas: {
    id_intervencion: string;
    nombre: string;
    objetivo: string;
    requiere_validacion: boolean;
    dependencias: string[];
    validaciones: string[];
    restricciones: string[];
  }[];
  bloqueos: string[];
  requiere_confirmacion: boolean;
}
