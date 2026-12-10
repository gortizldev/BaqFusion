import type { AmenazaCodigo, MetaContratoDTO } from '@/types/contracts';
import type { Measure, RiskChange, Sensitivity } from '@/features/simulation/types';

export const MAX_BUDGET = 1_000_000_000_000;
export const QUICK_BUDGETS = [100, 250, 500, 1000].map((millions) => millions * 1_000_000);
export const objectives = {
  maximizar_inmuebles_bajan_nivel: {
    label: 'Inmuebles que bajan de nivel',
    description: 'Maximiza los cambios aislados favorables del peor nivel por inmueble. El resultado conjunto indica cuántos inmuebles bajan de nivel y no garantiza maximizar la población beneficiada.',
  },
  maximizar_personas_bajan_nivel: {
    label: 'Personas que bajan de nivel',
    description: 'Pondera esos cambios por la población conocida. El resultado conjunto cuenta personas en inmuebles que bajan de nivel y excluye los traslados. Puede favorecer la cobertura poblacional frente al número de inmuebles.',
  },
} as const;

export type Objective = keyof typeof objectives;
export interface OptimizeRequest {
  id_plan: string;
  presupuesto_cop: number;
  objetivo: Objective;
  version_configuracion: '1.0.0';
}
export interface Page<T> {
  items: T[];
  meta: MetaContratoDTO;
  paginacion: { pagina: number; limite: number; total: number };
}
export interface PlanMeasure {
  id_intervencion: string;
  tipo: string;
  descripcion: string;
  justificacion: string;
  personas_cubiertas: number | null;
  costo_estimado_cop: number | null;
}
export interface Plan {
  id_plan: string;
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
  intervenciones: PlanMeasure[];
}
export interface TerritorialIndicator {
  id_zona: string;
  tipo_amenaza: AmenazaCodigo;
}
export interface Coverage {
  inmuebles: number;
  personas: number | null;
  personas_conocidas: number;
  inmuebles_con_poblacion_desconocida: number;
}
export interface SelectedMeasure extends Measure {
  clave_costo: string;
  objetivo: string;
  dependencias: string[];
  restricciones: string[];
  revision_profesional: boolean;
}
export interface InvestmentChange extends RiskChange {
  id_zona: string;
  reduccion_absoluta: number | null;
  intervenciones: string[];
}
export interface Algorithm {
  solucion: { status: string };
  indicadores: {
    presupuesto_cop: number;
    utilizado_cop: number;
    restante_cop: number;
    seleccionadas: number;
    lineas_fisicas_seleccionadas: number;
    costos_pendientes_catalogo: number;
    cobertura_seleccionada: Coverage;
    objetivo_lineal: number;
    reduccion_media_reevaluada: number | null;
    reduccion_media_aproximada: number | null;
    segundos_solver: number | null;
    segundos_reevaluacion: number | null;
    brecha_milp: number | null;
    restricciones_satisfechas: boolean | null;
    motivos_exclusion: Record<string, number>;
    evaluacion: {
      inmuebles_bajan: number;
      personas_bajan: number | null;
      reduccion_criticas: { absoluta: number; relativa_pct: number | null };
      matriz_pares: Record<string, Record<string, number>>;
    };
  };
}
export interface OptimizeResult {
  solicitud: OptimizeRequest;
  ids_intervencion: string[];
  costo_total_cop: number;
  valor_objetivo: number;
  supuestos: string[];
  meta: MetaContratoDTO;
  detalle_solver: {
    milp: Algorithm & {
      cartera: SelectedMeasure[];
      cambios: InvestmentChange[];
      evaluaciones_mejoran: number;
    };
    voraz: Algorithm;
    sensibilidad: Sensitivity;
    restricciones: string[];
    limite_solver_segundos: number;
  };
}

const number = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 5 });
const currency = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
export const formatCOP = (value: number | null) => value == null ? 'Costo pendiente' : currency.format(value);
export const formatNumber = (value: number | null) => value == null ? 'Sin información' : number.format(value);

export function parseBudget(text: string) {
  const input = text.trim();
  if (!/^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(input)) return null;
  const amount = Number(input.replaceAll('.', ''));
  return amount <= MAX_BUDGET ? amount : null;
}

export const solverLabels: Record<string, string> = {
  optima_lineal: 'Óptima para el modelo lineal',
  factible: 'Factible, sin optimalidad demostrada',
  sin_candidatas_factibles: 'Sin candidatas factibles',
  limite_con_incumbente: 'Límite de tiempo con solución factible',
  limite_sin_incumbente: 'Límite de tiempo sin solución',
  inviable: 'Problema infactible',
  no_acotada: 'Problema no acotado',
  error_solver: 'Error del solucionador',
  solucion_invalida: 'El solucionador devolvió una solución inválida',
  objetivo_no_disponible: 'El resultado del objetivo no está disponible',
};
export const solverLabel = (status: string) => solverLabels[status] ?? 'Estado del solucionador sin clasificar';

export function groupByCost(measures: SelectedMeasure[]) {
  const groups = new Map<string, SelectedMeasure[]>();
  for (const measure of measures) {
    const group = groups.get(measure.clave_costo) ?? [];
    group.push(measure);
    groups.set(measure.clave_costo, group);
  }
  return groups;
}

export function isStale(current: OptimizeRequest | null, completed: OptimizeRequest) {
  return !current || current.id_plan !== completed.id_plan ||
    current.objetivo !== completed.objetivo || current.presupuesto_cop !== completed.presupuesto_cop;
}
