import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Calculator, LockKeyhole, Wallet } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ReportLink } from '@/features/reports/ReportLink';
import type { OptimizerHandoffPayload } from '@/types/session';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { formatCOP, isStale, MAX_BUDGET, objectives, parseBudget, QUICK_BUDGETS, type Objective, type OptimizeRequest, type OptimizeResult } from './model';
import { isAuthorizationError, loadOptimizer, optimizerError, runOptimizer, type OptimizerData } from './service';
import { BudgetHistory, Formulation, Results } from './Results';
import './optimization.css';

const selectStyle = 'min-h-12 w-full rounded-md border border-input bg-background px-3 text-base focus-visible:outline-2 focus-visible:outline-ring';

function Workspace({
  data,
  token,
  handoff,
  onClearHandoff,
  onClose,
  onUnauthorized,
}: {
  data: OptimizerData;
  token: string;
  handoff: OptimizerHandoffPayload | null;
  onClearHandoff: () => void;
  onClose: () => void;
  onUnauthorized: (message: string) => void;
}) {
  const [budget, setBudget] = useState('250000000');
  const [objective, setObjective] = useState<Objective>('maximizar_inmuebles_bajan_nivel');
  const initialPlanMatch = handoff
    ? data.plans.find((p) => p.id_plan === handoff.id_plan || p.id_zona === handoff.id_zona)
    : undefined;
  const [locality, setLocality] = useState(handoff?.localidad ?? '');
  const [planId, setPlanId] = useState(
    initialPlanMatch?.id_plan ?? data.plans[0]?.id_plan ?? '',
  );
  useEffect(() => {
    if (handoff && initialPlanMatch) {
      onClearHandoff();
    }
  }, [handoff, initialPlanMatch, onClearHandoff]);
  const [validation, setValidation] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [result, setResult] = useState<OptimizeResult | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [running, setRunning] = useState(false);
  const active = useRef<AbortController | null>(null);
  const budgetInput = useRef<HTMLInputElement>(null);
  const planInput = useRef<HTMLSelectElement>(null);
  const conditionsInput = useRef<HTMLInputElement>(null);
  useEffect(() => () => active.current?.abort(), []);
  const zones = new Map(data.zones.features.map(({ properties }) => [properties.id_zona, properties]));
  const localities = [...new Set(data.plans.flatMap(({ id_zona }) => zones.get(id_zona)?.localidad || []))].sort();
  const plans = data.plans.filter(({ id_zona }) => !locality || zones.get(id_zona)?.localidad === locality);
  const plan = plans.find(({ id_plan }) => id_plan === planId);
  const amount = parseBudget(budget);
  const sliderAmount = Math.round((amount ?? 0) / 1_000_000) * 1_000_000;
  const sliderMax = Math.min(MAX_BUDGET, Math.max(1_000_000_000, Math.ceil((amount ?? 0) / 1_000_000_000) * 1_000_000_000));
  const request: OptimizeRequest | null = plan && amount !== null ? {
    id_plan: plan.id_plan, presupuesto_cop: amount, objetivo: objective, version_configuracion: '1.0.0',
  } : null;
  const stale = result ? isStale(request, result.solicitud) : false;

  async function execute(event: FormEvent) {
    event.preventDefault();
    if (active.current) return;
    setError('');
    setStatus('');
    if (!request || !confirmed) {
      setValidation(true);
      (amount === null ? budgetInput.current : !plan ? planInput.current : conditionsInput.current)?.focus();
      return;
    }
    const controller = new AbortController();
    active.current = controller;
    setRunning(true);
    setStatus('Optimizando la cartera y evaluando sus efectos con BAQ Twin…');
    try {
      const response = await runOptimizer(request, token, controller.signal);
      if (!controller.signal.aborted) {
        const snapshot = response.meta.fuentes?.find(({ conjunto }) => conjunto === 'DATA-002')?.version;
        if (snapshot && snapshot !== data.catalog.snapshot) {
          onUnauthorized('El lote cambió durante la consulta. Vuelve a conectar para cargar la cartografía actual.');
          return;
        }
        setResult(response);
        setStatus('Evaluación de la cartera completada.');
      }
    } catch (cause) {
      if (controller.signal.aborted) {
        setStatus('Espera cancelada en este navegador. FastAPI puede seguir procesando la solicitud.');
      } else if (isAuthorizationError(cause)) {
        onUnauthorized(optimizerError(cause));
      } else {
        setStatus('');
        setError(optimizerError(cause));
      }
    } finally {
      active.current = null;
      setRunning(false);
    }
  }

  return <div className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(18.5rem,0.85fr)_minmax(0,2.15fr)]">
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle id="optimizer-configuration">Configurar inversión</CardTitle>
        <CardDescription>Selecciona un plan y el criterio de asignación.</CardDescription>
      </CardHeader>
      <CardContent>
        <form aria-labelledby="optimizer-configuration" method="post" action="/optimizacion" onSubmit={execute} noValidate className="space-y-5">
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">Presupuesto</legend>
            <label htmlFor="optimizer-budget" className="text-sm">Presupuesto disponible (COP)</label>
            <Input id="optimizer-budget" name="presupuesto_cop" inputMode="numeric" className="min-h-12 text-base"
              ref={budgetInput} value={budget} required aria-invalid={validation && amount === null}
              aria-describedby="optimizer-budget-help" onChange={(event) => setBudget(event.target.value)}
              onBlur={() => { if (amount !== null) setBudget(formatCOP(amount).replace(/[^\d.]/g, '')); }} />
            <p id="optimizer-budget-help" className="text-xs text-muted-foreground">
              {amount === null ? 'Introduce pesos enteros entre $0 y $1.000.000.000.000.' : `${formatCOP(amount)} COP disponibles`}
            </p>
            {validation && amount === null && <p role="alert" className="text-sm text-destructive">Revisa el valor del presupuesto.</p>}
            <label htmlFor="optimizer-range" className="sr-only">Ajustar presupuesto en millones de pesos</label>
            <input id="optimizer-range" name="presupuesto_rapido" className="optimizer-range h-8 w-full accent-primary"
              type="range" min={0} max={sliderMax} step={1_000_000}
              aria-valuetext={formatCOP(sliderAmount)}
              value={sliderAmount} onChange={(event) => setBudget(event.target.value)} />
            <div className="flex flex-wrap gap-1.5">
              {[0, ...QUICK_BUDGETS].map((value) => <Button key={value} type="button" variant="outline" size="sm"
                className="min-h-10 aria-pressed:border-primary aria-pressed:text-primary"
                aria-pressed={amount === value} onClick={() => setBudget(String(value))}>
                {value === 0 ? '$0' : `${value / 1_000_000 === 1000 ? '1.000' : value / 1_000_000} M`}
              </Button>)}
            </div>
          </fieldset>
          <fieldset className="space-y-2">
            <legend className="mb-2 font-semibold">Objetivo</legend>
            {(Object.keys(objectives) as Objective[]).map((key) => <label key={key} className="flex min-h-12 cursor-pointer items-start gap-2 rounded-lg border border-border p-2.5 text-sm has-checked:border-primary">
              <input className="mt-1 accent-primary" type="radio" name="objetivo" checked={objective === key} onChange={() => setObjective(key)} value={key} />
              <span><strong className="block">{objectives[key].label}</strong>
                {objective === key && <span className="block pt-1 text-xs text-muted-foreground">{objectives[key].description}</span>}
              </span>
            </label>)}
          </fieldset>
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-semibold">Ámbito y restricciones</legend>
            <label htmlFor="optimizer-locality" className="text-sm">Localidad</label>
            <select id="optimizer-locality" name="localidad" className={selectStyle} value={locality} onChange={(event) => {
              const next = event.target.value;
              setLocality(next);
              if (next && zones.get(plan?.id_zona ?? '')?.localidad !== next) {
                setPlanId(data.plans.find(({ id_zona }) => zones.get(id_zona)?.localidad === next)?.id_plan ?? '');
              }
            }}>
              <option value="">Todas las localidades</option>
              {localities.map((name) => <option key={name}>{name}</option>)}
            </select>
            <label htmlFor="optimizer-plan" className="text-sm">Zona y plan</label>
            <select id="optimizer-plan" name="id_plan" className={selectStyle} value={planId} ref={planInput} required
              aria-invalid={validation && !plan} onChange={(event) => setPlanId(event.target.value)}>
              {plans.length === 0 && <option value="">Sin planes disponibles</option>}
              {plans.map((item) => <option key={item.id_plan} value={item.id_plan}>
                {item.id_zona} · {zones.get(item.id_zona)?.nombre_zona ?? item.id_plan}
              </option>)}
            </select>
            {validation && !plan && <p role="alert" className="text-sm text-destructive">Selecciona un plan disponible.</p>}
            {plan && <p className="text-xs text-muted-foreground">
              Amenazas evaluadas en la zona · {[...new Set(data.indicators.filter((row) => row.id_zona === plan.id_zona)
                .map(({ tipo_amenaza }) => AMENAZA_CONTRACT_META[tipo_amenaza].label))].join(', ') || 'Sin información'}
            </p>}
            <p className="text-sm"><strong>Costos estrictos · revisión condicionada.</strong> El motor respeta el tope, compatibilidad y elegibilidad. Usa el perfil intermedio, supone visita verificada y trata el traslado como hipotético.</p>
            <p className="text-xs text-muted-foreground">La API abarca todas las amenazas y categorías del plan. Los cupos, perfiles alternativos y cantidades exploratorias requieren una ampliación del contrato.</p>
            <label className="flex min-h-12 items-start gap-2 rounded-lg bg-muted p-2.5 text-sm">
              <input type="checkbox" name="aceptacion_local" ref={conditionsInput} className="mt-1 accent-primary"
              aria-invalid={validation && !confirmed} aria-describedby={validation && !confirmed ? 'optimizer-consent-error' : undefined}
              checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
              Entiendo que la cartera requiere revisión técnica y verificación de costos.
            </label>
            {validation && !confirmed && <p id="optimizer-consent-error" role="alert" className="text-sm text-destructive">Confirma que has leído los supuestos.</p>}
          </fieldset>
          <Button type="submit" disabled={running} className="min-h-12 w-full bg-cyan-950 text-white hover:bg-cyan-900 dark:bg-cyan-200 dark:text-cyan-950 dark:hover:bg-cyan-100"><Calculator aria-hidden="true" /> {running ? 'Optimizando…' : error ? 'Reintentar optimización' : 'Optimizar presupuesto'}</Button>
          {running && <Button type="button" variant="outline" className="w-full" onClick={() => active.current?.abort()}>Cancelar espera</Button>}
        </form>
      </CardContent>
    </Card>
    <div className="grid min-w-0 grid-cols-1 gap-4">
      <div role="status" aria-live="polite" className={status ? 'rounded-lg border border-border bg-card p-3 text-sm' : 'sr-only'}>{status}</div>
      {error && <p role="alert" className="rounded-lg border border-destructive/50 bg-card p-4 text-sm">{error}</p>}
      {stale && <p role="status" className="rounded-lg border border-amber-500/50 bg-amber-500/10 p-4 text-sm font-medium">Resultado obsoleto. Ejecuta la configuración actual para actualizar la cartera.</p>}
      {result && !stale && <ReportLink label="Preparar informe de la cartera" report={{
        tipo: 'optimizacion', snapshot: data.catalog.snapshot,
        id_zona: data.plans.find((row) => row.id_plan === result.solicitud.id_plan)?.id_zona,
        presupuesto_cop: result.solicitud.presupuesto_cop, objetivo: result.solicitud.objetivo,
      }} />}
      {result ? <Results key={JSON.stringify(result.solicitud)} result={result} data={data} stale={stale} /> : !running && <Card>
        <CardHeader><CardTitle>Resultados de la optimización</CardTitle>
          <CardDescription>Ejecuta la configuración para ver la cartera seleccionada, su cobertura y la comparación con el método voraz.</CardDescription></CardHeader>
      </Card>}
      <BudgetHistory />
      <Formulation />
    </div>
    <div className="xl:col-span-2">
      <Button type="button" variant="ghost" onClick={onClose}>Cerrar acceso operativo</Button>
    </div>
  </div>;
}

