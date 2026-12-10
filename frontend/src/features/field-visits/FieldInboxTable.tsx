import { CalendarPlus, ChevronLeft, ChevronRight, ClipboardEdit, ExternalLink, RotateCcw, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/utils/cn';
import { AMENAZA_CONTRACT_META, PRIORIDAD_META } from '@/utils/contractMeta';
import { RISK_LEVEL_META } from '@/utils/riskMeta';
import type { AmenazaCodigo, PrioridadNivel } from '@/types/contracts';
import type { FieldInboxFilters, FieldPendingItem, FieldVisitStatus, QualityFilterValue } from './types';

export const VISIT_STATUS_META: Record<
  FieldVisitStatus,
  { label: string; badgeVariant: 'pending' | 'petrol' | 'info' | 'destructive' | 'outline' }
> = {
  pendiente: { label: 'Pendiente', badgeVariant: 'outline' },
  programada: { label: 'Programada', badgeVariant: 'petrol' },
  realizada: { label: 'Realizada', badgeVariant: 'info' },
  pendiente_revision: { label: 'Pendiente revisión', badgeVariant: 'pending' },
  revisada: { label: 'Revisada', badgeVariant: 'info' },
  cancelada: { label: 'Cancelada', badgeVariant: 'destructive' },
};

interface FieldInboxTableProps {
  items: FieldPendingItem[];
  total: number;
  filters: FieldInboxFilters;
  localidades: string[];
  zonas: string[];
  barrios: string[];
  onFilterChange: <K extends keyof FieldInboxFilters>(key: K, value: FieldInboxFilters[K]) => void;
  onResetFilters: () => void;
  onOpenSchedule: (item: FieldPendingItem) => void;
  onOpenFieldForm: (visitId: string, item: FieldPendingItem) => void;
}

export function FieldInboxTable({
  items,
  total,
  filters,
  localidades,
  zonas,
  barrios,
  onFilterChange,
  onResetFilters,
  onOpenSchedule,
  onOpenFieldForm,
}: FieldInboxTableProps) {
  const totalPages = Math.max(1, Math.ceil(total / filters.limite));

  const renderRiskBadge = (item: FieldPendingItem) => {
    if (item.estado_evaluacion_riesgo !== 'evaluable' || !item.nivel_riesgo) {
      const meta = RISK_LEVEL_META.sin_evaluacion;
      return (
        <span className={cn('inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium', meta.badgeClasses)}>
          No evaluable
        </span>
      );
    }
    const meta = RISK_LEVEL_META[item.nivel_riesgo];
    return (
      <span className={cn('inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium', meta.badgeClasses)}>
        <span>{meta.label}</span>
        {item.puntaje_riesgo != null ? (
          <span className="tabular-nums opacity-85">{item.puntaje_riesgo.toFixed(0)}</span>
        ) : null}
      </span>
    );
  };

  return (
    <Card>
      <CardHeader className="space-y-4 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle className="text-lg">Bandeja priorizada de inspecciones</CardTitle>
            <p className="text-xs text-muted-foreground">
              Orden predeterminado: Urgente → Alta → Media → Baja. Mostrando {items.length} de{' '}
              {total.toLocaleString('es-CO')} inmuebles según filtros activos.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onResetFilters}
            className="gap-1.5"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Restablecer filtros
          </Button>
        </div>

        {/* Barra de filtros */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Buscar inmueble o barrio</span>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground"
                aria-hidden="true"
              />
              <input
                type="search"
                value={filters.buscar}
                onChange={(e) => onFilterChange('buscar', e.target.value)}
                placeholder="Ej. INM-00012 o El Porvenir"
                aria-label="Buscar inmueble o barrio"
                className="h-9 w-full rounded-md border border-input bg-background pl-8 pr-3 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Prioridad de inspección</span>
            <select
              aria-label="Prioridad de inspección"
              value={filters.prioridad}
              onChange={(e) =>
                onFilterChange('prioridad', e.target.value as PrioridadNivel | '')
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las prioridades</option>
              <option value="urgente">Urgente</option>
              <option value="alta">Alta</option>
              <option value="media">Media</option>
              <option value="baja">Baja</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Estado de gestión</span>
            <select
              aria-label="Estado de gestión"
              value={filters.estado}
              onChange={(e) =>
                onFilterChange('estado', e.target.value as FieldVisitStatus | '')
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todos los estados</option>
              <option value="pendiente">Pendiente</option>
              <option value="programada">Programada</option>
              <option value="pendiente_revision">Pendiente revisión</option>
              <option value="realizada">Realizada</option>
              <option value="revisada">Revisada</option>
              <option value="cancelada">Cancelada</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Calidad de datos</span>
            <select
              aria-label="Calidad de datos"
              value={filters.calidad_datos}
              onChange={(e) =>
                onFilterChange('calidad_datos', e.target.value as QualityFilterValue)
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las condiciones</option>
              <option value="reciente_sin_inspeccion">Reciente sin inspección</option>
              <option value="estructura_incompleta">Estructura incompleta</option>
              <option value="discrepancia_geoespacial">Discrepancia geoespacial</option>
              <option value="inspeccion_no_vigente">Inspección no vigente</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Amenaza</span>
            <select
              aria-label="Amenaza"
              value={filters.amenaza}
              onChange={(e) =>
                onFilterChange('amenaza', e.target.value as AmenazaCodigo | '')
              }
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las amenazas</option>
              <option value="inundacion">Inundación</option>
              <option value="deslizamiento">Deslizamiento</option>
              <option value="incendio_forestal">Incendio vegetal</option>
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Localidad</span>
            <select
              aria-label="Localidad"
              value={filters.localidad}
              onChange={(e) => onFilterChange('localidad', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las localidades</option>
              {localidades.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Zona</span>
            <select
              aria-label="Zona"
              value={filters.id_zona}
              onChange={(e) => onFilterChange('id_zona', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todas las zonas</option>
              {zonas.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs">
            <span className="font-medium text-muted-foreground">Barrio</span>
            <select
              aria-label="Barrio"
              value={filters.barrio}
              onChange={(e) => onFilterChange('barrio', e.target.value)}
              className="h-9 w-full rounded-md border border-input bg-background px-2.5 text-xs text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="">Todos los barrios</option>
              {barrios.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </label>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {items.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            No se encontraron inmuebles para los filtros aplicados.
          </div>
        ) : (
          <>
            {/* Tarjetas móviles grandes para trabajo en terreno */}
            <div className="space-y-3 md:hidden">
              {items.map((item) => {
                const prioMeta = PRIORIDAD_META[item.prioridad_inspeccion];
                const statusMeta = VISIT_STATUS_META[item.estado_gestion];
                return (
                  <div
                    key={item.id_inmueble}
                    className="space-y-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-mono text-sm font-bold text-foreground">
                          {item.id_inmueble}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.barrio} · {item.localidad} · {item.id_zona}
                        </p>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                          prioMeta.badgeClasses,
                        )}
                      >
                        {prioMeta.label}
                      </span>
                    </div>

                    <p className="text-xs text-foreground">{item.motivo_inspeccion}</p>

                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {renderRiskBadge(item)}
                      <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
                      {item.fecha_programada ? (
                        <span className="text-muted-foreground">
                          Prog: {item.fecha_programada.slice(0, 10)}
                        </span>
                      ) : null}
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <Button
                        type="button"
                        variant="primary"
                        className="min-h-11 w-full gap-1.5 text-xs"
                        onClick={() => onOpenSchedule(item)}
                      >
                        <CalendarPlus className="h-4 w-4" aria-hidden="true" />
                        {item.visita_id ? 'Agenda / historial' : 'Programar'}
                      </Button>
                      {item.visita_id ? (
                        <Button
                          type="button"
                          variant="secondary"
                          className="min-h-11 w-full gap-1.5 text-xs"
                          onClick={() => onOpenFieldForm(item.visita_id!, item)}
                        >
                          <ClipboardEdit className="h-4 w-4" aria-hidden="true" />
                          Formulario campo
                        </Button>
                      ) : (
                        <Link
                          to={`/inmuebles/${encodeURIComponent(item.id_inmueble)}`}
                          className="inline-flex min-h-11 items-center justify-center gap-1 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-secondary"
                        >
                          <span>BAQ Explain</span>
                          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Tabla escritorio */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wide text-muted-foreground">
                    <th className="px-2.5 py-2.5 font-semibold">Inmueble</th>
                    <th className="px-2.5 py-2.5 font-semibold">Ubicación</th>
                    <th className="px-2.5 py-2.5 font-semibold">Prioridad</th>
                    <th className="px-2.5 py-2.5 font-semibold">Motivo</th>
                    <th className="px-2.5 py-2.5 font-semibold">Riesgo (RISK-001)</th>
                    <th className="px-2.5 py-2.5 font-semibold">Última visita</th>
                    <th className="px-2.5 py-2.5 font-semibold">Estado</th>
                    <th className="px-2.5 py-2.5 font-semibold">Programada</th>
                    <th className="px-2.5 py-2.5 text-right font-semibold">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.map((item) => {
                    const prioMeta = PRIORIDAD_META[item.prioridad_inspeccion];
                    const statusMeta = VISIT_STATUS_META[item.estado_gestion];
                    const threatMeta = AMENAZA_CONTRACT_META[item.tipo_amenaza_principal];
                    return (
                      <tr key={item.id_inmueble} className="hover:bg-muted/35">
                        <td className="px-2.5 py-2.5 font-mono font-semibold text-foreground">
                          <div>{item.id_inmueble}</div>
                          <span className="font-sans text-[10px] font-normal text-muted-foreground">
                            {threatMeta.shortLabel}
                          </span>
                        </td>
                        <td className="px-2.5 py-2.5 text-foreground">
                          <div className="font-medium">{item.barrio}</div>
                          <div className="text-[11px] text-muted-foreground">
                            {item.localidad} · {item.id_zona}
                          </div>
                        </td>
                        <td className="px-2.5 py-2.5">
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                              prioMeta.badgeClasses,
                            )}
                          >
                            {prioMeta.label}
                          </span>
                        </td>
                        <td className="max-w-[230px] px-2.5 py-2.5 text-muted-foreground">
                          {item.motivo_inspeccion}
                        </td>
                        <td className="px-2.5 py-2.5">{renderRiskBadge(item)}</td>
                        <td className="px-2.5 py-2.5 tabular-nums text-muted-foreground">
                          {item.ultima_visita_conocida ?? 'Sin registro'}
                        </td>
                        <td className="px-2.5 py-2.5">
                          <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
                        </td>
                        <td className="px-2.5 py-2.5 tabular-nums text-muted-foreground">
                          {item.fecha_programada ? item.fecha_programada.slice(0, 10) : '—'}
                        </td>
                        <td className="px-2.5 py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="secondary"
                              size="sm"
                              onClick={() => onOpenSchedule(item)}
                            >
                              {item.visita_id ? 'Gestionar' : 'Programar'}
                            </Button>
                            {item.visita_id ? (
                              <Button
                                type="button"
                                variant="primary"
                                size="sm"
                                onClick={() => onOpenFieldForm(item.visita_id!, item)}
                              >
                                Campo
                              </Button>
                            ) : null}
                            <Link
                              to={`/inmuebles/${encodeURIComponent(item.id_inmueble)}`}
                              title="Ver BAQ Explain y ficha del inmueble"
                              className="inline-flex h-8 items-center rounded-md border border-border px-2 text-[11px] font-medium text-foreground hover:bg-secondary"
                            >
                              Explain
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Paginación */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs">
          <span className="text-muted-foreground">
            Página {filters.pagina} de {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filters.pagina <= 1}
              onClick={() => onFilterChange('pagina', Math.max(1, filters.pagina - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Anterior
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={filters.pagina >= totalPages}
              onClick={() => onFilterChange('pagina', Math.min(totalPages, filters.pagina + 1))}
            >
              Siguiente
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
