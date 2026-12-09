import { CheckCircle2, DatabaseZap, Info } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { DataConfidenceMetric } from '@/types/domain';
import { formatNumber } from '@/utils/format';

interface DataConfidencePanelProps {
  metrics: DataConfidenceMetric[];
}

export function DataConfidencePanel({ metrics }: DataConfidencePanelProps) {
  return (
    <Card className="border-petrol-200 dark:border-petrol-800/80">
      <CardHeader className="bg-accent/35">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <DatabaseZap
                className="h-4 w-4 text-primary dark:text-petrol-300"
                aria-hidden="true"
              />
              <CardTitle>BAQ Data Confidence · Calidad e integridad de datos</CardTitle>
              <Badge variant="petrol">Confirmado · DATA-002</Badge>
            </div>
            <CardDescription>
              Indicadores de completitud y consistencia cartográfica para saber qué
              registros requieren verificación antes de tomar decisiones.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-5">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
          {metrics.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-2.5 rounded-lg border border-border bg-background p-3.5"
            >
              <div className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="tabular-nums text-2xl font-bold text-foreground">
                    {formatNumber(item.count)}
                  </span>
                  {item.totalReference ? (
                    <span className="tabular-nums text-[11px] font-medium text-muted-foreground">
                      de {formatNumber(item.totalReference)}
                    </span>
                  ) : null}
                </div>
                <h3 className="text-xs font-semibold leading-snug text-foreground">
                  {item.label}
                </h3>
                <p className="text-xs leading-relaxed text-muted-foreground">
                  {item.plainExplanation}
                </p>
              </div>

              <p className="flex items-start gap-1.5 border-t border-border/70 pt-2 text-[11px] text-primary dark:text-petrol-300">
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{item.operationalAction}</span>
              </p>
            </div>
          ))}
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/60 px-3.5 py-2.5 text-xs text-muted-foreground">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold text-foreground">
              Importante sobre BAQ Data Confidence:
            </strong>{' '}
            estos indicadores muestran dónde falta información o verificación espacial
            para hacer más confiables los análisis.{' '}
            <strong className="font-semibold text-foreground">
              No representan probabilidad de desastre ni un nivel de riesgo.
            </strong>
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
