import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Calendar,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Lock,
  ShieldCheck,
  SlidersHorizontal,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type {
  FichaInmuebleDTO,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  SelectedMapEntity,
  ZonaOperativaProperties,
  ZonaPublicaProperties,
} from '@/types/contracts';
import type { UserRole } from '@/types/domain';
import { cn } from '@/utils/cn';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  NIVEL_AMENAZA_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { formatNumber } from '@/utils/format';

interface EntityDetailPanelProps {
  role: UserRole;
  selectedEntity: SelectedMapEntity;
  fichaInmueble: FichaInmuebleDTO | null;
  fichaLoading?: boolean;
  fichaError?: string;
  selectedZone: ZonaPublicaProperties | ZonaOperativaProperties | null;
  zonePublicIndicator: IndicadorPublicoItemDTO | null;
  zoneOperationalIndicator: IndicadorOperativoItemDTO | null;
  onClose: () => void;
}

function formatNullableMetric(value: number | null, suffix = ''): string {
  if (value === null || value === undefined) {
    return 'Sin información';
  }
  return `${formatNumber(value)}${suffix}`;
}

export function EntityDetailPanel({
  role,
  selectedEntity,
  fichaInmueble,
  fichaLoading = false,
  fichaError = '',
  selectedZone,
  zonePublicIndicator,
  zoneOperationalIndicator,
  onClose,
}: EntityDetailPanelProps) {
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    if (!selectedEntity) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedEntity, onClose]);

  if (!selectedEntity) {
    return null;
  }

  const renderPropertyContent = () => {
    if (role !== 'funcionario') {
      return null;
    }

    if (fichaLoading && !fichaInmueble) {
      return (
        <p role="status" className="py-6 text-xs text-muted-foreground">
          Cargando ficha territorial desde FastAPI…
        </p>
      );
    }

    if (fichaError && !fichaInmueble) {
      return (
        <p
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground"
        >
          {fichaError}
        </p>
      );
    }

    if (!fichaInmueble) {
      return null;
    }

    const { inmueble, evaluaciones, nota_intervenciones } = fichaInmueble;
    const evaluacion = evaluaciones[0];
    const amenazaMeta = AMENAZA_CONTRACT_META[inmueble.tipo_amenaza];
    const amenazaNivelMeta = NIVEL_AMENAZA_META[inmueble.nivel_amenaza];
    const displayRisk = resolveDisplayRiskState(
      evaluacion.estado_evaluacion,
      evaluacion.nivel,
    );
    const riskMeta = DISPLAY_RISK_META[displayRisk];
    const RiskIcon = riskMeta.icon;
    const ThreatIcon = amenazaMeta.icon;

    const inspPriority = inmueble.calidad.prioridad_inspeccion;
    const intPriority = evaluacion.prioridad_intervencion;

    return (
      <div className="space-y-4">
        {/* Encabezado identificador */}
        <div className="space-y-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="petrol">
              <Building2 className="h-3 w-3" aria-hidden="true" />
              {inmueble.id_inmueble}
            </Badge>
            <Badge variant="neutral">{inmueble.uso}</Badge>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                amenazaMeta.softClasses,
              )}
            >
              <ThreatIcon className="h-3 w-3" aria-hidden="true" />
              {amenazaMeta.shortLabel}
            </span>
          </div>

          <div>
            <h2 className="text-base font-bold text-foreground">
              Barrio {inmueble.barrio}
            </h2>
            <p className="text-xs text-muted-foreground">
              Zona declarada: <strong>{inmueble.id_zona_declarada}</strong> · Localidad{' '}
              {inmueble.localidad}
            </p>
          </div>
        </div>

        {/* Nivel de amenaza vs Nivel y puntaje de riesgo */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Amenaza territorial
            </p>
            <span
              className={cn(
                'mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold',
                amenazaNivelMeta.badgeClasses,
              )}
            >
              {amenazaNivelMeta.label}
            </span>
          </div>

          <div className="rounded-lg border border-border bg-secondary/40 p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Riesgo ({evaluacion.estado_evaluacion === 'evaluable' ? 'RISK-001' : evaluacion.estado_evaluacion})
            </p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span
                className={cn(
                  'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold',
                  riskMeta.badgeClasses,
                )}
              >
                <RiskIcon className="h-3 w-3" aria-hidden="true" />
                {riskMeta.label}
              </span>
              <span className="tabular-nums text-xs font-bold text-foreground">
                {evaluacion.puntaje != null ? `${evaluacion.puntaje.toFixed(2)}/100` : 'Pendiente'}
              </span>
            </div>
          </div>
        </div>

        {evaluacion.motivo_evaluacion ? (
          <div className="rounded-lg border border-border bg-muted/60 px-3 py-2 text-xs text-foreground">
            <strong>Motivo de estado:</strong> {evaluacion.motivo_evaluacion}
          </div>
        ) : null}

        {/* Componentes del modelo */}
        <div className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Componentes de riesgo
            </h3>
            <Badge variant="pending" className="text-[10px]">
              Motor RISK-001
            </Badge>
          </div>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div className="rounded-md bg-secondary/50 p-2">
              <p className="text-[10px] text-muted-foreground">Vuln. física</p>
              <p className="tabular-nums text-sm font-semibold text-foreground">
                {evaluacion.componentes.vulnerabilidad_fisica != null
                  ? evaluacion.componentes.vulnerabilidad_fisica.toFixed(2)
                  : 'Pendiente'}
              </p>
            </div>
            <div className="rounded-md bg-secondary/50 p-2">
              <p className="text-[10px] text-muted-foreground">Vuln. social</p>
              <p className="tabular-nums text-sm font-semibold text-foreground">
                {evaluacion.componentes.vulnerabilidad_social != null
                  ? evaluacion.componentes.vulnerabilidad_social.toFixed(2)
                  : 'Pendiente'}
              </p>
            </div>
            <div className="rounded-md bg-secondary/50 p-2">
              <p className="text-[10px] text-muted-foreground">Exposición</p>
              <p className="tabular-nums text-sm font-semibold text-foreground">
                {evaluacion.componentes.exposicion != null
                  ? evaluacion.componentes.exposicion.toFixed(2)
                  : 'Pendiente'}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground">
            El puntaje orienta priorización preventiva; no representa probabilidad de
            desastre.
          </p>
        </div>

        {/* Factores explicativos */}
        <div className="space-y-1.5">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Factores explicativos
          </h3>
          {evaluacion.factores.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-2.5 text-xs text-muted-foreground">
              Pendiente de cálculo explicable en RISK-001 por evidencia incompleta o
              inspección pendiente.
            </p>
          ) : (
            <ul className="space-y-1.5">
              {evaluacion.factores.map((factor) => (
                <li
                  key={factor.codigo}
                  className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs"
                >
                  <div className="flex items-center justify-between gap-2 font-medium text-foreground">
                    <span>{factor.componente.replace('_', ' ')}</span>
                    <span className="tabular-nums text-[11px] text-primary">
                      Peso {factor.peso ?? '—'}
                    </span>
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {factor.descripcion}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Población agregada autorizada */}
        <div className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <Users className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Población agregada autorizada
            </h3>
            <Badge variant="neutral" className="text-[10px]">
              {inmueble.poblacion.estado_poblacion}
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Hogares:</span>
              <span className="tabular-nums font-medium">
                {formatNullableMetric(inmueble.poblacion.num_hogares)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Personas:</span>
              <span className="tabular-nums font-medium">
                {formatNullableMetric(inmueble.poblacion.num_personas)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Menores de 5:</span>
              <span className="tabular-nums font-medium">
                {formatNullableMetric(inmueble.poblacion.menores_5)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-muted-foreground">Adultos mayores:</span>
              <span className="tabular-nums font-medium">
                {formatNullableMetric(inmueble.poblacion.adultos_mayores)}
              </span>
            </div>
            <div className="col-span-2 flex justify-between">
              <span className="text-muted-foreground">Personas con discapacidad:</span>
              <span className="tabular-nums font-medium">
                {formatNullableMetric(inmueble.poblacion.personas_discapacidad)}
              </span>
            </div>
          </div>
        </div>

        {/* BAQ Data Confidence */}
        <div className="space-y-2 rounded-lg border border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              BAQ Data Confidence
            </h3>
            <Badge variant="petrol" className="text-[10px]">
              DATA-002
            </Badge>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[11px]">
            <div className="rounded bg-secondary/50 px-2 py-1">
              <span className="text-muted-foreground">Estructura: </span>
              <strong className="text-foreground">
                {inmueble.calidad.estado_estructural_datos}
              </strong>
            </div>
            <div className="rounded bg-secondary/50 px-2 py-1">
              <span className="text-muted-foreground">Inspección: </span>
              <strong className="text-foreground">
                {inmueble.calidad.estado_inspeccion.replace('_', ' ')}
              </strong>
            </div>
            <div className="rounded bg-secondary/50 px-2 py-1">
              <span className="text-muted-foreground">Cruce espacial: </span>
              <strong className="text-foreground">
                {inmueble.calidad.estado_geoespacial.replace(/_/g, ' ')}
              </strong>
            </div>
            <div className="rounded bg-secondary/50 px-2 py-1">
              <span className="text-muted-foreground">Coordenadas: </span>
              <strong className="text-foreground">
                {inmueble.calidad.estado_coordenadas}
              </strong>
            </div>
          </div>
          {inmueble.calidad.motivos.length > 0 ? (
            <div className="flex flex-wrap gap-1">
              {inmueble.calidad.motivos.map((motivo) => (
                <Badge key={motivo} variant="neutral" className="text-[10px]">
                  {motivo.replace(/_/g, ' ')}
                </Badge>
              ))}
            </div>
          ) : null}
        </div>

        {/* Prioridades separadas y fecha de evaluación */}
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-lg border border-border p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Prioridad intervención
            </p>
            {intPriority ? (
              <span
                className={cn(
                  'mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold',
                  PRIORIDAD_META[intPriority].badgeClasses,
                )}
              >
                {PRIORIDAD_META[intPriority].label}
              </span>
            ) : (
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Pendiente · RISK-001
              </p>
            )}
          </div>

          <div className="rounded-lg border border-border p-2.5">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
              Prioridad inspección
            </p>
            {inspPriority ? (
              <span
                className={cn(
                  'mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs font-semibold',
                  PRIORIDAD_META[inspPriority].badgeClasses,
                )}
              >
                {PRIORIDAD_META[inspPriority].label}
              </span>
            ) : (
              <p className="mt-1 text-xs font-medium text-muted-foreground">
                Sin prioridad
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-border bg-secondary/30 px-3 py-2 text-xs">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            Fecha de evaluación
          </span>
          <span className="font-medium text-foreground">
            {evaluacion.fecha_evaluacion
              ? evaluacion.fecha_evaluacion.slice(0, 10)
              : 'Pendiente'}
          </span>
        </div>

        {/* Intervenciones sugeridas (PLAN-001 cuando está conectado) */}
        <div className="space-y-1.5 rounded-lg border border-dashed border-border p-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold text-foreground">
              Intervenciones sugeridas
            </h3>
            <Badge
              variant={
                fichaInmueble.intervenciones_sugeridas &&
                fichaInmueble.intervenciones_sugeridas.length > 0
                  ? 'petrol'
                  : 'pending'
              }
              className="text-[10px]"
            >
              <Clock className="h-3 w-3" aria-hidden="true" />
              {fichaInmueble.intervenciones_sugeridas &&
              fichaInmueble.intervenciones_sugeridas.length > 0
                ? 'PLAN-001'
                : 'Sin asignación directa'}
            </Badge>
          </div>
          {fichaInmueble.intervenciones_sugeridas &&
          fichaInmueble.intervenciones_sugeridas.length > 0 ? (
            <ul className="space-y-1 text-[11px] text-foreground">
              {fichaInmueble.intervenciones_sugeridas.map((item) => (
                <li key={item} className="rounded bg-secondary/50 px-2 py-1">
                  {item}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            {nota_intervenciones}
          </p>
        </div>

        {/* Accesos a ficha completa, BAQ Planner y BAQ Field */}
        <div className="space-y-2 pt-1">
          <div className="grid grid-cols-2 gap-2">
            <Link to={`/inmuebles/${encodeURIComponent(inmueble.id_inmueble)}`}>
              <Button variant="secondary" size="sm" className="w-full justify-between text-xs">
                <span>Ficha completa</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
            <Link
              to={`/planes-prevencion?zona=${encodeURIComponent(inmueble.id_zona_declarada)}&inmueble=${encodeURIComponent(inmueble.id_inmueble)}`}
            >
              <Button variant="primary" size="sm" className="w-full justify-between text-xs">
                <span className="inline-flex items-center gap-1">
                  <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                  BAQ Planner
                </span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
          <Link
            to={`/visitas-campo?inmueble=${encodeURIComponent(inmueble.id_inmueble)}&accion=programar`}
            className="block"
          >
            <Button variant="outline" size="sm" className="w-full justify-between text-xs">
              <span>Abrir en BAQ Field (Visitas)</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>
    );
  };

  const renderZoneContent = () => {
    if (!selectedZone) return null;

    const amenazaMeta = AMENAZA_CONTRACT_META[selectedZone.tipo_amenaza];
    const threatLevelMeta = NIVEL_AMENAZA_META[selectedZone.nivel_amenaza];
    const ThreatIcon = amenazaMeta.icon;

    const isSuppressed =
      role === 'publico' && zonePublicIndicator?.estado === 'suprimido';

    return (
      <div className="space-y-4">
        <div className="space-y-2 border-b border-border pb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge variant="petrol">
              <Layers className="h-3 w-3" aria-hidden="true" />
              {selectedZone.id_zona}
            </Badge>
            <span
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium',
                amenazaMeta.softClasses,
              )}
            >
              <ThreatIcon className="h-3 w-3" aria-hidden="true" />
              {amenazaMeta.shortLabel}
            </span>
          </div>
          <h2 className="text-base font-bold text-foreground">
            {selectedZone.nombre_zona}
          </h2>
          <p className="text-xs text-muted-foreground">
            Localidad {selectedZone.localidad} ·{' '}
            <span
              className={cn(
                'inline-flex rounded border px-1.5 py-0.2 text-[10px] font-semibold',
                threatLevelMeta.badgeClasses,
              )}
            >
              {threatLevelMeta.label}
            </span>
          </p>
        </div>

        {role === 'publico' ? (
          <div className="space-y-3">
            <div className="flex items-start gap-2 rounded-lg border border-primary/25 bg-primary/5 p-3 text-xs text-foreground">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <p>
                <strong>Consulta pública agregada:</strong> esta ficha expone solo
                estadísticas autorizadas por zona, sin coordenadas ni datos de hogares.
              </p>
            </div>

            {isSuppressed ? (
              <div
                role="status"
                className="rounded-lg border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-foreground"
              >
                <p className="font-semibold">Dato protegido</p>
                <p className="mt-1 text-muted-foreground">
                  Los conteos de esta zona han sido suprimidos para prevenir
                  reidentificación entre filtros (regla de privacidad{' '}
                  <code>estado: suprimido</code>).
                </p>
              </div>
            ) : zonePublicIndicator ? (
              <div className="grid grid-cols-2 gap-2.5 text-xs">
                <div className="rounded-lg border border-border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Inmuebles en zona</p>
                  <p className="tabular-nums text-lg font-bold text-foreground">
                    {formatNullableMetric(zonePublicIndicator.inmuebles)}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Población agregada</p>
                  <p className="tabular-nums text-lg font-bold text-foreground">
                    {formatNullableMetric(zonePublicIndicator.personas)}
                  </p>
                </div>
              </div>
            ) : null}

            <Link to="/consulta-publica">
              <Button variant="secondary" size="sm" className="w-full justify-between">
                Ver detalle en Consulta pública
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            {'barrios' in selectedZone && selectedZone.barrios.length > 0 ? (
              <div className="space-y-1">
                <p className="font-semibold text-muted-foreground">
                  Barrios normalizados en la zona
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {selectedZone.barrios.map((b) => (
                    <Badge key={b} variant="neutral">
                      {b}
                    </Badge>
                  ))}
                </div>
              </div>
            ) : null}

            {zoneOperationalIndicator ? (
              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-lg border border-border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Inmuebles</p>
                  <p className="tabular-nums text-lg font-bold text-foreground">
                    {formatNumber(zoneOperationalIndicator.inmuebles)}
                  </p>
                </div>
                <div className="rounded-lg border border-border p-2.5">
                  <p className="text-[11px] text-muted-foreground">Personas</p>
                  <p className="tabular-nums text-lg font-bold text-foreground">
                    {formatNullableMetric(zoneOperationalIndicator.personas)}
                  </p>
                </div>
              </div>
            ) : null}

            {'umbral_lluvia_mm_h' in selectedZone ? (
              <div className="flex justify-between rounded-lg border border-border bg-secondary/30 px-3 py-2">
                <span className="text-muted-foreground">Umbral lluvia referencia:</span>
                <span className="font-semibold text-foreground">
                  {selectedZone.umbral_lluvia_mm_h != null
                    ? `${selectedZone.umbral_lluvia_mm_h} mm/h`
                    : 'Sin información'}
                </span>
              </div>
            ) : null}

            <Link to="/planes-prevencion">
              <Button variant="primary" size="sm" className="w-full justify-between">
                Ver plan preventivo por zona
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </Link>
          </div>
        )}
      </div>
    );
  };

  return (
    <aside
      role="region"
      aria-label="Panel contextual del elemento seleccionado"
      className={cn(
        // Móvil y tableta: hoja inferior deslizable; Escritorio: panel lateral derecho
        'fixed inset-x-0 bottom-0 z-30 flex flex-col rounded-t-2xl border-t border-border bg-card shadow-2xl transition-all lg:static lg:inset-auto lg:h-full lg:w-[400px] lg:shrink-0 lg:rounded-none lg:border-l lg:border-t-0 lg:shadow-none xl:w-[420px]',
        mobileExpanded ? 'max-h-[82vh]' : 'max-h-[54vh] lg:max-h-full',
      )}
    >
      <div className="flex items-center justify-between border-b border-border px-4 py-2.5">
        <span className="text-xs font-semibold uppercase tracking-wider text-primary">
          {selectedEntity.kind === 'inmueble'
            ? 'Detalle operativo de inmueble'
            : 'Detalle territorial de zona'}
        </span>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMobileExpanded((prev) => !prev)}
            aria-label={
              mobileExpanded ? 'Contraer panel móvil' : 'Expandir panel móvil'
            }
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary lg:hidden"
          >
            {mobileExpanded ? (
              <ChevronDown className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronUp className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar panel de detalle"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-4">
        {selectedEntity.kind === 'inmueble'
          ? renderPropertyContent()
          : renderZoneContent()}
      </div>
    </aside>
  );
}
