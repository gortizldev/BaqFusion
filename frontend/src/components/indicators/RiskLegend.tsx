import { Info } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/Card';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { RISK_LEVEL_META, RISK_LEVEL_ORDER } from '@/utils/riskMeta';

export function RiskLegend() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>¿Cómo interpretar los niveles de riesgo?</CardTitle>
        <CardDescription>
          Escala orientativa de 0 a 100 para priorizar acciones preventivas en lenguaje claro.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 md:grid-cols-2">
          {RISK_LEVEL_ORDER.map((level) => {
            const meta = RISK_LEVEL_META[level];
            return (
              <div
                key={level}
                className="flex flex-col gap-2 rounded-lg border border-border bg-canvas p-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <RiskLevelBadge level={level} />
                  <span className="tabular-nums text-xs font-medium text-ink-muted">
                    Puntaje {meta.scoreRange}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-ink">{meta.meaning}</p>
                <p className="text-xs text-ink-muted">
                  <span className="font-medium text-ink">Enfoque preventivo:</span>{' '}
                  {meta.recommendedPosture}
                </p>
              </div>
            );
          })}
        </div>

        <div className="flex items-start gap-2.5 rounded-lg border border-petrol-200 bg-petrol-50 px-3.5 py-2.5 text-xs text-petrol-950">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-petrol-800" aria-hidden="true" />
          <p>
            <strong>Nota metodológica:</strong> El puntaje prioriza prevención combinando
            amenaza, vulnerabilidad física, vulnerabilidad social y exposición.{' '}
            <strong>No representa una probabilidad calibrada de desastre</strong> ni
            sustituye inspecciones técnicas en campo.
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
