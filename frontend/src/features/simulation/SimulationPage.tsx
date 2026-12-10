import { useCallback, useEffect, useMemo, useState } from 'react';
import { Activity, Database, FlaskConical, Info, LogOut } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { OfficialSessionGate } from '@/components/auth/OfficialSessionGate';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ReportLink } from '@/features/reports/ReportLink';
import { isAuthRejectionError } from '@/types/session';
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

export function SimulationWorkspace({
  service,
  catalog,
  previewScenario,
  initialConfig,
  handoffNotice,
  onDismissHandoff,
  onLogout,
}: {
  service?: SimulationService;
  catalog?: TwinCatalog;
  previewScenario?: (config: Configuration, signal: AbortSignal) => Promise<StrategyPreview>;
  initialConfig?: Configuration;
  handoffNotice?: string | null;
  onDismissHandoff?: () => void;
  onLogout?: () => void;
}) {
  const { configuration, update, reset, run, state, result, stale } = useSimulation(
    service,
    initialConfig ?? (catalog ? liveInitial : undefined),
  );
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
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="outline">Datos sintéticos</Badge>
            <Badge variant="petrol"><Database aria-hidden="true" /> {catalog ? 'FastAPI · Digital Twin Engine' : 'Demostración · Reproducción local'}</Badge>
            {onLogout ? (
              <Button type="button" variant="outline" size="sm" onClick={onLogout} className="h-7 gap-1 px-2 text-xs">
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Cerrar sesión
              </Button>
            ) : null}
          </div>
        </div>
        <details className="mt-3 text-xs text-muted-foreground">
          <summary className="w-fit cursor-pointer rounded-sm focus-visible:outline-2 focus-visible:outline-ring">
            Snapshot <span className="font-mono">{source.snapshot.slice(0, 25)}…</span> · Corte {source.cutoff} · SIM-001
          </summary>
          <p className="mt-2 font-mono break-all">{source.snapshot}</p>
        </details>
      </header>
      {handoffNotice ? (
        <div role="status" className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-petrol-200 bg-accent/50 px-3.5 py-2.5 text-xs text-foreground dark:border-petrol-800">
          <span className="flex items-center gap-2">
            <Info className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            {handoffNotice}
          </span>
          {onDismissHandoff ? (
            <Button type="button" variant="ghost" size="sm" onClick={onDismissHandoff} className="h-7 px-2 text-xs">
              Ocultar aviso
            </Button>
          ) : null}
        </div>
      ) : null}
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
            {catalog && <ReportLink label="Preparar informe del escenario" report={{
              tipo: 'simulacion', snapshot: catalog.snapshot, id_zona: zone || undefined,
              escenario: { snapshot: catalog.snapshot, id_zona: zone || null, amenazas: hazards,
                ids_intervencion: configuration.measures, ids_estrategia: configuration.strategies ?? [],
                perfil: configuration.profile, aceptar_validacion_condicionada: false },
            }} />}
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
  const {
    officialToken,
    setOfficialToken,
    clearOfficialToken,
    twinHandoff,
    clearTwinHandoff,
  } = useAppContext();
  const [catalog, setCatalog] = useState<TwinCatalog>();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [attempt, retry] = useState(0);

  useEffect(() => {
    if (!officialToken) {
      setCatalog(undefined);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    setError('');
    loadTwinCatalog(officialToken, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) {
        setCatalog(loaded);
        setLoading(false);
      }
    }).catch((failure: unknown) => {
      if (controller.signal.aborted) return;
      setLoading(false);
      if (isAuthRejectionError(failure)) {
        clearOfficialToken();
        setError('La credencial operativa fue rechazada o expiró. Vuelve a ingresarla.');
      } else {
        setError(failure instanceof Error ? failure.message : 'No se pudo conectar BAQ Twin.');
      }
    });
    return () => controller.abort();
  }, [officialToken, attempt, clearOfficialToken]);

  const handleRejection = useCallback((error: unknown, signal: AbortSignal) => {
    if (!signal.aborted && isAuthRejectionError(error)) {
      clearOfficialToken();
      setError('La credencial operativa fue rechazada o expiró. Vuelve a ingresarla.');
    }
    throw error;
  }, [clearOfficialToken]);

  const preview = useCallback((config: Configuration, signal: AbortSignal) => {
    if (!catalog) throw new Error('Catálogo no disponible.');
    return previewSimulation(catalog, officialToken, config, signal)
      .catch((error: unknown) => handleRejection(error, signal));
  }, [catalog, officialToken, handleRejection]);

  const simulate: SimulationService = (config, signal) => {
    if (!catalog) throw new Error('Catálogo no disponible.');
    return connectedSimulation(catalog, officialToken)(config, signal)
      .catch((error: unknown) => handleRejection(error, signal));
  };

  const handleLogout = useCallback(() => {
    setCatalog(undefined);
    setError('');
    clearOfficialToken();
  }, [clearOfficialToken]);

  const matchedHandoff = useMemo(() => {
    if (!catalog || !twinHandoff) return null;
    if (twinHandoff.snapshot !== catalog.snapshot) {
      return { mismatch: true as const };
    }
    const initialConfig: Configuration = {
      zone: twinHandoff.id_zona ?? '',
      hazards: twinHandoff.amenazas.length > 0 ? twinHandoff.amenazas : allHazards,
      measures: twinHandoff.ids_intervencion,
      strategies: twinHandoff.ids_estrategia,
      profile: twinHandoff.perfil,
      acceptConditions: false,
    };
    return {
      mismatch: false as const,
      key: twinHandoff.createdAt,
      initialConfig,
      notice:
        twinHandoff.source === 'planner'
          ? `Plan recibido desde BAQ Planner${twinHandoff.summaryLabel ? ` (${twinHandoff.summaryLabel})` : ''}. Revisa la previsualización y confirma antes de simular.`
          : `Cartera recibida desde BAQ Optimizer${twinHandoff.summaryLabel ? ` (${twinHandoff.summaryLabel})` : ''}. Revisa la previsualización y confirma antes de simular.`,
    };
  }, [catalog, twinHandoff]);

  if (officialToken && catalog) {
    return (
      <SimulationWorkspace
        key={matchedHandoff && !matchedHandoff.mismatch ? matchedHandoff.key : 'default-twin'}
        catalog={catalog}
        previewScenario={preview}
        service={simulate}
        initialConfig={matchedHandoff && !matchedHandoff.mismatch ? matchedHandoff.initialConfig : undefined}
        handoffNotice={
          matchedHandoff
            ? matchedHandoff.mismatch
              ? 'El plan transferido pertenece a otro snapshot territorial y no se aplicó automáticamente.'
              : matchedHandoff.notice
            : null
        }
        onDismissHandoff={clearTwinHandoff}
        onLogout={handleLogout}
      />
    );
  }

  if (!officialToken) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">BAQ Twin</h1>
        <OfficialSessionGate
          moduleName="BAQ Twin"
          description="Conecta con la credencial Bearer de desarrollo de FastAPI. Si ya te autenticaste en BAQ Planner o BAQ Optimizer, no necesitarás volver a ingresarla."
          loading={loading}
          error={error}
          onConnect={(token) => {
            setError('');
            setOfficialToken(token);
            retry((value) => value + 1);
          }}
        />
      </section>
    );
  }

  if (error && !catalog) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold">BAQ Twin</h1>
        <ErrorState
          title="No fue posible cargar el catálogo de BAQ Twin"
          description={error}
          onRetry={() => retry((value) => value + 1)}
        />
        <Button type="button" variant="outline" onClick={handleLogout}>
          Cambiar o limpiar credencial operativa
        </Button>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold">BAQ Twin</h1>
      <LoadingState
        title="Cargando BAQ Twin desde FastAPI…"
        description="Recuperando catálogo territorial, estrategias y coordenadas autorizadas con la sesión compartida."
      />
    </section>
  );
}
