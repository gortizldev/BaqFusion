import { CloudRain, DatabaseZap, Info, ShieldAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { formatOptionalCount } from '@/services/dashboardService';
import type { DashboardSourceMeta, DataQualitySummary } from '@/types/dashboard';

interface DataConfidencePanelProps {
  quality: DataQualitySummary;
  fechaCorte: string;
  sources: DashboardSourceMeta[];
}

export function DataConfidencePanel({
  quality,
  fechaCorte,
  sources,
}: DataConfidencePanelProps) {
  return (
    <Card className="h-full border-petrol-200 dark:border-petrol-800/80">
      <CardHeader className="border-b border-border/70 bg-accent/30 pb-3.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <DatabaseZap
                className="h-4 w-4 text-primary dark:text-petrol-300"
                aria-hidden="true"
              />
              <CardTitle>Calidad de información · BAQ Data Confidence</CardTitle>
            </div>
            <CardDescription>
              Auditoría de completitud, depuración y consistencia geoespacial del lote
              global con corte {fechaCorte}.
            </CardDescription>
          </div>
          <Badge variant="petrol">Corte {fechaCorte}</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 pt-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Registros procesados (inmuebles únicos)
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-foreground">
              {formatOptionalCount(quality.registros_procesados)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              De {formatOptionalCount(quality.filas_entrada)} filas de entrada ·{' '}
              {formatOptionalCount(quality.duplicados_eliminados)} duplicados exactos
              eliminados.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Discrepancias territoriales
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-foreground">
              {formatOptionalCount(quality.discrepancias_fuera_zona)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Fuera de zona declarada · {formatOptionalCount(quality.multiples_zonas)}{' '}
              en múltiples zonas ·{' '}
              {formatOptionalCount(quality.nivel_declarado_no_coincide)} con diferencia de
              nivel.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Información física y social faltante
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-foreground">
              {formatOptionalCount(quality.estructura_incompleta)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Estructural incompleta ({formatOptionalCount(quality.estructura_sin_estado)}{' '}
              sin estado, {formatOptionalCount(quality.estructura_sin_material)} sin
              material) · Social: {formatOptionalCount(quality.social_desconocido)}{' '}
              desconocido, {formatOptionalCount(quality.social_parcial)} parcial.
            </p>
          </div>

          <div className="rounded-lg border border-border bg-background p-3">
            <p className="text-xs font-medium text-muted-foreground">
              Evaluaciones no disponibles y revisión
            </p>
            <p className="mt-1 tabular-nums text-2xl font-bold text-foreground">
              {formatOptionalCount(quality.evaluaciones_no_evaluables)}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Pares sin puntaje calculable · {formatOptionalCount(quality.revision_temporal)}{' '}
              registros con revisión temporal ·{' '}
              {formatOptionalCount(quality.coordenadas_corregidas)} coords. corregidas y{' '}
              {formatOptionalCount(quality.coordenadas_fuera_envolvente)} fuera de
              envolvente.
            </p>
          </div>
        </div>

        {/* Contexto RAIN-001 e históricos */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-background px-3 py-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
            <CloudRain className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
            Series auditadas (RAIN-001 / DATA-002):
          </span>
          <span className="tabular-nums">
            {formatOptionalCount(quality.observaciones_lluvia)} obs. horarias de lluvia (
            {formatOptionalCount(quality.episodios_lluvia_activos)} episodios activos al
            corte; {formatOptionalCount(quality.episodios_lluvia_finalizados)} finalizados)
            · {formatOptionalCount(quality.eventos_historicos_validos)} eventos históricos
            válidos ({formatOptionalCount(quality.eventos_excluidos_post_corte)} excluido
            post-corte)
          </span>
        </div>

        {/* Procedencia */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="font-semibold text-foreground">Procedencia:</span>
          {sources.map((src) => (
            <Badge key={src.id} variant="outline" className="text-[11px]">
              {src.label}
            </Badge>
          ))}
        </div>

        {/* Advertencia metodológica obligatoria */}
        <div className="flex items-start gap-2.5 rounded-lg border border-border bg-secondary/55 px-3.5 py-2.5 text-xs text-muted-foreground">
          <ShieldAlert
            className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
            aria-hidden="true"
          />
          <p>
            <strong className="font-semibold text-foreground">
              BAQ Data Confidence no es una probabilidad de seguridad ni de riesgo:
            </strong>{' '}
            mide exclusivamente qué tan completos y consistentes son los registros antes de
            decidir en territorio.
          </p>
        </div>

        <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          <Info className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            Métricas globales del lote sintético de referencia; no sustituyen verificación
            técnica en campo.
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
