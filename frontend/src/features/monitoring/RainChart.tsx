import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { controlClass, Field } from '../territorial-observations/workspace';
import type { Frame, Station, Threshold } from './service';

const colors = ['#0284c7', '#0d9488', '#a855f7', '#c57014'];
const width = 840;
const left = 42;
const right = 818;
const top = 20;
const bottom = 175;
const observationsPerPage = 24;

export function RainChart({ frames, stations, instant, onInstant, windows, threshold, episodeStarts }: {
  frames: Frame[]; stations: Station[]; instant: string; onInstant: (value: string) => void;
  windows: number[]; threshold?: Threshold; episodeStarts: string[];
}) {
  const [windowHours, setWindowHours] = useState(0);
  const [tableOpen, setTableOpen] = useState(false);
  const [tablePage, setTablePage] = useState(0);
  const series = useMemo(() => stations.map((station, index) => ({
    ...station, color: colors[index % colors.length],
    values: frames.map((frame) => windowHours
      ? frame.acumulaciones.find((value) => value.id_estacion === station.id_estacion && value.ventana_horas === windowHours)
      : frame.observaciones.find((value) => value.id_estacion === station.id_estacion)),
  })), [frames, stations, windowHours]);
  const limit = windowHours <= 1 ? threshold?.valor : null;
  const maximum = Math.max(1, limit ?? 0, ...series.flatMap((station) => station.values.map((value) => value?.lluvia_mm ?? 0)));
  const x = (index: number) => left + (right - left) * index / Math.max(1, frames.length - 1);
  const y = (value: number) => bottom - value / maximum * (bottom - top);
  const active = frames.findIndex((frame) => frame.referencia === instant);
  const page = Math.min(tablePage, Math.max(0, Math.ceil(frames.length / observationsPerPage) - 1));
  const ticks = [...new Set([0, Math.floor((frames.length - 1) / 2), frames.length - 1])];
  const marked = new Set(episodeStarts);
  if (!frames.length || !series.length) return <p>Sin observaciones en el periodo y estaciones seleccionados.</p>;
  return <>
    <Field label="Serie de precipitación">{(id) => <select id={id} className={controlClass} value={windowHours} onChange={(event) => setWindowHours(Number(event.target.value))}>
      <option value={0}>Observación horaria</option>
      {windows.map((hours) => <option key={hours} value={hours}>Acumulación de {hours} h</option>)}
    </select>}</Field>
    <div className="overflow-x-auto">
      <svg viewBox={`0 0 ${width} 219`} className="min-w-[32rem] w-full text-muted-foreground" role="img"
        aria-label="Series de precipitación en milímetros. La tabla permite consultar cada valor.">
        <text x="10" y="13" fill="currentColor" fontSize="11">mm</text>
        {[0, 0.25, 0.5, 0.75, 1].map((fraction) => <g key={fraction}>
          <line x1={left} x2={right} y1={y(maximum * fraction)} y2={y(maximum * fraction)} stroke="currentColor" opacity=".25" />
          <text x={left - 5} y={y(maximum * fraction) + 4} fill="currentColor" textAnchor="end" fontSize="10">
            {(maximum * fraction).toLocaleString('es-CO', { maximumFractionDigits: 1 })}
          </text>
        </g>)}
        {ticks.map((index) => <text key={index} x={x(index)} y="194" textAnchor={index === 0 ? 'start' : index === frames.length - 1 ? 'end' : 'middle'}
          fill="currentColor" fontSize="11">{frames[index].referencia.replace('T', ' ')}</text>)}
        <text x={(left + right) / 2} y="212" fill="currentColor" textAnchor="middle" fontSize="11">Etiqueta de fecha y hora de origen</text>
        {limit != null && <line x1={left} x2={right} y1={y(limit)} y2={y(limit)} stroke="#b45309" strokeWidth="2" strokeDasharray="6 3">
          <title>Umbral aplicable de una hora · {limit} mm</title>
        </line>}
        {frames.flatMap((frame, index) => marked.has(frame.referencia)
          ? [<line key={frame.referencia} x1={x(index)} x2={x(index)} y1={top} y2={bottom} stroke="#a855f7" strokeDasharray="2 3"><title>Inicio de episodio · {frame.referencia}</title></line>] : [])}
        {series.map((station) => <g key={station.id_estacion}>
          <path fill="none" stroke={station.color} strokeWidth="1.25" d={station.values.map((value, index) => value?.lluvia_mm == null ? '' :
            `${station.values[index - 1]?.lluvia_mm == null ? 'M' : 'L'}${x(index)},${y(value.lluvia_mm)}`).join(' ')} />
          {station.values.map((value, index) => value?.lluvia_mm == null ? null :
            <circle key={frames[index].referencia} cx={x(index)} cy={y(value.lluvia_mm)} r={index === active ? 4 : 1.65} fill={station.color}>
              <title>{station.id_estacion} · {frames[index].referencia} · {value.lluvia_mm} mm</title>
            </circle>)}
        </g>)}
        {active >= 0 && <line x1={x(active)} x2={x(active)} y1={top} y2={bottom} stroke="currentColor" />}
      </svg>
    </div>
    <ul aria-label="Leyenda de precipitación" className="flex flex-wrap gap-3 text-sm">
      {series.map((station) => <li key={station.id_estacion}><span aria-hidden="true" style={{ color: station.color }}>● </span>{station.id_estacion}</li>)}
      {limit != null && <li>— Umbral de {threshold?.id_zona} · {limit} mm en 1 h</li>}
      {episodeStarts.length > 0 && <li>┊ Inicio de episodio</li>}
    </ul>
    <details onToggle={(event) => setTableOpen(event.currentTarget.open)}>
      <summary className="cursor-pointer">Consultar valores por hora</summary>
      {tableOpen && <>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <caption>Precipitación por estación, en milímetros</caption>
            <thead><tr><th scope="col">Etiqueta horaria</th>{series.map((station) => <th key={station.id_estacion} scope="col">{station.id_estacion}</th>)}</tr></thead>
            <tbody>{frames.slice(page * observationsPerPage, (page + 1) * observationsPerPage).map((frame, index) =>
              <tr key={frame.referencia} className="border-t"><th scope="row">
                <button className="min-h-8 underline" onClick={() => onInstant(frame.referencia)}>{frame.referencia.replace('T', ' ')}</button>
              </th>{series.map((station) => {
                const value = station.values[page * observationsPerPage + index];
                return <td key={station.id_estacion}>{value?.lluvia_mm ?? (value?.calidad === 'incompleta' ? 'Incompleta' : 'Sin información')}</td>;
              })}</tr>)}</tbody>
          </table>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" disabled={!page} onClick={() => setTablePage(page - 1)}>Horas anteriores</Button>
          <Button variant="outline" disabled={(page + 1) * observationsPerPage >= frames.length} onClick={() => setTablePage(page + 1)}>Horas siguientes</Button>
        </div>
      </>}
    </details>
  </>;
}
