import { useCallback, useEffect, useMemo, useState } from 'react';
import { CloudRain, Pause, Play, SkipBack, SkipForward, StepBack, StepForward } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { TerritoryMap } from '../territorial-observations/TerritoryMap';
import { authorizationMessage, controlClass, Field, Metrics, ObservationWorkspace, Panel, RequestError, useObservationRequest } from '../territorial-observations/workspace';
import { Episodes } from './Episodes';
import { conditionStyle, episodeLabels, episodeOverlaps, hourLabel, mm } from './model';
import { RainChart } from './RainChart';
import { loadMonitor, loadZoneProperties, type Episode } from './service';

type Data = Awaited<ReturnType<typeof loadMonitor>>;

function matchesTerritory(threshold: Data['replay']['umbrales'][number], zoneId: string, hazard: string) {
  return (!zoneId || threshold.id_zona === zoneId) && (!hazard || threshold.amenaza === hazard);
}

function MonitorAccess({ token, onUnauthorized }: { token: string; onUnauthorized: (reason: string) => void }) {
  const load = useCallback((signal: AbortSignal) => loadMonitor(token, signal), [token]);
  const { data, error, retry } = useObservationRequest(load);
  const unauthorized = authorizationMessage(error);
  useEffect(() => { if (unauthorized) onUnauthorized(unauthorized); }, [unauthorized, onUnauthorized]);
  if (error) return unauthorized ? null : <RequestError error={error} retry={retry} />;
  if (!data) return <p role="status">Cargando fotogramas históricos desde FastAPI…</p>;
  if (!data.replay.items.length) return <p role="status">El lote activo no contiene fotogramas de reproducción.</p>;
  return <Monitor data={data} token={token} onUnauthorized={onUnauthorized} />;
}

