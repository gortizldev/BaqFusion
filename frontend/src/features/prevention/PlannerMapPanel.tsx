import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Info, Map as MapIcon, RotateCcw } from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type {
  EstacionLluviaFeatureProperties,
  GeoJsonFeatureCollection,
  GeoJsonPoint,
  MapViewDimension,
  SelectedMapEntity,
} from '@/types/contracts';
import { DISPLAY_RISK_META, resolveDisplayRiskState } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { getPolygonCentroid } from '@/utils/mapGeometry';
import type {
  PlannerBootstrapData,
  PlannerFilters,
  PlannerSelectedDetail,
} from './types';

interface PlannerMapPanelProps {
  bootstrap: PlannerBootstrapData;
  filters: PlannerFilters;
  selectedDetail: PlannerSelectedDetail;
  highlightedPropertyIds: Set<string>;
  onSelectZone: (zoneId: string) => void;
  onSelectProperty: (idInmueble: string) => void;
}

const EMPTY_STATIONS: GeoJsonFeatureCollection<
  GeoJsonPoint,
  EstacionLluviaFeatureProperties
> = { type: 'FeatureCollection', features: [] };

export function PlannerMapPanel({
  bootstrap,
  filters,
  selectedDetail,
  highlightedPropertyIds,
  onSelectZone,
  onSelectProperty,
}: PlannerMapPanelProps) {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme === 'dark';
  const mapRef = useRef<MapCanvasHandle>(null);

  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [mapReady, setMapReady] = useState(false);

  const layers = useMemo(() => createInitialLayerVisibility(), []);

  // Filtrado de polígonos de zona reales sin recrear la instancia del mapa
  const filteredZonesGeoJSON = useMemo(() => {
    const features = bootstrap.zonesGeoJSON.features.filter((f) => {
      const p = f.properties;
      if (filters.localidad && p.localidad !== filters.localidad) return false;
      if (filters.id_zona && p.id_zona !== filters.id_zona) return false;
      if (filters.amenaza !== 'all' && p.tipo_amenaza !== filters.amenaza) return false;
      return true;
    });
    return {
      ...bootstrap.zonesGeoJSON,
      features: features.length > 0 ? features : bootstrap.zonesGeoJSON.features,
    };
  }, [bootstrap.zonesGeoJSON, filters.localidad, filters.id_zona, filters.amenaza]);

  // Construcción de puntos GeoJSON operativos desde baseline + coordinates reales de FastAPI
  const propertiesGeoJSON = useMemo<
    GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties>
  >(() => {
    const features: GeoJsonFeatureCollection<
      GeoJsonPoint,
      OperationalPropertyPointProperties
    >['features'] = [];
    const seen = new Set<string>();

    for (const pair of bootstrap.catalog.baseline) {
      if (filters.id_zona && pair.id_zona !== filters.id_zona) continue;
      if (filters.amenaza !== 'all' && pair.tipo_amenaza !== filters.amenaza) continue;
      if (filters.nivelRiesgo !== 'all' && pair.nivel_antes !== filters.nivelRiesgo) {
        continue;
      }

      const coords = bootstrap.catalog.coordinates[pair.id_inmueble];
      if (!coords || seen.has(pair.id_inmueble)) continue;
      seen.add(pair.id_inmueble);

      const isHighlighted = highlightedPropertyIds.has(pair.id_inmueble);
      const displayState = resolveDisplayRiskState(
        pair.puntaje_antes !== null ? 'evaluable' : 'no_evaluable',
        pair.nivel_antes,
      );

      const baseColor = DISPLAY_RISK_META[displayState].colorHex;
      features.push({
        type: 'Feature',
        id: pair.id_inmueble,
        geometry: { type: 'Point', coordinates: coords },
        properties: {
          id_inmueble: pair.id_inmueble,
          id_zona_declarada: pair.id_zona,
          barrio: '',
          localidad: '',
          tipo_amenaza: pair.tipo_amenaza,
          nivel_amenaza: 'alta',
          puntaje: pair.puntaje_antes,
          display_state: displayState,
          prioridad_inspeccion: 'media',
          prioridad_intervencion: 'media',
          color_hex: isHighlighted ? '#0d9488' : baseColor,
          is_pending_inspection: isHighlighted,
        },
      });
    }

    return {
      type: 'FeatureCollection',
      features,
      meta: bootstrap.meta,
    };
  }, [
    bootstrap.catalog.baseline,
    bootstrap.catalog.coordinates,
    bootstrap.meta,
    filters.id_zona,
    filters.amenaza,
    filters.nivelRiesgo,
    highlightedPropertyIds,
  ]);

  const selectedEntity: SelectedMapEntity = useMemo(() => {
    if (selectedDetail?.kind === 'property') {
      return { kind: 'inmueble', id: selectedDetail.id_inmueble };
    }
    if (filters.id_zona) {
      return { kind: 'zona', id: filters.id_zona };
    }
    return null;
  }, [selectedDetail, filters.id_zona]);

  // Ajustar suavemente cámara al cambiar de zona o inspeccionar medida/inmueble
  useEffect(() => {
    const pitch = dimension === '3d' ? 45 : 0;

    if (selectedDetail?.kind === 'property') {
      const coords = bootstrap.catalog.coordinates[selectedDetail.id_inmueble];
      if (coords) {
        mapRef.current?.flyTo(coords[0], coords[1], 15.6, pitch);
      }
      return;
    }

    if (selectedDetail?.kind === 'measure') {
      const firstId = selectedDetail.measure.inmuebles_objetivo[0];
      const coords = firstId ? bootstrap.catalog.coordinates[firstId] : undefined;
      if (coords) {
        mapRef.current?.flyTo(coords[0], coords[1], 14.8, pitch);
        return;
      }
    }

    if (filters.id_zona) {
      const feature = bootstrap.zonesGeoJSON.features.find(
        (f) => f.properties.id_zona === filters.id_zona,
      );
      if (feature) {
        const [lon, lat] = getPolygonCentroid(feature.geometry.coordinates);
        mapRef.current?.flyTo(lon, lat, 13.6, pitch);
      }
    }
  }, [
    bootstrap.catalog.coordinates,
    bootstrap.zonesGeoJSON.features,
    dimension,
    filters.id_zona,
    selectedDetail,
  ]);

  const handleMapSelect = useCallback(
    (entity: SelectedMapEntity) => {
      if (!entity) return;
      if (entity.kind === 'zona') {
        onSelectZone(entity.id);
      } else if (entity.kind === 'inmueble') {
        onSelectProperty(entity.id);
      }
    },
    [onSelectProperty, onSelectZone],
  );

  return (
    <Card className="flex flex-col overflow-hidden">
      <CardHeader className="border-b border-border/80 pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <MapIcon className="h-4 w-4 text-primary" aria-hidden="true" />
              <CardTitle className="text-base">
                Mapa de planificación territorial (MapLibre)
              </CardTitle>
              <Badge variant="petrol">
                {propertiesGeoJSON.features.length} inm. visibles
              </Badge>
              {highlightedPropertyIds.size > 0 ? (
                <Badge variant="info">
                  {highlightedPropertyIds.size} objetivo en plan/selección
                </Badge>
              ) : null}
            </div>
            <CardDescription>
              Reutiliza MapCanvas sin recrear instancia. Selecciona una zona o inmueble
              para consultar sus medidas candidatas e ir a Property Intelligence / BAQ
              Explain.
            </CardDescription>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <div
              role="group"
              aria-label="Dimensión del mapa de planificación"
              className="inline-flex rounded-md border border-border bg-background p-0.5"
            >
              <button
                type="button"
                aria-pressed={dimension === '2d'}
                onClick={() => setDimension('2d')}
                className={cn(
                  'rounded px-2 py-1 text-xs font-medium',
                  dimension === '2d'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                2D
              </button>
              <button
                type="button"
                disabled={!mapReady}
                aria-pressed={dimension === '3d'}
                onClick={() => setDimension('3d')}
                className={cn(
                  'inline-flex items-center gap-1 rounded px-2 py-1 text-xs font-medium disabled:opacity-50',
                  dimension === '3d'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                <Box className="h-3 w-3" aria-hidden="true" />
                3D
              </button>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-8 gap-1 text-xs"
              onClick={() => mapRef.current?.resetView()}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restablecer cámara
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4">
        <div className="relative h-[360px] w-full overflow-hidden rounded-lg border border-border bg-background">
          <MapCanvas
            ref={mapRef}
            role="funcionario"
            isDark={isDark}
            basemap="local"
            dimension={dimension}
            vizMode="riesgo"
            layers={layers}
            zones={filteredZonesGeoJSON}
            propertiesGeoJSON={propertiesGeoJSON}
            cauces={bootstrap.caucesGeoJSON as never}
            estaciones={EMPTY_STATIONS}
            selectedEntity={selectedEntity}
            onSelectEntity={handleMapSelect}
            onMapReadyChange={setMapReady}
          />
        </div>

        <p className="flex items-start gap-2 rounded-md border border-border/80 bg-secondary/40 px-3 py-2 text-[11px] text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            Los puntos resaltados en verde azulado pertenecen al objetivo de la
            estrategia, medida o plan activo; los demás conservan el color de nivel de
            riesgo inicial (datos sintéticos, no representan inmuebles reales de
            Barranquilla).
          </span>
        </p>
      </CardContent>
    </Card>
  );
}
