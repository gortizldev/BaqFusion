import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { History } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { TerritoryMap } from '../territorial-observations/TerritoryMap';
import { loadTerritory, type Territory } from '../territorial-observations/service';
import { authorizationMessage, controlClass, Field, Metrics, ObservationWorkspace, Panel, RequestError, useObservationRequest } from '../territorial-observations/workspace';
import { describeHistory, impactFields, impactKeys } from './model';
import { loadHistory, type HistoryEvent, type HistoryFilters } from './service';

const emptyFilters: HistoryFilters = { desde: '', hasta: '', id_zona: '', localidad: '', amenaza: '' };
const pageSize = 25;
const format = new Intl.NumberFormat('es-CO');

function Bars({ rows, onSelect }: { rows: [string, number][]; onSelect?: (key: string) => void }) {
  const max = Math.max(1, ...rows.map(([, count]) => count));
  return <ul className="space-y-2 text-sm">
    {rows.map(([label, count]) => <li key={label} className="grid grid-cols-[minmax(5rem,1fr)_minmax(3rem,2fr)_2rem] items-center gap-2">
      {onSelect ? <button className="min-h-8 text-left underline" onClick={() => onSelect(label)}>{label}</button> : <span>{label}</span>}
      <div aria-hidden="true" className="h-2.5 rounded-full bg-muted">
        <div className="h-full rounded-full bg-teal-700 dark:bg-teal-400" style={{ width: `${count / max * 100}%` }} />
      </div>
      <span className="text-right tabular-nums">{count}</span>
    </li>)}
  </ul>;
}

function TimeLens({ token, onUnauthorized }: { token: string; onUnauthorized: (reason: string) => void }) {
  const [filters, setFilters] = useState(emptyFilters);
  const [order, setOrder] = useState('desc');
  const [page, setPage] = useState(1);
  const [selection, setSelection] = useState('');
  const valid = !filters.desde || !filters.hasta || filters.desde <= filters.hasta;
  const fetchTerritory = useCallback((signal: AbortSignal) => loadTerritory(token, signal), [token]);
  const fetchHistory = useCallback((signal: AbortSignal) => valid ? loadHistory(filters, token, signal) : Promise.resolve(null), [filters, token, valid]);
  const territory = useObservationRequest(fetchTerritory);
  const history = useObservationRequest(fetchHistory);
  const unauthorized = authorizationMessage(territory.error) || authorizationMessage(history.error);
  useEffect(() => { if (unauthorized) onUnauthorized(unauthorized); }, [unauthorized, onUnauthorized]);
  const entries = history.data?.items;
  const summary = useMemo(() => entries && describeHistory(entries), [entries]);
  const areas = useMemo(() => territory.data ? [...new Map(territory.data.zones.features.map(({ properties }) =>
    [properties.id_zona, properties])).values()] : [], [territory.data]);
  const localities = [...new Set(areas.map(({ localidad }) => localidad))].sort();
  const presentation = useMemo(() => Object.fromEntries(areas.map(({ id_zona }) => {
    const count = summary?.zones.get(id_zona) ?? 0;
    return [id_zona, {
      color: count ? '#0d9488' : '#64748b',
      label: summary ? `${count} eventos en la consulta` : 'Conteo de eventos pendiente',
    }];
  })), [areas, summary]);
  function change(key: keyof HistoryFilters, value: string) {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
    setSelection('');
  }
  function reset() {
    setFilters(emptyFilters);
    setPage(1);
    setSelection('');
  }
  if (unauthorized) return null;
  return <>
    <Panel title="Filtros de eventos">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Field label="Fecha inicial">{(id) => <input id={id} className={controlClass} type="date" value={filters.desde} max={filters.hasta || undefined} onChange={(event) => change('desde', event.target.value)} />}</Field>
        <Field label="Fecha final">{(id) => <input id={id} className={controlClass} type="date" value={filters.hasta} min={filters.desde || undefined} onChange={(event) => change('hasta', event.target.value)} />}</Field>
        <Field label="Zona">{(id) => <select id={id} className={controlClass} value={filters.id_zona} onChange={(event) => change('id_zona', event.target.value)}>
          <option value="">Todas las zonas</option>{areas.map(({ id_zona, nombre_zona }) => <option key={id_zona} value={id_zona}>{id_zona} · {nombre_zona}</option>)}
        </select>}</Field>
        <Field label="Localidad">{(id) => <select id={id} className={controlClass} value={filters.localidad} onChange={(event) => change('localidad', event.target.value)}>
          <option value="">Todas las localidades</option>{localities.map((item) => <option key={item}>{item}</option>)}
        </select>}</Field>
        <Field label="Amenaza">{(id) => <select id={id} className={controlClass} value={filters.amenaza} onChange={(event) => change('amenaza', event.target.value)}>
          <option value="">Todas las amenazas</option>{Object.entries(AMENAZA_CONTRACT_META).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
        </select>}</Field>
      </div>
      <Button variant="outline" onClick={reset}>Limpiar filtros</Button>
      {!valid && <p role="alert">La fecha inicial debe ser anterior o igual a la final.</p>}
      {valid && history.error != null && <RequestError error={history.error} retry={history.retry} />}
      {valid && entries == null && history.error == null && <p role="status">Consultando el historial en FastAPI…</p>}
      {entries?.length === 0 && <p role="status">No se encontraron eventos para estos filtros.</p>}
    </Panel>
    {summary && entries && <Panel title="Impactos registrados en la consulta">
      <Metrics items={[
        ['Eventos', entries.length], ['Primera fecha', summary.first ?? '—'], ['Última fecha', summary.last ?? '—'],
        ...summary.impacts.map(({ key, total }): [string, string] => [impactFields[key], total == null ? 'Sin información' : format.format(total)]),
      ]} />
      <p className="text-sm text-muted-foreground">Los impactos se suman por evento. Una misma persona o vivienda puede figurar en varios eventos. Los totales usan los valores conocidos.</p>
      {summary.impacts.some(({ missing }) => missing > 0) && <ul className="text-sm">{summary.impacts.filter(({ missing }) => missing > 0)
        .map(({ key, missing }) => <li key={key}>{impactFields[key]} · {missing} eventos sin dato</li>)}</ul>}
      <p className="text-sm text-muted-foreground">Corte DATA-002 · {history.data?.meta.fecha_corte}. Los conteos describen la muestra sintética.</p>
    </Panel>}
    <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Panel title="Mapa de eventos por zona">
        {territory.error != null ? <RequestError error={territory.error} retry={territory.retry} /> : territory.data ?
          <TerritoryMap territory={territory.data} zone={filters.id_zona} onZone={(value) => change('id_zona', value)} presentation={presentation} />
          : <p role="status">Cargando zonas y cauces…</p>}
        <p className="text-sm text-muted-foreground">Verde azulado · zonas con eventos en la consulta. Gris · zonas sin coincidencias cuando termina la consulta. Los polígonos identifican la zona asociada.</p>
      </Panel>
      {summary && !!entries?.length && <div className="grid gap-4">
        <Panel title="Eventos por amenaza">
          <Bars rows={Object.entries(AMENAZA_CONTRACT_META).map(([key, value]) => [value.label, summary.threats.get(key) ?? 0])} />
        </Panel>
        <Panel title="Eventos por zona">
          <Bars rows={[...summary.zones].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))} onSelect={(value) => change('id_zona', value)} />
        </Panel>
      </div>}
    </div>
    {summary && !!entries?.length && <>
      <Panel title="Distribución anual de eventos"><Bars rows={summary.years} /></Panel>
      <EventTimeline events={entries} territory={territory.data} page={page} setPage={setPage}
        order={order} onOrder={(value) => { setOrder(value); setPage(1); }} selection={selection} onSelect={setSelection} />
    </>}
  </>;
}

