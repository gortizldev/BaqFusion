import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers3, MapPinned, RotateCcw } from 'lucide-react';
import { useTheme } from '@/app/providers/ThemeContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { MapCanvas, type MapCanvasHandle } from '@/features/map-explorer/MapCanvas';
import { createInitialLayerVisibility } from '@/features/map-explorer/layersConfig';
import type { OperationalPropertyPointProperties } from '@/services/mapService';
import type { GeoJsonFeatureCollection, GeoJsonPoint, MapViewDimension, SelectedMapEntity } from '@/types/contracts';
import { AMENAZA_CONTRACT_META, DISPLAY_RISK_META } from '@/utils/contractMeta';
import { BARRANQUILLA_DEFAULT_VIEW } from '@/utils/mapGeometry';
import { pairKey } from './adapters';
import { measureNames } from './configuration';
import { display } from './formatting';
import { selectClass } from './ScenarioForm';
import { exploreTerritory, filterComparisons, type TerritoryBounds } from './territory';
import { levels, type Comparison, type Configuration, type LocalResult } from './types';

type Phase = 'antes' | 'despues';
type Camera = { longitude: number; latitude: number; zoom: number; bearing: number; pitch: number };

const emptyFeatures = { type: 'FeatureCollection' as const, features: [] };
const phaseLabel = { antes: 'Estado inicial', despues: 'Escenario simulado' };
const compactQuery = '(max-width: 1023px)';

function points(rows: Comparison[], phase: Phase, coordinates: ComparisonMapProps['territory']['coordinates']): GeoJsonFeatureCollection<GeoJsonPoint, OperationalPropertyPointProperties> {
  return {
    type: 'FeatureCollection',
    features: rows.flatMap((row) => {
      const coords = coordinates[row.id_inmueble];
      if (!coords) return [];
      const state = row[`nivel_${phase}`] ?? 'no_evaluable';
      return [{
        type: 'Feature', id: pairKey(row), geometry: { type: 'Point', coordinates: coords },
        properties: {
          id_inmueble: pairKey(row), id_zona_declarada: row.id_zona,
          barrio: AMENAZA_CONTRACT_META[row.tipo_amenaza].shortLabel, localidad: '',
          tipo_amenaza: row.tipo_amenaza, nivel_amenaza: '',
          puntaje: row[`puntaje_${phase}`], color_hex: DISPLAY_RISK_META[state].colorHex,
          display_state: state, prioridad_inspeccion: '', prioridad_intervencion: '',
          is_pending_inspection: false, comparison_changed: row.nivel_antes !== row.nivel_despues,
        },
      }];
    }),
  };
}

function initialFrame(bounds: TerritoryBounds | undefined): Camera {
  if (!bounds) return { ...BARRANQUILLA_DEFAULT_VIEW, zoom: 11.6 };
  const [[west, south], [east, north]] = bounds;
  return { longitude: (west + east) / 2, latitude: (south + north) / 2, zoom: 12, pitch: 0, bearing: 0 };
}

const componentNames: Record<string, string> = {
  amenaza: 'Amenaza', exposicion: 'Exposición',
  vulnerabilidad_fisica: 'Vulnerabilidad física', vulnerabilidad_social: 'Vulnerabilidad social',
};

function PropertyDetail({ row, result }: { row: Comparison; result: LocalResult | null }) {
  return (
    <section aria-label="Detalle del inmueble" className="mt-4 grid gap-3 rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <strong>{row.id_inmueble}</strong><span>{AMENAZA_CONTRACT_META[row.tipo_amenaza].label} · {row.id_zona}</span>
      </div>
      <div className="flex flex-wrap gap-2">
        {(['antes', 'despues'] as const).filter((phase) => phase === 'antes' || result).map((phase) => {
          const level = DISPLAY_RISK_META[row[`nivel_${phase}`] ?? 'no_evaluable'];
          return <span key={phase} className={`rounded-md border px-2 py-1 ${level.badgeClasses}`}>
            {phaseLabel[phase]} · {display(row[`puntaje_${phase}`])} · {level.label}
          </span>;
        })}
      </div>
      {row.motivo_evaluacion && <p>{row.motivo_evaluacion}</p>}
      {Object.keys(row.componentes_modificados).length ? (
        <ul className="space-y-1">
          {Object.entries(row.componentes_modificados).map(([component, change]) => {
            const applied = row.supuestos_aplicados.find((item) => item.componente === component);
            const measure = result?.metadata.intervenciones.find((item) => item.id_intervencion === applied?.id_intervencion);
            return <li key={component}>{componentNames[component] ?? component} · {display(change.antes)} → {display(change.despues)}
              {measure && ` · ${measureNames[measure.id_medida] ?? measure.id_medida}`}</li>;
          })}
        </ul>
      ) : result && <p className="text-muted-foreground">Sin componentes modificados para esta evaluación.</p>}
    </section>
  );
}

