import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import Map, {
  Layer,
  Popup,
  Source,
  type LayerProps,
  type MapMouseEvent,
  type MapRef,
  type ViewStateChangeEvent,
} from 'react-map-gl/maplibre';
import { AJAXError, LngLat, type LngLatBoundsLike } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import '@/maplibreWorker';
import { Fallback2DMap } from '@/features/map-explorer/Fallback2DMap';
import { MapErrorBoundary } from '@/features/map-explorer/MapErrorBoundary';
import { getMapStyle, OPEN_FREE_MAP_TILEJSON } from '@/features/map-explorer/mapStyles';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type {
  BasemapStyleId,
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  MapViewDimension,
  MapVisualizationMode,
  SelectedMapEntity,
  TerritorialLayerId,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import type { UserRole } from '@/types/domain';
import { AMENAZA_CONTRACT_META, NIVEL_AMENAZA_META } from '@/utils/contractMeta';
import {
  BARRANQUILLA_DEFAULT_VIEW,
  buildAnalyticalPrismsGeoJSON,
  buildGraticuleGeoJSON,
  isWebGLSupported,
} from '@/utils/mapGeometry';

type MapCamera = Pick<ViewStateChangeEvent['viewState'], 'longitude' | 'latitude' | 'zoom' | 'bearing' | 'pitch'>;
type MapBounds = [[number, number], [number, number]];

export interface MapCanvasHandle {
  cameraForBounds: (bounds: LngLatBoundsLike, bearing: number) => Pick<MapCamera, 'longitude' | 'latitude' | 'zoom'> | undefined;
  zoomIn: () => void;
  zoomOut: () => void;
  rotateLeft: () => void;
  rotateRight: () => void;
  resetNorth: () => void;
  resetView: () => void;
  flyTo: (longitude: number, latitude: number, zoom?: number, pitch?: number) => void;
}

interface MapCanvasProps {
  role: UserRole;
  isDark: boolean;
  basemap: BasemapStyleId;
  dimension: MapViewDimension;
  vizMode: MapVisualizationMode;
  layers: Record<TerritorialLayerId, boolean>;
  zones: ZonasPublicasGeoJSON | ZonasOperativasGeoJSON;
  propertiesGeoJSON: GeoJsonFeatureCollection<
    GeoJsonPoint,
    OperationalPropertyPointProperties
  > | null;
  cauces: GeoJsonFeatureCollection<GeoJsonLineString, CauceFeatureProperties>;
  estaciones: GeoJsonFeatureCollection<GeoJsonPoint, EstacionLluviaFeatureProperties>;
  selectedEntity: SelectedMapEntity;
  onSelectEntity: (entity: SelectedMapEntity) => void;
  highlightedZoneId?: string;
  onSelectStation?: (id: string) => void;
  comparisonBounds?: MapBounds;
  comparisonCamera?: {
    view: MapCamera;
    onMove: (event: ViewStateChangeEvent) => void;
  };
  onMapReadyChange?: (ready: boolean) => void;
  onBasemapUnavailable?: () => void;
}

interface HoverPopupState {
  longitude: number;
  latitude: number;
  title: string;
  subtitle: string;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const MapCanvas = forwardRef<MapCanvasHandle, MapCanvasProps>(
  function MapCanvas(
    {
      role,
      isDark,
      basemap,
      dimension,
      vizMode,
      layers,
      zones,
      propertiesGeoJSON,
      cauces,
      estaciones,
      selectedEntity,
      onSelectEntity,
      onMapReadyChange,
      onBasemapUnavailable,
      comparisonCamera,
      comparisonBounds,
      highlightedZoneId,
      onSelectStation,
    },
    ref,
  ) {
    const mapRef = useRef<MapRef>(null);
    const containerRef = useRef<HTMLDivElement>(null);
    const basemapTimeout = useRef<number | undefined>(undefined);
    const [webglError, setWebglError] = useState<string | null>(null);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [styleReadyNonce, setStyleReadyNonce] = useState(0);
    const [hoverPopup, setHoverPopup] = useState<HoverPopupState | null>(null);

    const webglSupported = useMemo(() => isWebGLSupported(), []);
    const useFallback2D = !webglSupported || webglError !== null;
    const mapStyle = useMemo(() => getMapStyle(basemap, isDark), [basemap, isDark]);

    useEffect(() => {
      onMapReadyChange?.(mapLoaded && !useFallback2D);
    }, [mapLoaded, useFallback2D, onMapReadyChange]);

    useEffect(() => {
      if (useFallback2D || mapLoaded || typeof mapStyle === 'string') return;
      const timer = window.setTimeout(() => {
        if (!mapLoaded) {
          setWebglError(
            'El mapa no terminó de cargar en 20 s. Se activó el respaldo 2D; revise la conexión a los servicios y WebGL.',
          );
        }
      }, 20000);
      return () => window.clearTimeout(timer);
    }, [useFallback2D, mapLoaded, mapStyle]);

    useEffect(() => {
      if (useFallback2D || typeof mapStyle !== 'string' || !onBasemapUnavailable) return;
      const timer = window.setTimeout(onBasemapUnavailable, 12000);
      basemapTimeout.current = timer;
      return () => window.clearTimeout(timer);
    }, [useFallback2D, mapStyle, onBasemapUnavailable]);

    const animDuration = useCallback(
      (ms: number) => (prefersReducedMotion() ? 0 : ms),
      [],
    );

    useImperativeHandle(
      ref,
      () => ({
        cameraForBounds(bounds, bearing) {
          const camera = mapRef.current?.getMap().cameraForBounds(bounds, { bearing, maxZoom: 16, padding: 42 });
          if (!camera?.center || camera.zoom === undefined) return undefined;
          const center = LngLat.convert(camera.center);
          return { longitude: center.lng, latitude: center.lat, zoom: camera.zoom };
        },
        zoomIn() {
          mapRef.current?.zoomIn({ duration: animDuration(250) });
        },
        zoomOut() {
          mapRef.current?.zoomOut({ duration: animDuration(250) });
        },
        rotateLeft() {
          const map = mapRef.current?.getMap();
          if (!map) return;
          map.easeTo({
            bearing: map.getBearing() - 30,
            duration: animDuration(300),
          });
        },
        rotateRight() {
          const map = mapRef.current?.getMap();
          if (!map) return;
          map.easeTo({
            bearing: map.getBearing() + 30,
            duration: animDuration(300),
          });
        },
        resetNorth() {
          const map = mapRef.current?.getMap();
          if (!map) return;
          map.easeTo({
            bearing: 0,
            pitch: dimension === '3d' ? 52 : 0,
            duration: animDuration(350),
          });
        },
        resetView() {
          const map = mapRef.current?.getMap();
          if (!map) return;
          map.flyTo({
            center: [
              BARRANQUILLA_DEFAULT_VIEW.longitude,
              BARRANQUILLA_DEFAULT_VIEW.latitude,
            ],
            zoom: BARRANQUILLA_DEFAULT_VIEW.zoom,
            pitch: dimension === '3d' ? 52 : 0,
            bearing: 0,
            duration: animDuration(550),
          });
        },
        flyTo(longitude, latitude, zoom = 15.2, pitch) {
          const map = mapRef.current?.getMap();
          if (!map) return;
          map.flyTo({
            center: [longitude, latitude],
            zoom,
            pitch: pitch ?? (dimension === '3d' ? 56 : 0),
            duration: animDuration(650),
          });
        },
      }),
      [animDuration, dimension],
    );

    // BUG-UI-001: sincroniza dimensiones del lienzo WebGL mediante ResizeObserver y ante
    // cambios de estilo o pérdida de contexto, evitando depender del cambio de tema claro/oscuro.
    useEffect(() => {
      if (useFallback2D) return;
      const el = containerRef.current;
      if (!el || typeof ResizeObserver === 'undefined') return;

      const resizeMap = () => {
        const map = mapRef.current?.getMap();
        if (!map) return;
        map.resize();
        map.triggerRepaint();
      };

      const observer = new ResizeObserver(() => {
        window.requestAnimationFrame(resizeMap);
      });
      observer.observe(el);
      return () => observer.disconnect();
    }, [useFallback2D, mapLoaded]);

    useEffect(() => {
      if (!mapLoaded || useFallback2D) return;
      const map = mapRef.current?.getMap();
      if (!map) return;
      const canvas = map.getCanvas?.();
      if (!canvas) return;

      const handleContextLost = (event: Event) => {
        event.preventDefault();
        setWebglError('Se perdió el contexto WebGL. Respaldo 2D activado.');
      };
      canvas.addEventListener('webglcontextlost', handleContextLost);
      return () => {
        canvas.removeEventListener('webglcontextlost', handleContextLost);
      };
    }, [mapLoaded, useFallback2D]);

    // Apply dimension after MapLibre is ready and style is loaded (handles initial 3D & rapid toggles).
    useEffect(() => {
      if (!mapLoaded || useFallback2D || comparisonCamera) return;
      const map = mapRef.current?.getMap();
      if (!map) return;

      const applyCamera = () => {
        map.resize();
        map.easeTo({
          pitch: dimension === '3d' ? 58 : 0,
          bearing: dimension === '3d' ? -18 : 0,
          ...(dimension === '3d' ? { zoom: Math.max(14.2, map.getZoom()) } : {}),
          duration: animDuration(450),
        });
        map.triggerRepaint();
      };

      if (map.isStyleLoaded()) {
        applyCamera();
        return;
      }

      map.once('styledata', applyCamera);
      return () => {
        map.off('styledata', applyCamera);
      };
    }, [dimension, mapLoaded, useFallback2D, animDuration, comparisonCamera, styleReadyNonce]);

    // OpenFreeMap exposes OpenMapTiles' real building footprints through the
    // `building` vector layer when using osm_carto. Independent of synthetic DATA-002 columns.
    useEffect(() => {
      if (!mapLoaded || useFallback2D) return;
      const map = mapRef.current?.getMap();
      if (!map) return;

      const syncBuildings = () => {
        const style = map.getStyle();
        if (!style || style.sources?.openmaptiles?.type !== 'vector') return;
        const existing = map.getLayer('baq-buildings-3d');
        if (existing) {
          map.setLayoutProperty(
            'baq-buildings-3d',
            'visibility',
            dimension === '3d' ? 'visible' : 'none',
          );
          map.triggerRepaint();
          return;
        }

        const beforeId = style.layers?.find((layer) => layer.type === 'symbol')?.id;
        map.addLayer(
          {
            id: 'baq-buildings-3d',
            type: 'fill-extrusion',
            source: 'openmaptiles',
            'source-layer': 'building',
            minzoom: 13,
            filter: ['!=', ['get', 'hide_3d'], true],
            layout: { visibility: dimension === '3d' ? 'visible' : 'none' },
            paint: {
              'fill-extrusion-color': isDark ? '#46515d' : '#9ba8b2',
              'fill-extrusion-height': ['coalesce', ['get', 'render_height'], 5],
              'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
              'fill-extrusion-opacity': 0.9,
              'fill-extrusion-vertical-gradient': true,
            },
          },
          beforeId,
        );
        map.triggerRepaint();
      };

      const handleStyleLoad = () => {
        setStyleReadyNonce((n) => n + 1);
        syncBuildings();
      };
      const handleStyleData = () => {
        if (map.isStyleLoaded()) {
          syncBuildings();
        }
      };

      map.on('style.load', handleStyleLoad);
      map.on('styledata', handleStyleData);
      if (map.isStyleLoaded()) syncBuildings();
      return () => {
        map.off('style.load', handleStyleLoad);
        map.off('styledata', handleStyleData);
      };
    }, [mapLoaded, useFallback2D, basemap, dimension, isDark]);

    const filteredZones = useMemo(() => {
      if (!layers.zonas_amenaza) {
        return { ...zones, features: [] };
      }
      return {
        ...zones,
        features: zones.features.filter((f) => {
          const a = f.properties.tipo_amenaza;
          if (a === 'inundacion' && !layers.inundaciones) return false;
          if (a === 'deslizamiento' && !layers.deslizamientos) return false;
          if (a === 'incendio_forestal' && !layers.incendios) return false;
          return true;
        }),
      };
    }, [zones, layers]);

    const filteredPropertiesGeoJSON = useMemo(() => {
      if (role !== 'funcionario' || !layers.inmuebles || !propertiesGeoJSON) {
        return null;
      }
      if (!layers.inspecciones_pendientes && !layers.calidad_informacion) {
        return propertiesGeoJSON;
      }
      if (layers.inspecciones_pendientes) {
        return {
          ...propertiesGeoJSON,
          features: propertiesGeoJSON.features.filter(
            (f) => f.properties.is_pending_inspection,
          ),
        };
      }
      return propertiesGeoJSON;
    }, [
      role,
      layers.inmuebles,
      layers.inspecciones_pendientes,
      layers.calidad_informacion,
      propertiesGeoJSON,
    ]);

    useEffect(() => {
      if (vizMode === 'comparacion') setHoverPopup(null);
    }, [vizMode, filteredZones, filteredPropertiesGeoJSON]);

    const graticuleGeoJSON = useMemo(() => buildGraticuleGeoJSON(), []);
    const analyticalPrismsGeoJSON = useMemo(
      () =>
        dimension === '3d' && role === 'funcionario' && filteredPropertiesGeoJSON
          ? buildAnalyticalPrismsGeoJSON(filteredPropertiesGeoJSON)
          : null,
      [dimension, role, filteredPropertiesGeoJSON],
    );

    const interactiveLayerIds = useMemo(() => {
      const ids: string[] = ['zones-fill'];
      if (role === 'funcionario' && filteredPropertiesGeoJSON) {
        if (vizMode === 'comparacion') {
          ids.push('properties-unclustered');
        } else if (dimension === '3d') {
          ids.push('properties-3d-extrusion');
        } else if (vizMode !== 'concentracion') {
          ids.push('properties-clusters', 'properties-unclustered');
        }
      }
      if (layers.estaciones_lluvia) {
        ids.push('estaciones-circle');
      }
      return ids;
    }, [role, filteredPropertiesGeoJSON, dimension, vizMode, layers.estaciones_lluvia]);

    const handleMapClick = useCallback(
      (event: MapMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) {
          onSelectEntity(null);
          return;
        }
        const layerId = feature.layer?.id;
        const props = feature.properties ?? {};

        if (layerId === 'properties-clusters') {
          const clusterId = props.cluster_id as number;
          const map = mapRef.current?.getMap();
          const source = map?.getSource('properties-source') as
            | {
                getClusterExpansionZoom?: (
                  id: number,
                  cb?: (err: unknown, zoom: number) => void,
                ) => Promise<number> | void;
              }
            | undefined;

          if (source?.getClusterExpansionZoom && feature.geometry.type === 'Point') {
            const coords = feature.geometry.coordinates as [number, number];
            const maybePromise = source.getClusterExpansionZoom(clusterId);
            if (maybePromise && typeof (maybePromise as Promise<number>).then === 'function') {
              (maybePromise as Promise<number>).then((nextZoom) => {
                map?.easeTo({
                  center: coords,
                  zoom: nextZoom,
                  duration: animDuration(400),
                });
              });
            }
          }
          return;
        }

        if (
          (layerId === 'properties-unclustered' || layerId === 'properties-3d-extrusion') &&
          typeof props.id_inmueble === 'string' &&
          role === 'funcionario'
        ) {
          onSelectEntity({ kind: 'inmueble', id: props.id_inmueble });
          return;
        }

        if (layerId === 'estaciones-circle' && typeof props.id_estacion === 'string') {
          onSelectStation?.(props.id_estacion);
          return;
        }

        if (layerId === 'zones-fill' && typeof props.id_zona === 'string') {
          onSelectEntity({ kind: 'zona', id: props.id_zona });
        }
      },
      [onSelectEntity, onSelectStation, role, animDuration],
    );

    const handleMouseMove = useCallback((event: MapMouseEvent) => {
      const feature = event.features?.[0];
      if (!feature) {
        setHoverPopup(null);
        return;
      }
      const props = feature.properties ?? {};
      const layerId = feature.layer?.id;

      if (layerId === 'properties-clusters') {
        setHoverPopup({
          longitude: event.lngLat.lng,
          latitude: event.lngLat.lat,
          title: `${String(props.point_count ?? 0)} inmuebles agrupados`,
          subtitle: 'Haz clic para acercar y explorar predios individuales',
        });
        return;
      }

      if (layerId === 'properties-unclustered' || layerId === 'properties-3d-extrusion') {
        const puntaje = props.puntaje != null ? `${props.puntaje}/100` : 'Pendiente / No evaluable';
        setHoverPopup({
          longitude: event.lngLat.lng,
          latitude: event.lngLat.lat,
          title: `${String(props.id_inmueble ?? '')} · ${String(props.barrio ?? '')}`,
          subtitle: `Riesgo: ${puntaje} · Clic para ver detalle`,
        });
        return;
      }

      if (layerId === 'zones-fill') {
        const amenazaKey = props.tipo_amenaza as keyof typeof AMENAZA_CONTRACT_META;
        const nivelKey = props.nivel_amenaza as keyof typeof NIVEL_AMENAZA_META;
        setHoverPopup({
          longitude: event.lngLat.lng,
          latitude: event.lngLat.lat,
          title: `${String(props.nombre_zona ?? '')} (${String(props.id_zona ?? '')})`,
          subtitle: props.thematic_label ?? (props.comparison_boundary_only
            ? 'Límite de referencia de la zona'
            : `${AMENAZA_CONTRACT_META[amenazaKey]?.shortLabel ?? ''} · ${NIVEL_AMENAZA_META[nivelKey]?.label ?? ''}`),
        });
        return;
      }

      if (layerId === 'estaciones-circle') {
        setHoverPopup({
          longitude: event.lngLat.lng,
          latitude: event.lngLat.lat,
          title: String(props.nombre ?? 'Estación de lluvia'),
          subtitle: props.observation_label ?? `Umbral referencia: ${String(props.umbral_alerta_mm_h ?? '—')} mm/h`,
        });
      }
    }, []);

    if (useFallback2D) {
      return (
        <Fallback2DMap
          role={role}
          zones={zones}
          propertiesGeoJSON={propertiesGeoJSON}
          cauces={cauces}
          estaciones={estaciones}
          onSelectStation={onSelectStation}
          layers={layers}
          vizMode={vizMode}
          selectedEntity={selectedEntity}
          highlightedZoneId={highlightedZoneId}
          comparisonBounds={comparisonBounds}
          onSelectEntity={onSelectEntity}
          fallbackReason={webglError}
          webglAvailable={webglSupported}
          onRestoreWebGL={() => {
            setWebglError(null);
          }}
        />
      );
    }

    const selectedZoneId =
      highlightedZoneId ?? (selectedEntity?.kind === 'zona' ? selectedEntity.id : '__none__');
    const selectedPropertyId =
      selectedEntity?.kind === 'inmueble' ? selectedEntity.id : '__none__';

    const zonesFillLayer: LayerProps = {
      id: 'zones-fill',
      type: 'fill',
      paint: {
        'fill-color': ['coalesce', ['get', 'thematic_color'],
          vizMode === 'amenazas'
            ? [
                'match',
                ['get', 'tipo_amenaza'],
                'inundacion',
                '#0284c7',
                'deslizamiento',
                '#7c3aed',
                'incendio_forestal',
                '#c026d3',
                '#0d9488',
              ]
            : [
                'match',
                ['get', 'nivel_amenaza'],
                'alta',
                '#0e7490',
                'media',
                '#0d9488',
                '#64748b',
              ]],
        'fill-opacity': [
          'case',
          ['boolean', ['get', 'comparison_boundary_only'], false],
          0,
          ['==', ['get', 'id_zona'], selectedZoneId],
          ['case', ['has', 'thematic_color'], 0.48, 0.34],
          ['has', 'thematic_color'],
          0.28,
          0.14,
        ],
      },
    };

    const zonesOutlineLayer: LayerProps = {
      id: 'zones-outline',
      type: 'line',
      paint: {
        'line-color': [
          'case',
          ['==', ['get', 'id_zona'], selectedZoneId],
          '#0f4c5c',
          '#147d92',
        ],
        'line-width': [
          'case',
          ['==', ['get', 'id_zona'], selectedZoneId],
          3,
          1.4,
        ],
        'line-dasharray': [2, 1.5],
      },
    };

    const zonesLabelLayer: LayerProps = {
      id: 'zones-label',
      type: 'symbol',
      layout: {
        'text-field': ['get', 'nombre_zona'],
        'text-size': 11,
        'text-font': ['Noto Sans Regular'],
        'text-allow-overlap': false,
      },
      paint: {
        'text-color': isDark ? '#e2e8f0' : '#334155',
        'text-halo-color': isDark ? '#0f172a' : '#ffffff',
        'text-halo-width': 1.5,
      },
    };

    return (
      <MapErrorBoundary
        fallback={(msg) => (
          <Fallback2DMap
            role={role}
            zones={zones}
            propertiesGeoJSON={propertiesGeoJSON}
            cauces={cauces}
            estaciones={estaciones}
            onSelectStation={onSelectStation}
            layers={layers}
            vizMode={vizMode}
            selectedEntity={selectedEntity}
            highlightedZoneId={highlightedZoneId}
            comparisonBounds={comparisonBounds}
            onSelectEntity={onSelectEntity}
            fallbackReason={msg}
            webglAvailable={false}
          />
        )}
      >
        <div
          ref={containerRef}
          data-testid="maplibre-webgl-container"
          className="absolute inset-0 h-full w-full"
        >
          {!mapLoaded ? (
            <Fallback2DMap
              role={role}
              zones={zones}
              propertiesGeoJSON={propertiesGeoJSON}
              cauces={cauces}
              estaciones={estaciones}
              onSelectStation={onSelectStation}
              layers={layers}
              vizMode={vizMode}
              selectedEntity={selectedEntity}
              highlightedZoneId={highlightedZoneId}
              comparisonBounds={comparisonBounds}
              onSelectEntity={onSelectEntity}
              fallbackReason="Inicializando motor geoespacial WebGL…"
              webglAvailable={false}
            />
          ) : null}
          <div
            className={
              mapLoaded
                ? 'absolute inset-0 h-full w-full opacity-100 motion-safe:transition-opacity motion-safe:duration-200'
                : 'pointer-events-none absolute inset-0 h-full w-full opacity-0'
            }
          >
            <Map
            ref={mapRef}
            initialViewState={BARRANQUILLA_DEFAULT_VIEW}
            {...comparisonCamera?.view}
            onMove={comparisonCamera?.onMove}
            mapStyle={mapStyle}
            styleDiffing={basemap === 'local'}
            style={{ width: '100%', height: '100%' }}
            canvasContextAttributes={{
              antialias: true,
              preserveDrawingBuffer: true,
              failIfMajorPerformanceCaveat: false,
            }}
            interactiveLayerIds={interactiveLayerIds}
            onLoad={() => {
              setMapLoaded(true);
              setStyleReadyNonce((n) => n + 1);
              window.requestAnimationFrame(() => {
                mapRef.current?.getMap()?.resize();
              });
            }}
            onClick={handleMapClick}
            onMouseMove={handleMouseMove}
            onMouseLeave={() => setHoverPopup(null)}
            onIdle={() => window.clearTimeout(basemapTimeout.current)}
            onError={(e) => {
              if (
                onBasemapUnavailable &&
                typeof mapStyle === 'string' &&
                e.error instanceof AJAXError &&
                (e.error.url === mapStyle || e.error.url === OPEN_FREE_MAP_TILEJSON)
              ) {
                onBasemapUnavailable();
                return;
              }
              const message = e.error?.message ?? 'Error del motor MapLibre.';
              if (/worker|webgl|context/i.test(message)) {
                setWebglError(
                  message,
                );
              }
            }}
            attributionControl={basemap === 'local' ? false : { compact: true }}
          >
            {/* Retícula local cuando no hay mapa base externo */}
            {basemap === 'local' ? (
              <Source id="local-graticule" type="geojson" data={graticuleGeoJSON}>
                <Layer
                  id="local-graticule-lines"
                  type="line"
                  paint={{
                    'line-color': isDark ? '#1e293b' : '#cbd5e1',
                    'line-width': 0.8,
                    'line-opacity': 0.7,
                  }}
                />
              </Source>
            ) : null}

            {/* Polígonos de zonas (disponible en ambos roles) */}
            <Source id="zones-source" type="geojson" data={filteredZones}>
              <Layer {...zonesFillLayer} />
              <Layer {...zonesOutlineLayer} />
              {basemap === 'osm_carto' ? <Layer {...zonesLabelLayer} /> : null}
            </Source>

            {/* Cauces */}
            {layers.cauces ? (
              <Source id="cauces-source" type="geojson" data={cauces}>
                <Layer
                  id="cauces-line"
                  type="line"
                  paint={{
                    'line-color': '#0284c7',
                    'line-width': 2.6,
                    'line-opacity': 0.85,
                  }}
                />
              </Source>
            ) : null}

            {/* Estaciones de lluvia */}
            {layers.estaciones_lluvia ? (
              <Source id="estaciones-source" type="geojson" data={estaciones}>
                <Layer
                  id="estaciones-circle"
                  type="circle"
                  paint={{
                    'circle-radius': 6.5,
                    'circle-color': '#0f4c5c',
                    'circle-stroke-color': '#ffffff',
                    'circle-stroke-width': 2,
                  }}
                />
              </Source>
            ) : null}

            {/* Capas operativas de inmuebles — EXCLUSIVAS para rol Funcionario */}
            {role === 'funcionario' && filteredPropertiesGeoJSON ? (
              <>
                {vizMode === 'comparacion' ? (
                  <Source id="comparison-properties" type="geojson" data={filteredPropertiesGeoJSON}>
                    <Layer
                      id="properties-unclustered"
                      type="circle"
                      paint={{
                        'circle-color': ['get', 'color_hex'],
                        'circle-radius': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId], 9,
                          ['boolean', ['get', 'comparison_changed'], false], 7,
                          4,
                        ],
                        'circle-stroke-width': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId], 3,
                          ['boolean', ['get', 'comparison_changed'], false], 2,
                          1,
                        ],
                        'circle-stroke-color': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId], '#0891b2',
                          ['boolean', ['get', 'comparison_changed'], false], '#0f172a',
                          '#ffffff',
                        ],
                      }}
                    />
                  </Source>
                ) : dimension === '3d' && analyticalPrismsGeoJSON ? (
                  <Source
                    key="properties-3d-source"
                    id="properties-3d-source"
                    type="geojson"
                    data={analyticalPrismsGeoJSON}
                  >
                    <Layer
                      id="properties-3d-extrusion"
                      type="fill-extrusion"
                      paint={{
                        'fill-extrusion-color': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId],
                          '#0891b2',
                          ['get', 'color_hex'],
                        ],
                        'fill-extrusion-height': ['get', 'prism_height_m'],
                        'fill-extrusion-base': 0,
                        'fill-extrusion-opacity': 0.9,
                        'fill-extrusion-vertical-gradient': true,
                      }}
                    />
                  </Source>
                ) : vizMode === 'concentracion' ? (
                  <Source
                    key="properties-heat-source"
                    id="properties-heat-source"
                    type="geojson"
                    data={filteredPropertiesGeoJSON}
                  >
                    <Layer
                      id="properties-heatmap"
                      type="heatmap"
                      paint={{
                        'heatmap-weight': [
                          'interpolate',
                          ['linear'],
                          ['coalesce', ['get', 'puntaje'], 15],
                          0,
                          0.1,
                          100,
                          1,
                        ],
                        'heatmap-intensity': 1.2,
                        'heatmap-radius': 20,
                        'heatmap-opacity': 0.82,
                        'heatmap-color': [
                          'interpolate',
                          ['linear'],
                          ['heatmap-density'],
                          0,
                          'rgba(15, 76, 92, 0)',
                          0.25,
                          '#16a34a',
                          0.5,
                          '#eab308',
                          0.75,
                          '#ea580c',
                          1,
                          '#dc2626',
                        ],
                      }}
                    />
                  </Source>
                ) : (
                  <Source
                    key="properties-cluster-source"
                    id="properties-source"
                    type="geojson"
                    data={filteredPropertiesGeoJSON}
                    cluster={true}
                    clusterMaxZoom={14}
                    clusterRadius={42}
                  >
                    <Layer
                      id="properties-clusters-halo"
                      type="circle"
                      filter={['has', 'point_count']}
                      paint={{
                        'circle-color': '#147d92',
                        'circle-opacity': 0.22,
                        'circle-radius': [
                          'step',
                          ['get', 'point_count'],
                          20,
                          25,
                          26,
                          80,
                          32,
                        ],
                      }}
                    />
                    <Layer
                      id="properties-clusters"
                      type="circle"
                      filter={['has', 'point_count']}
                      paint={{
                        'circle-color': [
                          'step',
                          ['get', 'point_count'],
                          '#147d92',
                          25,
                          '#0f4c5c',
                          80,
                          '#0b3a47',
                        ],
                        'circle-radius': [
                          'step',
                          ['get', 'point_count'],
                          14,
                          25,
                          19,
                          80,
                          24,
                        ],
                        'circle-stroke-width': 2,
                        'circle-stroke-color': '#ffffff',
                      }}
                    />
                    <Layer
                      id="properties-unclustered"
                      type="circle"
                      filter={['!', ['has', 'point_count']]}
                      paint={{
                        'circle-color': ['get', 'color_hex'],
                        'circle-radius': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId],
                          8.5,
                          5,
                        ],
                        'circle-stroke-width': [
                          'case',
                          ['==', ['get', 'id_inmueble'], selectedPropertyId],
                          2.5,
                          1,
                        ],
                        'circle-stroke-color': '#ffffff',
                      }}
                    />
                  </Source>
                )}
              </>
            ) : null}

            {hoverPopup ? (
              <Popup
                longitude={hoverPopup.longitude}
                latitude={hoverPopup.latitude}
                closeButton={false}
                closeOnClick={false}
                offset={10}
              >
                <div className="space-y-0.5 text-xs">
                  <p className="font-semibold text-foreground">{hoverPopup.title}</p>
                  <p className="text-[11px] text-muted-foreground">
                    {hoverPopup.subtitle}
                  </p>
                </div>
              </Popup>
            ) : null}
            </Map>
          </div>
        </div>
      </MapErrorBoundary>
    );
  },
);
