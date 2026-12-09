import {
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Eye,
  MapPin,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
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
import type { PropertyDrawerTab } from '@/hooks/usePropertyIntelligence';
import type { AmenazaCodigo } from '@/types/contracts';
import type { PropertyEvaluationRow } from '@/types/properties';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

interface PropertiesRankingTableProps {
  rows: PropertyEvaluationRow[];
  totalRows: number;
  page: number;
  totalPages: number;
  onPageChange: (nextPage: number) => void;
  onSelectProperty: (
    idInmueble: string,
    tab: PropertyDrawerTab,
    amenaza: AmenazaCodigo,
  ) => void;
}

function formatPersonasCell(row: PropertyEvaluationRow): string {
  const { estado_poblacion, num_personas } = row.inmueble.poblacion;
  if (estado_poblacion === 'no_aplica') return 'No aplica (comercial)';
  if (num_personas === null) return 'Sin información';
  return `${formatNumber(num_personas)} pers.`;
}

function resolveQualityLabel(row: PropertyEvaluationRow): {
  label: string;
  variant: 'petrol' | 'outline' | 'pending';
} {
  const q = row.inmueble.calidad;
  if (q.estado_estructural_datos === 'incompleta') {
    return { label: 'Estructura incompleta', variant: 'pending' };
  }
  if (
    q.estado_geoespacial !== 'zona_declarada_confirmada' ||
    row.inmueble.cruce.multiples_zonas
  ) {
    return { label: 'Con observación espacial', variant: 'outline' };
  }
  return { label: 'Completa', variant: 'petrol' };
}

export function PropertiesRankingTable({
  rows,
  totalRows,
  page,
  totalPages,
  onPageChange,
  onSelectProperty,
}: PropertiesRankingTableProps) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>
              Listado y ranking explicable ({totalRows} evaluaciones inmueble–amenaza)
            </CardTitle>
            <CardDescription>
              Ordenado por puntaje descendente y desempate contractual (ID inmueble,
              amenaza). Un inmueble puede figurar en múltiples filas cuando converge más de
              una amenaza; la posición de riesgo no equivale a la prioridad de inspección.
            </CardDescription>
          </div>
          <Badge variant="petrol">Granularidad: inmueble × amenaza</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-0">
        {/* Vista escritorio/tabla */}
        <div className="hidden overflow-x-auto lg:block">
          <Table>
            <TableHeader>
              <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                <TableHead className="px-4">Posición</TableHead>
                <TableHead className="px-3">Inmueble</TableHead>
                <TableHead className="px-3">Barrio / Localidad</TableHead>
                <TableHead className="px-3">Amenaza</TableHead>
                <TableHead className="px-3">Índice (0–100)</TableHead>
                <TableHead className="px-3">Nivel de riesgo</TableHead>
                <TableHead className="px-3 text-right">Personas</TableHead>
                <TableHead className="px-3">Prioridad inspección</TableHead>
                <TableHead className="px-3">Calidad</TableHead>
                <TableHead className="px-4 text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const { inmueble: inm, evaluacion: ev } = row;
                const amenazaMeta = AMENAZA_CONTRACT_META[ev.tipo_amenaza];
                const AmenazaIcon = amenazaMeta.icon;
                const displayState = resolveDisplayRiskState(
                  ev.estado_evaluacion,
                  ev.nivel,
                );
                const riskDisplayMeta = DISPLAY_RISK_META[displayState];
                const RiskIcon = riskDisplayMeta.icon;
                const inspMeta = inm.calidad.prioridad_inspeccion
                  ? PRIORIDAD_META[inm.calidad.prioridad_inspeccion]
                  : null;
                const qualityMeta = resolveQualityLabel(row);
                const scoreWidth =
                  ev.puntaje !== null ? Math.max(4, Math.min(100, ev.puntaje)) : 0;

                return (
                  <TableRow key={`${inm.id_inmueble}-${ev.tipo_amenaza}`}>
                    <TableCell className="px-4 py-3 tabular-nums">
                      {row.posicion !== null ? (
                        <Badge variant={row.posicion <= 3 ? 'petrol' : 'outline'}>
                          #{row.posicion}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sin posición
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectProperty(inm.id_inmueble, 'ficha', ev.tipo_amenaza)
                        }
                        className="font-semibold text-primary hover:underline dark:text-petrol-300"
                      >
                        {inm.id_inmueble}
                      </button>
                      <div className="mt-0.5 flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
                        <span>{inm.id_zona_declarada}</span>
                        {row.totalEvaluacionesInmueble > 1 ? (
                          <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                            Multiamenaza ({row.totalEvaluacionesInmueble})
                          </Badge>
                        ) : null}
                      </div>
                    </TableCell>

                    <TableCell className="px-3 py-3 text-xs">
                      <p className="font-medium text-foreground">{inm.barrio}</p>
                      <p className="text-muted-foreground">{inm.localidad}</p>
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium',
                          amenazaMeta.softClasses,
                        )}
                      >
                        <AmenazaIcon className="h-3.5 w-3.5" aria-hidden="true" />
                        {amenazaMeta.shortLabel}
                      </span>
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      {ev.puntaje !== null ? (
                        <div className="w-28 space-y-1">
                          <span className="tabular-nums text-sm font-bold text-foreground">
                            {ev.puntaje.toFixed(2)}
                          </span>
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
                            aria-hidden="true"
                          >
                            <div
                              style={{
                                width: `${scoreWidth}%`,
                                backgroundColor: riskDisplayMeta.colorHex,
                              }}
                              className="h-full rounded-full"
                            />
                          </div>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-muted-foreground">
                          {ev.estado_evaluacion === 'pendiente'
                            ? 'Pendiente'
                            : 'No evaluable'}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      {ev.nivel ? (
                        <RiskLevelBadge level={ev.nivel} />
                      ) : (
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                            riskDisplayMeta.badgeClasses,
                          )}
                        >
                          <RiskIcon className="h-3.5 w-3.5" aria-hidden="true" />
                          {riskDisplayMeta.label}
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-3 py-3 text-right tabular-nums text-xs text-foreground">
                      {formatPersonasCell(row)}
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      {inspMeta ? (
                        <span
                          className={cn(
                            'inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                            inspMeta.badgeClasses,
                          )}
                        >
                          {inspMeta.label}
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sin información
                        </span>
                      )}
                    </TableCell>

                    <TableCell className="px-3 py-3">
                      <Badge variant={qualityMeta.variant}>{qualityMeta.label}</Badge>
                    </TableCell>

                    <TableCell className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() =>
                            onSelectProperty(inm.id_inmueble, 'ficha', ev.tipo_amenaza)
                          }
                        >
                          <Eye className="h-3 w-3" aria-hidden="true" />
                          Ficha
                        </Button>
                        <Button
                          type="button"
                          variant="primary"
                          size="sm"
                          className="h-7 gap-1 px-2 text-xs"
                          onClick={() =>
                            onSelectProperty(inm.id_inmueble, 'explain', ev.tipo_amenaza)
                          }
                        >
                          <Sparkles className="h-3 w-3" aria-hidden="true" />
                          BAQ Explain
                        </Button>
                        <Link
                          to={`/mapa-riesgos?focus=inmueble:${encodeURIComponent(inm.id_inmueble)}`}
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-secondary"
                          aria-label={`Localizar ${inm.id_inmueble} en el mapa`}
                        >
                          <MapPin className="h-3 w-3" aria-hidden="true" />
                          Mapa
                        </Link>
                        <Link
                          to="/planes-prevencion"
                          className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground hover:bg-secondary"
                          aria-label={`Consultar planificación preventiva para ${inm.id_inmueble}`}
                        >
                          <ClipboardList className="h-3 w-3" aria-hidden="true" />
                          Plan
                        </Link>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>

        {/* Vista móvil y tablet */}
        <ul className="divide-y divide-border lg:hidden">
          {rows.map((row) => {
            const { inmueble: inm, evaluacion: ev } = row;
            const amenazaMeta = AMENAZA_CONTRACT_META[ev.tipo_amenaza];
            const displayState = resolveDisplayRiskState(
              ev.estado_evaluacion,
              ev.nivel,
            );
            const riskDisplayMeta = DISPLAY_RISK_META[displayState];
            const inspMeta = inm.calidad.prioridad_inspeccion
              ? PRIORIDAD_META[inm.calidad.prioridad_inspeccion]
              : null;

            return (
              <li
                key={`${inm.id_inmueble}-${ev.tipo_amenaza}-mobile`}
                className="space-y-2.5 px-4 py-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {row.posicion !== null ? (
                        <Badge variant="petrol">#{row.posicion}</Badge>
                      ) : (
                        <Badge variant="outline">Sin posición</Badge>
                      )}
                      <span className="font-semibold text-foreground">
                        {inm.id_inmueble}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {inm.barrio} · {inm.localidad} · {inm.id_zona_declarada}
                    </p>
                  </div>
                  <span
                    className={cn(
                      'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium',
                      riskDisplayMeta.badgeClasses,
                    )}
                  >
                    {riskDisplayMeta.label}
                    {ev.puntaje !== null ? ` (${ev.puntaje.toFixed(1)})` : ''}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span
                    className={cn(
                      'rounded-md border px-2 py-0.5 font-medium',
                      amenazaMeta.softClasses,
                    )}
                  >
                    {amenazaMeta.shortLabel}
                  </span>
                  {inspMeta ? (
                    <span
                      className={cn(
                        'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
                        inspMeta.badgeClasses,
                      )}
                    >
                      Inspección: {inspMeta.label}
                    </span>
                  ) : null}
                  <span className="tabular-nums text-muted-foreground">
                    {formatPersonasCell(row)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-7 gap-1 px-2.5 text-xs"
                    onClick={() =>
                      onSelectProperty(inm.id_inmueble, 'ficha', ev.tipo_amenaza)
                    }
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    Ficha
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    className="h-7 gap-1 px-2.5 text-xs"
                    onClick={() =>
                      onSelectProperty(inm.id_inmueble, 'explain', ev.tipo_amenaza)
                    }
                  >
                    <Sparkles className="h-3 w-3" aria-hidden="true" />
                    BAQ Explain
                  </Button>
                  <Link
                    to={`/mapa-riesgos?focus=inmueble:${encodeURIComponent(inm.id_inmueble)}`}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground"
                  >
                    <MapPin className="h-3 w-3" aria-hidden="true" />
                    Mapa
                  </Link>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Paginación */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-3 text-xs">
          <span className="tabular-nums text-muted-foreground">
            Página {page} de {totalPages} · {totalRows} evaluaciones en total
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="h-8 gap-1 px-2.5 text-xs"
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
              className="h-8 gap-1 px-2.5 text-xs"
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
