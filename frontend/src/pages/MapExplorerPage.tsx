import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { useTheme } from '@/app/providers/ThemeContext';
import {
  OfficialSessionGate,
  OfficialSessionStatusBar,
} from '@/components/auth/OfficialSessionGate';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { EntityDetailPanel } from '@/features/map-explorer/EntityDetailPanel';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import { MapFloatingControls } from '@/features/map-explorer/MapFloatingControls';
import { MapTopToolbar } from '@/features/map-explorer/MapTopToolbar';
import { ApiError } from '@/services/apiClient';
import {
  clearMapServiceCache,
  filterOperationalRecords,
  getOperationalPropertiesGeoJSON,
  loadOperationalMapData,
  loadOperationalPropertyFicha,
  loadPublicMapData,
  searchTerritorialEntities,
  type OperationalMapRecord,
} from '@/services/mapService';
import type {
  BasemapStyleId,
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  FichaInmuebleDTO,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  IndicadorOperativoItemDTO,
  IndicadorPublicoItemDTO,
  MapSearchResult,
  MapViewDimension,
  MapVisualizationMode,
  RiskFilterLevel,
  SelectedMapEntity,
  TerritorialLayerId,
  ZonasOperativasGeoJSON,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import { isAuthRejectionError } from '@/types/session';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { getPolygonCentroid } from '@/utils/mapGeometry';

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

function formatMapError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'La credencial operativa es inválida o expiró. Vuelve a conectarte.';
    if (err.status === 403) return 'Acceso denegado para consultar capas operativas de inmuebles.';
    if (err.status === 503) return 'El snapshot geoespacial no está disponible en FastAPI (HTTP 503).';
    return err.detail || `Error al consultar FastAPI (${err.status}).`;
  }
  return err instanceof Error
    ? err.message
    : 'No se pudo conectar con la API geoespacial de FastAPI.';
}

