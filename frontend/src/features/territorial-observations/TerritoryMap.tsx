import { useMemo, useRef, useState } from 'react';
import { useTheme } from '@/app/providers/ThemeContext';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import { Button } from '@/components/ui/button';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import type { GeoJsonFeatureCollection, GeoJsonPoint, EstacionLluviaFeatureProperties, MapViewDimension } from '@/types/contracts';
import type { Territory } from './service';

const empty = { type: 'FeatureCollection' as const, features: [] };
const layers = {
  zonas_amenaza: true, cauces: true, inundaciones: true, deslizamientos: true, incendios: true,
  estaciones_lluvia: true, inmuebles: false, vulnerabilidad_social: false, calidad_informacion: false,
  inspecciones_pendientes: false, intervenciones_preventivas: false,
};

export function TerritoryMap({ territory, stations = empty, zone, onZone, onStation, presentation, properties, onProperty }: {
  territory: Territory;
  stations?: GeoJsonFeatureCollection<GeoJsonPoint, EstacionLluviaFeatureProperties>;
  zone: string;
  onZone: (zone: string) => void;
  onStation?: (station: string) => void;
  properties?: GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> | null;
  onProperty?: (id: string) => void;
  presentation?: Record<string, { color: string; label: string }>;
}) {
  const { resolvedTheme } = useTheme();
  const map = useRef<MapCanvasHandle>(null);
  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [ready, setReady] = useState(false);
  const zones = useMemo(() => ({
    ...territory.zones,
    features: territory.zones.features.map((feature) => {
      const style = presentation?.[feature.properties.id_zona];
      return style ? { ...feature, properties: { ...feature.properties, thematic_color: style.color, thematic_label: style.label } } : feature;
    }),
  }), [territory.zones, presentation]);
  return <>
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" aria-pressed={dimension === '2d' || !ready} onClick={() => setDimension('2d')}>2D</Button>
      <Button variant="outline" disabled={!ready} aria-pressed={dimension === '3d' && ready} onClick={() => setDimension('3d')}>3D</Button>
      <Button variant="ghost" onClick={() => map.current?.resetView()} disabled={!ready}>Centrar mapa</Button>
    </div>
    <div className="relative h-[24rem] overflow-hidden rounded-lg border bg-muted lg:h-[30rem]" role="region" aria-label="Mapa territorial">
      <MapCanvas ref={map} role="funcionario" isDark={resolvedTheme === 'dark'} basemap="local"
        dimension={dimension} vizMode="amenazas" layers={properties ? { ...layers, inmuebles: true } : layers} zones={zones} propertiesGeoJSON={properties ?? null}
        cauces={territory.cauces} estaciones={stations} selectedEntity={zone ? { kind: 'zona', id: zone } : null}
        onSelectEntity={(entity) => { if (entity?.kind === 'zona') onZone(entity.id);
          if (entity?.kind === 'inmueble') onProperty?.(entity.id); }}
        onSelectStation={onStation} onMapReadyChange={setReady} />
    </div>
  </>;
}
