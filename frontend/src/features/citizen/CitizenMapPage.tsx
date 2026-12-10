import { useEffect, useRef, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeContext';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import type {
  CauceFeatureProperties,
  EstacionLluviaFeatureProperties,
  GeoJsonFeatureCollection,
  GeoJsonLineString,
  GeoJsonPoint,
  SelectedMapEntity,
  TerritorialLayerId,
  ZonasPublicasGeoJSON,
} from '@/types/contracts';
import { loadPublicLocalityData } from './service';
import { useCitizenSession } from './CitizenSessionContext';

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

export function CitizenMapPage() {
  const { resolvedTheme } = useTheme();
  const { selectedLocality } = useCitizenSession();
  const mapRef = useRef<MapCanvasHandle | null>(null);
  const [zones, setZones] = useState<ZonasPublicasGeoJSON | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedMapEntity>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    void loadPublicLocalityData(selectedLocality)
      .then((res) => {
        if (!cancelled) setZones(res.zonesGeoJSON);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No fue posible cargar el mapa público.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLocality]);

  const layers: Record<TerritorialLayerId, boolean> = {
    zonas_amenaza: true,
    inmuebles: false,
    cauces: false,
    inundaciones: true,
    deslizamientos: true,
    incendios: true,
    estaciones_lluvia: false,
    vulnerabilidad_social: false,
    calidad_informacion: false,
    inspecciones_pendientes: false,
    intervenciones_preventivas: false,
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-lg">Mapa público de zonas · {selectedLocality}</CardTitle>
          <Badge variant="info" className="gap-1">
            <ShieldCheck className="h-3 w-3" aria-hidden="true" />
            Solo polígonos públicos (/api/v1/public/zonas)
          </Badge>
        </div>
        <p className="text-xs text-muted-foreground">
          Muestra únicamente polígonos agregados de zonas de amenaza. No incluye coordenadas ni
          información individual de viviendas.
        </p>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? <LoadingState title="Cargando polígonos públicos…" /> : null}
        {error ? <ErrorState title="Error en mapa público" detail={error} /> : null}
        {zones ? (
          <div className="relative h-[460px] w-full overflow-hidden rounded-xl border border-border">
            <MapCanvas
              ref={mapRef}
              role="publico"
              isDark={resolvedTheme === 'dark'}
              basemap="local"
              dimension="2d"
              vizMode="riesgo"
              layers={layers}
              zones={zones}
              propertiesGeoJSON={null}
              cauces={EMPTY_CAUCES}
              estaciones={EMPTY_STATIONS}
              selectedEntity={selected}
              onSelectEntity={setSelected}
            />
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
