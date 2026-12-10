import { useCallback, useEffect, useId, useState, type ComponentType, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useAppContext } from '@/app/providers/AppContext';
import { OfficialSessionGate, OfficialSessionStatusBar } from '@/components/auth/OfficialSessionGate';
import { isAuthRejectionError, isUnauthorizedError } from '@/types/session';
import { ApiError } from '@/services/apiClient';

export function authorizationMessage(error: unknown) {
  if (isUnauthorizedError(error)) return 'Credencial inválida. Ingresa una credencial de funcionario.';
  if (isAuthRejectionError(error)) return 'La API requiere acceso de funcionario autorizado.';
  return '';
}

export function RequestError({ error, retry }: { error: unknown; retry: () => void }) {
  const message = error instanceof ApiError && error.status === 503
    ? 'La API responde, pero el lote operativo no está disponible.'
    : error instanceof Error ? error.message : 'No se pudo completar la consulta.';
  return <div className="space-y-2"><p role="alert">{message}</p><Button variant="outline" onClick={retry}>Reintentar</Button></div>;
}

export function useObservationRequest<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ load: typeof load; attempt: number; data?: T; error?: unknown }>();
  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult({ load, attempt, data }); },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        controller.abort();
        setResult({ load, attempt, error });
      },
    );
    return () => controller.abort();
  }, [load, attempt]);
  return {
    ...(result?.load === load && result.attempt === attempt ? result : {}),
    retry: () => setAttempt((value) => value + 1),
  };
}

export function ObservationWorkspace({ title, description, icon: Icon, Workspace }: {
  title: string; description: string; icon: ComponentType<{ className?: string }>;
  Workspace: ComponentType<{ token: string; onUnauthorized: (message: string) => void }>;
}) {
  const { role, officialToken, setOfficialToken, clearOfficialToken } = useAppContext();
  const [message, setMessage] = useState('');
  const close = useCallback((reason = '') => {
    clearOfficialToken();
    setMessage(reason);
  }, [clearOfficialToken]);
  const active = role === 'funcionario' && !!officialToken;
  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-5">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Datos sintéticos · Consulta operativa</p>
        <h1 className="my-1 flex items-center gap-2 text-2xl font-semibold"><span aria-hidden="true"><Icon className="size-6" /></span>{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {active && <OfficialSessionStatusBar onLogout={() => close()} />}
    </header>
    {role !== 'funcionario' ? <p role="status">El módulo requiere acceso operativo de funcionario.</p> :
      active ? <Workspace token={officialToken} onUnauthorized={close} /> :
      <OfficialSessionGate moduleName={title} error={message} onConnect={(token) => {
        setMessage('');
        setOfficialToken(token);
      }} />}
  </div>;
}

export const controlClass = 'min-h-10 min-w-0 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-2 focus-visible:outline-ring';

export function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return <div className="grid min-w-0 gap-1 text-sm"><label htmlFor={id}>{label}</label>{children(id)}</div>;
}

export function Panel({ title, children }: { title: string; children: ReactNode }) {
  return <Card className="min-w-0">
    <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
    <CardContent className="space-y-3">{children}</CardContent>
  </Card>;
}

export function Metrics({ items }: { items: [string, ReactNode][] }) {
  return <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
    {items.map(([label, value]) => <div key={label} className="rounded-lg border bg-muted/40 p-3">
      <dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 text-lg font-semibold tabular-nums">{value}</dd>
    </div>)}
  </dl>;
}
