import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { isAuthRejectionError } from '@/types/session';
import { loadPlot } from '../service';
import type { Plot } from '../types';

export function PlotFigure({
  plot,
  token,
  onUnauthorized,
}: {
  plot: Plot;
  token: string;
  onUnauthorized: (message: string) => void;
}) {
  const [attempt, setAttempt] = useState(0);
  const [src, setSrc] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!plot.disponible) return;
    const controller = new AbortController();
    let objectUrl = '';
    let active = true;
    setSrc('');
    setError('');
    loadPlot(plot.id, token, controller.signal)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        if (isAuthRejectionError(cause)) {
          onUnauthorized('La sesión operativa venció mientras se cargaba la gráfica.');
          return;
        }
        setError(cause instanceof Error ? cause.message : 'No se pudo cargar la gráfica.');
      });
    return () => {
      active = false;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [attempt, plot.disponible, plot.id, token, onUnauthorized]);

  return (
    <figure className="ml-lab-figure">
      {!plot.disponible ? (
        <p role="status" className="ml-lab-figure__empty">
          La gráfica original no está disponible en este despliegue. Las métricas y tablas siguen
          siendo consultables.
        </p>
      ) : error ? (
        <div className="ml-lab-figure__empty space-y-2">
          <p role="alert">{error}</p>
          <Button variant="outline" size="sm" onClick={() => setAttempt((value) => value + 1)}>
            Reintentar gráfica
          </Button>
        </div>
      ) : src ? (
        <img src={src} alt={plot.alt} loading="lazy" decoding="async" />
      ) : (
        <p role="status" className="ml-lab-figure__empty">
          Cargando gráfica autorizada…
        </p>
      )}
      <figcaption>
        <strong>{plot.titulo}</strong>
        <span>{plot.alt}</span>
      </figcaption>
    </figure>
  );
}
