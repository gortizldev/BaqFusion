import { ArrowUpRight, Filter, Info } from 'lucide-react';
import { Link } from 'react-router-dom';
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
import type { PriorityZoneSnapshot } from '@/types/dashboard';
import type { UserRole } from '@/types/domain';
import { AMENAZA_CONTRACT_META, DISPLAY_RISK_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

interface PriorityZonesTableProps {
  zones: PriorityZoneSnapshot[];
  role: UserRole;
  selectedZoneId: string | null;
  onSelectZone: (zoneId: string | null) => void;
}

export function PriorityZonesTable({
  zones,
  role,
  selectedZoneId,
  onSelectZone,
}: PriorityZonesTableProps) {
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle>
              Zonas prioritarias (ranking PLAN-001 · {zones.length} de 14)
            </CardTitle>
            <CardDescription>
              Ordenadas según criterio preventivo de PLAN-001 (mayor prioridad por primer
              candidato en ranking). Solo agregados zonales, sin datos de hogares.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="petrol">Orden oficial PLAN-001</Badge>
            <Badge variant="outline">Localidad: pendiente API-001</Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-0">
        {zones.length === 0 ? (
          <div className="px-6 py-8 text-center text-sm text-muted-foreground">
            No hay zonas disponibles para los filtros seleccionados.
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-secondary/50 hover:bg-secondary/50">
                    <TableHead className="px-4">Prioridad</TableHead>
                    <TableHead className="px-3">Zona</TableHead>
                    <TableHead className="px-3">Localidad</TableHead>
                    <TableHead className="px-3">Amenaza</TableHead>
                    <TableHead className="px-3 text-right">Inmuebles</TableHead>
                    <TableHead className="px-3 text-right">Personas</TableHead>
                    <TableHead className="px-3">Indicadores de riesgo (pares)</TableHead>
                    {role === 'funcionario' ? (
                      <TableHead className="px-3 text-right">Insp. urgentes</TableHead>
                    ) : null}
                    <TableHead className="px-4 text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {zones.map((zone) => {
                    const amenazaMeta = AMENAZA_CONTRACT_META[zone.tipo_amenaza];
                    const AmenazaIcon = amenazaMeta.icon;
                    const isSelected = selectedZoneId === zone.id_zona;
                    return (
                      <TableRow
                        key={zone.id_zona}
                        className={cn(isSelected && 'bg-accent/45')}
                      >
                        <TableCell className="px-4 py-3 tabular-nums">
                          <Badge variant={zone.orden <= 3 ? 'petrol' : 'outline'}>
                            #{zone.orden}
                          </Badge>
                        </TableCell>
                        <TableCell className="px-3 py-3">
                          <p className="font-semibold text-foreground">{zone.id_zona}</p>
                          {zone.pares_secundarios > 0 ? (
                            <p className="text-[11px] text-muted-foreground">
                              +{zone.pares_secundarios} pares secundarios
                            </p>
                          ) : null}
                        </TableCell>
                        <TableCell className="px-3 py-3 text-xs text-muted-foreground">
                          {zone.localidad ?? 'No publicada'}
                        </TableCell>
                        <TableCell className="px-3 py-3">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-xs font-medium',
                              amenazaMeta.softClasses,
                            )}
                          >
                            <AmenazaIcon className="h-3.5 w-3.5" aria-hidden="true" />
                            {amenazaMeta.shortLabel}
                          </span>
                        </TableCell>
                        <TableCell className="px-3 py-3 text-right tabular-nums text-sm font-semibold text-foreground">
                          {formatNumber(zone.inmuebles)}
                        </TableCell>
                        <TableCell className="px-3 py-3 text-right tabular-nums text-sm text-foreground">
                          {formatNumber(zone.personas)}
                        </TableCell>
                        <TableCell className="px-3 py-3">
                          <div className="flex flex-wrap items-center gap-1 text-[11px] tabular-nums">
                            <span
                              className={cn(
                                'rounded border px-1.5 py-0.5 font-semibold',
                                DISPLAY_RISK_META.alto.badgeClasses,
                              )}
                            >
                              {zone.riesgo.alto} alto
                            </span>
                            <span
                              className={cn(
                                'rounded border px-1.5 py-0.5 font-medium',
                                DISPLAY_RISK_META.moderado.badgeClasses,
                              )}
                            >
                              {zone.riesgo.moderado} mod.
                            </span>
                            <span
                              className={cn(
                                'rounded border px-1.5 py-0.5',
                                DISPLAY_RISK_META.bajo.badgeClasses,
                              )}
                            >
                              {zone.riesgo.bajo} bajo
                            </span>
                            <span className="rounded border border-border bg-background px-1.5 py-0.5 text-muted-foreground">
                              {zone.riesgo.critico} crít.
                            </span>
                            {zone.riesgo.no_evaluable > 0 ? (
                              <span
                                className={cn(
                                  'rounded border px-1.5 py-0.5',
                                  DISPLAY_RISK_META.no_evaluable.badgeClasses,
                                )}
                              >
                                {zone.riesgo.no_evaluable} no eval.
                              </span>
                            ) : null}
                          </div>
                        </TableCell>
                        {role === 'funcionario' ? (
                          <TableCell className="px-3 py-3 text-right tabular-nums text-xs">
                            <span className="font-semibold text-foreground">
                              {formatNumber(zone.inspecciones_urgentes)}
                            </span>
                            <span className="block text-[11px] text-muted-foreground">
                              de {formatNumber(zone.inspecciones_requeridas)} req.
                            </span>
                          </TableCell>
                        ) : null}
                        <TableCell className="px-4 py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant={isSelected ? 'primary' : 'outline'}
                              size="sm"
                              className="h-7 gap-1 px-2 text-xs"
                              onClick={() =>
                                onSelectZone(isSelected ? null : zone.id_zona)
                              }
                            >
                              <Filter className="h-3 w-3" aria-hidden="true" />
                              {isSelected ? 'Quitar' : 'Filtrar'}
                            </Button>
                            <Link
                              to="/mapa-riesgos"
                              className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2 text-xs font-medium text-foreground transition hover:bg-secondary"
                              aria-label={`Ver zona ${zone.id_zona} en mapa de riesgos`}
                            >
                              Mapa
                              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                            </Link>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Vista móvil */}
            <ul className="divide-y divide-border md:hidden">
              {zones.map((zone) => {
                const amenazaMeta = AMENAZA_CONTRACT_META[zone.tipo_amenaza];
                const AmenazaIcon = amenazaMeta.icon;
                const isSelected = selectedZoneId === zone.id_zona;
                return (
                  <li key={zone.id_zona} className="space-y-2.5 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant={zone.orden <= 3 ? 'petrol' : 'outline'}>
                          #{zone.orden}
                        </Badge>
                        <span className="font-semibold text-foreground">
                          {zone.id_zona}
                        </span>
                      </div>
                      <span
                        className={cn(
                          'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                          amenazaMeta.softClasses,
                        )}
                      >
                        <AmenazaIcon className="h-3 w-3" aria-hidden="true" />
                        {amenazaMeta.shortLabel}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground tabular-nums">
                      <span>
                        Localidad: {zone.localidad ?? 'No publicada'}
                      </span>
                      <span>
                        {formatNumber(zone.inmuebles)} inm. ·{' '}
                        {formatNumber(zone.personas)} pers.
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1 text-[11px] tabular-nums">
                      <span
                        className={cn(
                          'rounded border px-1.5 py-0.5 font-semibold',
                          DISPLAY_RISK_META.alto.badgeClasses,
                        )}
                      >
                        {zone.riesgo.alto} alto
                      </span>
                      <span
                        className={cn(
                          'rounded border px-1.5 py-0.5',
                          DISPLAY_RISK_META.moderado.badgeClasses,
                        )}
                      >
                        {zone.riesgo.moderado} mod.
                      </span>
                      <span
                        className={cn(
                          'rounded border px-1.5 py-0.5',
                          DISPLAY_RISK_META.bajo.badgeClasses,
                        )}
                      >
                        {zone.riesgo.bajo} bajo
                      </span>
                      <span className="rounded border border-border bg-background px-1.5 py-0.5 text-muted-foreground">
                        {zone.riesgo.critico} crít.
                      </span>
                      <span
                        className={cn(
                          'rounded border px-1.5 py-0.5',
                          DISPLAY_RISK_META.no_evaluable.badgeClasses,
                        )}
                      >
                        {zone.riesgo.no_evaluable} no eval.
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1">
                      <Button
                        type="button"
                        variant={isSelected ? 'primary' : 'outline'}
                        size="sm"
                        className="h-7 gap-1 px-2.5 text-xs"
                        onClick={() => onSelectZone(isSelected ? null : zone.id_zona)}
                      >
                        <Filter className="h-3 w-3" aria-hidden="true" />
                        {isSelected ? 'Quitar filtro' : 'Filtrar zona'}
                      </Button>
                      <Link
                        to="/mapa-riesgos"
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground"
                      >
                        Ver en mapa
                        <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}

        <div className="mx-4 mb-4 flex items-start gap-2 rounded-lg border border-border bg-secondary/45 px-3 py-2 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-foreground">
              Criterio metodológico PLAN-001:
            </strong>{' '}
            el ranking zonal no se inventa en el frontend; proviene del orden de primera
            aparición en la priorización preventiva de Intelligence. Algunas zonas (como{' '}
            <code className="font-mono">ZI-05</code> y{' '}
            <code className="font-mono">ZD-04</code>) evalúan pares secundarios de otra
            amenaza además de sus inmuebles declarados.
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
