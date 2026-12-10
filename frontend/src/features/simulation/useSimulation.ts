import { useEffect, useRef, useState } from 'react';
import { configurationKey, initialConfiguration } from './configuration';
import { replaySimulation, type SimulationService } from './service';
import type { Configuration, LocalResult } from './types';

export function useSimulation(service: SimulationService = replaySimulation, initial: Configuration = initialConfiguration) {
  const [configuration, configure] = useState<Configuration>(initial);
  const [result, setResult] = useState<LocalResult | null>(null);
  const [stale, setStale] = useState(false);
  const [state, setState] = useState<{ kind: 'idle' | 'loading' | 'error' | 'unsupported'; message?: string }>({ kind: 'idle' });
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  function reset() {
    request.current?.abort();
    configure(initial);
    setResult(null);
    setStale(false);
    setState({ kind: 'idle' });
  }

  function update(next: Configuration) {
    if (configurationKey(next) === configurationKey(configuration)) return;
    request.current?.abort();
    configure(next);
    setStale(result !== null);
    setState({ kind: 'idle' });
  }

  async function run() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setResult(null);
    setState({ kind: 'loading' });
    try {
      const outcome = await service(configuration, controller.signal);
      if (controller.signal.aborted) return;
      if (outcome.kind === 'ready') {
        setResult(outcome.data);
        setStale(false);
        setState({ kind: 'idle' });
      } else {
        setState(outcome);
      }
    } catch (error) {
      if (!controller.signal.aborted) {
        setState({ kind: 'error', message: error instanceof Error ? error.message : 'Intenta ejecutar el escenario de nuevo.' });
      }
    }
  }

  return { configuration, update, reset, run, state, result, stale };
}
