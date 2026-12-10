import { useRef, useState } from 'react';
import { configurationKey, initialConfiguration } from './configuration';
import { replaySimulation, type SimulationService } from './service';
import type { Configuration, LocalResult } from './types';

export function useSimulation(service: SimulationService = replaySimulation, initial: Configuration = initialConfiguration) {
  const [configuration, configure] = useState<Configuration>(initial);
  const [result, setResult] = useState<LocalResult | null>(null);
  const [stale, setStale] = useState(false);
  const [state, setState] = useState<{ kind: 'idle' | 'loading' | 'error' | 'unsupported'; message?: string }>({ kind: 'idle' });
  const request = useRef(0);

  function reset() {
    request.current += 1;
    configure(initial);
    setResult(null);
    setStale(false);
    setState({ kind: 'idle' });
  }

  function update(next: Configuration) {
    if (configurationKey(next) === configurationKey(configuration)) return;
    request.current += 1;
    configure(next);
    setStale(result !== null);
    setState({ kind: 'idle' });
  }

  async function run() {
    const runId = ++request.current;
    setResult(null);
    setState({ kind: 'loading' });
    try {
      const outcome = await service(configuration);
      if (request.current !== runId) return;
      if (outcome.kind === 'ready') {
        setResult(outcome.data);
        setStale(false);
        setState({ kind: 'idle' });
      } else {
        setState(outcome);
      }
    } catch (error) {
      if (request.current === runId) {
        setState({ kind: 'error', message: error instanceof Error ? error.message : 'Intenta ejecutar el escenario de nuevo.' });
      }
    }
  }

  return { configuration, update, reset, run, state, result, stale };
}
