import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Database, FlaskConical } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Analysis, Metrics } from './Analysis';
import { ComparisonMap } from './ComparisonMap';
import { hazards as allHazards, profileNames } from './configuration';
import { display } from './formatting';
import { exploreTerritory } from './territory';
import { fixture } from './fixtures';
import { ScenarioForm } from './ScenarioForm';
import { useSimulation } from './useSimulation';
import { connectedSimulation, loadTwinCatalog, previewSimulation, type SimulationService } from './service';
import type { Configuration, StrategyPreview, TwinCatalog } from './types';

const liveInitial: Configuration = { zone: '', hazards: allHazards, measures: [], profile: 'intermedio' };

export function SimulationWorkspace({ service, catalog, previewScenario }: {
  service?: SimulationService;
  catalog?: TwinCatalog;
  previewScenario?: (config: Configuration, signal: AbortSignal) => Promise<StrategyPreview>;
}) {
  const { configuration, update, reset, run, state, result, stale } = useSimulation(service, catalog ? liveInitial : undefined);
  const { zone, hazards } = configuration;
  const territory = useMemo(() => exploreTerritory({ zone, hazards }, catalog), [zone, hazards, catalog]);
  const source = catalog ?? fixture;
  const currentResult = stale ? null : result;
  return (
    <div className="min-w-0 space-y-5 motion-reduce:[&_.animate-spin]:animate-none motion-reduce:[&_.animate-pulse]:animate-none">
      <header className="rounded-xl border border-petrol-200 bg-linear-to-br from-petrol-50 to-card dark:border-petrol-800 dark:from-petrol-950/60 px-4 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
              <FlaskConical className="size-6 text-petrol-700 dark:text-petrol-300" aria-hidden="true" /> BAQ Twin
            </h1>
            <p className="mt-1 max-w-xl text-sm text-muted-foreground">Compara el índice de riesgo territorial antes y después de intervenciones hipotéticas.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Badge variant="outline">Datos sintéticos</Badge>
            <Badge variant="petrol"><Database aria-hidden="true" /> {catalog ? 'FastAPI · Digital Twin Engine' : 'Demostración · Reproducción local'}</Badge>
          </div>
        </div>
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
            Snapshot <span className="font-mono">{source.snapshot.slice(0, 25)}…</span> · Corte {source.cutoff} · SIM-001
          </summary>
          <p className="mt-2 font-mono break-all">{source.snapshot}</p>
        </details>
      </header>
      <div className="grid min-w-0 gap-4 lg:grid-cols-[17rem_minmax(0,1fr)] xl:grid-cols-[18rem_minmax(0,1fr)]">
        <ScenarioForm previewScenario={previewScenario} catalog={catalog} config={configuration} onChange={update} onRun={run} onReset={reset} loading={state.kind === 'loading'} />
        <section aria-label="Resultados del escenario" className="min-w-0 space-y-3">
          {state.kind === 'loading' && <LoadingState title="Cargando escenario…" description="Recuperando comparaciones verificadas." />}
          {state.kind === 'error' && <ErrorState title="No se pudo cargar el escenario" description={state.message} onRetry={run} />}
          {state.kind === 'unsupported' && <EmptyState title="Escenario sin resultados precalculados" description={state.message} />}
          {stale && <p role="status" className="rounded-lg border border-petrol-200 bg-petrol-50 px-3 py-2 text-sm font-medium dark:border-petrol-800 dark:bg-petrol-950/60">
            Resultados desactualizados. El mapa muestra el estado inicial del territorio actual.
          </p>}
          <section aria-label="Indicadores territoriales iniciales" className="rounded-lg border border-border bg-card p-3">
            <h2 className="text-sm font-semibold">Estado inicial · {zone || 'Todas las zonas'}</h2>
            <dl className="mt-2 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
              {[
                ['Inmuebles únicos', display(territory.metrics.properties)],
                ['Evaluaciones', display(territory.metrics.evaluations)],
                ['Índice promedio', display(territory.metrics.mean)],
                ['No evaluables', display(territory.metrics.unevaluable)],
              ].map(([label, value]) => <div key={label}>
                <dt className="text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{value}</dd>
              </div>)}
            </dl>
          </section>
          <ComparisonMap scope={{ zone, hazards }} territory={territory} result={currentResult} />
          {currentResult && <>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
              <Activity className="size-4 text-petrol-700 dark:text-petrol-300" aria-hidden="true" />
              <h2 className="font-semibold">{currentResult.metadata.nombre}</h2>
              <span className="text-muted-foreground">· Perfil {profileNames[currentResult.metadata.perfil].toLowerCase()} · Indicadores del snapshot completo</span>
            </div>
            <Metrics indicators={currentResult.indicators} />
            <Analysis result={currentResult} />
          </>}
        </section>
      </div>
    </div>
  );
}

export function SimulationPage() {
  const { role } = useAppContext();
  if (role !== 'funcionario') return <EmptyState title="BAQ Twin requiere acceso de funcionario"
    description="La simulación territorial incluye evaluaciones operativas por inmueble." />;
  if (import.meta.env.VITE_TWIN_DEMO === 'true') return <SimulationWorkspace />;
  return <ConnectedTwin />;
}

function ConnectedTwin() {
  const [input, setInput] = useState('');
  const [token, setToken] = useState('');
  const [catalog, setCatalog] = useState<TwinCatalog>();
  const [error, setError] = useState('');
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (!token) return;
    const controller = new AbortController();
    loadTwinCatalog(token, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setCatalog(loaded);
    }).catch((failure: Error) => {
      if (!controller.signal.aborted) setError(failure.message);
    });
    return () => controller.abort();
  }, [token, attempt]);

  const preview = useCallback((config: Configuration, signal: AbortSignal) => {
    if (!catalog) throw new Error('Catálogo no disponible.');
    return previewSimulation(catalog, token, config, signal);
  }, [catalog, token]);

  if (catalog) return <SimulationWorkspace catalog={catalog} previewScenario={preview} service={connectedSimulation(catalog, token)} />;
  return <section className="space-y-4">
    <h1 className="text-2xl font-semibold">BAQ Twin</h1>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
      event.preventDefault();
      setError('');
      setToken(input.trim());
      setInput('');
      retry((value) => value + 1);
    }}>
      <label className="grid gap-1 text-sm">Credencial de funcionario
        <input className="rounded border border-input bg-background p-2" type="password" required
          autoComplete="off" value={input} onChange={(event) => setInput(event.target.value)} />
      </label>
      <button className="rounded bg-petrol-800 px-4 py-2 text-white" type="submit">Conectar BAQ Twin</button>
    </form>
    {token && !error && <LoadingState title="Cargando territorio…" />}
    {error && <ErrorState title="No se pudo conectar BAQ Twin" description={error} />}
  </section>;
}
