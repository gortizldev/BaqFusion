import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MapPinned } from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type { GeoJsonFeatureCollection, GeoJsonPoint, MapViewDimension, SelectedMapEntity } from '@/types/contracts';
import { AMENAZA_CONTRACT_META, DISPLAY_RISK_META } from '@/utils/contractMeta';
import { BARRANQUILLA_DEFAULT_VIEW } from '@/utils/mapGeometry';
import { formatNumber, type InvestmentChange, type SelectedMeasure } from './model';
import type { OptimizerData } from './service';

const empty = { type: 'FeatureCollection' as const, features: [] };
const layers = { ...createInitialLayerVisibility(), cauces: false };
const pairKey = (row: Pick<InvestmentChange, 'id_inmueble' | 'tipo_amenaza'>) => `${row.id_inmueble}:${row.tipo_amenaza}`;
type Camera = { longitude: number; latitude: number; zoom: number; pitch: number; bearing: number };

function boundsFor(coordinates: [number, number][]): [[number, number], [number, number]] | undefined {
  if (!coordinates.length) return undefined;
  return [[Math.min(...coordinates.map(([lon]) => lon)), Math.min(...coordinates.map(([, lat]) => lat))],
    [Math.max(...coordinates.map(([lon]) => lon)), Math.max(...coordinates.map(([, lat]) => lat))]];
}

