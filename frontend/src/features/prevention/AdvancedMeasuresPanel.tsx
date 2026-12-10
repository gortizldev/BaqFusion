import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  Plus,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatCOP } from '@/features/optimization/model';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';
import type { EnrichedPlanMeasure } from './types';

interface AdvancedMeasuresPanelProps {
  measures: EnrichedPlanMeasure[];
  totalCount: number;
  page: number;
  totalPages: number;
  selectedMeasureIds: string[];
  onPageChange: (nextPage: number) => void;
  onToggleMeasure: (idIntervencion: string) => void;
  onInspectMeasure: (measure: EnrichedPlanMeasure) => void;
}

export function AdvancedMeasuresPanel({
  measures,
  totalCount,
  page,
  totalPages,
  selectedMeasureIds,
  onPageChange,
  onToggleMeasure,
  onInspectMeasure,
}: AdvancedMeasuresPanelProps) {
  const [open, setOpen] = useState(false);

  return (
    <Card>
      <CardHeader className="pb-3">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <div className="space-y-1">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <span>Modo avanzado · Medidas individuales de PLAN-001</span>
              <Badge variant="outline">{formatNumber(totalCount)} candidatas</Badge>
              {selectedMeasureIds.length > 0 ? (
                <Badge variant="petrol">
                  {selectedMeasureIds.length} individuales seleccionadas
                </Badge>
              ) : null}
            </CardTitle>
            <CardDescription>
              Explora las medidas individuales en el orden oficial de PLAN-001, consulta
              elegibilidad e incompatibilidades y añádelas manualmente al plan.
            </CardDescription>
          </div>
          <ChevronDown
            className={cn(
              'h-5 w-5 shrink-0 text-muted-foreground transition-transform',
              open && 'rotate-180',
            )}
            aria-hidden="true"
          />
        </button>
      </CardHeader>

      {open ? (
        <CardContent className="space-y-4 p-0">
          {measures.length === 0 ? (
            <p className="px-6 py-8 text-center text-xs text-muted-foreground">
              No hay medidas individuales que coincidan con la búsqueda o filtros
              actuales.
            </p>
          ) : (
            <>
              <div className="hidden overflow-x-auto lg:block">
                <Table className="w-full text-xs">
                  <TableHeader>
                    <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                      <TableHead className="px-3">Prioridad</TableHead>
                      <TableHead className="px-2">Medida</TableHead>
                      <TableHead className="px-2">Zona</TableHead>
                      <TableHead className="px-2">Amenaza</TableHead>
                      <TableHead className="px-2">Cat. · Alcance</TableHead>
                      <TableHead className="px-2">Cobertura</TableHead>
                      <TableHead className="px-2 text-right">Costo</TableHead>
                      <TableHead className="px-2">Estado</TableHead>
                      <TableHead className="px-3 text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {measures.map((m) => {
                      const selected = selectedMeasureIds.includes(m.id_intervencion);
                      const conflictWithSelected =
                        !selected &&
                        selectedMeasureIds.some((id) => m.incompatible_con.includes(id));
                      const amenazaMeta = AMENAZA_CONTRACT_META[m.tipo_amenaza];
                      const Icon = amenazaMeta.icon;

                      return (
                        <TableRow
                          key={m.id_intervencion}
                          className={cn(selected && 'bg-accent/40')}
                        >
                          <TableCell className="px-3 py-2 tabular-nums text-xs">
                            <Badge variant="outline">#{m.planOrden}</Badge>
                            {m.posicion_riesgo !== null ? (
                              <span className="mt-0.5 block text-[11px] text-muted-foreground">
                                Riesgo #{m.posicion_riesgo}
                              </span>
                            ) : null}
                          </TableCell>
                          <TableCell className="max-w-[210px] px-2 py-2 text-xs">
                            <p className="truncate font-semibold text-foreground" title={m.nombre}>
                              {m.nombre}
                            </p>
                            <p
                              className="truncate font-mono text-[10px] text-muted-foreground"
                              title={m.id_intervencion}
                            >
                              {m.id_intervencion}
                            </p>
                          </TableCell>
                          <TableCell className="px-2 py-2 text-xs font-medium text-foreground">
                            {m.id_zona}
                          </TableCell>
                          <TableCell className="px-2 py-2">
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium',
                                amenazaMeta.softClasses,
                              )}
                            >
                              <Icon className="h-3 w-3" aria-hidden="true" />
                              {amenazaMeta.shortLabel}
                            </span>
                          </TableCell>
                          <TableCell className="max-w-[140px] px-2 py-2 text-xs text-muted-foreground">
                            <span className="block truncate text-foreground">
                              {m.categoria.replaceAll('_', ' ')}
                            </span>
                            <span className="text-[11px]">{m.alcance}</span>
                          </TableCell>
                          <TableCell className="px-2 py-2 tabular-nums text-xs">
                            <span className="font-medium text-foreground">
                              {formatNumber(m.inmuebles_objetivo.length)} inm.
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              {m.personas_cubiertas !== null
                                ? `${formatNumber(m.personas_cubiertas)} pers.`
                                : 'Pers. sin dato'}
                            </span>
                          </TableCell>
                          <TableCell className="whitespace-nowrap px-2 py-2 text-right tabular-nums text-xs font-medium text-foreground">
                            {formatCOP(m.costo_estimado_cop)}
                          </TableCell>
                          <TableCell className="px-2 py-2 text-xs">
                            <div className="flex flex-col gap-1">
                              <Badge variant={m.elegible ? 'petrol' : 'pending'}>
                                {m.estado_candidata.replaceAll('_', ' ')}
                              </Badge>
                              {conflictWithSelected ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-risk-high-fg">
                                  <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                                  Incompatible
                                </span>
                              ) : null}
                            </div>
                          </TableCell>
                          <TableCell className="px-3 py-2 text-right">
                            <div className="inline-flex items-center gap-1">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="h-7 gap-1 px-2 text-xs"
                                onClick={() => onInspectMeasure(m)}
                              >
                                <Eye className="h-3 w-3" aria-hidden="true" />
                                Detalle
                              </Button>
                              <Button
                                type="button"
                                variant={selected ? 'primary' : 'outline'}
                                size="sm"
                                disabled={!m.elegible}
                                onClick={() => onToggleMeasure(m.id_intervencion)}
                                className="h-7 gap-1 px-2 text-xs"
                              >
                                {selected ? (
                                  <>
                                    <Check className="h-3 w-3" aria-hidden="true" />
                                    Quitar
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" aria-hidden="true" />
                                    Añadir
                                  </>
                                )}
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </div>

              {/* Vista compacta móvil/tablet */}
              <ul className="divide-y divide-border lg:hidden">
                {measures.map((m) => {
                  const selected = selectedMeasureIds.includes(m.id_intervencion);
                  return (
                    <li key={`${m.id_intervencion}-m`} className="space-y-2 px-4 py-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-xs font-semibold text-foreground">
                            {m.nombre}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {m.id_zona} · {AMENAZA_CONTRACT_META[m.tipo_amenaza].shortLabel}{' '}
                            · {m.alcance}
                          </p>
                        </div>
                        <span className="tabular-nums text-xs font-medium text-foreground">
                          {formatCOP(m.costo_estimado_cop)}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          {formatNumber(m.inmuebles_objetivo.length)} inm. ·{' '}
                          {m.estado_candidata.replaceAll('_', ' ')}
                        </span>
                        <div className="flex gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => onInspectMeasure(m)}
                          >
                            Detalle
                          </Button>
                          <Button
                            type="button"
                            variant={selected ? 'primary' : 'outline'}
                            size="sm"
                            disabled={!m.elegible}
                            className="h-7 px-2 text-xs"
                            onClick={() => onToggleMeasure(m.id_intervencion)}
                          >
                            {selected ? 'Quitar' : 'Añadir'}
                          </Button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs">
                <span className="tabular-nums text-muted-foreground">
                  Página {page} de {totalPages} · {formatNumber(totalCount)} medidas
                  candidatas
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page <= 1}
                    onClick={() => onPageChange(page - 1)}
                    className="h-7 gap-1 px-2 text-xs"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Anterior
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={page >= totalPages}
                    onClick={() => onPageChange(page + 1)}
                    className="h-7 gap-1 px-2 text-xs"
                  >
                    Siguiente
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      ) : null}
    </Card>
  );
}
