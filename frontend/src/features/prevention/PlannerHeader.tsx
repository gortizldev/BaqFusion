import {
  AlertTriangle,
  Building2,
  CalendarClock,
  ClipboardCheck,
  ClipboardList,
  Database,
  Layers,
  MapPin,
  Users,
  Wallet,
} from 'lucide-react';
import { OfficialSessionStatusBar } from '@/components/auth/OfficialSessionGate';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { TooltipHint } from '@/components/ui/TooltipHint';
import { formatCOP } from '@/features/optimization/model';
import { formatNumber } from '@/utils/format';
import type {
  EnrichedPlanMeasure,
  PlannerBootstrapData,
  TerritorialSummaryDTO,
} from './types';

interface PlannerHeaderProps {
  bootstrap: PlannerBootstrapData;
  scopedSummary: TerritorialSummaryDTO | null;
  scopedLoading: boolean;
  filteredMeasures: EnrichedPlanMeasure[];
  zonesCount: number;
  draftCount: number;
  onLogout: () => void;
}

export function PlannerHeader({
  bootstrap,
  scopedSummary,
  scopedLoading,
  filteredMeasures,
  zonesCount,
  draftCount,
  onLogout,
}: PlannerHeaderProps) {
  const uniqueTargetProperties = new Set<string>();
  let pendingValidationCount = 0;
  let knownCostSubtotal = 0;
  let pendingCostLines = 0;
  const costKeySeen = new Set<string>();

  for (const m of filteredMeasures) {
    for (const id of m.inmuebles_objetivo) uniqueTargetProperties.add(id);
    if (m.requiere_validacion) pendingValidationCount += 1;
    if (m.costo_estimado_cop !== null) {
      const dedupKey = `${m.id_zona}:${m.id_medida}:${m.alcance === 'individual' ? m.id_intervencion : 'shared'}`;
      if (!costKeySeen.has(dedupKey)) {
        costKeySeen.add(dedupKey);
        knownCostSubtotal += m.costo_estimado_cop;
      }
    } else {
      pendingCostLines += 1;
    }
  }

  const highCount = scopedSummary?.evaluaciones_por_nivel.alto ?? 0;
  const criticalCount = scopedSummary?.evaluaciones_por_nivel.critico ?? 0;
  const urgentInspections = scopedSummary?.prioridades_inspeccion.urgente ?? null;

  return (
    <div className="space-y-4">
      <section
        aria-labelledby="baq-planner-heading"
        className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
                <ClipboardList className="h-3.5 w-3.5" aria-hidden="true" />
                BAQ Planner · Planificación Preventiva
              </span>
              <Badge variant="petrol">
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                Corte: {bootstrap.meta.fecha_corte}
              </Badge>
              <Badge variant="outline">
                {bootstrap.meta.datos_sinteticos ? 'Datos sintéticos' : 'Operativo'}
              </Badge>
              <Badge variant="info">
                <Database className="h-3 w-3" aria-hidden="true" />
                FastAPI · Snapshot {bootstrap.catalog.snapshot.slice(0, 12)}…
              </Badge>
            </div>

            <h1
              id="baq-planner-heading"
              className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Centro de planificación preventiva territorial
            </h1>

            <p className="text-sm leading-relaxed text-muted-foreground">
              Decide qué estrategias generales y medidas candidatas considerar por zona y
              amenaza, revisa costos referenciales y supuestos técnicos, y arma un borrador
              para evaluarlo hipotéticamente en BAQ Twin o priorizar inversión en BAQ
              Optimizer.{' '}
              <strong className="font-medium text-foreground">
                Las candidatas mostradas no son intervenciones aprobadas ni ejecutadas.
              </strong>
            </p>
          </div>

          <OfficialSessionStatusBar onLogout={onLogout} />
        </div>
      </section>

      {/* Indicadores reales obtenidos desde FastAPI */}
      <section aria-labelledby="planner-kpi-heading" className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="planner-kpi-heading" className="text-sm font-semibold text-foreground">
            Indicadores del alcance territorial (FastAPI en vivo)
          </h2>
          <span className="text-xs text-muted-foreground">
            {scopedLoading
              ? 'Actualizando indicadores desde FastAPI…'
              : scopedSummary
                ? `${formatNumber(scopedSummary.inmuebles_unicos)} inmuebles únicos vs ${formatNumber(scopedSummary.evaluaciones)} evaluaciones inmueble–amenaza (${highCount} altas · ${criticalCount} críticas · ${scopedSummary.evaluaciones_no_evaluables} no evaluables)`
                : 'Indicadores sincronizados con el catálogo'}
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Card className="border-l-4 border-l-primary">
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                <span>Zonas atendidas · Candidatas</span>
                <MapPin className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(zonesCount)}{' '}
                <span className="text-sm font-medium text-muted-foreground">
                  zonas · {formatNumber(filteredMeasures.length)} cand.
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                De {formatNumber(bootstrap.measuresCatalog.length)} candidatas totales en{' '}
                {bootstrap.plans.length} planes PLAN-001
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                <span>Inmuebles únicos · Personas</span>
                <TooltipHint
                  label="Cobertura potencial del alcance"
                  content="Conteo de inmuebles únicos objetivo de las candidatas visibles (distinto de evaluaciones multiamenaza). Personas mostradas sin sumar grupos solapables."
                />
              </div>
              <div className="flex items-baseline gap-2 tabular-nums">
                <Building2 className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                <span className="text-2xl font-bold text-foreground">
                  {formatNumber(uniqueTargetProperties.size)}
                </span>
                <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                  <Users className="h-3 w-3" aria-hidden="true" />
                  {scopedSummary
                    ? scopedSummary.personas !== null
                      ? `${formatNumber(scopedSummary.personas)} pers.`
                      : `${formatNumber(scopedSummary.personas_conocidas)} pers. conoc.`
                    : 'Sin dato'}
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                {scopedSummary && scopedSummary.inmuebles_poblacion_desconocida > 0
                  ? `${scopedSummary.inmuebles_poblacion_desconocida} inmuebles con población desconocida`
                  : 'Cobertura potencial sujeta a previsualización'}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                <span>Inspecciones · Validaciones</span>
                <ClipboardCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {urgentInspections !== null ? formatNumber(urgentInspections) : '—'}{' '}
                <span className="text-sm font-medium text-muted-foreground">
                  urg. · {formatNumber(pendingValidationCount)} por validar
                </span>
              </p>
              <p className="text-[11px] text-muted-foreground">
                Borrador actual: {formatNumber(draftCount)} elem. seleccionados
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1 text-xs font-medium text-muted-foreground">
                <span>Costos referenciales</span>
                <Wallet className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-lg font-bold text-foreground sm:text-xl">
                {knownCostSubtotal > 0 ? formatCOP(knownCostSubtotal) : 'Sin montos conocidos'}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
                <AlertTriangle className="h-3 w-3 text-risk-moderate-fg" aria-hidden="true" />
                {formatNumber(pendingCostLines)} candidatas con costo pendiente (no es 0)
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Recordatorio breve cuando no hay filtro: inmuebles vs evaluaciones */}
        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Layers className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Snapshot completo: {formatNumber(bootstrap.summary?.inmuebles_unicos ?? 0)}{' '}
            inmuebles únicos y {formatNumber(bootstrap.summary?.evaluaciones ?? 0)}{' '}
            evaluaciones inmueble–amenaza. Los costos de estrategias se resumen al
            previsualizar en servidor para evitar sumar alternativas excluyentes.
          </span>
        </p>
      </section>
    </div>
  );
}
