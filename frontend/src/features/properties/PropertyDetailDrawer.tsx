import { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  Building2,
  ClipboardCheck,
  ClipboardList,
  Compass,
  MapPin,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { ReportLink } from '@/features/reports/ReportLink';
import { useTheme } from '@/app/providers/ThemeContext';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCOP } from '@/features/optimization/model';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas } from '@/features/map-explorer/MapCanvas';
import { BaqExplainPanel } from '@/features/properties/BaqExplainPanel';
import { PropertyInspectionQualityPanel } from '@/features/properties/PropertyInspectionQualityPanel';
import type { PropertyDrawerTab } from '@/hooks/usePropertyIntelligence';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type {
  AmenazaCodigo,
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  ZonasOperativasGeoJSON,
} from '@/types/contracts';
import type { PropertyAssociatedMeasure } from '@/types/properties';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { formatNumber } from '@/utils/format';

interface PropertyDetailDrawerProps {
  ficha: FichaInmuebleDTO | null;
  loading: boolean;
  error?: string | null;
  connectionLabel: string;
  associatedMeasures?: PropertyAssociatedMeasure[];
  mapContext?: {
    zonesGeoJSON: ZonasOperativasGeoJSON;
    caucesGeoJSON: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  };
  activeTab: PropertyDrawerTab;
  onTabChange: (tab: PropertyDrawerTab) => void;
  preferredAmenaza: AmenazaCodigo | null;
  onSelectAmenaza: (amenaza: AmenazaCodigo) => void;
  onClose: () => void;
}

const EMPTY_ZONES: ZonasOperativasGeoJSON = {
  type: 'FeatureCollection',
  features: [],
  meta: {
    version_contrato: '1.0.0',
    datos_sinteticos: true,
    fecha_corte: '—',
  },
};

const EMPTY_CAUCES: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties> = {
  type: 'FeatureCollection',
  features: [],
};

const EMPTY_STATIONS: GeoJsonFeatureCollection<
  GeoJsonPoint,
  EstacionLluviaFeatureProperties
> = {
  type: 'FeatureCollection',
  features: [],
};

function unknownText(value: string | number | null | undefined, suffix = ''): string {
  if (value === null || value === undefined || value === '') return 'Desconocido';
  return `${value}${suffix}`;
}

function boolLabel(value: boolean | null): string {
  if (value === null) return 'Desconocido';
  return value ? 'Sí' : 'No';
}

