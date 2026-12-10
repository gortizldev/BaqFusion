import {
  AlertTriangle,
  Building2,
  CalendarClock,
  CircleDashed,
  ClipboardCheck,
  Database,
  Layers,
  ShieldAlert,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { TooltipHint } from '@/components/ui/TooltipHint';
import type { PropertyScopeKpis } from '@/types/properties';
import type { UiPreviewState } from '@/types/domain';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

const UI_STATE_OPTIONS: Array<{ id: UiPreviewState; label: string }> = [
  { id: 'ready', label: 'Vista activa' },
  { id: 'loading', label: 'Cargando' },
  { id: 'error', label: 'Error' },
  { id: 'empty', label: 'Sin datos' },
];

interface PropertyIntelligenceHeaderProps {
  connectionStatus: 'connected' | 'contract_fixture' | 'degraded';
  connectionLabel: string;
  isSynthetic: boolean;
  fechaCorte: string;
  versionModelo: string;
  kpis: PropertyScopeKpis;
  requiredArtifacts: string[];
  uiPreviewState: UiPreviewState;
  onUiPreviewStateChange: (next: UiPreviewState) => void;
}

export function PropertyIntelligenceHeader({
  connectionStatus,
  connectionLabel,
  isSynthetic,
  fechaCorte,
  versionModelo,
  kpis,
  requiredArtifacts,
  uiPreviewState,
  onUiPreviewStateChange,
}: PropertyIntelligenceHeaderProps) {
  return (
    <div className="space-y-4">
      <section
        aria-labelledby="property-intelligence-heading"
        className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Property Intelligence · BAQ Explain
              </span>
              <Badge variant="petrol">
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                Corte: {fechaCorte}
              </Badge>
              {isSynthetic ? (
                <Badge variant="outline">Datos sintéticos · uso funcionario</Badge>
              ) : null}
              <Badge variant={connectionStatus === 'connected' ? 'info' : 'pending'}>
                {connectionStatus === 'connected' ? (
                  <Wifi className="h-3 w-3" aria-hidden="true" />
                ) : (
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                )}
                {connectionLabel}
              </Badge>
            </div>

            <h2
              id="property-intelligence-heading"
              className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
            >
              Consulta de inmuebles y explicación de riesgo
            </h2>

            <p className="text-sm leading-relaxed text-muted-foreground">
              Explora el ranking explicable por par inmueble–amenaza (RISK-001 v
              {versionModelo}), revisa las características físicas y territoriales de cada
              inmueble y comprende el modelo multiplicativo{' '}
              <code className="font-mono text-foreground">R = 100 × A × V × E</code> con
              factores verificables.
            </p>
          </div>

          <div
            role="group"
            aria-label="Simulación de estados de Property Intelligence"
            className="inline-flex w-fit max-w-full flex-wrap items-center gap-1 rounded-lg border border-border bg-background p-1 sm:flex-nowrap"
          >
            <span className="whitespace-nowrap px-2 text-[11px] font-medium text-muted-foreground">
              Estado UI:
            </span>
            {UI_STATE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={uiPreviewState === option.id}
                onClick={() => onUiPreviewStateChange(option.id)}
                className={cn(
                  'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  uiPreviewState === option.id
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        {/* Procedencia explícita */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <Database className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Artefactos requeridos para lote completo (910 inm. / 929 eval.):
          </span>
          <span>
            {requiredArtifacts[0]} · {requiredArtifacts[3]} · {requiredArtifacts[5]}
          </span>
        </div>
      </section>

      {/* Indicadores superiores del alcance filtrado */}
      <section aria-labelledby="properties-kpi-heading" className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3
            id="properties-kpi-heading"
            className="text-sm font-semibold text-foreground"
          >
            Indicadores del alcance filtrado (sin mezclar denominadores globales)
          </h3>
          <span className="text-xs text-muted-foreground">
            Granularidad de tabla: evaluación inmueble–amenaza
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <Card className="border-l-4 border-l-primary">
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Total de inmuebles
                </span>
                <TooltipHint
                  label="Total de inmuebles en el alcance"
                  content="Inmuebles únicos presentes en los resultados filtrados; distinto del conteo de evaluaciones cuando un predio participa en más de una amenaza."
                />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.inmueblesUnicos)}
              </p>
              <p className="text-[11px] text-muted-foreground">Predios únicos</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Evaluaciones disponibles
                </span>
                <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.evaluacionesDisponibles)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                de {formatNumber(kpis.evaluacionesTotales)} pares en alcance
              </p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-risk-high-solid">
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Riesgo alto
                </span>
                <AlertTriangle className="h-3.5 w-3.5 text-risk-high-fg" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.evaluacionesAltas)}
              </p>
              <p className="text-[11px] text-muted-foreground">Evaluaciones 50–74</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-risk-critical-solid">
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Evaluaciones críticas
                </span>
                <ShieldAlert
                  className="h-3.5 w-3.5 text-risk-critical-fg"
                  aria-hidden="true"
                />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.evaluacionesCriticas)}
              </p>
              <p className="text-[11px] text-muted-foreground">Escala 75–100</p>
            </CardContent>
          </Card>

          <Card className="border-l-4 border-l-risk-none-solid">
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  No evaluables / pend.
                </span>
                <CircleDashed
                  className="h-3.5 w-3.5 text-risk-none-fg"
                  aria-hidden="true"
                />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.evaluacionesNoEvaluables)}
              </p>
              <p className="text-[11px] text-muted-foreground">Sin puntaje asignado</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="space-y-1 py-3.5">
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Inspecciones urgentes
                </span>
                <ClipboardCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              </div>
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatNumber(kpis.inspeccionesUrgentes)}
              </p>
              <p className="text-[11px] text-muted-foreground">
                Independiente del riesgo
              </p>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