export function OptimizationPage() {
  const {
    role,
    officialToken,
    setOfficialToken,
    clearOfficialToken,
    optimizerHandoff,
    clearOptimizerHandoff,
  } = useAppContext();
  const [data, setData] = useState<OptimizerData | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const auth = useRef<AbortController | null>(null);
  const credential = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (role !== 'funcionario') {
      auth.current?.abort();
      auth.current = null;
      setLoading(false);
      setData(null);
      setError('');
    }
  }, [role]);

  // Conexión automática cuando la sesión compartida ya posee credencial en memoria
  useEffect(() => {
    if (role !== 'funcionario' || !officialToken || data) return;
    if (auth.current && !auth.current.signal.aborted) return;
    const controller = new AbortController();
    auth.current = controller;
    setLoading(true);
    setError('');
    loadOptimizer(officialToken, controller.signal)
      .then((connected) => {
        if (!controller.signal.aborted) {
          setData(connected);
        }
      })
      .catch((cause) => {
        if (controller.signal.aborted) return;
        if (isAuthorizationError(cause)) {
          clearOfficialToken();
        }
        setError(optimizerError(cause));
      })
      .finally(() => {
        if (auth.current === controller) {
          auth.current = null;
          setLoading(false);
        }
      });

    return () => {
      controller.abort();
      if (auth.current === controller) {
        auth.current = null;
      }
    };
  }, [role, officialToken, data, clearOfficialToken]);

  useEffect(() => () => {
    auth.current?.abort();
    auth.current = null;
  }, []);

  function close(message = '') {
    setData(null);
    clearOfficialToken();
    setError(message);
  }

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (auth.current) return;
    const entered = credential.current?.value.trim() ?? '';
    if (!entered) return;
    if (credential.current) credential.current.value = '';
    setError('');
    setLoading(true);
    const controller = new AbortController();
    auth.current = controller;
    try {
      const connected = await loadOptimizer(entered, controller.signal);
      if (!controller.signal.aborted) {
        setOfficialToken(entered);
        setData(connected);
      }
    } catch (cause) {
      if (!controller.signal.aborted) setError(optimizerError(cause));
    } finally {
      auth.current = null;
      setLoading(false);
    }
  }

  return <div className="space-y-5">
    <header className="flex items-start gap-3">
      <span className="rounded-lg bg-cyan-950 p-2.5 text-white dark:bg-cyan-200 dark:text-cyan-950"><Wallet aria-hidden="true" className="size-5" /></span>
      <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">BAQ Optimizer</h1>
        <p className="mt-1 text-sm text-muted-foreground">Asignación presupuestaria de medidas preventivas · Datos sintéticos</p></div>
    </header>
    {role !== 'funcionario' ? <p role="status">El módulo requiere acceso operativo de funcionario.</p> :
      data ? <Workspace data={data} token={officialToken} handoff={optimizerHandoff} onClearHandoff={clearOptimizerHandoff} onClose={() => close()} onUnauthorized={close} /> :
        <Card className="max-w-lg">
          <CardHeader><CardTitle id="optimizer-access" className="flex items-center gap-2"><LockKeyhole aria-hidden="true" className="size-4" /> Acceso operativo</CardTitle>
            <CardDescription>Usa la credencial de funcionario de FastAPI, igual que en BAQ Twin.</CardDescription></CardHeader>
          <CardContent>
            <form method="post" action="/optimizacion" className="grid gap-3" onSubmit={connect} aria-labelledby="optimizer-access">
              <label htmlFor="optimizer-token">Credencial de funcionario</label>
              <Input id="optimizer-token" ref={credential} type="password" required className="min-h-12" disabled={loading} />
              <Button type="submit" disabled={loading} className="min-h-12">Conectar con FastAPI</Button>
              {loading && <p role="status">Cargando catálogo y territorio…</p>}
              {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            </form>
          </CardContent>
        </Card>}
  </div>;
}
