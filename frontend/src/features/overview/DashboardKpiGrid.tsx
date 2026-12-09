import {
  AlertTriangle,
  Building2,
  CircleDashed,
  ClipboardCheck,
  Info,
  Layers,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { TooltipHint } from '@/components/ui/TooltipHint';
import { formatOptionalCount } from '@/services/dashboardService';
import type { DashboardKpis } from '@/types/dashboard';
import type { UserRole } from '@/types/domain';
import { DISPLAY_RISK_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';

interface DashboardKpiGridProps {
  kpis: DashboardKpis;
  role: UserRole;
  scopeNote: string | null;
}

export function DashboardKpiGrid({ kpis, role, scopeNote }: DashboardKpiGridProps) {
  const highMeta = DISPLAY_RISK_META.alto;
  const criticalMeta = DISPLAY_RISK_META.critico;
  const nonEvalMeta = DISPLAY_RISK_META.no_evaluable;
  const HighIcon = highMeta.icon;
  const CriticalIcon = criticalMeta.icon;

  return (
    <section aria-labelledby="kpi-heading" className="space-y-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3
            id="kpi-heading"
            className="text-lg font-semibold tracking-tight text-foreground"
          >
            Indicadores clave del territorio
          </h3>
          <p className="text-xs text-muted-foreground">
            Separa explícitamente el universo de inmuebles únicos frente a los pares
            inmueble–amenaza evaluados y la prioridad de inspección.
          </p>
        </div>
        <Badge variant="outline" className="w-fit text-[11px]">
          Sin tasas ni tendencias inventadas
        </Badge>
      </div>

      {scopeNote ? (
        <div
          role="note"
          className="flex items-start gap-2 rounded-lg border border-petrol-200 bg-accent/50 px-3.5 py-2.5 text-xs text-foreground dark:border-petrol-800"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <span>{scopeNote}</span>
        </div>
      ) : null}

      {/* Bloque A: Universo territorial (DATA-002) */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className="border-l-4 border-l-primary">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Building2 className="h-4 w-4 text-primary dark:text-petrol-300" aria-hidden="true" />
                <span>Inmuebles únicos</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="petrol">DATA-002</Badge>
                <TooltipHint
                  label="Inmuebles únicos"
                  content="Cantidad de predios o edificaciones únicas después de depurar 5 registros duplicados en DATA-002. Es distinto al total de 929 evaluaciones inmueble–amenaza."
                />
              </div>
            </div>
            <p className="tabular-nums text-3xl font-bold tracking-tight text-foreground">
              {formatOptionalCount(kpis.inmueblesUnicos)}
            </p>
            <p className="text-xs text-muted-foreground">
              {kpis.hogaresRegistrados !== null
                ? `${formatOptionalCount(kpis.hogaresRegistrados)} hogares agregados · `
                : null}
              Distinto de {formatOptionalCount(kpis.evaluacionesTotales)} evaluaciones
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-primary">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Users className="h-4 w-4 text-primary dark:text-petrol-300" aria-hidden="true" />
                <span>Personas registradas</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="petrol">DATA-002</Badge>
                <TooltipHint
                  label="Personas registradas"
                  content={kpis.poblacionNota}
                />
              </div>
            </div>
            <p className="tabular-nums text-3xl font-bold tracking-tight text-foreground">
              {formatOptionalCount(kpis.personasRegistradas)}
            </p>
            <p className="text-xs text-muted-foreground">
              Subgrupos solapables agregados por zona (sin datos personales)
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-primary">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <MapPin className="h-4 w-4 text-primary dark:text-petrol-300" aria-hidden="true" />
                <span>Zonas de amenaza</span>
              </div>
              <div className="flex items-center gap-1">
                <Badge variant="petrol">PLAN-001</Badge>
                <TooltipHint
                  label="Zonas de amenaza"
                  content="14 zonas oficiales del lote: 7 de inundación (ZI), 5 de deslizamiento (ZD) y 2 de incendio forestal (ZF), con 35 polígonos de amenaza."
                />
              </div>
            </div>
            <p className="tabular-nums text-3xl font-bold tracking-tight text-foreground">
              {formatOptionalCount(kpis.zonasAmenaza)}
            </p>
            <p className="text-xs text-muted-foreground">
              7 inundación · 5 deslizamiento · 2 incendio vegetal
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Bloque B: Evaluaciones de riesgo e inspección (RISK-001) */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <Layers className="h-4 w-4 text-primary dark:text-petrol-300" aria-hidden="true" />
                <span>Evaluaciones inmueble–amenaza</span>
              </div>
              <TooltipHint
                label="Evaluaciones inmueble–amenaza"
                content="Cada inmueble recibe evaluación en su amenaza declarada y también en otra amenaza si su coordenada intersecta polígonos secundarios (19 pares secundarios en el lote global)."
              />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatOptionalCount(kpis.evaluacionesTotales)}
              </p>
              <span className="tabular-nums text-xs font-medium text-muted-foreground">
                {formatOptionalCount(kpis.evaluacionesCalculadas)} calculadas
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Incluye {formatOptionalCount(kpis.paresSecundarios)} pares secundarios
              multiamenaza
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-risk-high-solid">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <AlertTriangle className="h-4 w-4 text-risk-high-fg" aria-hidden="true" />
                <span>Evaluaciones altas y críticas</span>
              </div>
              <TooltipHint
                label="Evaluaciones altas y críticas"
                content="En el snapshot validado RISK-001 v1.0.0 el puntaje máximo observado es 68,64/100; por ello existen 28 evaluaciones en nivel alto y exactamente 0 en nivel crítico."
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 tabular-nums text-xs font-semibold',
                  highMeta.badgeClasses,
                )}
              >
                <HighIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {formatOptionalCount(kpis.evaluacionesAltas)} altas
              </span>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 tabular-nums text-xs font-semibold',
                  criticalMeta.badgeClasses,
                )}
              >
                <CriticalIcon className="h-3.5 w-3.5" aria-hidden="true" />
                {formatOptionalCount(kpis.evaluacionesCriticas)} críticas
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Puntaje máximo observado: 68,64/100 (umbral crítico ≥ 75)
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-risk-none-solid">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                <CircleDashed className="h-4 w-4 text-risk-none-fg" aria-hidden="true" />
                <span>Evaluaciones no evaluables</span>
              </div>
              <TooltipHint
                label="Evaluaciones no evaluables"
                content="Pares inmueble–amenaza excluidos del puntaje por ausencia de variables estructurales obligatorias (estado estructural o material predominante)."
              />
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <p className="tabular-nums text-2xl font-bold text-foreground">
                {formatOptionalCount(kpis.evaluacionesNoEvaluables)}
              </p>
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                  nonEvalMeta.badgeClasses,
                )}
              >
                Sin puntaje
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Requieren levantamiento físico antes de asignar puntaje
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-primary">
          <CardContent className="flex flex-col justify-between gap-2.5 py-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {role === 'publico' ? (
                  <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                ) : (
                  <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                )}
                <span>Inspecciones urgentes</span>
              </div>
              <TooltipHint
                label="Inspecciones urgentes"
                content="Prioridad operativa independiente del nivel de riesgo: responde a construcciones recientes sin inspección, vencimiento o discrepancia espacial."
              />
            </div>
            <p
              className={cn(
                'tabular-nums font-bold',
                kpis.inspeccionesUrgentes === null
                  ? 'text-lg font-semibold text-muted-foreground'
                  : 'text-2xl text-foreground',
              )}
            >
              {role === 'publico'
                ? 'Uso funcionario'
                : formatOptionalCount(kpis.inspeccionesUrgentes)}
            </p>
            <p className="text-xs text-muted-foreground">
              {role === 'publico'
                ? 'Detalle operativo reservado para funcionarios autorizados'
                : 'Criterio independiente del puntaje de riesgo'}
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
