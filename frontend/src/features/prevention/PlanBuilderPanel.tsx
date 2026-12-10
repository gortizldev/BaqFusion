import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  FlaskConical,
  Info,
  RotateCcw,
  Trash2,
  Wallet,
} from 'lucide-react';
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
import { profileNames } from '@/features/simulation/configuration';
import { profiles, type Profile, type Strategy } from '@/features/simulation/types';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';
import type {
  DraftMeasureStatus,
  EnrichedPlanMeasure,
  ExtendedStrategyPreview,
} from './types';
import type { SelectedStrategyEntry } from './usePreventionPlanner';

interface PlanBuilderPanelProps {
  selectedStrategies: SelectedStrategyEntry[];
  selectedMeasures: EnrichedPlanMeasure[];
  draftConflictsMap: Map<string, string[]>;
  perfil: Profile;
  acceptConditions: boolean;
  previewResult: ExtendedStrategyPreview | null;
  previewLoading: boolean;
  previewError: string;
  previewStale: boolean;
  canSendToTwin: boolean;
  onChangePerfil: (profile: Profile) => void;
  onChangeAcceptConditions: (accepted: boolean) => void;
  onToggleStrategy: (strategy: Strategy) => void;
  onToggleMeasure: (idIntervencion: string) => void;
  onPreview: () => void;
  onReset: () => void;
  onSendToTwin: () => void;
  onSendToOptimizer: () => void;
}

const DRAFT_STATUS_META: Record<
  DraftMeasureStatus,
  { label: string; variant: 'petrol' | 'outline' | 'pending' }
> = {
  seleccionada_evaluacion: {
    label: 'Seleccionada para evaluación',
    variant: 'petrol',
  },
  pendiente_validacion: {
    label: 'Pendiente de validación',
    variant: 'pending',
  },
  incompatible: {
    label: 'Incompatible',
    variant: 'outline',
  },
};