function EventTimeline({ events, territory, page, setPage, order, onOrder, selection, onSelect }: {
  events: HistoryEvent[]; territory?: Territory; page: number; setPage: (page: number) => void;
  order: string; onOrder: (value: string) => void; selection: string; onSelect: (id: string) => void;
}) {
  const sorted = order === 'asc' ? events : [...events].reverse();
  const current = sorted.slice((page - 1) * pageSize, page * pageSize);
  const pages = Math.ceil(events.length / pageSize);
  const selected = current.find(({ id_evento }) => id_evento === selection);
  const area = territory?.zones.features.find(({ properties }) => properties.id_zona === selected?.id_zona)?.properties;
  return <Panel title="Línea de tiempo de eventos">
    <Field label="Orden cronológico">{(id) => <select id={id} className={controlClass} value={order} onChange={(event) => onOrder(event.target.value)}>
      <option value="desc">Más recientes primero</option><option value="asc">Más antiguos primero</option>
    </select>}</Field>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">Eventos e impactos por fecha</caption>
        <thead><tr className="border-b">
          {['Fecha', 'Evento', 'Zona', 'Viviendas afectadas', 'Personas afectadas'].map((label) => <th className="p-2" scope="col" key={label}>{label}</th>)}
        </tr></thead>
        <tbody>{current.map((event) => <tr key={event.id_evento} className="border-b">
          <td className="whitespace-nowrap p-2"><time dateTime={event.fecha}>{event.fecha}</time></td>
          <th scope="row" className="p-2"><button className="min-h-8 text-left underline" aria-expanded={selected?.id_evento === event.id_evento}
            onClick={() => onSelect(selected?.id_evento === event.id_evento ? '' : event.id_evento)}>{event.tipo_evento} · {event.id_evento}</button></th>
          <td className="p-2">{event.id_zona}</td><td className="p-2">{event.viviendas_afectadas ?? 'Sin dato'}</td><td className="p-2">{event.personas_afectadas ?? 'Sin dato'}</td>
        </tr>)}</tbody>
      </table>
    </div>
    {selected && <article className="space-y-2 rounded-lg border p-3 text-sm">
      <h3 className="font-semibold">{selected.tipo_evento} · {selected.id_evento}</h3>
      <p>{selected.fecha} · {selected.id_zona} · {area?.localidad ?? 'Localidad sin información'} · {selected.barrio ?? 'Barrio sin información'}</p>
      <dl className="grid grid-cols-2 gap-2">
        {impactKeys.map((key) => <div key={key}><dt>{impactFields[key]}</dt><dd>{selected[key] ?? 'Sin información'}</dd></div>)}
        <div><dt>Lluvia de 24 h registrada</dt><dd>{selected.lluvia_mm_24h == null ? 'Sin información' : `${selected.lluvia_mm_24h} mm`}</dd></div>
      </dl>
      <Link className="inline-block py-2 underline" to={`/mapa-riesgos?focus=zona:${encodeURIComponent(selected.id_zona)}`}>Ver contexto territorial</Link>
    </article>}
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="outline" disabled={page === 1} onClick={() => setPage(page - 1)}>Página anterior</Button>
      <span role="status" className="text-sm">Página {page} de {pages}</span>
      <Button variant="outline" disabled={page >= pages} onClick={() => setPage(page + 1)}>Página siguiente</Button>
    </div>
  </Panel>;
}

export function TimeLensPage() {
  return <ObservationWorkspace title="BAQ TimeLens" description="Explora eventos e impactos registrados en la muestra histórica sintética DATA-002." icon={History} Workspace={TimeLens} />;
}