export function PropertyDetailDrawer({
  ficha,
  loading,
  error = null,
  connectionLabel,
  associatedMeasures = [],
  mapContext,
  activeTab,
  onTabChange,
  preferredAmenaza,
  onSelectAmenaza,
  onClose,
}: PropertyDetailDrawerProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const activeAmenaza: AmenazaCodigo = useMemo(() => {
    if (!ficha) return 'inundacion';
    if (
      preferredAmenaza &&
      ficha.evaluaciones.some((e) => e.tipo_amenaza === preferredAmenaza)
    ) {
      return preferredAmenaza;
    }
    return ficha.evaluaciones[0]?.tipo_amenaza ?? ficha.inmueble.tipo_amenaza;
  }, [ficha, preferredAmenaza]);

  const activeEvaluacion = useMemo(
    () =>
      ficha?.evaluaciones.find((e) => e.tipo_amenaza === activeAmenaza) ??
      ficha?.evaluaciones[0] ??
      null,
    [ficha, activeAmenaza],
  );

  // Preparar GeoJSON compacto desde la respuesta real de FastAPI para reutilizar MapCanvas
  const compactZones = useMemo(() => {
    const all = mapContext?.zonesGeoJSON ?? EMPTY_ZONES;
    if (!ficha) return all;
    const filtered = all.features.filter(
      (f) => f.properties.id_zona === ficha.inmueble.id_zona_declarada,
    );
    return {
      ...all,
      features: filtered.length > 0 ? filtered : all.features,
    };
  }, [ficha, mapContext]);

  const compactPointGeoJSON = useMemo<GeoJsonFeatureCollection<
    GeoJsonPoint,
    OperationalPropertyPointProperties
  > | null>(() => {
    const ubicacion = ficha?.inmueble.ubicacion;
    if (!ficha || !ubicacion || !activeEvaluacion) return null;
    const inm = ficha.inmueble;
    const state = resolveDisplayRiskState(
      activeEvaluacion.estado_evaluacion,
      activeEvaluacion.nivel,
    );
    return {
      type: 'FeatureCollection',
      features: [
        {
          type: 'Feature',
          id: inm.id_inmueble,
          geometry: ubicacion,
          properties: {
            id_inmueble: inm.id_inmueble,
            id_zona_declarada: inm.id_zona_declarada,
            barrio: inm.barrio,
            localidad: inm.localidad,
            tipo_amenaza: activeEvaluacion.tipo_amenaza,
            nivel_amenaza: inm.nivel_amenaza,
            puntaje: activeEvaluacion.puntaje,
            display_state: state,
            prioridad_inspeccion: inm.calidad.prioridad_inspeccion ?? 'baja',
            prioridad_intervencion: activeEvaluacion.prioridad_intervencion ?? 'pendiente',
            color_hex: DISPLAY_RISK_META[state].colorHex,
            is_pending_inspection: inm.calidad.reciente_pendiente_inspeccion,
          },
        },
      ],
    };
  }, [ficha, activeEvaluacion]);

  const layers = useMemo(() => createInitialLayerVisibility(), []);
  const cauces = mapContext?.caucesGeoJSON ?? EMPTY_CAUCES;
  const estaciones = EMPTY_STATIONS;

  if (!ficha && !loading && !error) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/50 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="property-drawer-title"
    >
      <div className="flex h-full w-full max-w-4xl flex-col overflow-hidden border-l border-border bg-background shadow-2xl">
        {/* Encabezado de la ficha */}
        <div className="border-b border-border bg-card px-5 py-4">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="petrol">{connectionLabel}</Badge>
                {ficha ? (
                  <Badge variant="outline">Corte {ficha.meta.fecha_corte}</Badge>
                ) : null}
                {activeEvaluacion ? (
                  <Badge variant="outline">
                    Modelo v{activeEvaluacion.version_modelo}
                  </Badge>
                ) : null}
              </div>

              <h2
                id="property-drawer-title"
                className="text-xl font-semibold tracking-tight text-foreground"
              >
                {loading
                  ? 'Cargando ficha del inmueble...'
                  : `Inmueble ${ficha?.inmueble.id_inmueble}`}
              </h2>

              {ficha ? (
                <p className="text-xs text-muted-foreground">
                  {ficha.inmueble.barrio} · {ficha.inmueble.localidad} · Zona declarada:{' '}
                  <strong className="text-foreground">
                    {ficha.inmueble.id_zona_declarada}
                  </strong>
                </p>
              ) : null}
            </div>

            <div className="flex flex-wrap justify-end gap-2">
              {ficha && <ReportLink label="Preparar ficha PDF" report={{ tipo: 'inmueble',
                id_inmueble: ficha.inmueble.id_inmueble, amenaza: preferredAmenaza ?? undefined }} />}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              aria-label="Cerrar ficha del inmueble"
              className="gap-1"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              Cerrar
            </Button>
            </div>
          </div>

          {ficha && activeEvaluacion ? (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              {ficha.evaluaciones.map((ev) => {
                const m = AMENAZA_CONTRACT_META[ev.tipo_amenaza];
                const Icon = m.icon;
                return (
                  <span
                    key={ev.tipo_amenaza}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium',
                      m.softClasses,
                    )}
                  >
                    <Icon className="h-3 w-3" aria-hidden="true" />
                    {m.shortLabel}
                  </span>
                );
              })}

              {activeEvaluacion.nivel ? (
                <RiskLevelBadge
                  level={activeEvaluacion.nivel}
                  score={activeEvaluacion.puntaje ?? undefined}
                />
              ) : (
                <Badge variant="pending">
                  {activeEvaluacion.estado_evaluacion === 'pendiente'
                    ? 'Evaluación pendiente'
                    : 'No evaluable'}
                </Badge>
              )}

              {ficha.inmueble.calidad.prioridad_inspeccion ? (
                <span
                  className={cn(
                    'rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                    PRIORIDAD_META[ficha.inmueble.calidad.prioridad_inspeccion]
                      .badgeClasses,
                  )}
                >
                  Inspección:{' '}
                  {PRIORIDAD_META[ficha.inmueble.calidad.prioridad_inspeccion].label}
                </span>
              ) : null}
            </div>
          ) : null}

          {/* Pestañas de navegación de la ficha */}
          <div
            role="tablist"
            aria-label="Secciones de la ficha individual"
            className="mt-4 flex flex-wrap gap-1.5 border-t border-border/70 pt-3"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ficha'}
              onClick={() => onTabChange('ficha')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                activeTab === 'ficha'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-background text-foreground hover:bg-secondary',
              )}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              Ficha física, social y mapa
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'explain'}
              onClick={() => onTabChange('explain')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                activeTab === 'explain'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-background text-foreground hover:bg-secondary',
              )}
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              BAQ Explain
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'calidad'}
              onClick={() => onTabChange('calidad')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors',
                activeTab === 'calidad'
                  ? 'bg-primary text-primary-foreground'
                  : 'border border-border bg-background text-foreground hover:bg-secondary',
              )}
            >
              <ClipboardCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Calidad e inspección
            </button>
          </div>
        </div>

        {/* Contenido desplazable */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {error ? (
            <p
              role="alert"
              className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-foreground"
            >
              {error}
            </p>
          ) : loading || !ficha ? (
            <p className="text-sm text-muted-foreground">Cargando detalle...</p>
          ) : activeTab === 'explain' ? (
            <BaqExplainPanel
              evaluaciones={ficha.evaluaciones}
              selectedAmenaza={activeAmenaza}
              onSelectAmenaza={onSelectAmenaza}
            />
          ) : activeTab === 'calidad' ? (
            <PropertyInspectionQualityPanel
              inmueble={ficha.inmueble}
              cruce={ficha.inmueble.cruce}
            />
          ) : (
            <div className="space-y-5">
              {/* Características físicas */}
              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base">Características físicas</CardTitle>
                  <CardDescription>
                    Atributos estructurales y de entorno registrados en DATA-002. Los campos
                    ausentes se muestran como Desconocido.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid gap-3 text-xs sm:grid-cols-2 md:grid-cols-3">
                  <div>
                    <span className="text-muted-foreground">Material predominante</span>
                    <p className="font-semibold text-foreground">
                      {unknownText(ficha.inmueble.material_predominante)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Estado estructural</span>
                    <p className="font-semibold text-foreground">
                      {unknownText(ficha.inmueble.estado_estructural)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Tipo de ocupación (uso)</span>
                    <p className="font-semibold text-foreground">{ficha.inmueble.uso}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Año de construcción</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.anio_construccion_aprox)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Área construida</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.area_construida_m2, ' m²')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Número de pisos</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.num_pisos)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Alcantarillado</span>
                    <p className="font-semibold text-foreground">
                      {boolLabel(ficha.inmueble.tiene_alcantarillado)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Muro de contención</span>
                    <p className="font-semibold text-foreground">
                      {boolLabel(ficha.inmueble.tiene_muro_contencion)}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Pendiente del terreno</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.pendiente_terreno_pct, '%')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Distancia a cauce</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.distancia_cauce_m, ' m')}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Distancia a vegetación</span>
                    <p className="tabular-nums font-semibold text-foreground">
                      {unknownText(ficha.inmueble.distancia_vegetacion_m, ' m')}
                    </p>
                  </div>
                </CardContent>
              </Card>

              {/* Información social agregada */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Users className="h-4 w-4 text-primary" aria-hidden="true" />
                      <CardTitle className="text-base">
                        Información social agregada (sin datos personales)
                      </CardTitle>
                    </div>
                    <Badge variant="outline">
                      Estado: {ficha.inmueble.poblacion.estado_poblacion}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3">
                  <div className="grid gap-3 text-xs sm:grid-cols-2 md:grid-cols-5">
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="text-muted-foreground">Personas</span>
                      <p className="mt-1 tabular-nums text-base font-bold text-foreground">
                        {ficha.inmueble.poblacion.num_personas !== null
                          ? formatNumber(ficha.inmueble.poblacion.num_personas)
                          : 'Desconocido'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="text-muted-foreground">Hogares asociados</span>
                      <p className="mt-1 tabular-nums text-base font-bold text-foreground">
                        {ficha.inmueble.poblacion.num_hogares !== null
                          ? formatNumber(ficha.inmueble.poblacion.num_hogares)
                          : 'Desconocido'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="text-muted-foreground">Menores de 5 años</span>
                      <p className="mt-1 tabular-nums text-base font-bold text-foreground">
                        {ficha.inmueble.poblacion.menores_5 !== null
                          ? formatNumber(ficha.inmueble.poblacion.menores_5)
                          : 'Desconocido'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="text-muted-foreground">Adultos mayores</span>
                      <p className="mt-1 tabular-nums text-base font-bold text-foreground">
                        {ficha.inmueble.poblacion.adultos_mayores !== null
                          ? formatNumber(ficha.inmueble.poblacion.adultos_mayores)
                          : 'Desconocido'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-border bg-background p-2.5">
                      <span className="text-muted-foreground">Discapacidad</span>
                      <p className="mt-1 tabular-nums text-base font-bold text-foreground">
                        {ficha.inmueble.poblacion.personas_discapacidad !== null
                          ? formatNumber(ficha.inmueble.poblacion.personas_discapacidad)
                          : 'Desconocido'}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Aviso demográfico: los subgrupos (menores de 5 años, adultos mayores y
                    personas con discapacidad) pueden superponerse en una misma persona y no
                    deben sumarse como personas diferentes. No se exponen nombres,
                    teléfonos ni registros individuales de hogares.
                  </p>
                </CardContent>
              </Card>

              {/* Información territorial y mapa compacto reutilizando MapCanvas */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Compass className="h-4 w-4 text-primary" aria-hidden="true" />
                      <CardTitle className="text-base">
                        Información territorial y localización en mapa
                      </CardTitle>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/mapa-riesgos?focus=inmueble:${encodeURIComponent(ficha.inmueble.id_inmueble)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:brightness-110"
                      >
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        Localizar en Mapa 2D/3D
                        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                      <Link
                        to={`/planes-prevencion?zona=${encodeURIComponent(ficha.inmueble.id_zona_declarada)}&inmueble=${encodeURIComponent(ficha.inmueble.id_inmueble)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-petrol-300 bg-accent/50 px-2.5 text-xs font-medium text-foreground hover:bg-accent"
                      >
                        <ClipboardList className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        Abrir en BAQ Planner
                      </Link>
                      <Link
                        to={`/visitas-campo?inmueble=${encodeURIComponent(ficha.inmueble.id_inmueble)}&accion=programar`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                      >
                        Programar inspección
                      </Link>
                      <Link
                        to={`/mapa-riesgos?focus=zona:${encodeURIComponent(ficha.inmueble.id_zona_declarada)}`}
                        className="inline-flex h-8 items-center gap-1 rounded-md border border-border bg-background px-2.5 text-xs font-medium text-foreground hover:bg-secondary"
                      >
                        Ver zona {ficha.inmueble.id_zona_declarada}
                      </Link>
                    </div>
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <span className="text-muted-foreground">Zona declarada</span>
                      <p className="font-semibold text-foreground">
                        {ficha.inmueble.id_zona_declarada}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Coincidencia espacial</span>
                      <p className="font-semibold text-foreground">
                        {ficha.inmueble.cruce.estado_cruce}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">
                        Distancia calculada a cauce
                      </span>
                      <p className="tabular-nums font-semibold text-foreground">
                        {unknownText(
                          ficha.inmueble.cruce.distancia_cauce_calculada_m,
                          ' m',
                        )}
                      </p>
                    </div>
                    <div>
                      <span className="text-muted-foreground">Coordenadas EPSG:4326</span>
                      <p className="tabular-nums font-mono text-[11px] font-medium text-foreground">
                        {ficha.inmueble.ubicacion
                          ? `${ficha.inmueble.ubicacion.coordinates[0].toFixed(4)}, ${ficha.inmueble.ubicacion.coordinates[1].toFixed(4)}`
                          : 'No disponible'}
                      </p>
                    </div>
                  </div>

                  {ficha.inmueble.cruce.estado_cruce !== 'zona_declarada_confirmada' ||
                  ficha.inmueble.cruce.multiples_zonas ? (
                    <div className="flex items-start gap-2 rounded-lg border border-risk-moderate-border bg-risk-moderate-bg/35 px-3 py-2 text-xs text-foreground">
                      <ShieldAlert
                        className="mt-0.5 h-4 w-4 shrink-0 text-risk-moderate-fg"
                        aria-hidden="true"
                      />
                      <span>
                        Discrepancia territorial preservada desde Data Engine (no se
                        corrigen coordenadas desde el frontend). Polígonos coincidentes:{' '}
                        {ficha.inmueble.cruce.poligonos_coincidentes.length > 0
                          ? ficha.inmueble.cruce.poligonos_coincidentes.join(', ')
                          : 'ninguno'}
                        .
                      </span>
                    </div>
                  ) : null}

                  {/* Visor compacto reutilizando MapCanvas sin modificarlo */}
                  <div className="relative h-64 w-full overflow-hidden rounded-lg border border-border bg-background">
                    {!mapReady ? (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 left-2 z-20 rounded border border-border bg-card/90 px-2 py-0.5 text-[11px] text-muted-foreground"
                      >
                        Cargando vista compacta...
                      </div>
                    ) : null}
                    <MapCanvas
                      role="funcionario"
                      isDark={isDark}
                      basemap="local"
                      dimension="2d"
                      vizMode="riesgo"
                      layers={layers}
                      zones={compactZones}
                      propertiesGeoJSON={compactPointGeoJSON}
                      cauces={cauces}
                      estaciones={estaciones}
                      selectedEntity={{ kind: 'inmueble', id: ficha.inmueble.id_inmueble }}
                      onSelectEntity={() => {}}
                      onMapReadyChange={setMapReady}
                    />
                  </div>
                </CardContent>
              </Card>

              {/* Medidas preventivas asociadas en PLAN-001 */}
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" />
                      Medidas preventivas asociadas (PLAN-001)
                    </CardTitle>
                    <Link
                      to={`/planes-prevencion?zona=${encodeURIComponent(ficha.inmueble.id_zona_declarada)}&inmueble=${encodeURIComponent(ficha.inmueble.id_inmueble)}`}
                      className="inline-flex h-8 items-center gap-1 rounded-md bg-primary px-3 text-xs font-medium text-primary-foreground hover:brightness-110"
                    >
                      Planificar en BAQ Planner
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                  <CardDescription>{ficha.nota_intervenciones}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  {associatedMeasures.length === 0 ? (
                    <p className="text-muted-foreground">
                      No se encontraron medidas candidatas específicas para este inmueble o
                      su zona en este alcance.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {associatedMeasures.slice(0, 8).map((m) => (
                        <li
                          key={m.id_intervencion}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card p-2.5"
                        >
                          <div className="min-w-0 space-y-0.5">
                            <p className="font-semibold text-foreground">{m.nombre}</p>
                            <p className="text-[11px] text-muted-foreground">
                              <code className="font-mono">{m.id_intervencion}</code> ·{' '}
                              {m.directoEnInmueble
                                ? 'Asignada a este inmueble'
                                : `Alcance ${m.alcance}`}{' '}
                              · {AMENAZA_CONTRACT_META[m.tipo_amenaza].shortLabel}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant={m.elegible ? 'petrol' : 'pending'}>
                              {m.estado.replaceAll('_', ' ')}
                            </Badge>
                            <span className="tabular-nums font-medium text-foreground">
                              {formatCOP(m.costo_estimado_cop)}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