function Monitor({ data, token, onUnauthorized }: { data: Data; token: string; onUnauthorized: (reason: string) => void }) {
  const navigate = useNavigate();
  const { replay, territory, source } = data;
  const [instant, setInstant] = useState(replay.inicio);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [interval, setInterval] = useState<[string, string]>();
  const [station, setStation] = useState('');
  const [zone, setZone] = useState('');
  const [showProperties, setShowProperties] = useState(false);
  const requestProperties = useCallback((signal: AbortSignal) =>
    zone && showProperties ? loadZoneProperties(zone, token, signal) : Promise.resolve(null), [zone, showProperties, token]);
  const properties = useObservationRequest(requestProperties);
  const authorization = authorizationMessage(properties.error);
  useEffect(() => { if (authorization) onUnauthorized(authorization); }, [authorization, onUnauthorized]);
  const [threat, setThreat] = useState('');
  const [episodeId, setEpisodeId] = useState('');
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const filtered = useMemo(() => replay.items.filter(({ referencia }) =>
    (!from || referencia.slice(0, 10) >= from) && (!to || referencia.slice(0, 10) <= to) && (!interval || (referencia >= interval[0] && referencia <= interval[1]))),
  [replay.items, from, to, interval]);
  const index = Math.max(0, filtered.findIndex((frame) => frame.referencia === instant));
  const frame = filtered[index];
  const activeInstant = frame?.referencia ?? '';
  const territorialThresholds = useMemo(() => replay.umbrales.filter((threshold) =>
    matchesTerritory(threshold, zone, threat)), [replay, zone, threat]);
  const availableStations = useMemo(() => replay.estaciones.filter((item) =>
    !(zone || threat) || territorialThresholds.some((threshold) =>
      replay.zonas_cubiertas[threshold.id_zona]?.includes(item.id_estacion))),
  [replay, territorialThresholds, zone, threat]);
  const scopedThresholds = useMemo(() => territorialThresholds.filter((threshold) =>
    !station || replay.zonas_cubiertas[threshold.id_zona]?.includes(station)), [replay, territorialThresholds, station]);
  const scopedZoneIds = useMemo(() => new Set(scopedThresholds.map((threshold) => threshold.id_zona)), [scopedThresholds]);
  const stations = useMemo(() => availableStations.filter((item) => !station || item.id_estacion === station),
    [availableStations, station]);
  const stationIds = useMemo(() => new Set(stations.map((item) => item.id_estacion)), [stations]);
  const episodes = useMemo(() => replay.episodios.filter((episode) =>
    scopedZoneIds.has(episode.apertura.umbral.id_zona) &&
    (!station || episode.apertura.estaciones.includes(station)) && episodeOverlaps(episode, from, to) &&
    (!interval || (episode.inicio <= interval[1] && (!episode.fin || episode.fin >= interval[0])))),
  [replay.episodios, scopedZoneIds, station, from, to, interval]);
  const starts = useMemo(() => episodes.map((item) => item.inicio), [episodes]);
  const scopedFrames = useMemo(() => filtered.map((item) => ({
    ...item, observaciones: item.observaciones.filter((row) => stationIds.has(row.id_estacion)),
    zonas: item.zonas.filter((row) => scopedZoneIds.has(row.id_zona)),
  })), [filtered, stationIds, scopedZoneIds]);
  const dataset = useMemo(() => {
    const observations = replay.items.flatMap((item) => item.observaciones);
    return {
      received: observations.filter(({ calidad }) => calidad !== 'faltante').length,
      zeros: observations.filter(({ lluvia_mm }) => lluvia_mm === 0).length,
      reached: Object.values(replay.indicadores.horas_condicion_por_zona).reduce((sum, value) => sum + value, 0),
    };
  }, [replay]);
  const period = useMemo(() => ({
    observations: scopedFrames.reduce((sum, item) => sum + item.observaciones.filter(({ calidad }) => calidad !== 'faltante').length, 0),
    reached: scopedFrames.reduce((sum, item) => sum + item.zonas.filter(({ estado }) => estado === 'alcanzado').length, 0),
    latest: new Map(scopedFrames.flatMap((item) => item.observaciones.filter(({ calidad }) => calidad !== 'faltante')
      .map(({ id_estacion }) => [id_estacion, item.referencia] as const))),
  }), [scopedFrames]);
  const presentation = useMemo(() => Object.fromEntries(replay.umbrales.map((threshold) => {
    const condition = frame?.zonas.find((entry) => entry.id_zona === threshold.id_zona);
    const style = conditionStyle[condition?.estado ?? 'informacion_insuficiente'];
    const open = episodes.find((episode) => episode.apertura.umbral.id_zona === threshold.id_zona
      && frame?.episodios_abiertos[episode.id_alerta]);
    const label = open && frame ? style.label + ' · ' + episodeLabels[frame.episodios_abiertos[open.id_alerta]] : style.label;
    return [threshold.id_zona, scopedZoneIds.has(threshold.id_zona) ? { ...style, label } : { color: '#64748b', label: 'Fuera del filtro territorial' }];
  })), [frame, replay.umbrales, episodes, scopedZoneIds]);
  const stationMap = useMemo(() => ({
    type: 'FeatureCollection' as const,
    features: stations.map((item) => ({
      type: 'Feature' as const, geometry: { type: 'Point' as const, coordinates: [item.longitud, item.latitud] as [number, number] },
      properties: { id_estacion: item.id_estacion, nombre: item.nombre,
        observation_label: mm(frame?.observaciones.find((entry) => entry.id_estacion === item.id_estacion)?.lluvia_mm) },
    })),
  }), [stations, frame]);
  const selectedEpisode = episodes.find((item) => item.id_alerta === episodeId);
  const selectedZone = territory.zones.features.find((item) => item.properties.id_zona === zone)?.properties;
  const selectedThreshold = scopedThresholds.find((item) => item.id_zona === zone);
  const activeZones = scopedFrames[index]?.zonas ?? [];
  const activeEpisodes = episodes.filter((item) => frame?.episodios_abiertos[item.id_alerta]);

  useEffect(() => {
    if (!playing || !frame) return;
    const timer = window.setTimeout(() => {
      const next = filtered[index + 1];
      if (next) setInstant(next.referencia);
      else setPlaying(false);
    }, 1000 / speed);
    return () => window.clearTimeout(timer);
  }, [playing, frame, index, filtered, speed]);

  function seek(value: string) {
    setPlaying(false);
    setInstant(value);
  }
  function updateTerritory(nextZone: string, nextThreat: string) {
    setZone(nextZone);
    setThreat(nextThreat);
    setEpisodeId('');
    if (station && (nextZone || nextThreat) && !replay.umbrales.some((threshold) =>
      matchesTerritory(threshold, nextZone, nextThreat) &&
      replay.zonas_cubiertas[threshold.id_zona]?.includes(station))) {
      setStation('');
    }
  }
  function selectZone(nextZone: string) {
    const hazard = replay.umbrales.find((item) => item.id_zona === nextZone)?.amenaza;
    updateTerritory(nextZone, hazard && threat !== hazard ? '' : threat);
  }
  function selectThreat(nextThreat: string) {
    const compatible = !nextThreat || replay.umbrales.some((item) =>
      item.id_zona === zone && item.amenaza === nextThreat);
    updateTerritory(compatible ? zone : '', nextThreat);
  }
  function selectStation(nextStation: string) {
    setStation(nextStation);
    setEpisodeId('');
  }
  function jump(episode: Episode, restrict = false) {
    const start = episode.inicio.slice(0, 10);
    if (restrict) {
      setInterval([episode.inicio, episode.fin ?? replay.fin]);
      setFrom(start);
      setTo((episode.fin ?? replay.fin).slice(0, 10));
    } else if ((from && start < from) || (to && start > to) || (interval && episode.inicio < interval[0])) {
      setInterval(undefined);
      setFrom('');
      setTo('');
    }
    seek(episode.inicio);
    selectZone(episode.apertura.umbral.id_zona);
    setEpisodeId(episode.id_alerta);
  }
  function updatePeriod(set: (value: string) => void, value: string) {
    setPlaying(false);
    setInterval(undefined);
    set(value);
  }

  if (authorization) return null;

  return <>
    <Panel title="Reproducción de septiembre de 2026">
      <p className="text-sm text-muted-foreground">{hourLabel(replay.inicio)} al {hourLabel(replay.fin)} · Hora de origen. Zona horaria e interpretación física de la etiqueta sin confirmar.</p>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Field label="Desde">{(id) => <input id={id} className={controlClass} type="date" value={from} min={replay.inicio.slice(0, 10)} max={to || replay.fin.slice(0, 10)} onChange={(event) => updatePeriod(setFrom, event.target.value)} />}</Field>
        <Field label="Hasta">{(id) => <input id={id} className={controlClass} type="date" value={to} min={from || replay.inicio.slice(0, 10)} max={replay.fin.slice(0, 10)} onChange={(event) => updatePeriod(setTo, event.target.value)} />}</Field>
        <Field label="Zona territorial">{(id) => <select id={id} className={controlClass} value={zone} onChange={(event) => selectZone(event.target.value)}>
          <option value="">Todas las zonas</option>{replay.umbrales.map((item) => <option key={item.id_zona} value={item.id_zona}>{item.id_zona}</option>)}
        </select>}</Field>
        <Field label="Amenaza">{(id) => <select id={id} className={controlClass} value={threat} onChange={(event) => selectThreat(event.target.value)}>
          <option value="">Todas las amenazas</option>{Object.entries(AMENAZA_CONTRACT_META).map(([key, info]) => <option key={key} value={key}>{info.label}</option>)}
        </select>}</Field>
        <Field label="Estación">{(id) => <select id={id} className={controlClass} value={station} onChange={(event) => selectStation(event.target.value)}>
          <option value="">Todas las estaciones</option>{availableStations.map((item) => <option key={item.id_estacion} value={item.id_estacion}>{item.id_estacion} · {item.nombre}</option>)}
        </select>}</Field>
      </div>
      {interval && <Button variant="ghost" onClick={() => { setInterval(undefined); setFrom(''); setTo(''); }}>
        Volver al periodo completo
      </Button>}
      {frame ? <>
        <Field label={`Instante · ${hourLabel(activeInstant)}`}>{(id) => <input id={id} className="w-full accent-primary" type="range" min={0} max={filtered.length - 1}
          value={index} aria-valuetext={hourLabel(activeInstant)} onChange={(event) => seek(filtered[Number(event.target.value)].referencia)} />}</Field>
        <div className="flex flex-wrap items-end gap-2">
          <Button aria-label="Ir al inicio" variant="outline" disabled={index === 0} onClick={() => seek(filtered[0].referencia)}><SkipBack aria-hidden="true" /></Button>
          <Button aria-label="Retroceder una hora" variant="outline" disabled={index === 0} onClick={() => seek(filtered[index - 1].referencia)}><StepBack aria-hidden="true" /></Button>
          <Button onClick={() => {
            if (!playing && index === filtered.length - 1) setInstant(filtered[0].referencia);
            setPlaying(!playing);
          }}>{playing ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}{playing ? 'Pausar' : 'Reproducir'}</Button>
          <Button aria-label="Avanzar una hora" variant="outline" disabled={index === filtered.length - 1} onClick={() => seek(filtered[index + 1].referencia)}><StepForward aria-hidden="true" /></Button>
          <Button aria-label="Ir al final" variant="outline" disabled={index === filtered.length - 1} onClick={() => seek(filtered[filtered.length - 1].referencia)}><SkipForward aria-hidden="true" /></Button>
          <Field label="Velocidad">{(id) => <select id={id} className={controlClass} value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            {[0.5, 1, 2, 4].map((value) => <option key={value} value={value}>{value}×</option>)}
          </select>}</Field>
          <Field label="Fecha y hora de origen">{(id) => <select id={id} className={controlClass} value={activeInstant} onChange={(event) => seek(event.target.value)}>
            {filtered.map((item) => <option key={item.referencia} value={item.referencia}>{hourLabel(item.referencia)}</option>)}
          </select>}</Field>
        </div>
      </> : <p role="status">El periodo seleccionado no contiene horas del lote.</p>}
    </Panel>
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Panel title="Mapa ambiental">
        <TerritoryMap territory={territory} stations={stationMap} presentation={presentation} zone={zone} onZone={selectZone} onStation={selectStation}
          properties={properties.data} onProperty={(id) => navigate(`/inmuebles/${encodeURIComponent(id)}`)} />
        {zone && <Button variant="outline" aria-pressed={showProperties} onClick={() => setShowProperties(!showProperties)}>Inmuebles operativos de la zona</Button>}
        {zone && showProperties && properties.error != null && <RequestError error={properties.error} retry={properties.retry} />}
        {zone && showProperties && properties.error == null && !properties.data && <p role="status">Cargando inmuebles autorizados…</p>}
        {properties.data?.features.length === 0 && <p>Sin inmuebles con ubicación para la zona.</p>}
        <ul aria-label="Leyenda de estados territoriales" className="flex flex-wrap gap-3 text-sm">
          {Object.values(conditionStyle).map((style) => <li key={style.label}><span aria-hidden="true" style={{ color: style.color }}>● </span>{style.label}</li>)}
        </ul>
        <p className="text-sm text-muted-foreground">Polígonos de amenaza, cauces y ubicaciones de estaciones. La cobertura usa los vínculos declarados; el mapa sombrea el estado de cada zona.</p>
      </Panel>
      <Panel title="Contexto territorial a esta hora">
        <Metrics items={[[ 'Zonas con umbral alcanzado', activeZones.filter((item) => item.estado === 'alcanzado').length], ['Episodios abiertos', activeEpisodes.length]]} />
        {activeEpisodes.length > 0 && <ul className="text-sm">{activeEpisodes.map((item) => <li key={item.id_alerta}>
          <button className="min-h-8 underline" onClick={() => jump(item)}>{item.apertura.umbral.id_zona} · {episodeLabels[frame.episodios_abiertos[item.id_alerta]]}</button>
        </li>)}</ul>}
        {selectedZone && <>
          <h3 className="font-semibold">{zone} · {selectedZone.nombre_zona}</h3>
          <p className="text-sm">{selectedZone.localidad} · {AMENAZA_CONTRACT_META[selectedZone.tipo_amenaza].label}</p>
          <p className="text-sm">Cobertura declarada · {replay.zonas_cubiertas[zone]?.join(', ') || 'Sin cobertura'}</p>
          <p className="text-sm">Umbral de una hora · {selectedZone.umbral_lluvia_mm_h == null ? 'Sin umbral aplicable' : mm(selectedZone.umbral_lluvia_mm_h)}</p>
          {territory.indicators.find((item) => item.id_zona === zone)?.inmuebles != null && <p className="text-sm">
            Inmuebles operativos en la zona · {territory.indicators.find((item) => item.id_zona === zone)?.inmuebles}
          </p>}
          <p className="text-sm">{activeZones.find((item) => item.id_zona === zone)?.explicacion}</p>
        </>}
        <ul className="divide-y text-sm" aria-label="Estado de cada zona">
          {activeZones.map((item) => <li key={item.id_zona} className="py-1">
            <button className="min-h-8 text-left underline" onClick={() => selectZone(item.id_zona)}>{item.id_zona}</button>
            {' · '}{conditionStyle[item.estado].label}
          </li>)}
        </ul>
      </Panel>
    </div>
    <Panel title="Indicadores del lote completo">
      <Metrics items={[
        ['Estaciones', replay.estaciones.length], ['Zonas', replay.umbrales.length], ['Registros horarios', dataset.received],
        ['Registros de 0 mm', dataset.zeros], ['Umbrales de 1 h', replay.indicadores.umbrales_originales],
        ['Combinaciones zona-hora alcanzadas', dataset.reached], ['Episodios históricos', replay.episodios.length],
        ['Episodios cerrados al final', replay.indicadores.alertas_finalizadas],
      ]} />
      <p className="text-sm text-muted-foreground">Fuente · {source}</p>
    </Panel>
    <Panel title="Indicadores del periodo y filtros">
      <Metrics items={[
        ['Horas de reproducción', filtered.length], ['Registros horarios', period.observations],
        ['Combinaciones zona-hora alcanzadas', period.reached], ['Episodios que coinciden con el periodo', episodes.length],
      ]} />
    </Panel>
    <Panel title="Estaciones y acumulaciones del instante">
      <p className="text-sm text-muted-foreground">Las ventanas usan las etiquetas en (t − ventana, t]. Una ventana incompleta conserva el conteo de observaciones válidas y se muestra con su estado.</p>
      {!stations.length && <p>Sin estaciones para estos filtros.</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {stations.map((item) => {
          const observation = frame?.observaciones.find((row) => row.id_estacion === item.id_estacion);
          return <article key={item.id_estacion} className="space-y-2 rounded-lg border p-3 text-sm">
            <h3><button className="min-h-8 text-left font-semibold underline" aria-pressed={station === item.id_estacion} onClick={() => selectStation(station ? '' : item.id_estacion)}>
              {item.id_estacion} · {item.nombre}</button></h3>
            <p>{item.latitud}, {item.longitud} · EPSG:4326</p>
            <p>Cobertura · {Object.entries(replay.zonas_cubiertas).filter(([, ids]) => ids.includes(item.id_estacion)).map(([id]) => id).join(', ') || 'Sin cobertura'}</p>
            <p>Observación · {mm(observation?.lluvia_mm)} ({observation?.calidad ?? 'sin registro'})</p>
            <p>Último registro en el periodo · {hourLabel(period.latest.get(item.id_estacion) ?? 'Sin registro')}</p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {replay.ventanas_horas.map((hours) => {
                const value = frame?.acumulaciones.find((row) => row.id_estacion === item.id_estacion && row.ventana_horas === hours);
                return <div key={hours}><dt>{hours} h</dt><dd>{mm(value?.lluvia_mm)}{value?.calidad === 'incompleta' && ` · Incompleta (${value.disponibles}/${value.esperados})`}</dd></div>;
              })}
            </dl>
          </article>;
        })}
      </div>
    </Panel>
    <Panel title="Evolución y comparación de precipitaciones">
      <RainChart frames={filtered} stations={stations} instant={activeInstant} onInstant={seek} windows={replay.ventanas_horas} threshold={selectedThreshold} episodeStarts={starts} />
    </Panel>
    <Episodes episodes={episodes} open={Object.fromEntries(activeEpisodes.map(({ id_alerta }) => [id_alerta, frame.episodios_abiertos[id_alerta]]))} selected={selectedEpisode}
      onSelect={jump} onInterval={(episode) => jump(episode, true)} source={source} />
  </>;
}

export function MonitorPage() {
  return <ObservationWorkspace title="BAQ Monitor" description="Reproducción histórica de lluvia, estaciones y umbrales territoriales." icon={CloudRain} Workspace={MonitorAccess} />;
}