export function PlanBuilderPanel({
  selectedStrategies,
  selectedMeasures,
  draftConflictsMap,
  perfil,
  acceptConditions,
  previewResult,
  previewLoading,
  previewError,
  previewStale,
  canSendToTwin,
  onChangePerfil,
  onChangeAcceptConditions,
  onToggleStrategy,
  onToggleMeasure,
  onPreview,
  onReset,
  onSendToTwin,
  onSendToOptimizer,
}: PlanBuilderPanelProps) {
  const isEmpty = selectedStrategies.length === 0 && selectedMeasures.length === 0;
  const exceedsMeasureCap = selectedMeasures.length > 32;

  // Agrupación visual por zona y amenaza
  const groupedItems = new Map<
    string,
    {
      zone: string;
      amenaza: keyof typeof AMENAZA_CONTRACT_META;
      strategies: SelectedStrategyEntry[];
      measures: EnrichedPlanMeasure[];
    }
  >();

  for (const s of selectedStrategies) {
    const key = `${s.strategy.id_zona}::${s.strategy.tipo_amenaza}`;
    if (!groupedItems.has(key)) {
      groupedItems.set(key, {
        zone: s.strategy.id_zona,
        amenaza: s.strategy.tipo_amenaza,
        strategies: [],
        measures: [],
      });
    }
    groupedItems.get(key)!.strategies.push(s);
  }

  for (const m of selectedMeasures) {
    const key = `${m.id_zona}::${m.tipo_amenaza}`;
    if (!groupedItems.has(key)) {
      groupedItems.set(key, {
        zone: m.id_zona,
        amenaza: m.tipo_amenaza,
        strategies: [],
        measures: [],
      });
    }
    groupedItems.get(key)!.measures.push(m);
  }

  const totalResolvedInPreview = previewResult?.medidas.length ?? 0;

  return (
    <Card className="border-petrol-200 dark:border-petrol-800">
      <CardHeader className="border-b border-border/80 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">Mi plan preventivo</CardTitle>
              <Badge variant="outline">Borrador en memoria</Badge>
            </div>
            <CardDescription>
              Construye tu selección con estrategias generales y medidas individuales (límite
              contractual: 32 medidas únicas). Ninguna candidata se considera aprobada ni
              ejecutada.
            </CardDescription>
          </div>

          {!isEmpty ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onReset}
              className="h-7 gap-1 px-2 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer plan
            </Button>
          ) : null}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4 text-xs">
        {isEmpty ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-muted-foreground">
            Todavía no hay estrategias ni medidas en <strong>Mi plan preventivo</strong>.
            Añade estrategias generales o medidas del modo avanzado para previsualizar el
            plan con FastAPI y enviarlo a BAQ Twin.
          </p>
        ) : (
          <div className="space-y-3">
            {Array.from(groupedItems.entries()).map(([groupKey, group]) => (
              <div
                key={groupKey}
                className="space-y-2 rounded-lg border border-border bg-background p-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-1.5">
                  <span className="font-semibold text-foreground">
                    {group.zone} · {AMENAZA_CONTRACT_META[group.amenaza].shortLabel}
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    {group.strategies.length} est. · {group.measures.length} med.
                  </span>
                </div>

                {group.strategies.map((entry) => (
                  <div
                    key={entry.compositeKey}
                    className="flex items-start justify-between gap-2 rounded-md border border-border/70 bg-card p-2"
                  >
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="petrol">Estrategia</Badge>
                        <span className="font-semibold text-foreground">
                          {entry.strategy.nombre}
                        </span>
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        El servidor propondrá 1 medida elegible priorizada al previsualizar.
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onToggleStrategy(entry.strategy)}
                      aria-label={`Quitar estrategia ${entry.strategy.nombre}`}
                      className="h-7 px-2 text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                ))}

                {group.measures.map((m) => {
                  const conflicts = draftConflictsMap.get(m.id_intervencion) ?? [];
                  const statusKey: DraftMeasureStatus =
                    conflicts.length > 0
                      ? 'incompatible'
                      : m.requiere_validacion
                        ? 'pendiente_validacion'
                        : 'seleccionada_evaluacion';
                  const statusMeta = DRAFT_STATUS_META[statusKey];

                  return (
                    <div
                      key={m.id_intervencion}
                      className="flex items-start justify-between gap-2 rounded-md border border-border/70 bg-card p-2"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-foreground">
                            {m.nombre}
                          </span>
                          <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                        </div>
                        <p className="font-mono text-[10px] text-muted-foreground">
                          {m.id_intervencion} · {formatCOP(m.costo_estimado_cop)} ·{' '}
                          {m.inmuebles_objetivo.length} inm.
                        </p>
                        {conflicts.length > 0 ? (
                          <p className="flex items-center gap-1 text-[11px] font-semibold text-risk-high-fg">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Conflicto en borrador con: {conflicts.join(', ')}
                          </p>
                        ) : null}
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onToggleMeasure(m.id_intervencion)}
                        aria-label={`Quitar medida ${m.id_intervencion}`}
                        className="h-7 px-2 text-muted-foreground hover:text-destructive"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {exceedsMeasureCap ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-risk-high-border bg-risk-high-bg/40 px-3 py-2 text-xs text-foreground"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-risk-high-fg" aria-hidden="true" />
            <span>
              Tu selección manual incluye <strong>{selectedMeasures.length}</strong>{' '}
              medidas individuales y supera el límite contractual de 32 medidas únicas por
              solicitud. Quita al menos {selectedMeasures.length - 32} antes de previsualizar
              (no truncamos selecciones en silencio).
            </span>
          </div>
        ) : null}

        {/* Selector de perfil para la previsualización */}
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="planner-preview-profile"
              className="block text-xs font-medium text-foreground"
            >
              Perfil de supuestos para previsualización
            </label>
            <select
              id="planner-preview-profile"
              value={perfil}
              onChange={(e) => onChangePerfil(e.target.value as Profile)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground"
            >
              {profiles.map((p) => (
                <option key={p} value={p}>
                  {profileNames[p]}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <Button
              type="button"
              variant="primary"
              disabled={isEmpty || previewLoading || exceedsMeasureCap}
              onClick={onPreview}
              className="h-9 w-full"
            >
              {previewLoading
                ? 'Resolviendo con FastAPI…'
                : 'Previsualizar plan (FastAPI)'}
            </Button>
          </div>
        </div>

        {previewError ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2 text-xs text-foreground"
          >
            {previewError}
          </div>
        ) : null}

        {previewStale && previewResult ? (
          <p
            role="status"
            className="rounded-md border border-risk-moderate-border bg-risk-moderate-bg/35 px-3 py-2 text-[11px] font-medium text-foreground"
          >
            El borrador cambió después de la última previsualización. Ejecuta{' '}
            <strong>Previsualizar plan (FastAPI)</strong> para actualizar medidas resueltas,
            costos y conflictos.
          </p>
        ) : null}

        {/* Respuesta real de POST /api/v1/simular/previsualizar */}
        {previewResult ? (
          <div
            role="region"
            aria-label="Resultado real de previsualización del plan"
            className="space-y-3 rounded-xl border border-border bg-background p-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-foreground">
                <CheckCircle2 className="h-4 w-4 text-primary" aria-hidden="true" />
                <span>
                  Previsualización resuelta ({totalResolvedInPreview} /{' '}
                  {previewResult.limite_medidas} medidas únicas)
                </span>
              </div>
              <Badge variant="petrol">Deduplicación en servidor</Badge>
            </div>

            <div className="grid gap-2 sm:grid-cols-2 tabular-nums">
              <div className="rounded-lg border border-border bg-card p-2.5">
                <span className="text-muted-foreground">Cobertura deduplicada</span>
                <p className="font-semibold text-foreground">
                  {formatNumber(previewResult.cobertura.inmuebles)} inmuebles únicos ·{' '}
                  {previewResult.cobertura.personas !== null
                    ? `${formatNumber(previewResult.cobertura.personas)} personas`
                    : `${formatNumber(previewResult.cobertura.personas_conocidas ?? 0)} personas conoc.`}
                </p>
                {(previewResult.cobertura.inmuebles_con_poblacion_desconocida ?? 0) > 0 ? (
                  <p className="text-[11px] text-muted-foreground">
                    {previewResult.cobertura.inmuebles_con_poblacion_desconocida} inm. con
                    población desconocida
                  </p>
                ) : null}
              </div>

              <div className="rounded-lg border border-border bg-card p-2.5">
                <span className="text-muted-foreground">Costos resueltos</span>
                <p className="font-semibold text-foreground">
                  {formatCOP(previewResult.costos.subtotal_conocido_cop)} conocidos
                </p>
                <p className="text-[11px] text-muted-foreground">
                  {previewResult.costos.lineas_conocidas} líneas conocidas ·{' '}
                  {previewResult.costos.lineas_pendientes} líneas pendientes · total:{' '}
                  {previewResult.costos.costo_total_cop !== null &&
                  previewResult.costos.costo_total_cop !== undefined
                    ? formatCOP(previewResult.costos.costo_total_cop)
                    : 'Parcial / condicionado'}
                </p>
              </div>
            </div>

            <ul className="space-y-1.5">
              {previewResult.medidas.map((m) => (
                <li
                  key={m.id_intervencion}
                  className="rounded-lg border border-border/80 bg-card p-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-foreground">
                      {m.nombre}{' '}
                      <code className="font-mono text-[10px] text-muted-foreground">
                        ({m.id_intervencion})
                      </code>
                    </span>
                    <span className="tabular-nums font-medium text-foreground">
                      {formatCOP(m.costo_cop ?? null)}
                    </span>
                  </div>
                  <p className="text-[11px] text-muted-foreground">{m.objetivo}</p>
                  {m.requiere_validacion ? (
                    <p className="mt-1 text-[11px] font-medium text-risk-moderate-fg">
                      Supuesto condicionado: requiere validación humana previa antes de
                      ejecutar.
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>

            {previewResult.bloqueos.length > 0 ? (
              <ul
                role="alert"
                className="space-y-1 rounded-lg border border-risk-high-border bg-risk-high-bg/35 p-2.5 text-xs text-foreground"
              >
                {previewResult.bloqueos.map((issue) => (
                  <li key={issue} className="flex items-start gap-1.5">
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-risk-high-fg" aria-hidden="true" />
                    <span>{issue}</span>
                  </li>
                ))}
              </ul>
            ) : null}

            {previewResult.requiere_confirmacion ? (
              <label className="flex items-start gap-2 rounded-lg border border-border bg-card p-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={acceptConditions}
                  onChange={(e) => onChangeAcceptConditions(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-primary"
                />
                <span>
                  Confirmo que revisé las dependencias, validaciones técnicas y supuestos
                  condicionados declarados por el servidor para evaluar este borrador.
                </span>
              </label>
            ) : null}
          </div>
        ) : null}

        {/* Transferencia hacia BAQ Twin y BAQ Optimizer */}
        <div className="flex flex-col gap-2 border-t border-border pt-3 sm:flex-row">
          <Button
            type="button"
            variant="primary"
            disabled={isEmpty || exceedsMeasureCap || !canSendToTwin}
            onClick={onSendToTwin}
            className="flex-1 gap-1.5"
          >
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Evaluar en BAQ Twin
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>

          <Button
            type="button"
            variant="outline"
            onClick={onSendToOptimizer}
            className="flex-1 gap-1.5"
          >
            <Wallet className="h-4 w-4" aria-hidden="true" />
            Optimizar presupuesto
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
        </div>

        <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Al pulsar <strong>Evaluar en BAQ Twin</strong>, se transfiere el borrador en
            memoria con la sesión operativa compartida; BAQ Twin requerirá confirmación
            antes de ejecutar la simulación.
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
