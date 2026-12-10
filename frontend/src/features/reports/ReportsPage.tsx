import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useLocation } from 'react-router-dom';
import { Building2, ClipboardList, Download, Eye, FileBarChart2, FileText, FlaskConical, Wallet } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { OfficialSessionGate, OfficialSessionStatusBar } from '@/components/auth/OfficialSessionGate';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_BUDGET, objectives, parseBudget, type Objective } from '@/features/optimization/model';
import { profileNames } from '@/features/simulation/configuration';
import { loadTwinCatalog } from '@/features/simulation/service';
import { profiles, type Profile, type TwinCatalog } from '@/features/simulation/types';
import type { AmenazaCodigo } from '@/types/contracts';
import { isUnauthorizedError } from '@/types/session';
import { AMENAZA_CONTRACT_META } from '@/utils/contractMeta';
import { downloadReport, loadReports, requestReport, type ReportFile, type ReportHandoff,
  type ReportRequest, type ReportsCatalog, type ReportType } from './service';

const icons = {
  diagnostico: FileBarChart2, prevencion: ClipboardList, inmueble: Building2,
  simulacion: FlaskConical, optimizacion: Wallet, evidencia: FileText,
};
const threats = Object.keys(AMENAZA_CONTRACT_META) as AmenazaCodigo[];
const labelClass = 'grid min-w-0 gap-1.5 text-sm font-medium';
const selectClass = 'min-h-11 w-full rounded-md border border-input bg-background px-2.5 text-sm focus-visible:outline-2 focus-visible:outline-ring';
type Action = 'pdf' | 'csv' | 'preview';

function message(error: unknown) {
  return error instanceof Error ? error.message : 'No se pudo completar la solicitud de informes.';
}

