import {
  ArrowUpRight,
  Building2,
  Check,
  Info,
  Plus,
  ShieldAlert,
  Sparkles,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatCOP } from '@/features/optimization/model';
import type { Strategy } from '@/features/simulation/types';
import type { FichaInmuebleDTO } from '@/types/contracts';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';
import type { EnrichedPlanMeasure, PlannerSelectedDetail } from './types';
import {
  makeStrategyCompositeKey,
  type SelectedStrategyEntry,
} from './usePreventionPlanner';

interface MeasureDetailCardProps {
  detail: PlannerSelectedDetail;
  propertyDetail: FichaInmuebleDTO | null;
  propertyDetailLoading: boolean;
  measuresCatalog: EnrichedPlanMeasure[];
  selectedStrategies: SelectedStrategyEntry[];
  selectedMeasureIds: string[];
  onToggleStrategy: (strategy: Strategy) => void;
  onToggleMeasure: (idIntervencion: string) => void;
  onInspectMeasure: (measure: EnrichedPlanMeasure) => void;
  onClose: () => void;
}

export function MeasureDetailCard({
  detail,
  propertyDetail,
  propertyDetailLoading,
  measuresCatalog,
  selectedStrategies,
  selectedMeasureIds,
  onToggleStrategy,
  onToggleMeasure,
  onInspectMeasure,
  onClose,
}: MeasureDetailCardProps) {
  if (!detail) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Panel contextual de detalle</CardTitle>
          <CardDescription>
            Selecciona una estrategia general, una medida del modo avanzado o un inmueble
            en el mapa para consultar su justificación, restricciones, cobertura y enlace
            a Property Intelligence / BAQ Explain.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (detail.kind === 'strategy') {
    const s = detail.strategy;
    const isSelected = selectedStrategies.some(
      (item) =>
        item.compositeKey === makeStrategyCompositeKey(s.id_zona, s.id_estrategia),
    );
    const allNotes = Array.from(new Set([...s.restricciones, ...s.validaciones]));

    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="petrol">{s.id_zona}</Badge>
                <Badge variant="outline">
                  {AMENAZA_CONTRACT_META[s.tipo_amenaza].shortLabel}
                </Badge>
                <Badge variant="outline">{s.alcance}</Badge>
              </div>
              <CardTitle className="mt-1.5 text-base">{s.nombre}</CardTitle>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar detalle">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <ul className="space-y-1.5">
            {s.tipos.map((t) => (
              <li key={t.id_medida} className="rounded-lg border border-border bg-background p-2.5">
                <p className="font-semibold text-foreground">{t.nombre}</p>
                <p className="mt-0.5 text-muted-foreground">{t.descripcion}</p>
              </li>
            ))}
          </ul>

          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-2.5 tabular-nums">
            <div>
              <span className="text-muted-foreground">Candidatas / elegibles</span>
              <p className="font-semibold text-foreground">
                {s.candidatas} candidatas · {s.elegibles} elegibles
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Costos conocidos</span>
              <p className="font-semibold text-foreground">
                {formatCOP(s.costos.subtotal_conocido_cop)} ({s.costos.lineas_pendientes} pend.)
              </p>
            </div>
          </div>

          {allNotes.length > 0 ? (
            <div className="space-y-1">
              <p className="font-semibold text-foreground">Restricciones y validaciones:</p>
              <ul className="list-inside list-disc space-y-0.5 text-muted-foreground">
                {allNotes.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant={isSelected ? 'primary' : 'outline'}
              size="sm"
              disabled={s.elegibles === 0}
              onClick={() => onToggleStrategy(s)}
              className="gap-1.5"
            >
              {isSelected ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Quitar estrategia
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Añadir estrategia al plan
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (detail.kind === 'measure') {
    const m = detail.measure;
    const isSelected = selectedMeasureIds.includes(m.id_intervencion);

    return (
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="petrol">{m.id_zona}</Badge>
                <Badge variant="outline">
                  {AMENAZA_CONTRACT_META[m.tipo_amenaza].shortLabel}
                </Badge>
                <Badge variant={m.elegible ? 'info' : 'pending'}>
                  {m.estado_candidata.replaceAll('_', ' ')}
                </Badge>
              </div>
              <CardTitle className="mt-1.5 text-base">{m.nombre}</CardTitle>
              <CardDescription className="font-mono text-[11px]">
                {m.id_intervencion} · Plan {m.id_plan} (#{m.planOrden})
              </CardDescription>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar detalle">
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>
        </CardHeader>

        <CardContent className="space-y-3 text-xs">
          <p className="text-foreground">
            <strong className="font-semibold">Por qué se recomienda:</strong>{' '}
            {m.justificacion}
          </p>
          <p className="text-muted-foreground">{m.descripcion}</p>

          <div className="grid grid-cols-2 gap-2 rounded-lg border border-border bg-background p-2.5 tabular-nums">
            <div>
              <span className="text-muted-foreground">Cobertura objetivo</span>
              <p className="font-semibold text-foreground">
                {formatNumber(m.inmuebles_objetivo.length)} inmuebles ·{' '}
                {m.personas_cubiertas !== null
                  ? `${formatNumber(m.personas_cubiertas)} pers.`
                  : 'Personas sin dato'}
              </p>
            </div>
            <div>
              <span className="text-muted-foreground">Costo estimado</span>
              <p className="font-semibold text-foreground">
                {formatCOP(m.costo_estimado_cop)} ({m.estado_costo})
              </p>
            </div>
          </div>

          {m.inmuebles_objetivo.length === 1 ? (
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/inmuebles/${encodeURIComponent(m.inmuebles_objetivo[0])}`}
                className="inline-flex items-center gap-1 font-medium text-primary hover:underline dark:text-petrol-300"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                Consultar {m.inmuebles_objetivo[0]} en Property Intelligence / BAQ Explain
                <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
              </Link>
            </div>
          ) : null}

          {m.incompatible_con.length > 0 ? (
            <p className="flex items-start gap-1.5 text-risk-high-fg">
              <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>
                Incompatibilidades: {m.incompatible_con.join(', ')}
              </span>
            </p>
          ) : null}

          {m.dependencias.length > 0 || m.restricciones.length > 0 || m.informacion_para_ejecucion.length > 0 ? (
            <ul className="list-inside list-disc space-y-0.5 text-muted-foreground">
              {[...new Set([...m.dependencias, ...m.restricciones, ...m.informacion_para_ejecucion])].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : null}

          <div className="flex justify-end pt-1">
            <Button
              type="button"
              variant={isSelected ? 'primary' : 'outline'}
              size="sm"
              disabled={!m.elegible}
              onClick={() => onToggleMeasure(m.id_intervencion)}
              className="gap-1.5"
            >
              {isSelected ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" /> Quitar de mi plan
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" /> Añadir a mi plan
                </>
              )}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Detalle de inmueble seleccionado en el mapa + sus medidas disponibles + enlace a Property Intelligence
  const propertyMeasures = measuresCatalog.filter((m) =>
    m.inmuebles_objetivo.includes(detail.id_inmueble),
  );
  const topEval = propertyDetail?.evaluaciones[0];

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">Inmueble {detail.id_inmueble}</CardTitle>
              {topEval?.nivel ? (
                <RiskLevelBadge
                  level={topEval.nivel}
                  score={topEval.puntaje ?? undefined}
                />
              ) : null}
            </div>
            <CardDescription>
              {propertyDetailLoading
                ? 'Consultando ficha en GET /api/v1/inmuebles/{id}…'
                : propertyDetail
                  ? `${propertyDetail.inmueble.barrio} · ${propertyDetail.inmueble.localidad} · ${propertyDetail.inmueble.id_zona_declarada}`
                  : 'Medidas candidatas asociadas en PLAN-001'}
            </CardDescription>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar detalle">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/inmuebles/${encodeURIComponent(detail.id_inmueble)}`}
            className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:brightness-110"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
            Abrir ficha y BAQ Explain
            <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="space-y-2">
          <p className="font-semibold text-foreground">
            Medidas candidatas disponibles para este inmueble ({propertyMeasures.length})
          </p>
          {propertyMeasures.length === 0 ? (
            <p className="flex items-center gap-1.5 text-muted-foreground">
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              No se encontraron candidatas asociadas en el catálogo actual.
            </p>
          ) : (
            <ul className="max-h-60 space-y-2 overflow-y-auto">
              {propertyMeasures.map((m) => {
                const selected = selectedMeasureIds.includes(m.id_intervencion);
                return (
                  <li
                    key={m.id_intervencion}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background p-2.5"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-foreground">
                        {m.nombre} ({AMENAZA_CONTRACT_META[m.tipo_amenaza].shortLabel})
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        {m.alcance} · {formatCOP(m.costo_estimado_cop)}
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-7 px-2 text-xs"
                        onClick={() => onInspectMeasure(m)}
                      >
                        Detalle
                      </Button>
                      <Button
                        type="button"
                        variant={selected ? 'primary' : 'outline'}
                        size="sm"
                        disabled={!m.elegible}
                        className="h-7 px-2 text-xs"
                        onClick={() => onToggleMeasure(m.id_intervencion)}
                      >
                        {selected ? 'Quitar' : 'Añadir'}
                      </Button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
