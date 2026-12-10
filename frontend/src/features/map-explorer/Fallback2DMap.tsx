import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Compass, Layers, MapPin } from 'lucide-react';
import type {
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  MapVisualizationMode,
  SelectedMapEntity,
  TerritorialLayerId,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import type { UserRole } from '@/types/domain';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import { AMENAZA_CONTRACT_META, NIVEL_AMENAZA_META } from '@/utils/contractMeta';
import { BARRANQUILLA_BOUNDS, getPolygonCentroid } from '@/utils/mapGeometry';
import { cn } from '@/utils/cn';

interface Fallback2DMapProps {
  role: UserRole;
  zones: ZonasPublicasGeoJSON | ZonasOperativasGeoJSON;
  propertiesGeoJSON: GeoJsonFeatureCollection<
    GeoJsonPoint,
    OperationalPropertyPointProperties
  > | null;
  cauces: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  estaciones: GeoJsonFeatureCollection<GeoJsonPoint, EstacionLluviaFeatureProperties>;
  layers: Record<TerritorialLayerId, boolean>;
  vizMode: MapVisualizationMode;
  selectedEntity: SelectedMapEntity;
  highlightedZoneId?: string;
  onSelectStation?: (id: string) => void;
  comparisonBounds?: [[number, number], [number, number]];
  onSelectEntity: (entity: SelectedMapEntity) => void;
  fallbackReason?: string | null;
  onRestoreWebGL?: () => void;
  webglAvailable: boolean;
}

const SVG_WIDTH = 960;
const SVG_HEIGHT = 620;

function projectCoord([lon, lat]: [number, number]): [number, number] {
  const x =
    ((lon - BARRANQUILLA_BOUNDS.minLon) /
      (BARRANQUILLA_BOUNDS.maxLon - BARRANQUILLA_BOUNDS.minLon)) *
    SVG_WIDTH;
  const y =
    SVG_HEIGHT -
    ((lat - BARRANQUILLA_BOUNDS.minLat) /
      (BARRANQUILLA_BOUNDS.maxLat - BARRANQUILLA_BOUNDS.minLat)) *
      SVG_HEIGHT;
  return [Number(x.toFixed(1)), Number(y.toFixed(1))];
}

function polygonToSvgPoints(coordinates: [number, number][][]): string {
  const ring = coordinates[0] ?? [];
  return ring.map((coord) => projectCoord(coord).join(',')).join(' ');
}

function lineToSvgPoints(coordinates: [number, number][]): string {
  return coordinates.map((coord) => projectCoord(coord).join(',')).join(' ');
}

export function Fallback2DMap({
  role,
  zones,
  propertiesGeoJSON,
  cauces,
  estaciones,
  layers,
  vizMode,
  selectedEntity,
  highlightedZoneId,
  onSelectStation,
  comparisonBounds,
  onSelectEntity,
  fallbackReason,
  onRestoreWebGL,
  webglAvailable,
}: Fallback2DMapProps) {
  const [zoomScale, setZoomScale] = useState(1);
  const [hoveredLabel, setHoveredLabel] = useState<string | null>(null);

  const visibleZones = useMemo(() => {
    if (!layers.zonas_amenaza) return [];
    const occurrences = new Map<string, number>();
    return zones.features.filter((f) => {
      const a = f.properties.tipo_amenaza;
      if (a === 'inundacion' && !layers.inundaciones) return false;
      if (a === 'deslizamiento' && !layers.deslizamientos) return false;
      if (a === 'incendio_forestal' && !layers.incendios) return false;
      return true;
    }).map((zone) => {
      const identity = JSON.stringify([zone.id, zone.properties.id_zona, zone.geometry.coordinates]);
      const occurrence = occurrences.get(identity) ?? 0;
      occurrences.set(identity, occurrence + 1);
      return { zone, key: `${identity}:${occurrence}` };
    });
  }, [zones, layers]);

  const visibleProperties = useMemo(() => {
    if (role !== 'funcionario' || !layers.inmuebles || !propertiesGeoJSON) {
      return [];
    }
    if (layers.inspecciones_pendientes) {
      return propertiesGeoJSON.features.filter(
        (f) => f.properties.is_pending_inspection,
      );
    }
    return propertiesGeoJSON.features;
  }, [role, layers.inmuebles, layers.inspecciones_pendientes, propertiesGeoJSON]);

  useEffect(() => {
    if (vizMode === 'comparacion') setHoveredLabel(null);
  }, [vizMode, visibleZones, visibleProperties]);

  const selectedZone = highlightedZoneId ?? (selectedEntity?.kind === 'zona' ? selectedEntity.id : undefined);
  let viewBox = `0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`;
  if (comparisonBounds) {
    const [[west, south], [east, north]] = comparisonBounds;
    const [left, top] = projectCoord([west, north]);
    const [right, bottom] = projectCoord([east, south]);
    const width = Math.max(right - left, 1);
    const height = Math.max(bottom - top, 1);
    const padding = Math.max(width, height) * 0.12;
    viewBox = `${left - padding} ${top - padding} ${width + 2 * padding} ${height + 2 * padding}`;
  }

  return (
    <div
      data-testid="fallback-2d-map"
      className="absolute inset-0 flex h-full w-full flex-col overflow-hidden bg-[#eef3f5] dark:bg-[#0c1620]"
    >
      {/* Lienzo vectorial interactivo */}
      <div className="relative flex-1 overflow-auto">
        <div
          className="mx-auto flex h-full min-h-[380px] w-full items-center justify-center p-2"
          style={{
            transform: `scale(${zoomScale})`,
            transformOrigin: 'center center',
          }}
        >
          <svg
            viewBox={viewBox}
            role="img"
            aria-label="Mapa territorial interactivo 2D de respaldo (EPSG:4326)"
            className="h-full max-h-full w-full rounded-lg border border-border bg-[#eef3f5] shadow-inner dark:bg-[#0c1620]"
          >
            {/* Retícula geográfica */}
            {[1, 2, 3, 4, 5].map((idx) => (
              <line
                key={`v-${idx}`}
                x1={(SVG_WIDTH / 6) * idx}
                y1={0}
                x2={(SVG_WIDTH / 6) * idx}
                y2={SVG_HEIGHT}
                stroke="currentColor"
                className="text-slate-300/60 dark:text-slate-800/80"
                strokeWidth={1}
              />
            ))}
            {[1, 2, 3, 4].map((idx) => (
              <line
                key={`h-${idx}`}
                x1={0}
                y1={(SVG_HEIGHT / 5) * idx}
                x2={SVG_WIDTH}
                y2={(SVG_HEIGHT / 5) * idx}
                stroke="currentColor"
                className="text-slate-300/60 dark:text-slate-800/80"
                strokeWidth={1}
              />
            ))}

            {/* Polígonos de zonas */}
            {visibleZones.map(({ zone, key }) => {
              const p = zone.properties;
              const threatMeta = NIVEL_AMENAZA_META[p.nivel_amenaza];
              const boundaryOnly = 'comparison_boundary_only' in p && p.comparison_boundary_only === true;
              const isSelected = selectedZone === p.id_zona;
              const [cx, cy] = projectCoord(
                getPolygonCentroid(zone.geometry.coordinates),
              );

              return (
                <g key={key}>
                  <polygon
                    points={polygonToSvgPoints(zone.geometry.coordinates)}
                    fill={
                      p.thematic_color ?? (vizMode === 'amenazas'
                        ? AMENAZA_CONTRACT_META[p.tipo_amenaza].colorHex
                        : threatMeta.fillHex)
                    }
                    fillOpacity={boundaryOnly ? 0 : p.thematic_color ? (isSelected ? 0.48 : 0.28) : (isSelected ? 0.36 : 0.18)}
                    stroke={isSelected ? '#0f4c5c' : p.thematic_color ?? threatMeta.strokeHex}
                    strokeWidth={isSelected ? 3 : 1.5}
                    strokeDasharray={p.nivel_amenaza === 'alta' ? undefined : '5 3'}
                    className="cursor-pointer transition-opacity hover:opacity-90"
                    onClick={() => onSelectEntity({ kind: 'zona', id: p.id_zona })}
                    onMouseEnter={() =>
                      setHoveredLabel(
                        p.thematic_label ? p.nombre_zona + ' · ' + p.thematic_label : boundaryOnly ? p.nombre_zona : `${p.nombre_zona} · ${AMENAZA_CONTRACT_META[p.tipo_amenaza].shortLabel} (${threatMeta.label})`,
                      )
                    }
                    onMouseLeave={() => setHoveredLabel(null)}
                  />
                  <text
                    x={cx}
                    y={cy}
                    textAnchor="middle"
                    className="pointer-events-none fill-slate-800 text-[10px] font-semibold dark:fill-slate-100"
                  >
                    {p.id_zona}
                  </text>
                </g>
              );
            })}

            {/* Cauces */}
            {layers.cauces
              ? cauces.features.map((cauce, idx) => (
                  <polyline
                    key={`${cauce.properties.id_cauce}-${idx}`}
                    points={lineToSvgPoints(cauce.geometry.coordinates)}
                    fill="none"
                    stroke="#0284c7"
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.85}
                  />
                ))
              : null}

            {/* Puntos de inmuebles (solo funcionario) */}
            {visibleProperties.map((prop) => {
              const p = prop.properties;
              const [x, y] = projectCoord(prop.geometry.coordinates);
              const isSelected =
                selectedEntity?.kind === 'inmueble' &&
                selectedEntity.id === p.id_inmueble;

              return (
                <circle
                  key={p.id_inmueble}
                  cx={x}
                  cy={y}
                  r={isSelected ? 6.5 : p.comparison_changed ? 5.2 : 3.2}
                  fill={p.color_hex}
                  stroke={isSelected ? '#ffffff' : '#0f172a'}
                  strokeWidth={isSelected ? 2 : p.comparison_changed ? 1.8 : 0.6}
                  opacity={0.92}
                  className="cursor-pointer"
                  onClick={() =>
                    onSelectEntity({ kind: 'inmueble', id: p.id_inmueble })
                  }
                  onMouseEnter={() =>
                    setHoveredLabel(
                      `${p.id_inmueble} · ${p.barrio} (${p.puntaje != null ? `${p.puntaje}/100` : p.display_state})`,
                    )
                  }
                  onMouseLeave={() => setHoveredLabel(null)}
                />
              );
            })}

            {/* Estaciones de lluvia */}
            {layers.estaciones_lluvia
              ? estaciones.features.map((est) => {
                  const [x, y] = projectCoord(est.geometry.coordinates);
                  return (
                    <g key={est.properties.id_estacion}>
                      <rect
                        x={x - 6}
                        y={y - 6}
                        width={12}
                        height={12}
                        rx={3}
                        fill="#0f4c5c"
                        stroke="#ffffff"
                        strokeWidth={1.5}
                        role={onSelectStation ? 'button' : undefined}
                        tabIndex={onSelectStation ? 0 : undefined}
                        aria-label={est.properties.nombre}
                        onClick={() => onSelectStation?.(est.properties.id_estacion)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            onSelectStation?.(est.properties.id_estacion);
                          }
                        }}
                      >
                        <title>{est.properties.observation_label ?? est.properties.nombre}</title>
                      </rect>
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        className="fill-slate-900 text-[9px] font-semibold dark:fill-slate-100"
                      >
                        {est.properties.id_estacion}
                      </text>
                    </g>
                  );
                })
              : null}
          </svg>
        </div>

        {/* Hover informativo */}
        {hoveredLabel ? (
          <div className="pointer-events-none absolute bottom-12 left-1/2 -translate-x-1/2 rounded-full border border-border bg-card/95 px-3 py-1 text-xs font-medium text-foreground shadow-sm">
            {hoveredLabel}
          </div>
        ) : null}

        {/* Aviso y controles discretos de respaldo 2D (esquina inferior derecha) */}
        <div className="absolute bottom-14 right-3 z-10 flex max-w-[calc(100%-1.5rem)] flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 px-2.5 py-1.5 text-[11px] shadow-md backdrop-blur-xs sm:bottom-3 sm:max-w-[calc(100%-14rem)]">
          <span className="inline-flex items-center gap-1.5 text-muted-foreground">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden="true" />
            <span className="truncate">
              <strong className="text-foreground">Respaldo 2D:</strong>{' '}
              {fallbackReason || 'Vista cartográfica sin WebGL'}
            </span>
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.min(2.2, Number((z + 0.25).toFixed(2))))}
              className="rounded border border-border bg-background px-1.5 py-0.5 font-medium hover:bg-secondary"
              aria-label="Acercar vista 2D"
            >
              +
            </button>
            <button
              type="button"
              onClick={() => setZoomScale((z) => Math.max(0.85, Number((z - 0.25).toFixed(2))))}
              className="rounded border border-border bg-background px-1.5 py-0.5 font-medium hover:bg-secondary"
              aria-label="Alejar vista 2D"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setZoomScale(1)}
              className="rounded border border-border bg-background px-1.5 py-0.5 font-medium hover:bg-secondary"
            >
              1:1
            </button>
            {webglAvailable && onRestoreWebGL ? (
              <button
                type="button"
                onClick={onRestoreWebGL}
                className="rounded border border-primary/40 bg-primary/10 px-1.5 py-0.5 font-medium text-primary hover:bg-primary/20"
                aria-label="Reintentar la carga del mapa"
              >
                Reintentar
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Accesos directos de teclado para zonas en respaldo 2D */}
      <div
        aria-label="Acceso por teclado a zonas del mapa"
        className="flex items-center gap-1.5 overflow-x-auto border-t border-border bg-card/90 px-3 py-1.5"
      >
        <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-muted-foreground">
          <Compass className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
          Zonas ({visibleZones.length}):
        </span>
        {visibleZones.map(({ zone, key }) => {
          const isSelected = selectedZone === zone.properties.id_zona;
          return (
            <button
              key={key}
              type="button"
              onClick={() =>
                onSelectEntity({ kind: 'zona', id: zone.properties.id_zona })
              }
              className={cn(
                'inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition-colors',
                isSelected
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-background text-foreground hover:bg-secondary',
              )}
            >
              <Layers className="h-3 w-3" aria-hidden="true" />
              {zone.properties.id_zona}
            </button>
          );
        })}
        {role === 'funcionario' && visibleProperties.length > 0 ? (
          <button
            type="button"
            onClick={() =>
              onSelectEntity({
                kind: 'inmueble',
                id: visibleProperties[0].properties.id_inmueble,
              })
            }
            className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md border border-primary/30 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary hover:bg-primary/20"
          >
            <MapPin className="h-3 w-3" aria-hidden="true" />
            Inspeccionar {visibleProperties[0].properties.id_inmueble}
          </button>
        ) : null}
      </div>
    </div>
  );
}