function PdfPreview({ file }: { file: ReportFile }) {
  const [url, setUrl] = useState('');
  useEffect(() => {
    const next = URL.createObjectURL(file.blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return (
    <section aria-labelledby="reports-pdf-preview" className="space-y-3 rounded-xl border border-border bg-card p-4">
      <h2 id="reports-pdf-preview" className="text-lg font-semibold">Vista previa del PDF</h2>
      {url && <iframe title="Vista previa del informe PDF" src={url} className="h-[65dvh] min-h-80 w-full rounded-lg border border-border bg-white" />}
      <Button type="button" variant="outline" onClick={() => downloadReport(file)}>
        <Download aria-hidden="true" /> Descargar este PDF
      </Button>
    </section>
  );
}

function ReportsWorkspace({ catalog, token, handoff, onUnauthorized }: {
  catalog: ReportsCatalog; token: string; handoff?: ReportHandoff; onUnauthorized: () => void;
}) {
  const stale = Boolean(handoff?.snapshot && handoff.snapshot !== catalog.snapshot);
  const context = stale ? undefined : handoff;
  const [kind, setKind] = useState<ReportType>(
    catalog.informes.find(({ tipo }) => tipo === context?.tipo)?.tipo ?? catalog.informes[0].tipo,
  );
  const [zone, setZone] = useState(catalog.zonas.some(({ id_zona }) => id_zona === context?.id_zona)
    ? context?.id_zona ?? '' : '');
  const [hazard, setHazard] = useState<AmenazaCodigo | ''>(context?.amenaza ?? '');
  const [propertyId, setPropertyId] = useState(context?.id_inmueble ?? '');
  const [locality, setLocality] = useState(context?.localidad ?? '');
  const [neighborhood, setNeighborhood] = useState('');
  const [level, setLevel] = useState('');
  const [scenarioHazards, setScenarioHazards] = useState<AmenazaCodigo[] | null>(context?.escenario?.amenazas ?? null);
  const [profile, setProfile] = useState<Profile>(context?.escenario?.perfil ?? 'intermedio');
  const [strategies, setStrategies] = useState<string[]>(context?.escenario?.ids_estrategia ?? []);
  const [measures, setMeasures] = useState<string[]>(context?.escenario?.ids_intervencion ?? []);
  const [confirmed, setConfirmed] = useState(false);
  const [budget, setBudget] = useState(context?.presupuesto_cop?.toString() ?? '');
  const [objective, setObjective] = useState<Objective>(context?.objetivo ?? 'maximizar_inmuebles_bajan_nivel');
  const [twin, setTwin] = useState<TwinCatalog>();
  const [twinError, setTwinError] = useState('');
  const [twinAttempt, setTwinAttempt] = useState(0);
  const [working, setWorking] = useState<Action | null>(null);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');
  const [preview, setPreview] = useState<ReportFile | null>(null);
  const current = useRef<AbortController | null>(null);
  useEffect(() => () => current.current?.abort(), []);
  useEffect(() => {
    if (kind !== 'simulacion') return;
    const controller = new AbortController();
    setTwinError('');
    loadTwinCatalog(token, controller.signal).then((loaded) => {
      if (controller.signal.aborted) return;
      if (loaded.snapshot !== catalog.snapshot) {
        setTwinError('El catálogo de Twin cambió. Recarga BAQ Reports para actualizar el snapshot.');
        return;
      }
      setTwin(loaded);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (isUnauthorizedError(cause)) onUnauthorized();
      else setTwinError(message(cause));
    });
    return () => controller.abort();
  }, [kind, token, catalog.snapshot, twinAttempt, onUnauthorized]);

  const report = catalog.informes.find(({ tipo }) => tipo === kind)!;
  const zoneData = catalog.zonas.find(({ id_zona }) => id_zona === zone);
  const allowedThreats = kind === 'inmueble' ? threats : zoneData?.amenazas ?? threats;
  const selectedHazard = allowedThreats.find((code) => code === hazard);
  const selectedHazards = scenarioHazards?.filter((code) => allowedThreats.includes(code)) ?? allowedThreats;
  const candidates = twin?.candidates.filter((row) => row.id_zona === zone && selectedHazards.includes(row.tipo_amenaza)) ?? [];
  const strategyOptions = twin?.estrategias.filter((row) => row.id_zona === zone && selectedHazards.includes(row.tipo_amenaza)) ?? [];

  function resetFile() {
    setPreview(null);
    setError('');
    setStatus('');
  }

  function changeSelection() {
    setMeasures([]);
    setStrategies([]);
    setConfirmed(false);
  }

  function body(action: Action): ReportRequest {
    const snapshot = catalog.snapshot;
    switch (kind) {
      case 'diagnostico':
        return { tipo: action === 'csv' ? 'ranking' : kind, snapshot, id_zona: zone || undefined,
          amenaza: selectedHazard, localidad: locality.trim() || undefined, barrio: neighborhood.trim() || undefined,
          nivel: action === 'csv' ? level || undefined : undefined };
      case 'evidencia':
        return { tipo: kind, snapshot };
      case 'inmueble':
        return { tipo: kind, snapshot, id_inmueble: propertyId.trim(), amenaza: selectedHazard };
      case 'prevencion':
        if (!zone || !selectedHazard) throw new Error('Selecciona una zona y una amenaza.');
        return { tipo: kind, snapshot, id_zona: zone, amenaza: selectedHazard };
      case 'simulacion':
        if (!twin) throw new Error('El catálogo de simulación aún no está disponible.');
        if (!selectedHazards.length) throw new Error('Selecciona al menos una amenaza para el escenario.');
        return { tipo: kind, escenario: { snapshot, id_zona: zone || null, amenazas: selectedHazards,
          ids_intervencion: measures, ids_estrategia: strategies, perfil: profile,
          aceptar_validacion_condicionada: confirmed } };
      case 'optimizacion': {
        const amount = parseBudget(budget);
        if (!zoneData?.id_plan || !catalog.version_optimizacion || amount === null) {
          throw new Error('Selecciona un plan y escribe un presupuesto entero válido.');
        }
        return { tipo: kind, snapshot, parametros: { id_plan: zoneData.id_plan, presupuesto_cop: amount,
          objetivo: objective, version_configuracion: catalog.version_optimizacion } };
      }
    }
  }

  async function run(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (current.current) return;
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const action = (submitter?.value || 'pdf') as Action;
    const controller = new AbortController();
    current.current = controller;
    setWorking(action);
    setError('');
    setStatus('');
    try {
      if (action === 'pdf' && preview) {
        downloadReport(preview);
        setStatus('Descarga del PDF iniciada.');
        return;
      }
      const file = await requestReport(body(action), action === 'csv' ? 'csv' : 'pdf', token, controller.signal);
      if (controller.signal.aborted) return;
      if (action === 'preview') {
        setPreview(file);
        setStatus('Vista previa del PDF disponible.');
      } else {
        downloadReport(file);
        setStatus(action === 'csv' ? 'Descarga del CSV iniciada.' : 'Descarga del PDF iniciada.');
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      if (isUnauthorizedError(cause)) onUnauthorized();
      else setError(message(cause));
    } finally {
      current.current = null;
      setWorking(null);
    }
  }

  const canSubmit = !working && catalog.puede_generar && (kind !== 'simulacion' || Boolean(twin));
  return (
    <form onSubmit={run} onChange={resetFile} className="space-y-5">
      {stale && <p role="status" className="rounded-lg border border-border bg-muted p-3 text-sm">El contexto recibido pertenece a otro snapshot. Selecciona el alcance del lote activo.</p>}
      <fieldset disabled={Boolean(working)} className="min-w-0">
        <legend className="mb-3 text-lg font-semibold">Catálogo de informes</legend>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {catalog.informes.map((item) => {
            const Icon = icons[item.tipo];
            return (
              <label key={item.tipo} className="flex min-h-24 min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-border bg-card p-3.5 hover:border-teal-700/60 has-checked:border-teal-700 has-checked:bg-teal-50 dark:has-checked:bg-teal-950/40 has-focus-visible:outline-2 has-focus-visible:outline-ring sm:p-4">
                <span className="rounded-lg bg-teal-800/10 p-2 text-teal-800 dark:bg-teal-300/10 dark:text-teal-200"><Icon className="size-5" aria-hidden="true" /></span>
                <span className="min-w-0 flex-1">
                  <span id={`reports-title-${item.tipo}`} className="block text-sm font-semibold">{item.titulo}</span>
                  <span id={`reports-desc-${item.tipo}`} className="mt-1 block text-sm text-muted-foreground">{item.descripcion}</span>
                </span>
                <input type="radio" name="tipo" value={item.tipo} checked={kind === item.tipo}
                  aria-labelledby={`reports-title-${item.tipo}`} aria-describedby={`reports-desc-${item.tipo}`}
                  onChange={() => setKind(item.tipo)} className="mt-1 size-4 shrink-0 accent-teal-700 dark:accent-teal-300" />
              </label>
            );
          })}
        </div>
      </fieldset>
      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <fieldset disabled={Boolean(working)} className="min-w-0 rounded-xl border border-border bg-card p-4 sm:p-5">
          <legend className="px-2 text-lg font-semibold">Configurar informe</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {kind !== 'inmueble' && kind !== 'evidencia' && (
              <div className={labelClass}>
                <label htmlFor="reports-zona">Zona</label>
                <select id="reports-zona" value={zone} required={kind === 'prevencion' || kind === 'optimizacion'} className={selectClass}
                  onChange={(event) => { setZone(event.target.value); setScenarioHazards(null); changeSelection(); }}>
                  <option value="">{kind === 'prevencion' || kind === 'optimizacion' ? 'Selecciona una zona' : 'Todas las zonas'}</option>
                  {catalog.zonas.filter((item) => kind !== 'optimizacion' || item.id_plan).map((item) => (
                    <option key={item.id_zona} value={item.id_zona}>{item.id_zona} · {item.nombre}</option>
                  ))}
                </select>
              </div>
            )}
            {kind === 'evidencia' && <p className="text-sm text-muted-foreground sm:col-span-2">Evidencia experimental del snapshot activo. Usa las ventanas de validación de ML-001.</p>}
            {kind === 'inmueble' && <div className={labelClass}>
              <label htmlFor="reports-inmueble">Identificador del inmueble</label>
              <Input id="reports-inmueble" required maxLength={160} value={propertyId} onChange={(event) => setPropertyId(event.target.value)} />
            </div>}
            {kind !== 'optimizacion' && kind !== 'simulacion' && kind !== 'evidencia' && (
              <div className={labelClass}>
                <label htmlFor="reports-amenaza">Amenaza</label>
                <select id="reports-amenaza" value={selectedHazard ?? ''} required={kind === 'prevencion'} className={selectClass}
                  onChange={(event) => { setHazard(event.target.value as AmenazaCodigo | ''); changeSelection(); }}>
                  <option value="">{kind === 'prevencion' ? 'Selecciona una amenaza' : 'Todas las amenazas'}</option>
                  {allowedThreats.map((code) => <option key={code} value={code}>{AMENAZA_CONTRACT_META[code].label}</option>)}
                </select>
              </div>
            )}
            {kind === 'diagnostico' && <>
              <div className={labelClass}>
                <label htmlFor="reports-localidad">Localidad</label>
                <select id="reports-localidad" className={selectClass} value={locality} onChange={(event) => setLocality(event.target.value)}>
                  <option value="">Todas las localidades</option>
                  {[...new Set(catalog.zonas.map((item) => item.localidad))].sort().map((value) => (
                    <option key={value} value={value}>{value}</option>
                  ))}
                </select>
              </div>
              <div className={labelClass}>
                <label htmlFor="reports-barrio">Barrio</label>
                <Input id="reports-barrio" maxLength={160} value={neighborhood} onChange={(event) => setNeighborhood(event.target.value)} />
              </div>
              {report.exportacion && <div className={labelClass}>
                <label htmlFor="reports-nivel">Nivel de riesgo del CSV</label>
                <select id="reports-nivel" className={selectClass} value={level} onChange={(event) => setLevel(event.target.value)}>
                  <option value="">Todos los niveles</option>
                  <option value="bajo">Bajo</option><option value="moderado">Moderado</option>
                  <option value="alto">Alto</option><option value="critico">Crítico</option>
                </select>
              </div>}
            </>}
            {kind === 'optimizacion' && <>
              <div className={labelClass}>
                <label htmlFor="reports-presupuesto">Presupuesto (COP)</label>
                <Input id="reports-presupuesto" required type="number" min={0} max={MAX_BUDGET} step={1} value={budget}
                  onChange={(event) => setBudget(event.target.value)} />
              </div>
              <div className={labelClass}>
                <label htmlFor="reports-objetivo">Objetivo</label>
                <select id="reports-objetivo" className={selectClass} value={objective} onChange={(event) => setObjective(event.target.value as Objective)}>
                  {Object.entries(objectives).map(([key, value]) => <option key={key} value={key}>{value.label}</option>)}
                </select>
              </div>
            </>}
            {kind === 'simulacion' && <>
              <fieldset className="space-y-1.5">
                <legend className="mb-1 text-sm font-medium">Amenazas del escenario</legend>
                {allowedThreats.map((code) => <label key={code} className="flex min-h-8 items-center gap-2 text-sm">
                  <input type="checkbox" className="size-4 accent-primary" checked={selectedHazards.includes(code)}
                    onChange={(event) => {
                      setScenarioHazards(event.target.checked ? [...selectedHazards, code] : selectedHazards.filter((value) => value !== code));
                      changeSelection();
                    }} />
                  {AMENAZA_CONTRACT_META[code].label}
                </label>)}
              </fieldset>
              <div className={labelClass}>
                <label htmlFor="reports-perfil">Perfil</label>
                <select id="reports-perfil" className={selectClass} value={profile}
                  onChange={(event) => { setProfile(event.target.value as Profile); setConfirmed(false); }}>
                  {profiles.map((key) => <option key={key} value={key}>{profileNames[key]}</option>)}
                </select>
              </div>
              <div className="space-y-3 sm:col-span-2">
                {twinError ? <p role="alert" className="text-sm text-destructive">{twinError}
                  {' '}<Button type="button" variant="outline" onClick={() => setTwinAttempt((value) => value + 1)}>Reintentar</Button>
                </p> : !twin ? <p className="text-sm text-muted-foreground">Cargando catálogo de Twin…</p> : <>
                  {!zone && <p className="text-sm text-muted-foreground">Selecciona una zona para elegir medidas. Sin medidas se documenta el escenario base.</p>}
                  {zone && <>
                    <div className={labelClass}>
                      <label htmlFor="reports-estrategia">Añadir estrategia</label>
                      <select id="reports-estrategia" className={selectClass} value="" onChange={(event) => {
                        const value = event.target.value;
                        if (value) setStrategies([...strategies, value]);
                        setConfirmed(false);
                      }}>
                        <option value="">Selecciona una estrategia</option>
                        {strategyOptions.filter((row) => !strategies.includes(row.id_estrategia)).map((row) => (
                          <option key={row.id_estrategia} value={row.id_estrategia}>{row.nombre} · {AMENAZA_CONTRACT_META[row.tipo_amenaza].label}</option>
                        ))}
                      </select>
                    </div>
                    <div className={labelClass}>
                      <label htmlFor="reports-intervencion">Añadir intervención concreta</label>
                      <select id="reports-intervencion" className={selectClass} value="" onChange={(event) => {
                        const value = event.target.value;
                        if (value) setMeasures([...measures, value]);
                        setConfirmed(false);
                      }}>
                        <option value="">Selecciona una intervención</option>
                        {candidates.filter((row) => !measures.includes(row.id_intervencion)).map((row) => (
                          <option key={row.id_intervencion} value={row.id_intervencion}>{row.id_intervencion}</option>
                        ))}
                      </select>
                    </div>
                  </>}
                  {[...strategies, ...measures].map((id) => (
                    <div key={id} className="flex items-center justify-between gap-2 rounded-md bg-muted px-3 py-1 text-sm">
                      <span className="min-w-0 break-all">{strategyOptions.find(({ id_estrategia }) => id_estrategia === id)?.nombre ?? id}</span>
                      <Button type="button" variant="ghost" size="sm" aria-label={`Retirar ${id}`} onClick={() => {
                        setStrategies(strategies.filter((value) => value !== id));
                        setMeasures(measures.filter((value) => value !== id));
                        setConfirmed(false);
                        resetFile();
                      }}>Retirar</Button>
                    </div>
                  ))}
                  {(strategies.length > 0 || measures.length > 0) && (
                    <label className="flex items-start gap-2 text-sm">
                      <input type="checkbox" className="mt-1 size-4 accent-primary" checked={confirmed}
                        onChange={(event) => setConfirmed(event.target.checked)} />
                      Acepto ensayar medidas sujetas a revisión técnica. El escenario usa supuestos de visita y, si corresponde, de traslado con destino desconocido.
                    </label>
                  )}
                </>}
              </div>
            </>}
          </div>
        </fieldset>
        <section aria-labelledby="reports-included" className="rounded-xl border border-border bg-card p-4 sm:p-5">
          <h2 id="reports-included" className="text-lg font-semibold">Contenido del informe</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-muted-foreground">
            {report.contenido.map((value) => <li key={value}>{value}</li>)}
          </ul>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <Button type="submit" value="pdf" variant="primary" disabled={!canSubmit}>
              <Download aria-hidden="true" /> {working === 'pdf' ? 'Generando PDF…' : 'Generar PDF'}
            </Button>
            <Button type="submit" value="preview" variant="outline" disabled={!canSubmit}>
              <Eye aria-hidden="true" /> {working === 'preview' ? 'Preparando vista previa…' : 'Vista previa'}
            </Button>
            {report.exportacion && <Button type="submit" value="csv" variant="outline" disabled={!canSubmit}>
              <Download aria-hidden="true" /> {working === 'csv' ? 'Exportando CSV…' : 'Exportar CSV'}
            </Button>}
          </div>
          {!catalog.puede_generar && <p className="mt-3 text-sm">Esta sesión tiene acceso de lectura al catálogo.</p>}
          <p role="status" className={status ? 'mt-3 text-sm' : 'sr-only'}>{status}</p>
          {error && <p role="alert" className="mt-3 rounded-lg border border-destructive/50 bg-destructive/10 p-3 text-sm">{error}</p>}
        </section>
      </div>
      {preview && <PdfPreview file={preview} />}
    </form>
  );
}

export function ReportsPage() {
  const { role, officialToken, setOfficialToken, clearOfficialToken } = useAppContext();
  const location = useLocation();
  const handoff = (location.state as { report?: ReportHandoff } | null)?.report;
  const [catalog, setCatalog] = useState<ReportsCatalog>();
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!officialToken || role !== 'funcionario') {
      setCatalog(undefined);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setCatalog(undefined);
    setError('');
    setLoading(true);
    loadReports(officialToken, controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setCatalog(loaded);
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (isUnauthorizedError(cause)) clearOfficialToken();
      setError(message(cause));
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [role, officialToken, attempt, clearOfficialToken]);

  const handleUnauthorized = useCallback(() => {
    clearOfficialToken();
    setError('La credencial operativa fue rechazada. Vuelve a ingresarla.');
  }, [clearOfficialToken]);

  function logout() {
    setCatalog(undefined);
    setError('');
    clearOfficialToken();
  }

  return (
    <div className="min-w-0 space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-teal-800/20 bg-linear-to-br from-teal-50 to-card p-4 sm:p-6 dark:border-teal-600/40 dark:from-teal-950/65">
        <div className="max-w-2xl space-y-2">
          <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            <FileText className="size-6 text-teal-800 dark:text-teal-200" aria-hidden="true" /> BAQ Reports
          </h1>
          <p className="text-sm text-muted-foreground">Genera informes técnicos y exporta resultados del snapshot de Intelligence.</p>
          {catalog && <p className="text-sm"><strong>Corte del snapshot</strong> · <time dateTime={catalog.fecha_corte}>{catalog.fecha_corte}</time></p>}
        </div>
        {officialToken && <OfficialSessionStatusBar onLogout={logout} />}
      </header>
      {role !== 'funcionario' ? <p role="alert">BAQ Reports requiere acceso operativo de funcionario.</p> :
        !officialToken ? <OfficialSessionGate moduleName="BAQ Reports" error={error} onConnect={setOfficialToken} /> :
        loading ? <p role="status">Cargando catálogo de informes desde FastAPI…</p> :
        error ? <div className="space-y-3"><p role="alert">{error}</p>
          <Button type="button" variant="outline" onClick={() => setAttempt((value) => value + 1)}>Recargar catálogo</Button>
        </div> : catalog ? <>
          <p className="rounded-lg border border-border bg-muted px-3 py-2.5 text-sm text-muted-foreground">{catalog.aviso}</p>
          {catalog.informes.length > 0 ? <ReportsWorkspace key={location.key} catalog={catalog} token={officialToken}
            handoff={handoff} onUnauthorized={handleUnauthorized} /> : <p>Esta sesión carece de permisos sobre los datos de los informes.</p>}
        </> : null}
    </div>
  );
}
