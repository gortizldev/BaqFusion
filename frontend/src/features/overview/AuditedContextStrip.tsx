import { CloudRain, History, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { AuditedDatasetBaseline } from '@/types/domain';
import { formatNumber } from '@/utils/format';

interface AuditedContextStripProps {
  baseline: AuditedDatasetBaseline;
}

export function AuditedContextStrip({ baseline }: AuditedContextStripProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Contexto demográfico e histórico registrado</CardTitle>
            <CardDescription>
              Conteos confirmados de la muestra sintética auditada (referencia
              estática, sin conexión activa al backend).
            </CardDescription>
          </div>
          <Badge variant="petrol">{baseline.datasetLabel}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Users className="h-3.5 w-3.5 text-primary dark:text-petrol-300" aria-hidden="true" />
              Población total registrada
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {formatNumber(baseline.totalPopulation)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              En {formatNumber(baseline.householdsCount)} hogares ·{' '}
              {formatNumber(baseline.zonesCount)} zonas
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Menores de cinco años
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {formatNumber(baseline.childrenUnderFiveCount)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Grupo de atención prioritaria
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Adultos mayores
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {formatNumber(baseline.olderAdultsCount)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Grupo de atención prioritaria
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Personas con discapacidad
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {formatNumber(baseline.disabilityCount)}
            </p>
            <p className="text-[11px] text-muted-foreground">
              Grupo de atención prioritaria
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <History className="h-3.5 w-3.5 text-primary dark:text-petrol-300" aria-hidden="true" />
              Historial y lluvia
            </p>
            <p className="mt-1 tabular-nums text-xl font-bold text-foreground">
              {formatNumber(baseline.historicalEventsCount)} eventos
            </p>
            <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
              <CloudRain className="h-3 w-3 shrink-0" aria-hidden="true" />
              {formatNumber(baseline.rainObservationsCount)} obs. de lluvia
            </p>
          </div>
        </div>

        <p className="text-xs leading-relaxed text-muted-foreground">
          <strong className="font-medium text-foreground">Nota demográfica:</strong>{' '}
          {baseline.overlapNotice}
        </p>
      </CardContent>
    </Card>
  );
}
