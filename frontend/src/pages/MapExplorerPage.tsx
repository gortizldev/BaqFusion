import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { useTheme } from '@/app/providers/ThemeContext';
import { EntityDetailPanel } from '@/features/map-explorer/EntityDetailPanel';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import { MapFloatingControls } from '@/features/map-explorer/MapFloatingControls';
import { MapTopToolbar } from '@/features/map-explorer/MapTopToolbar';
import {
  getCaucesGeoJSON,
  getEstacionesLluviaGeoJSON,
  getFichaInmueble,
  getOperationalIndicators,
  getOperationalPropertiesGeoJSON,
  getOperationalPropertyRecords,
  getOperationalZonesGeoJSON,
  getPublicIndicators,
  getPublicZonesGeoJSON,
  getZoneFeatureById,
  searchTerritorialEntities,
} from '@/services/mapService';
import type {
  BasemapStyleId,
  MapSearchResult,
  MapViewDimension,
  MapVisualizationMode,
  RiskFilterLevel,
  SelectedMapEntity,
  TerritorialLayerId,
} from '@/types/contracts';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { getPolygonCentroid } from '@/utils/mapGeometry';

export function MapExplorerPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedView = searchParams.get('view');
  const requestedFocus = searchParams.get('focus');
  const { role, selectedHazard, setSelectedHazard } = useAppContext();
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';

  const mapCanvasRef = useRef<MapCanvasHandle>(null);
  const mapWasReady = useRef(false);

  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [vizMode, setVizMode] = useState<MapVisualizationMode>('riesgo');
  const [riskFilter, setRiskFilter] = useState<RiskFilterLevel>('all');
  const [basemap, setBasemap] = useState<BasemapStyleId>('osm_carto');
  const [mapTone, setMapTone] = useState<'auto' | 'claro' | 'oscuro'>('auto');
  const mapStyleDark = mapTone === 'auto' ? isDark : mapTone === 'oscuro';
  const [layers, setLayers] = useState<Record<TerritorialLayerId, boolean>>(
    createInitialLayerVisibility,
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEntity, setSelectedEntity] = useState<SelectedMapEntity>(null);
  const [mapReady, setMapReady] = useState(false);

  const handleMapReadyChange = useCallback((ready: boolean) => {
    if (!ready && mapWasReady.current) setDimension('2d');
    mapWasReady.current = ready;
    setMapReady(ready);
  }, []);

  useEffect(() => {
    if (requestedView === '3d' && role === 'funcionario') setDimension('3d');
  }, [requestedView, role]);

  // Garantía UI de privacidad al cambiar de Funcionario a Consulta pública
  useEffect(() => {
    if (role === 'publico') {
      setSelectedEntity((prev) => (prev?.kind === 'inmueble' ? null : prev));
      setRiskFilter('all');
      if (vizMode === 'concentracion' || vizMode === 'inspecciones') {
        setVizMode('riesgo');
      }
    }
  }, [role, vizMode]);

  const zonesGeoJSON = useMemo(
    () =>
      role === 'publico'
        ? getPublicZonesGeoJSON({ hazard: selectedHazard })
        : getOperationalZonesGeoJSON({ hazard: selectedHazard }),
    [role, selectedHazard],
  );

  const operationalRecords = useMemo(() => {
    if (role !== 'funcionario') return [];
    return getOperationalPropertyRecords({
      hazard: selectedHazard,
      riskFilter,
    });
  }, [role, selectedHazard, riskFilter]);

  const propertiesGeoJSON = useMemo(() => {
    if (role !== 'funcionario') return null;

    return getOperationalPropertiesGeoJSON(operationalRecords, (record) => {
      if (vizMode === 'amenazas') {
        return AMENAZA_CONTRACT_META[record.inmueble.tipo_amenaza].colorHex;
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
  }, [role, operationalRecords, vizMode]);

  const caucesGeoJSON = useMemo(() => getCaucesGeoJSON(), []);
  const estacionesGeoJSON = useMemo(() => getEstacionesLluviaGeoJSON(), []);

  const searchResults = useMemo(
    () =>
      searchTerritorialEntities(searchQuery, role, {
        hazard: selectedHazard,
        riskFilter,
      }),
    [searchQuery, role, selectedHazard, riskFilter],
  );

  const pendingCount = useMemo(() => {
    if (role !== 'funcionario') return null;
    return operationalRecords.filter(
      (r) => r.evaluacion.estado_evaluacion !== 'evaluable',
    ).length;
  }, [role, operationalRecords]);

  const handleToggleLayer = useCallback((id: TerritorialLayerId) => {
    setLayers((prev) => ({ ...prev, [id]: !prev[id] }));
  }, []);

  const handleDimensionChange = useCallback((nextDim: MapViewDimension) => {
    setDimension(nextDim);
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
        const ficha = getFichaInmueble(entity.id);
        if (ficha?.inmueble.ubicacion) {
          const [lon, lat] = ficha.inmueble.ubicacion.coordinates;
          mapCanvasRef.current?.flyTo(lon, lat, 16.0, pitch);
        }
      } else if (entity.kind === 'zona') {
        const zone = getZoneFeatureById(entity.id);
        if (zone) {
          const [lon, lat] = getPolygonCentroid(zone.geometry.coordinates);
          mapCanvasRef.current?.flyTo(lon, lat, 13.8, pitch);
        }
      }
    },
    [role, dimension],
  );

  useEffect(() => {
    if (!requestedFocus) return;
    const separator = requestedFocus.indexOf(':');
    if (separator < 0) return;
    const kind = requestedFocus.slice(0, separator);
    const id = requestedFocus.slice(separator + 1);
    if (kind === 'zona') handleSelectEntity({ kind: 'zona', id });
    else if (kind === 'inmueble' && role === 'funcionario') {
      handleSelectEntity({ kind: 'inmueble', id });
    }
    setSearchParams((params) => {
      params.delete('focus');
      return params;
    }, { replace: true });
  }, [requestedFocus, role, handleSelectEntity, setSearchParams]);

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

  const fichaInmueble = useMemo(() => {
    if (role !== 'funcionario' || selectedEntity?.kind !== 'inmueble') {
      return null;
    }
    return getFichaInmueble(selectedEntity.id);
  }, [role, selectedEntity]);

  const selectedZone = useMemo(() => {
    if (selectedEntity?.kind !== 'zona') return null;
    const found = zonesGeoJSON.features.find(
      (f) => f.properties.id_zona === selectedEntity.id,
    );
    return found?.properties ?? null;
  }, [selectedEntity, zonesGeoJSON]);

  const zonePublicIndicator = useMemo(() => {
    if (role !== 'publico' || selectedEntity?.kind !== 'zona') return null;
    return (
      getPublicIndicators({ hazard: selectedHazard }).find(
        (i) => i.id_zona === selectedEntity.id,
      ) ?? null
    );
  }, [role, selectedEntity, selectedHazard]);

  const zoneOperationalIndicator = useMemo(() => {
    if (role !== 'funcionario' || selectedEntity?.kind !== 'zona') return null;
    return (
      getOperationalIndicators({ hazard: selectedHazard }).find(
        (i) => i.id_zona === selectedEntity.id,
      ) ?? null
    );
  }, [role, selectedEntity, selectedHazard]);

  // Evitar unused warning de PRIORIDAD_META asegurando uso tipado consistente
  void PRIORIDAD_META;

  return (
    <div className="flex min-h-[calc(100vh-7.5rem)] flex-1 flex-col overflow-hidden">
      <MapTopToolbar
        role={role}
        selectedHazard={selectedHazard}
        onHazardChange={setSelectedHazard}
        riskFilter={riskFilter}
        onRiskFilterChange={setRiskFilter}
        searchQuery={searchQuery}
        onSearchQueryChange={setSearchQuery}
        searchResults={searchResults}
        onSelectSearchResult={handleSelectSearchResult}
        visibleZonesCount={zonesGeoJSON.features.length}
        visiblePropertiesCount={
          role === 'funcionario' ? operationalRecords.length : null
        }
        pendingCount={pendingCount}
      />

      {role === 'publico' ? (
        <div
          role="status"
          className="flex items-center gap-2 border-b border-primary/20 bg-primary/5 px-4 py-1.5 text-xs text-foreground"
        >
          <Lock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            <strong>Consulta pública agregada:</strong> únicamente se muestran polígonos de
            zonas y estadísticas agregadas. Las coordenadas individuales de inmuebles no se
            cargan ni se exponen en esta vista.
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
            estaciones={estacionesGeoJSON}
            selectedEntity={selectedEntity}
            onSelectEntity={handleSelectEntity}
            onMapReadyChange={handleMapReadyChange}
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
            onBasemapChange={setBasemap}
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
          selectedZone={selectedZone}
          zonePublicIndicator={zonePublicIndicator}
          zoneOperationalIndicator={zoneOperationalIndicator}
          onClose={() => setSelectedEntity(null)}
        />
      </div>
    </div>
  );
}
