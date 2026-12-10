import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { FlaskConical } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ApiError } from '@/services/apiClient';
import {
  authorizationMessage,
  ObservationWorkspace,
  RequestError,
  useObservationRequest,
} from '@/features/territorial-observations/workspace';
import { EvidenceTab } from './components/EvidenceTab';
import { ExplainabilityTab } from './components/ExplainabilityTab';
import { ModelsTab } from './components/ModelsTab';
import { SummaryTab } from './components/SummaryTab';
import { ValidationTab } from './components/ValidationTab';
import { loadLab } from './service';
import type { MlLab } from './types';
import './mlLab.css';

const TABS = [
  { id: 'resumen', label: 'Resumen experimental' },
  { id: 'modelos', label: 'Comparación de modelos' },
  { id: 'validacion', label: 'Validación y generalización' },
  { id: 'explicabilidad', label: 'Explicabilidad' },
  { id: 'evidencia', label: 'Evidencia y reproducibilidad' },
] as const;

type TabId = (typeof TABS)[number]['id'];

function Lab({ data, token, onUnauthorized }: {
  data: MlLab;
  token: string;
  onUnauthorized: (message: string) => void;
}) {
  const [tab, setTab] = useState<TabId>('resumen');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const active = TABS.find((item) => item.id === tab) ?? TABS[0];
  function move(event: KeyboardEvent<HTMLDivElement>) {
    const index = TABS.findIndex((item) => item.id === tab);
    let next = index;
    if (event.key === 'ArrowRight') next = (index + 1) % TABS.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + TABS.length) % TABS.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = TABS.length - 1;
    else return;
    event.preventDefault();
    setTab(TABS[next].id);
    tabRefs.current[next]?.focus();
  }
  return (
    <div className="ml-lab">
      <div className="ml-lab-intro">
        <p>
          Resultados del experimento <strong>{data.contrato}</strong> sobre datos sintéticos. El uso
          operativo está deshabilitado y ningún modelo fue seleccionado en validación.
        </p>
        <p>
          Este módulo no simula escenarios ni calcula riesgo territorial: presenta evidencia
          experimental de viviendas afectadas con métricas verificables.
        </p>
      </div>

      <div className="ml-lab-tabs" role="tablist" aria-label="Secciones del laboratorio" onKeyDown={move}>
        {TABS.map((item) => (
          <button
            key={item.id}
            ref={(element) => { tabRefs.current[TABS.findIndex((entry) => entry.id === item.id)] = element; }}
            type="button"
            role="tab"
            id={`ml-lab-tab-${item.id}`}
            aria-selected={tab === item.id}
            aria-controls={`ml-lab-panel-${item.id}`}
            tabIndex={tab === item.id ? 0 : -1}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section
        role="tabpanel"
        id={`ml-lab-panel-${active.id}`}
        aria-labelledby={`ml-lab-tab-${active.id}`}
        tabIndex={0}
        className="ml-lab-panel"
      >
        {active.id === 'resumen' && (
          <SummaryTab
            data={data}
            plots={data.graficas}
            token={token}
            onUnauthorized={onUnauthorized}
          />
        )}
        {active.id === 'modelos' && (
          <ModelsTab
            data={data}
            plots={data.graficas}
            token={token}
            onUnauthorized={onUnauthorized}
          />
        )}
        {active.id === 'validacion' && (
          <ValidationTab
            data={data}
            plots={data.graficas}
            token={token}
            onUnauthorized={onUnauthorized}
          />
        )}
        {active.id === 'explicabilidad' && (
          <ExplainabilityTab
            data={data}
            plots={data.graficas}
            token={token}
            onUnauthorized={onUnauthorized}
          />
        )}
        {active.id === 'evidencia' && <EvidenceTab data={data} />}
      </section>
    </div>
  );
}

function LabError({ error, retry }: { error: unknown; retry: () => void }) {
  if (error instanceof ApiError && error.status === 503) {
    return (
      <div className="space-y-2">
        <p role="alert">
          El informe experimental ML-001 no está disponible o no es válido en este entorno.
        </p>
        <Button variant="outline" onClick={retry}>Reintentar</Button>
      </div>
    );
  }
  return <RequestError error={error} retry={retry} />;
}

function LabAccess({ token, onUnauthorized }: {
  token: string;
  onUnauthorized: (message: string) => void;
}) {
  const load = useCallback((signal: AbortSignal) => loadLab(token, signal), [token]);
  const { data, error, retry } = useObservationRequest(load);
  const unauthorized = authorizationMessage(error);
  useEffect(() => {
    if (unauthorized) onUnauthorized(unauthorized);
  }, [unauthorized, onUnauthorized]);
  if (error) return unauthorized ? null : <LabError error={error} retry={retry} />;
  if (!data) return <p role="status">Cargando el informe experimental desde FastAPI…</p>;
  return <Lab data={data} token={token} onUnauthorized={onUnauthorized} />;
}

export function MlLabPage() {
  return (
    <ObservationWorkspace
      title="BAQ Intelligence Lab"
      description="Exploración de solo lectura del experimento ML-001: baseline, modelos candidatos, validación temporal, explicabilidad y evidencia reproducible."
      icon={FlaskConical}
      Workspace={LabAccess}
    />
  );
}
