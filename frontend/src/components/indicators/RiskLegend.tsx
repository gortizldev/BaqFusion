import { Info } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { RISK_LEVEL_META, RISK_LEVEL_ORDER } from '@/utils/riskMeta';

export function RiskLegend() {
  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>¿Cómo interpretar los niveles de riesgo?</CardTitle>
        <CardDescription>
          Escala orientativa de 0 a 100 más estado sin evaluación, con iconos y
          etiquetas claras.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          {RISK_LEVEL_ORDER.map((level) => {
            const meta = RISK_LEVEL_META[level];
            return (
              <div
                key={level}
                className="flex flex-col gap-2 rounded-lg border border-border bg-background p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <RiskLevelBadge level={level} />
                  <span className="tabular-nums text-xs font-medium text-muted-foreground">
                    {meta.scoreRange === 'Pendiente'
                      ? 'Sin puntaje'
                      : `Puntaje ${meta.scoreRange}`}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-foreground">
                  {meta.meaning}
                </p>
                <p className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">
                    Enfoque preventivo:
                  </span>{' '}
                  {meta.recommendedPosture}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-petrol-200 bg-accent/60 px-3.5 py-2.5 text-xs text-accent-foreground dark:border-petrol-800">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <p>
            <strong>Nota metodológica:</strong> El puntaje prioriza prevención
            combinando amenaza, vulnerabilidad física, vulnerabilidad social y
            exposición.{' '}
            <strong>No representa una probabilidad calibrada de desastre</strong> ni
            sustituye inspecciones técnicas en campo.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