export function InvestmentMap({ data, zone, portfolio, changes, measure }: {
  data: OptimizerData;
  zone: string;
  portfolio: SelectedMeasure[];
  changes: InvestmentChange[];
  measure: SelectedMeasure | null;
}) {
  const { resolvedTheme } = useTheme();
  const map = useRef<MapCanvasHandle>(null);
  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState('');
  const [view, setView] = useState<Camera>(BARRANQUILLA_DEFAULT_VIEW);
  const move = useCallback(({ viewState }: { viewState: Camera }) => setView(viewState), []);
  const select = useCallback((entity: SelectedMapEntity) => setSelected(entity?.kind === 'inmueble' ? entity.id : ''), []);
  const zones = useMemo(() => ({
    ...data.zones, features: data.zones.features.filter(({ properties }) => properties.id_zona === zone),
  }), [data.zones, zone]);

  const investment = useMemo(() => {
    const targets = new Set((measure ? [measure] : portfolio)
      .flatMap((item) => item.inmuebles_objetivo.map((id_inmueble) => pairKey({ id_inmueble, tipo_amenaza: item.tipo_amenaza }))));
    const byPair = new Map(changes.map((row) => [pairKey(row), row]));
    const rows: InvestmentChange[] = data.catalog.baseline.filter((row) => targets.has(pairKey(row))).map((row) =>
      byPair.get(pairKey(row)) ?? { ...row, reduccion_absoluta: null });
    const points: GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> = {
      type: 'FeatureCollection',
      features: rows.flatMap((row) => {
        const coordinates = data.catalog.coordinates[row.id_inmueble];
        if (!coordinates) return [];
        const id = pairKey(row);
        const level = row.nivel_despues ?? 'no_evaluable';
        return [{ type: 'Feature', id, geometry: { type: 'Point', coordinates }, properties: {
          id_inmueble: id, id_zona_declarada: row.id_zona,
          barrio: AMENAZA_CONTRACT_META[row.tipo_amenaza].shortLabel, localidad: '',
          tipo_amenaza: row.tipo_amenaza, nivel_amenaza: '', color_hex: DISPLAY_RISK_META[level].colorHex,
          puntaje: row.puntaje_despues, display_state: level, prioridad_inspeccion: '', prioridad_intervencion: '',
          is_pending_inspection: false, comparison_changed: row.nivel_antes !== row.nivel_despues,
        } }];
      }),
    };
    return { rows, points };
  }, [data.catalog, changes, measure, portfolio]);

  const bounds = useMemo(() => {
    const positions = measure ? investment.points.features.map((item) => item.geometry.coordinates) : [];
    return boundsFor(positions.length ? positions : zones.features.flatMap(({ geometry }) => geometry.coordinates.flat()));
  }, [measure, investment.points, zones]);

  const fit = useCallback(() => {
    if (!bounds) return;
    const [[west, south], [east, north]] = bounds;
    setView((current) => {
      const center = { longitude: (west + east) / 2, latitude: (south + north) / 2, zoom: measure ? 15 : 12 };
      const fitted = west === east && south === north ? center : map.current?.cameraForBounds(bounds, current.bearing) ?? center;
      return { ...current, ...fitted, zoom: Math.min(fitted.zoom, 16) };
    });
  }, [bounds, measure]);
  useEffect(fit, [fit, ready]);

  const row = investment.rows.find((item) => pairKey(item) === selected);
  function setProjection(value: MapViewDimension) {
    setDimension(value);
    setView((current) => ({ ...current, bearing: value === '3d' ? -18 : 0, pitch: value === '3d' ? 52 : 0 }));
  }

  return <Card className="min-w-0">
    <CardHeader>
      <CardTitle className="flex items-center gap-2"><MapPinned aria-hidden="true" className="size-4" /> Mapa de inversión</CardTitle>
      <CardDescription>{measure ? `Medida ${measure.id_intervencion}` : `Cartera MILP · ${zone}`} · {investment.points.features.length} pares con ubicación. Los anillos indican cambios de nivel.</CardDescription>
    </CardHeader>
    <CardContent className="space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Vista del mapa de inversión">
        <Button variant="outline" size="sm" aria-pressed={dimension === '2d' || !ready} onClick={() => setProjection('2d')}>2D</Button>
        <Button variant="outline" size="sm" aria-pressed={dimension === '3d' && ready} disabled={!ready} onClick={() => setProjection('3d')}>3D</Button>
        <Button variant="ghost" size="sm" onClick={fit}>Centrar cobertura</Button>
      </div>
      <div className="relative h-72 overflow-hidden rounded-lg border border-border bg-muted sm:h-96" role="region" aria-label="Geometrías de la cartera">
        <MapCanvas ref={map} role="funcionario" isDark={resolvedTheme === 'dark'} basemap="local"
          dimension={dimension} vizMode="comparacion" layers={layers} zones={zones} propertiesGeoJSON={investment.points}
          cauces={empty} estaciones={empty} selectedEntity={row ? { kind: 'inmueble', id: selected } : null}
          highlightedZoneId={zone} onSelectEntity={select} comparisonBounds={bounds}
          comparisonCamera={{ view, onMove: move }} onMapReadyChange={setReady} />
      </div>
      <ul aria-label="Leyenda del nivel estimado" className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
        {(['bajo', 'moderado', 'alto', 'critico', 'no_evaluable'] as const).map((level) => <li key={level} className="flex items-center gap-1">
          <span aria-hidden="true" className="size-2.5 rounded-full border" style={{ background: DISPLAY_RISK_META[level].colorHex }} />
          {DISPLAY_RISK_META[level].label}
        </li>)}
      </ul>
      {investment.rows.length > 0 && <label className="grid gap-1 text-sm">Inmueble y amenaza
        <select className="min-h-10 w-full rounded-md border border-input bg-background px-2" value={row ? selected : ''} onChange={(event) => {
          setSelected(event.target.value);
          const item = investment.rows.find((candidate) => pairKey(candidate) === event.target.value);
          const coordinate = item && data.catalog.coordinates[item.id_inmueble];
          if (coordinate) setView((current) => ({ ...current, longitude: coordinate[0], latitude: coordinate[1], zoom: 16 }));
        }}>
          <option value="">Seleccionar evaluación</option>
          {investment.rows.map((item) => <option key={pairKey(item)} value={pairKey(item)}>{item.id_inmueble} · {AMENAZA_CONTRACT_META[item.tipo_amenaza].shortLabel}</option>)}
        </select>
      </label>}
      {row && <p className="rounded-md bg-muted p-3 text-sm">
        {row.id_inmueble} · {DISPLAY_RISK_META[row.nivel_antes ?? 'no_evaluable'].label} ({formatNumber(row.puntaje_antes)})
        {' → '}{DISPLAY_RISK_META[row.nivel_despues ?? 'no_evaluable'].label} ({formatNumber(row.puntaje_despues)})
        {row.reduccion_absoluta !== null && ` · Reducción conjunta de ${formatNumber(row.reduccion_absoluta)} puntos.`}
      </p>}
    </CardContent>
  </Card>;
}