export function MapExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view');
  const requestedFocus = searchParams.get('focus');

  const {
    role,
    selectedHazard,
    setSelectedHazard,
    sessionUserId,
    clearSession,
  } = useAppContext();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const mapCanvasRef = useRef<MapCanvasHandle>(null);
  const mapWasReady = useRef(false);

  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [vizMode, setVizMode] = useState<MapVisualizationMode>('riesgo');
  const [riskFilter, setRiskFilter] = useState<RiskFilterLevel>('all');
  const [localidad, setLocalidad] = useState('');
  const [barrio, setBarrio] = useState('');
  const [zoneId, setZoneId] = useState('');
  const [basemap, setBasemap] = useState<BasemapStyleId>('osm_carto');
  const [basemapUnavailable, setBasemapUnavailable] = useState(false);
  const [mapTone, setMapTone] = useState<'auto' | 'claro' | 'oscuro'>('auto');
  const mapStyleDark = mapTone === 'auto' ? isDark : mapTone === 'oscuro';
  const [layers, setLayers] = useState<Record<TerritorialLayerId, boolean>>(
    createInitialLayerVisibility,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntity, setSelectedEntity] = useState<SelectedMapEntity>(null);
  const [mapReady, setMapReady] = useState(false);

  // Estado remoto desde FastAPI
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [zonesGeoJSON, setZonesGeoJSON] = useState<
    ZonasPublicasGeoJSON | ZonasOperativasGeoJSON | null
  >(null);
  const [caucesGeoJSON, setCaucesGeoJSON] = useState(EMPTY_CAUCES);
  const [publicIndicators, setPublicIndicators] = useState<IndicadorPublicoItemDTO[]>([]);
  const [operationalIndicators, setOperationalIndicators] = useState<
    IndicadorOperativoItemDTO[]
  >([]);
  const [allOperationalRecords, setAllOperationalRecords] = useState<
    OperationalMapRecord[]
  >([]);

  // Catálogo acumulado de opciones de filtro para que filtrar por una zona no borre el menú
  const [catalogOptions, setCatalogOptions] = useState<{
    localidades: string[];
    barrios: string[];
    zones: Array<{ id_zona: string; nombre_zona: string }>;
  }>({ localidades: [], barrios: [], zones: [] });

  const [fichaInmueble, setFichaInmueble] = useState<FichaInmuebleDTO | null>(null);
  const [fichaLoading, setFichaLoading] = useState(false);
  const [fichaError, setFichaError] = useState('');

  const handleMapReadyChange = useCallback((ready: boolean) => {
    if (!ready && mapWasReady.current) setDimension('2d');
    mapWasReady.current = ready;
    setMapReady(ready);
  }, []);

  useEffect(() => {
    if (requestedView === '3d' && role === 'funcionario') setDimension('3d');
  }, [requestedView, role]);

  // Limpiar información operativa cuando cambia a Consulta pública o se pierde sesión
  useEffect(() => {
    if (role === 'publico' || !sessionUserId) {
      clearMapServiceCache();
      setAllOperationalRecords([]);
      setOperationalIndicators([]);
      setFichaInmueble(null);
      setFichaError('');
      if (role === 'publico') {
        setSelectedEntity((prev) => (prev?.kind === 'inmueble' ? null : prev));
        setRiskFilter('all');
        setBarrio('');
        setCaucesGeoJSON(EMPTY_CAUCES);
        if (vizMode === 'concentracion' || vizMode === 'inspecciones') {
          setVizMode('riesgo');
        }
      }
    }
  }, [role, sessionUserId, vizMode]);

  // Cargar datos territoriales reales desde FastAPI según rol y filtros activos
  useEffect(() => {
    if (role === 'funcionario' && !sessionUserId) return;

    const controller = new AbortController();
    setLoading(true);
    setError('');

    if (role === 'publico') {
      loadPublicMapData(
        { hazard: selectedHazard, localidad: localidad || undefined, zoneId: zoneId || undefined },
        controller.signal,
      )
        .then((res) => {
          if (controller.signal.aborted) return;
          setZonesGeoJSON(res.zonesGeoJSON);
          setPublicIndicators(res.indicators);
          setCaucesGeoJSON(EMPTY_CAUCES);
          setAllOperationalRecords([]);
          setCatalogOptions((prev) => {
            const locSet = new Set([
              ...prev.localidades,
              ...res.zonesGeoJSON.features.map((f) => f.properties.localidad).filter(Boolean),
            ]);
            const zoneMap = new Map(prev.zones.map((z) => [z.id_zona, z.nombre_zona]));
            for (const f of res.zonesGeoJSON.features) {
              zoneMap.set(f.properties.id_zona, f.properties.nombre_zona);
            }
            return {
              localidades: Array.from(locSet).sort((a, b) => a.localeCompare(b, 'es')),
              barrios: [],
              zones: Array.from(zoneMap.entries())
                .map(([id_zona, nombre_zona]) => ({ id_zona, nombre_zona }))
                .sort((a, b) => a.id_zona.localeCompare(b.id_zona)),
            };
          });
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          setError(formatMapError(err));
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false);
        });

      return () => controller.abort();
    }

    loadOperationalMapData(
      sessionUserId,
      {
        hazard: selectedHazard,
        localidad: localidad || undefined,
        barrio: barrio || undefined,
        zoneId: zoneId || undefined,
      },
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        setZonesGeoJSON(res.zonesGeoJSON);
        setCaucesGeoJSON(res.caucesGeoJSON);
        setOperationalIndicators(res.indicators);
        setAllOperationalRecords(res.records);
        setCatalogOptions((prev) => {
          const locSet = new Set(prev.localidades);
          const barrioSet = new Set(prev.barrios);
          const zoneMap = new Map(prev.zones.map((z) => [z.id_zona, z.nombre_zona]));
          for (const f of res.zonesGeoJSON.features) {
            if (f.properties.localidad) locSet.add(f.properties.localidad);
            zoneMap.set(f.properties.id_zona, f.properties.nombre_zona);
            for (const b of f.properties.barrios ?? []) {
              if (b) barrioSet.add(b);
            }
          }
          for (const r of res.records) {
            if (r.inmueble.barrio) barrioSet.add(r.inmueble.barrio);
            if (r.inmueble.localidad) locSet.add(r.inmueble.localidad);
          }
          return {
            localidades: Array.from(locSet).sort((a, b) => a.localeCompare(b, 'es')),
            barrios: Array.from(barrioSet).sort((a, b) => a.localeCompare(b, 'es')),
            zones: Array.from(zoneMap.entries())
              .map(([id_zona, nombre_zona]) => ({ id_zona, nombre_zona }))
              .sort((a, b) => a.id_zona.localeCompare(b.id_zona)),
          };
        });
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        const msg = formatMapError(err);
        if (isAuthRejectionError(err)) {
          clearMapServiceCache();
          setAllOperationalRecords([]);
          setOperationalIndicators([]);
          setZonesGeoJSON(null);
          setFichaInmueble(null);
          setAuthError(msg);
          clearSession();
          return;
        }
        setError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [
    role,
    sessionUserId,
    selectedHazard,
    localidad,
    barrio,
    zoneId,
    reloadNonce,
    clearSession,
  ]);

  const operationalRecords = useMemo(() => {
    if (role !== 'funcionario') return [];
    return filterOperationalRecords(allOperationalRecords, riskFilter);
  }, [role, allOperationalRecords, riskFilter]);

  const propertiesGeoJSON = useMemo(() => {
    if (role !== 'funcionario') return null;

    return getOperationalPropertiesGeoJSON(operationalRecords, (record) => {
      if (layers.calidad_informacion) {
        const hasIssue =
          record.inmueble.calidad.estado_estructural_datos !== 'completa' ||
          record.inmueble.calidad.estado_geoespacial !== 'zona_declarada_confirmada' ||
          record.inmueble.calidad.estado_coordenadas !== 'normal';
        return hasIssue ? '#ea580c' : '#16a34a';
      }
      if (vizMode === 'amenazas') {
        return AMENAZA_CONTRACT_META[record.evaluacion.tipo_amenaza].colorHex;
      }
      if (vizMode === 'inspecciones') {
        const p = record.inmueble.calidad.prioridad_inspeccion;
        if (p === 'urgente') return DISPLAY_RISK_META.critico.colorHex;
        if (p === 'alta') return DISPLAY_RISK_META.alto.colorHex;
        if (p === 'media') return DISPLAY_RISK_META.moderado.colorHex;
        return DISPLAY_RISK_META.bajo.colorHex;
      }
      const state = resolveDisplayRiskState(
        record.evaluacion.estado_evaluacion,
        record.evaluacion.nivel,
      );
      return DISPLAY_RISK_META[state].colorHex;
    });
  }, [role, operationalRecords, vizMode, layers.calidad_informacion]);

  const searchResults = useMemo(
    () => searchTerritorialEntities(searchQuery, role, zonesGeoJSON, operationalRecords),
    [searchQuery, role, zonesGeoJSON, operationalRecords],
  );

  const pendingCount = useMemo(() => {
    if (role !== 'funcionario') return null;
    return operationalRecords.filter(
      (r) => r.evaluacion.estado_evaluacion !== 'evaluable',
    ).length;
  }, [role, operationalRecords]);

  // Cargar ficha real desde GET /api/v1/inmuebles/{id} cuando se selecciona un inmueble
  useEffect(() => {
    if (role !== 'funcionario' || !sessionUserId || selectedEntity?.kind !== 'inmueble') {
      setFichaInmueble(null);
      setFichaError('');
      setFichaLoading(false);
      return;
    }

    const controller = new AbortController();
    setFichaLoading(true);
    setFichaError('');

    loadOperationalPropertyFicha(sessionUserId, selectedEntity.id, controller.signal)
      .then((ficha) => {
        if (controller.signal.aborted) return;
        setFichaInmueble(ficha);
        if (ficha.inmueble.ubicacion) {
          const [lon, lat] = ficha.inmueble.ubicacion.coordinates;
          mapCanvasRef.current?.flyTo(lon, lat, 16.0, dimension === '3d' ? 56 : 0);
        }
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (isAuthRejectionError(err)) {
          setAuthError(formatMapError(err));
          clearSession();
          return;
        }
        setFichaError(formatMapError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) setFichaLoading(false);
      });

    return () => controller.abort();
  }, [role, sessionUserId, selectedEntity, dimension, clearSession]);

  const handleToggleLayer = useCallback((id: TerritorialLayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleDimensionChange = useCallback((nextDim: MapViewDimension) => {
    setDimension(nextDim);
  }, []);

  const handleBasemapChange = (nextBasemap: BasemapStyleId) => {
    setBasemapUnavailable(false);
    setBasemap(nextBasemap);
  };

  const handleBasemapUnavailable = useCallback(() => {
    setBasemapUnavailable(true);
    setBasemap('local');
  }, []);

  const handleSelectEntity = useCallback(
    (entity: SelectedMapEntity) => {
      if (role === 'publico' && entity?.kind === 'inmueble') {
        return;
      }
      setSelectedEntity(entity);

      if (!entity) return;
      const pitch = dimension === '3d' ? 56 : 0;

      if (entity.kind === 'inmueble') {
        const matched = allOperationalRecords.find(
          (r) => r.inmueble.id_inmueble === entity.id,
        );
        if (matched?.inmueble.ubicacion) {
          const [lon, lat] = matched.inmueble.ubicacion.coordinates;
          mapCanvasRef.current?.flyTo(lon, lat, 16.0, pitch);
        }
      } else if (entity.kind === 'zona' && zonesGeoJSON) {
        const zone = zonesGeoJSON.features.find(
          (f) => f.properties.id_zona === entity.id,
        );
        if (zone) {
          const [lon, lat] = getPolygonCentroid(zone.geometry.coordinates);
          mapCanvasRef.current?.flyTo(lon, lat, 13.8, pitch);
        }
      }
    },
    [role, dimension, allOperationalRecords, zonesGeoJSON],
  );

  // Soporta ?focus=zona:ZI-05, ?focus=inmueble:INM-0001 o ?focus=ZI-05 cuando las zonas ya cargaron
  useEffect(() => {
    if (!requestedFocus || !zonesGeoJSON) return;
    const separator = requestedFocus.indexOf(':');
    const kind = separator >= 0 ? requestedFocus.slice(0, separator) : 'zona';
    const id = separator >= 0 ? requestedFocus.slice(separator + 1) : requestedFocus;

    if (kind === 'zona') {
      handleSelectEntity({ kind: 'zona', id });
    } else if (kind === 'inmueble' && role === 'funcionario') {
      handleSelectEntity({ kind: 'inmueble', id });
    }

    setSearchParams(
      (params) => {
        params.delete('focus');
        return params;
      },
      { replace: true },
    );
  }, [requestedFocus, role, zonesGeoJSON, handleSelectEntity, setSearchParams]);

  const handleSelectSearchResult = useCallback(
    (result: MapSearchResult) => {
      setSearchQuery(result.label);
      const pitch = dimension === '3d' ? 56 : 0;
      mapCanvasRef.current?.flyTo(
        result.coordinates[0],
        result.coordinates[1],
        result.zoom,
        pitch,
      );

      if (result.kind === 'inmueble' && role === 'funcionario') {
        setSelectedEntity({ kind: 'inmueble', id: result.id });
      } else {
        setSelectedEntity({ kind: 'zona', id: result.id });
      }
    },
    [dimension, role],
  );

  const selectedZone = useMemo(() => {
    if (selectedEntity?.kind !== 'zona' || !zonesGeoJSON) return null;
    const found = zonesGeoJSON.features.find(
      (f) => f.properties.id_zona === selectedEntity.id,
    );
    return found?.properties ?? null;
  }, [selectedEntity, zonesGeoJSON]);

  const zonePublicIndicator = useMemo(() => {
    if (role !== 'publico' || selectedEntity?.kind !== 'zona') return null;
    return publicIndicators.find((i) => i.id_zona === selectedEntity.id) ?? null;
  }, [role, selectedEntity, publicIndicators]);

  const zoneOperationalIndicator = useMemo(() => {
    if (role !== 'funcionario' || selectedEntity?.kind !== 'zona') return null;
    return operationalIndicators.find((i) => i.id_zona === selectedEntity.id) ?? null;
  }, [role, selectedEntity, operationalIndicators]);

  void PRIORIDAD_META;

  if (role === 'funcionario' && !sessionUserId) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Mapa territorial interactivo 2D/3D
          </h1>
          <p className="text-sm text-muted-foreground">
            Requiere sesión operativa en memoria para cargar puntos de inmuebles, cruces
            espaciales y fichas individuales desde FastAPI.
          </p>
        </div>
        <OfficialSessionGate
          moduleName="Mapa territorial"
          description="Inicia sesión para consultar el mapa con los permisos asignados a tu cuenta."
          loading={loading}
          error={authError}
        />
      </div>
    );
  }

  if (loading && !zonesGeoJSON) {
    return (
      <LoadingState
        title="Cargando cartografía territorial desde FastAPI..."
        description={
          role === 'publico'
            ? 'Consultando polígonos públicos agregados en /api/v1/public/zonas.'
            : 'Consultando polígonos de amenaza, cauces e inmuebles en /api/v1/zonas e /inmuebles.'
        }
      />
    );
  }

  if (error && !zonesGeoJSON) {
    return (
      <ErrorState
        title="No fue posible cargar el mapa territorial"
        detail={error}
        onRetry={() => setReloadNonce((n) => n + 1)}
      />
    );
  }

  if (!zonesGeoJSON) {
    return (
      <EmptyState
        title="Sin cartografía disponible para el filtro actual"
        onReset={() => {
          setSelectedHazard('all');
          setRiskFilter('all');
          setLocalidad('');
          setBarrio('');
          setZoneId('');
        }}
      />
    );
  }

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-1 flex-col overflow-hidden">
      {role === 'funcionario' && sessionUserId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-card/80 px-3 py-1.5 sm:px-4">
          <span className="text-[11px] text-muted-foreground">
            Vista operativa autorizada en vivo · En 3D las columnas muestran el puntaje de
            riesgo analítico (0–100), no la altura real de edificaciones.
          </span>
          <OfficialSessionStatusBar
            onLogout={() => {
              clearMapServiceCache();
              clearSession();
            }}
          />
        </div>
      ) : null}

      <MapTopToolbar
        role={role}
        selectedHazard={selectedHazard}
        onHazardChange={setSelectedHazard}
        riskFilter={riskFilter}
        onRiskFilterChange={setRiskFilter}
        localidad={localidad}
        onLocalidadChange={setLocalidad}
        availableLocalidades={catalogOptions.localidades}
        barrio={barrio}
        onBarrioChange={setBarrio}
        availableBarrios={catalogOptions.barrios}
        zoneId={zoneId}
        onZoneIdChange={setZoneId}
        availableZones={catalogOptions.zones}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchResults={searchResults}
        onSelectSearchResult={handleSelectSearchResult}
        visibleZonesCount={
          new Set(zonesGeoJSON.features.map((f) => f.properties.id_zona)).size
        }
        visiblePropertiesCount={
          role === 'funcionario' ? operationalRecords.length : null
        }
        pendingCount={pendingCount}
        loading={loading}
      />

      {error ? (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-foreground"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setReloadNonce((n) => n + 1)}
            className="font-semibold underline"
          >
            Reintentar
          </button>
        </div>
      ) : null}

      {role === 'publico' ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-primary/20 bg-primary/5 px-4 py-1.5 text-xs text-foreground"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong>Consulta pública agregada:</strong> conectada únicamente a{' '}
            <code>/api/v1/public/zonas</code> y <code>/api/v1/public/indicadores</code>.
            Las coordenadas individuales de inmuebles no se cargan ni se exponen.
          </span>
        </div>
      ) : null}

      <div className="relative flex min-h-[560px] flex-1 overflow-hidden">
        <div className="relative min-h-[560px] flex-1 overflow-hidden">
          <MapCanvas
            ref={mapCanvasRef}
            role={role}
            isDark={mapStyleDark}
            basemap={basemap}
            dimension={dimension}
            vizMode={vizMode}
            layers={layers}
            zones={zonesGeoJSON}
            propertiesGeoJSON={propertiesGeoJSON}
            cauces={caucesGeoJSON}
            estaciones={EMPTY_STATIONS}
            selectedEntity={selectedEntity}
            onSelectEntity={handleSelectEntity}
            onMapReadyChange={handleMapReadyChange}
            onBasemapUnavailable={handleBasemapUnavailable}
          />

          <MapFloatingControls
            role={role}
            dimension={mapReady ? dimension : '2d'}
            onDimensionChange={handleDimensionChange}
            vizMode={vizMode}
            onVizModeChange={setVizMode}
            layers={layers}
            onToggleLayer={handleToggleLayer}
            basemap={basemap}
            onBasemapChange={handleBasemapChange}
            basemapUnavailable={basemapUnavailable}
            mapTone={mapTone}
            onMapToneChange={setMapTone}
            mapReady={mapReady}
            onZoomIn={() => mapCanvasRef.current?.zoomIn()}
            onZoomOut={() => mapCanvasRef.current?.zoomOut()}
            onRotateLeft={() => mapCanvasRef.current?.rotateLeft()}
            onRotateRight={() => mapCanvasRef.current?.rotateRight()}
            onResetNorth={() => mapCanvasRef.current?.resetNorth()}
            onResetCamera={() => mapCanvasRef.current?.resetView()}
            hasDetailPanelOpen={selectedEntity !== null}
          />
        </div>

        <EntityDetailPanel
          role={role}
          selectedEntity={selectedEntity}
          fichaInmueble={fichaInmueble}
          fichaLoading={fichaLoading}
          fichaError={fichaError}
          selectedZone={selectedZone}
          zonePublicIndicator={zonePublicIndicator}
          zoneOperationalIndicator={zoneOperationalIndicator}
          onClose={() => setSelectedEntity(null)}
        />
      </div>
    </div>
  );
}
