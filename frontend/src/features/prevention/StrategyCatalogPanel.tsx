import { Check, Info, Layers, Plus } from 'lucide-react';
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
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import {
  makeStrategyCompositeKey,
  type SelectedStrategyEntry,
} from './usePreventionPlanner';

const COMPONENT_LABELS: Record<string, string> = {
  amenaza: 'Amenaza',
  vulnerabilidad_fisica: 'Vulnerabilidad física',
  vulnerabilidad_social: 'Vulnerabilidad social',
  exposicion: 'Exposición',
};

interface StrategyCatalogPanelProps {
  strategies: Strategy[];
  selectedStrategies: SelectedStrategyEntry[];
  activeZoneFilter: string;
  onToggleStrategy: (strategy: Strategy) => void;
  onInspectStrategy: (strategy: Strategy) => void;
}

export function StrategyCatalogPanel({
  strategies,
  selectedStrategies,
  activeZoneFilter,
  onToggleStrategy,
  onInspectStrategy,
}: StrategyCatalogPanelProps) {
  const selectedKeys = new Set(selectedStrategies.map((s) => s.compositeKey));

  return (
    <Card className="min-w-0">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle>
                Estrategias generales ({strategies.length})
              </CardTitle>
            </div>
            <CardDescription>
              Agrupación territorial del catálogo FastAPI. Cada tarjeta resume medidas
              candidatas por zona, categoría y alcance; seleccionar una estrategia no
              ejecuta automáticamente todas sus candidatas: el servidor propone una medida
              elegible priorizada al previsualizar.
            </CardDescription>
          </div>
          <Badge variant="petrol">
            {activeZoneFilter ? `Zona ${activeZoneFilter}` : 'Todas las zonas'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {strategies.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">
            No existen estrategias generales para los filtros seleccionados. Ajusta la
            zona, amenaza o criterios de elegibilidad.
          </p>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {strategies.map((strategy) => {
              const compositeKey = makeStrategyCompositeKey(
                strategy.id_zona,
                strategy.id_estrategia,
              );
              const isSelected = selectedKeys.has(compositeKey);
              const amenazaMeta = AMENAZA_CONTRACT_META[strategy.tipo_amenaza];
              const AmenazaIcon = amenazaMeta.icon;
              const affectedComponents = Array.from(
                new Set(
                  strategy.tipos.map((t) =>
                    t.componente
                      ? COMPONENT_LABELS[t.componente] ?? t.componente
                      : 'Sin efecto directo en el índice',
                  ),
                ),
              );

              return (
                <article
                  key={compositeKey}
                  className={cn(
                    'flex flex-col justify-between gap-3 rounded-xl border p-3.5 transition-colors',
                    isSelected
                      ? 'border-primary bg-accent/45'
                      : 'border-border bg-background hover:border-primary/40',
                  )}
                >
                  <div className="space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="outline">{strategy.id_zona}</Badge>
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                              amenazaMeta.softClasses,
                            )}
                          >
                            <AmenazaIcon className="h-3 w-3" aria-hidden="true" />
                            {amenazaMeta.shortLabel}
                          </span>
                          <Badge variant="outline">{strategy.alcance}</Badge>
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-foreground">
                          {strategy.nombre}
                        </h3>
                      </div>

                      <Badge variant={strategy.elegibles > 0 ? 'petrol' : 'pending'}>
                        {strategy.elegibles}/{strategy.candidatas} elegibles
                      </Badge>
                    </div>

                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {strategy.tipos[0]?.descripcion ??
                        'Agrupa intervenciones candidatas verificadas en PLAN-001.'}
                    </p>

                    <div className="grid grid-cols-2 gap-2 rounded-lg border border-border/70 bg-card p-2 text-[11px] tabular-nums">
                      <div>
                        <span className="text-muted-foreground">Cobertura potencial</span>
                        <p className="font-semibold text-foreground">
                          {formatNumber(strategy.cobertura.inmuebles)} inm. ·{' '}
                          {strategy.cobertura.personas !== null
                            ? `${formatNumber(strategy.cobertura.personas)} pers.`
                            : 'Personas sin dato'}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Costo referencial</span>
                        <p className="font-semibold text-foreground">
                          {strategy.costos.subtotal_conocido_cop > 0
                            ? formatCOP(strategy.costos.subtotal_conocido_cop)
                            : 'Sin montos conocidos'}
                          {strategy.costos.lineas_pendientes > 0
                            ? ` (+${strategy.costos.lineas_pendientes} pend.)`
                            : ''}
                        </p>
                      </div>
                    </div>

                    <p className="text-[11px] text-muted-foreground">
                      <strong className="font-medium text-foreground">
                        Componente afectado:
                      </strong>{' '}
                      {affectedComponents.join(' · ')}
                      {strategy.requieren_validacion > 0
                        ? ` · ${strategy.requieren_validacion} candidatas requieren validación`
                        : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-2.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 text-xs"
                      onClick={() => onInspectStrategy(strategy)}
                    >
                      Ver detalle y restricciones
                    </Button>

                    <Button
                      type="button"
                      variant={isSelected ? 'primary' : 'outline'}
                      size="sm"
                      disabled={strategy.elegibles === 0}
                      aria-pressed={isSelected}
                      onClick={() => onToggleStrategy(strategy)}
                      className="h-7 gap-1 px-2.5 text-xs"
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          En mi plan
                        </>
                      ) : (
                        <>
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          Añadir estrategia
                        </>
                      )}
                    </Button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        <p className="flex items-start gap-2 rounded-lg border border-border bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Nota: los totales mostrados en cada tarjeta reflejan el conjunto de medidas
            candidatas del grupo. Para conocer qué medida concreta propone el servidor y
            verificar dependencias o incompatibilidades, selecciona la zona e inicia una
            previsualización real en <strong>Mi plan preventivo</strong>.
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
