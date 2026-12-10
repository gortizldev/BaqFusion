import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { controlClass, Field, Panel } from '../territorial-observations/workspace';
import { episodeLabels, hourLabel, mm } from './model';
import type { Episode, EpisodeState } from './service';

export function Episodes({ episodes, open, selected, onSelect, onInterval, source }: {
  episodes: Episode[]; open: Record<string, Exclude<EpisodeState, 'finalizada'>>; selected?: Episode;
  onSelect: (episode: Episode) => void; onInterval: (episode: Episode) => void; source: string;
}) {
  const [state, setState] = useState('');
  const [draftFor, setDraftFor] = useState('');
  const visible = episodes.filter((episode) => !state || episode.estado === state);
  const details = selected?.apertura;
  return <Panel title="Episodios de alerta histórica">
    <p className="text-sm text-muted-foreground">Igualar el umbral con una ventana válida de una hora activa la condición. El cierre requiere que todas las estaciones declaradas tengan evidencia válida por debajo del umbral. La pérdida de información conserva el episodio abierto con estado desconocido.</p>
    <p className="text-sm text-muted-foreground">El umbral es una regla sintética de alerta. El episodio por sí solo no establece que haya ocurrido un desastre.</p>
    <Field label="Estado al cierre del lote">{(id) => <select id={id} className={controlClass} value={state} onChange={(event) => setState(event.target.value)}>
      <option value="">Todos</option>{Object.entries(episodeLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select>}</Field>
    {visible.length ? <ul className="max-h-72 space-y-1 overflow-y-auto pr-1" aria-label="Episodios filtrados">
      {visible.map((episode) => <li key={episode.id_alerta}>
        <Button className="h-auto w-full justify-start whitespace-normal text-left" variant={episode.id_alerta === selected?.id_alerta ? 'secondary' : 'ghost'}
          aria-pressed={episode.id_alerta === selected?.id_alerta} onClick={() => onSelect(episode)}>
          {episode.apertura.umbral.id_zona} · {hourLabel(episode.inicio)} · {episodeLabels[episode.estado]}
          {open[episode.id_alerta] && ` · ${episodeLabels[open[episode.id_alerta]]} a esta hora`}
        </Button>
      </li>)}
    </ul> : <p>Sin episodios para estos filtros.</p>}
    {selected && details && <div className="space-y-3 rounded-lg border p-3">
      <h3 className="font-semibold">{details.umbral.id_zona} · {AMENAZA_CONTRACT_META[details.umbral.amenaza].label}</h3>
      <dl className="grid gap-2 text-sm sm:grid-cols-2">
        <div><dt>Inicio</dt><dd>{hourLabel(selected.inicio)}</dd></div>
        <div><dt>Fin</dt><dd>{selected.fin ? hourLabel(selected.fin) : 'Abierto al corte'}</dd></div>
        <div><dt>Duración {selected.fin ? '' : 'hasta el corte'}</dt><dd>{selected.horas_transcurridas} h</dd></div>
        <div><dt>Estado al cierre</dt><dd>{episodeLabels[selected.estado]}</dd></div>
        <div><dt>Umbral de 1 h</dt><dd>{mm(details.umbral.valor)}</dd></div>
        <div><dt>Lluvia observada al abrir</dt><dd>{mm(details.lluvia_mm)}</dd></div>
      </dl>
      <p className="text-sm">{details.explicacion}</p>
      <ul className="text-sm">{details.evidencia.map((value) => <li key={value.id_estacion}>
        {value.id_estacion} · {mm(value.lluvia_mm)} · {value.disponibles}/{value.esperados} registros válidos
      </li>)}</ul>
      <p className="break-words text-sm text-muted-foreground">Fuente del umbral · {details.umbral.procedencia}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => onInterval(selected)}>Consultar intervalo</Button>
        <Button variant="outline" asChild><Link to={`/mapa-riesgos?focus=zona:${encodeURIComponent(details.umbral.id_zona)}`}>Ver contexto territorial</Link></Button>
        <Button variant="outline" onClick={() => setDraftFor(draftFor === selected.id_alerta ? '' : selected.id_alerta)}>
          {draftFor === selected.id_alerta ? 'Ocultar borrador' : 'Previsualizar borrador'}
        </Button>
        <Button variant="primary" asChild>
          <Link
            to={`/alertas?origen=monitor&zona=${encodeURIComponent(details.umbral.id_zona)}&estacion=${encodeURIComponent(details.evidencia[0]?.id_estacion ?? '')}&fecha=${encodeURIComponent(selected.inicio)}&precipitacion=${encodeURIComponent(String(details.lluvia_mm))}&umbral=${encodeURIComponent(String(details.umbral.valor ?? ''))}`}
          >
            Proponer alerta de simulacro
          </Link>
        </Button>
      </div>
      {draftFor === selected.id_alerta && <div className="space-y-1 rounded-md bg-muted p-3 text-sm">
        <p className="font-semibold">SIMULACIÓN — DATOS SINTÉTICOS — NO ENVIADO</p>
        <p>En {details.umbral.id_zona}, la reproducción de {hourLabel(selected.inicio)} registró {mm(details.lluvia_mm)} en una hora. Umbral territorial de una hora · {mm(details.umbral.valor)}. Fuente · {source}.</p>
        <p>Para revisión humana. Verificar fuentes oficiales y considerar una inspección preventiva si el equipo responsable lo estima pertinente.</p>
      </div>}
    </div>}
  </Panel>;
}
