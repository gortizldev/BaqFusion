import {
  ArrowRight,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FileWarning,
  Hammer,
  Info,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type { CruceEspacialDTO, InmuebleDTO } from '@/types/contracts';
import { PRIORIDAD_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';

interface PropertyInspectionQualityPanelProps {
  inmueble: InmuebleDTO;
  cruce: CruceEspacialDTO;
}

export function PropertyInspectionQualityPanel({
  inmueble,
  cruce,
}: PropertyInspectionQualityPanelProps) {
  const q = inmueble.calidad;
  const inspMeta = q.prioridad_inspeccion
    ? PRIORIDAD_META[q.prioridad_inspeccion]
    : null;

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>Calidad de información e inspección en terreno</CardTitle>
              </div>
              <CardDescription>
                Diagnóstico operativo de completitud, vigencia de inspección y
                consistencia geoespacial para {inmueble.id_inmueble}.
              </CardDescription>
            </div>

            {inspMeta ? (
              <span
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-semibold',
                  inspMeta.badgeClasses,
                )}
              >
                Prioridad de inspección: {inspMeta.label}
              </span>
            ) : null}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <span className="text-muted-foreground">Información estructural</span>
              <p className="mt-1 font-semibold text-foreground">
                {q.estado_estructural_datos === 'completa'
                  ? 'Completa'
                  : 'Incompleta (variables faltantes)'}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Hammer className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Construcción reciente (≥ 2026)</span>
              </div>
              <p className="mt-1 font-semibold text-foreground">
                {q.construccion_reciente
                  ? q.reciente_pendiente_inspeccion
                    ? 'Sí · Pendiente de inspección'
                    : 'Sí · Con inspección'
                  : 'No'}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Última visita registrada</span>
              </div>
              <p className="mt-1 font-semibold text-foreground">
                {inmueble.fecha_ultima_visita ?? 'Sin registro'} ({q.estado_inspeccion})
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <span className="text-muted-foreground">Consistencia temporal</span>
              <p className="mt-1 font-semibold text-foreground">
                {q.estado_temporal === 'sin_inconsistencia_detectada'
                  ? 'Sin inconsistencia detectada'
                  : 'Requiere revisión temporal'}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <div className="flex items-center gap-1 text-muted-foreground">
                <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Discrepancias territoriales</span>
              </div>
              <p className="mt-1 font-semibold text-foreground">
                {q.estado_geoespacial}
                {cruce.multiples_zonas ? ' · múltiples zonas' : ''}
              </p>
            </div>

            <div className="rounded-lg border border-border bg-background p-3 text-xs">
              <span className="text-muted-foreground">Estado de coordenadas</span>
              <p className="mt-1 font-semibold text-foreground">
                {q.estado_coordenadas}
              </p>
            </div>
          </div>

          {/* Variables pendientes / motivos */}
          <div className="rounded-lg border border-border bg-background p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
              {q.motivos.length > 0 ? (
                <FileWarning className="h-4 w-4 text-risk-high-fg" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-risk-low-fg" aria-hidden="true" />
              )}
              <span>
                Señales y variables pendientes de verificación ({q.motivos.length})
              </span>
            </div>

            {q.motivos.length === 0 ? (
              <p className="mt-1.5 text-xs text-muted-foreground">
                No se detectaron faltantes ni discrepancias que requieran verificación
                inmediata en este registro.
              </p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {q.motivos.map((motivo) => (
                  <Badge key={motivo} variant="outline">
                    {motivo}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Separación conceptual obligatoria */}
          <div className="flex items-start gap-2 rounded-lg border border-petrol-200 bg-accent/45 px-3.5 py-2.5 text-xs text-foreground dark:border-petrol-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Conceptos independientes:</strong> la calidad de información (BAQ Data
              Confidence), la prioridad de inspección y el nivel de riesgo son métricas
              separadas. La ausencia de datos nunca reduce artificialmente el riesgo ni
              implica seguridad en terreno.
            </p>
          </div>

          {/* Acceso a BAQ Field con inmueble preseleccionado */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <p className="text-xs text-muted-foreground">
              Programa o registra la visita técnica de este inmueble en BAQ Field sin sobrescribir
              el snapshot oficial.
            </p>
            <Link
              to={`/visitas-campo?inmueble=${encodeURIComponent(inmueble.id_inmueble)}&accion=programar`}
              className="inline-flex h-8 items-center gap-1.5 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              <span>Programar en BAQ Field</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