interface ComparisonMapProps {
  scope: Pick<Configuration, 'zone' | 'hazards'>;
  territory: ReturnType<typeof exploreTerritory>;
  result: LocalResult | null;
}

export function ComparisonMap({ scope, territory, result }: ComparisonMapProps) {
  const { resolvedTheme } = useTheme();
  const [compact, setCompact] = useState(() => window.matchMedia?.(compactQuery).matches ?? false);
  const [phase, setPhase] = useState<Phase>('antes');
  const [mapReady, setMapReady] = useState(false);
  const [dimension, setDimension] = useState<MapViewDimension>('2d');
  const [selected, setSelected] = useState('');
  const [showZones, setShowZones] = useState(true);
  const [showProperties, setShowProperties] = useState(true);
  const { zone, hazards } = scope;
  const { bounds, zones, coordinates } = territory;
  const primaryMap = useRef<MapCanvasHandle>(null);
  const [view, setView] = useState(() => initialFrame(bounds));
  const fitTerritory = useCallback(() => {
    setView((current) => ({
      ...current,
      ...(mapReady && bounds ? primaryMap.current?.cameraForBounds(bounds, current.bearing) ?? initialFrame(bounds) : initialFrame(bounds)),
      pitch: current.pitch,
      bearing: current.bearing,
    }));
  }, [bounds, mapReady]);

  useEffect(() => {
    const media = window.matchMedia?.(compactQuery);
    if (!media) return;
    function onChange(event: MediaQueryListEvent) { setCompact(event.matches); }
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, []);

  useEffect(fitTerritory, [fitTerritory, compact]);

  const onMove = useCallback(({ viewState }: { viewState: Camera }) => setView(viewState), []);
  const onSelect = useCallback((entity: SelectedMapEntity) => {
    setSelected(entity?.kind === 'inmueble' ? entity.id : '');
  }, []);

  const simulatedRows = useMemo(() => result ? filterComparisons(result.comparisons, { zone, hazards }) : [], [result, zone, hazards]);
  const rows = result ? simulatedRows : territory.rows;
  const options = useMemo(() => [...rows].sort((a, b) =>
    Number(b.nivel_antes !== b.nivel_despues) - Number(a.nivel_antes !== a.nivel_despues)), [rows]);
  const detail = rows.find((row) => pairKey(row) === selected);
  useEffect(() => {
    if (selected && !detail) setSelected('');
  }, [selected, detail]);

  const initial = useMemo(() => points(result ? simulatedRows : territory.rows, 'antes', coordinates), [result, simulatedRows, territory.rows, coordinates]);
  const simulated = useMemo(() => points(simulatedRows, 'despues', coordinates), [simulatedRows, coordinates]);
  const activePhase = result ? phase : 'antes';
  const layers = useMemo(() => ({
    ...createInitialLayerVisibility(), zonas_amenaza: showZones, inmuebles: showProperties, cauces: false,
  }), [showZones, showProperties]);

  function setProjection(value: MapViewDimension) {
    setDimension(value);
    setView((camera) => ({ ...camera, pitch: value === '3d' ? 52 : 0, bearing: value === '3d' ? -18 : 0 }));
  }

  function panel(value: Phase, primary = false) {
    const label = value === 'despues' && !result ? 'Escenario simulado pendiente' : phaseLabel[value];
    return (
      <div className="relative h-80 min-w-0 overflow-hidden rounded-lg border border-border bg-muted xl:h-96" role="region" aria-label={label}>
        <MapCanvas
          ref={primary ? primaryMap : undefined}
          role="funcionario" isDark={resolvedTheme === 'dark'} basemap="local" dimension={dimension}
          vizMode="comparacion" layers={layers} zones={zones} propertiesGeoJSON={value === 'antes' ? initial : simulated}
          cauces={emptyFeatures} estaciones={emptyFeatures}
          comparisonCamera={{ view, onMove }} highlightedZoneId={zone || undefined} comparisonBounds={bounds}
          selectedEntity={detail ? { kind: 'inmueble', id: selected } : null}
          onSelectEntity={onSelect}
          onMapReadyChange={primary ? setMapReady : undefined}
        />
        <div className="pointer-events-none absolute left-2 top-2 rounded-md border border-border bg-card px-2.5 py-1.5 text-xs font-semibold shadow-sm">
          {label}
        </div>
      </div>
    );
  }

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><MapPinned className="size-4 text-petrol-700 dark:text-petrol-300" aria-hidden="true" /> Comparación territorial</CardTitle>
        <CardDescription>{zone ? `${zone} · ${zones.features[0]?.properties.nombre_zona ?? 'Zona seleccionada'}` : 'Todas las zonas'}
          {result ? ' · El anillo marca un cambio de nivel.' : ' · Ejecuta un caso disponible para comparar.'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          {compact && <label className="grid gap-1 text-sm">
            Vista del mapa
            <select className={selectClass} value={activePhase} onChange={(event) => setPhase(event.target.value === 'antes' ? 'antes' : 'despues')}>
              <option value="antes">Antes</option><option value="despues" disabled={!result}>Después</option>
            </select>
          </label>}
          <div role="group" aria-label="Dimensión del mapa" className="flex gap-1">
            <Button variant="outline" className="aria-pressed:border-petrol-500 aria-pressed:bg-petrol-50 dark:aria-pressed:bg-petrol-950/60" aria-pressed={!mapReady || dimension === '2d'} onClick={() => setProjection('2d')}>2D</Button>
            <Button variant="outline" className="aria-pressed:border-petrol-500 aria-pressed:bg-petrol-50 dark:aria-pressed:bg-petrol-950/60" aria-pressed={mapReady && dimension === '3d'} disabled={!mapReady} onClick={() => setProjection('3d')}><Layers3 aria-hidden="true" /> 3D</Button>
            <Button variant="ghost" aria-label="Centrar mapas" disabled={!mapReady} onClick={fitTerritory}>
              <RotateCcw aria-hidden="true" />
            </Button>
          </div>
        </div>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <legend className="sr-only">Capas del mapa</legend>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={showZones} onChange={(event) => setShowZones(event.target.checked)} /> Zonas de amenaza</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="accent-primary" checked={showProperties} onChange={(event) => setShowProperties(event.target.checked)} /> Inmuebles</label>
        </fieldset>
        <div className={compact ? 'grid' : 'grid grid-cols-2 gap-2'}>
          {panel(compact ? activePhase : 'antes', true)}
          {!compact && panel('despues')}
        </div>
        <ul aria-label="Leyenda de riesgo" className="flex flex-wrap gap-x-3 gap-y-1 text-xs">
          {levels.map((level) => <li key={level} className="flex items-center gap-1.5">
            <span className="size-2.5 rounded-full border border-border" style={{ background: DISPLAY_RISK_META[level].colorHex }} />{DISPLAY_RISK_META[level].label}
          </li>)}
        </ul>
        <label className="grid gap-1 text-sm">
          Consultar un inmueble
          <select className={selectClass} value={detail ? selected : ''} onChange={(event) => {
            const row = rows.find((item) => pairKey(item) === event.target.value);
            const coordinate = row && coordinates[row.id_inmueble];
            setSelected(event.target.value);
            if (coordinate) setView({ ...view, longitude: coordinate[0], latitude: coordinate[1], zoom: 15 });
          }}>
            <option value="">Selecciona un inmueble y una amenaza</option>
            {options.map((row) => <option key={pairKey(row)} value={pairKey(row)}>
              {row.id_inmueble} · {AMENAZA_CONTRACT_META[row.tipo_amenaza].shortLabel}
              {row.nivel_antes !== row.nivel_despues ? ' · Cambia de nivel' : ''}
            </option>)}
          </select>
        </label>
        {detail && <PropertyDetail row={detail} result={result} />}
      </CardContent>
    </Card>
  );
}
