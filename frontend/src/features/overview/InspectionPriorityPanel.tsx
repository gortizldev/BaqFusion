import { ClipboardCheck, Compass, Hammer, Info, Lock } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatOptionalCount } from '@/services/dashboardService';
import type { InspectionPrioritySummary } from '@/types/dashboard';
import type { UserRole } from '@/types/domain';
import { PRIORIDAD_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';

interface InspectionPriorityPanelProps {
  summary: InspectionPrioritySummary;
  role: UserRole;
}

const PRIORITY_TIERS: Array<{
  key: 'urgente' | 'alta' | 'media' | 'baja';
  description: string;
}> = [
  {
    key: 'urgente',
    description: 'Construcción reciente sin inspección o cruce crítico pendiente.',
  },
  {
    key: 'alta',
    description: 'Datos estructurales incompletos o discrepancias territoriales.',
  },
  {
    key: 'media',
    description: 'Inspección vencida o sin registro actualizado.',
  },
  {
    key: 'baja',
    description: 'Registro estructural e inspección vigente al corte.',
  },
];

export function InspectionPriorityPanel({
  summary,
  role,
}: InspectionPriorityPanelProps) {
  const isPublic = role === 'publico';
  const knownTotal =
    summary.urgente !== null &&
    summary.alta !== null &&
    summary.media !== null &&
    summary.baja !== null
      ? summary.urgente + summary.alta + summary.media + summary.baja
      : null;

  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <ClipboardCheck
                className="h-4 w-4 text-primary dark:text-petrol-300"
                aria-hidden="true"
              />
              <CardTitle>Prioridades de inspección en campo</CardTitle>
            </div>
            <CardDescription>
              Agenda operativa por vigencia, construcciones recientes e integridad física
              (RISK-001 / DATA-002).
            </CardDescription>
          </div>
          <Badge variant="petrol">
            {knownTotal !== null ? `${knownTotal} inmuebles` : 'Por alcance filtrado'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {isPublic ? (
          <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/45 p-3.5 text-xs text-muted-foreground">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              La programación detallada de visitas e inspecciones por predio es un
              instrumento operativo reservado para funcionarios autorizados.
            </p>
          </div>
        ) : (
          <>
            <div className="grid gap-2.5 sm:grid-cols-2">
              {PRIORITY_TIERS.map((tier) => {
                const count = summary[tier.key];
                const meta = PRIORIDAD_META[tier.key];
                return (
                  <div
                    key={tier.key}
                    className="flex flex-col justify-between gap-1.5 rounded-lg border border-border bg-background p-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                          meta.badgeClasses,
                        )}
                      >
                        Prioridad {meta.label}
                      </span>
                      <span
                        className={cn(
                          'tabular-nums',
                          count === null
                            ? 'text-xs font-medium text-muted-foreground'
                            : 'text-xl font-bold text-foreground',
                        )}
                      >
                        {formatOptionalCount(count)}
                      </span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {tier.description}
                    </p>
                  </div>
                );
              })}
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <div className="rounded-lg border border-border bg-background p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Hammer className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Construcciones recientes sin inspección</span>
                </div>
                <p
                  className={cn(
                    'mt-1.5 tabular-nums',
                    summary.recientes_pendientes_inspeccion === null
                      ? 'text-xs font-medium text-muted-foreground'
                      : 'text-lg font-bold text-foreground',
                  )}
                >
                  {summary.recientes_pendientes_inspeccion === null
                    ? 'Sin información'
                    : `${formatOptionalCount(summary.recientes_pendientes_inspeccion)} de ${formatOptionalCount(summary.construcciones_recientes)}`}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <ClipboardCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Información estructural incompleta</span>
                </div>
                <p
                  className={cn(
                    'mt-1.5 tabular-nums',
                    summary.estructura_incompleta === null
                      ? 'text-xs font-medium text-muted-foreground'
                      : 'text-lg font-bold text-foreground',
                  )}
                >
                  {formatOptionalCount(summary.estructura_incompleta)}
                </p>
              </div>

              <div className="rounded-lg border border-border bg-background p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                  <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                  <span>Discrepancias geográficas</span>
                </div>
                <p
                  className={cn(
                    'mt-1.5 tabular-nums',
                    summary.discrepancias_geograficas === null
                      ? 'text-xs font-medium text-muted-foreground'
                      : 'text-lg font-bold text-foreground',
                  )}
                >
                  {formatOptionalCount(summary.discrepancias_geograficas)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border/70 bg-secondary/35 px-3 py-2 text-[11px] tabular-nums text-muted-foreground">
              <span className="font-semibold text-foreground">
                Vigencia de inspecciones:
              </span>
              <span>Vigente: {formatOptionalCount(summary.inspeccion_vigente)}</span>
              <span>·</span>
              <span>Vencida: {formatOptionalCount(summary.inspeccion_vencida)}</span>
              <span>·</span>
              <span>
                Sin registro: {formatOptionalCount(summary.inspeccion_sin_registro)}
              </span>
              <span>·</span>
              <span>Inválida: {formatOptionalCount(summary.inspeccion_invalida)}</span>
            </div>
          </>
        )}

        <div className="flex items-start gap-2 rounded-lg border border-petrol-200 bg-accent/45 px-3.5 py-2.5 text-xs text-foreground dark:border-petrol-800">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold">
              La prioridad de inspección es independiente del nivel de riesgo:
            </strong>{' '}
            un inmueble con riesgo bajo o no evaluable puede recibir prioridad urgente si
            es una construcción reciente sin inspección válida o presenta discrepancia
            espacial.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
