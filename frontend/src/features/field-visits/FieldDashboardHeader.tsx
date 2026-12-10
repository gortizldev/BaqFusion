import {
  AlertOctagon,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  DatabaseZap,
  Footprints,
  Info,
  ShieldAlert,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import type { FieldIndicatorsDTO } from './types';

interface FieldDashboardHeaderProps {
  indicators: FieldIndicatorsDTO | null;
}

export function FieldDashboardHeader({ indicators }: FieldDashboardHeaderProps) {
  const resumen = indicators?.resumen;
  const prioridades = indicators?.prioridades;
  const calidad = indicators?.calidad_datos;
  const nf = new Intl.NumberFormat('es-CO');

  return (
    <section aria-labelledby="baq-field-heading" className="space-y-4">
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
              <Footprints className="h-3.5 w-3.5" aria-hidden="true" />
              BAQ Field · Operación territorial
            </span>
            <Badge variant="petrol">
              Corte: {indicators?.meta.fecha_corte ?? '—'}
            </Badge>
            <Badge variant="info">SQLite independiente · FastAPI</Badge>
            {indicators?.meta.datos_sinteticos ? (
              <Badge variant="outline">Muestra sintética validada</Badge>
            ) : null}
          </div>

          <h1
            id="baq-field-heading"
            className="text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Gestión de visitas de campo
          </h1>

          <p className="max-w-3xl text-sm leading-relaxed text-muted-foreground">
            Organiza, programa y registra inspecciones en terreno a partir de las prioridades reales
            de calidad y vigencia de <strong className="text-foreground">RISK-001</strong>. Las nuevas
            observaciones se conservan para revisión técnica sin alterar el snapshot oficial.
          </p>
        </div>

        <div className="rounded-lg border border-petrol-200 bg-accent/45 p-3.5 text-xs text-foreground dark:border-petrol-800 lg:max-w-sm">
          <p className="flex items-start gap-2 leading-relaxed">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <span>
              <strong>Prioridad de inspección ≠ nivel de riesgo:</strong> un inmueble con riesgo
              bajo o sin evaluación puede requerir inspección urgente por construcción reciente o
              vacíos de datos
              {calidad
                ? ` (${nf.format(calidad.urgentes_con_riesgo_bajo_o_no_evaluable)} urgentes actuales en esa condición).`
                : '.'}
            </span>
          </p>
        </div>
      </div>

      {/* Tarjetas de indicadores reales */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Inmuebles pendientes</span>
              <ClipboardCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen ? nf.format(resumen.inmuebles_pendientes) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              de {resumen ? nf.format(resumen.total_inmuebles) : '—'} predios del lote
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Prioridad urgente</span>
              <ShieldAlert className="h-4 w-4 text-risk-critical-fg" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {prioridades ? nf.format(prioridades.urgente) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {prioridades
                ? `Alta: ${nf.format(prioridades.alta)} · Media: ${nf.format(prioridades.media)} · Baja: ${nf.format(prioridades.baja)}`
                : 'Distribución RISK-001'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Visitas programadas</span>
              <CalendarClock className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen ? nf.format(resumen.visitas_programadas) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Agenda activa en campo
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Visitas realizadas</span>
              <CheckCircle2 className="h-4 w-4 text-risk-low-fg" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen ? nf.format(resumen.visitas_realizadas) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Incluye {resumen ? nf.format(resumen.visitas_revisadas) : '0'} revisadas
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pendientes revisión</span>
              <AlertOctagon className="h-4 w-4 text-risk-high-fg" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen ? nf.format(resumen.visitas_pendientes_revision) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              Con hallazgos por validar
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Recientes sin validez</span>
              <DatabaseZap className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {calidad ? nf.format(calidad.recientes_sin_inspeccion) : '—'}
            </p>
            <p className="mt-1 text-[11px] text-muted-foreground">
              {calidad
                ? `${nf.format(calidad.datos_estructurales_incompletos)} est. incompleta · ${nf.format(calidad.discrepancias_geoespaciales)} cruce`
                : 'Calidad de datos DATA-002'}
            </p>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
