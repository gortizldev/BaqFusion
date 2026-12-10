import { useCallback, useEffect, useId, useState, type ComponentType, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { ApiError } from '@/services/apiClient';

export function authorizationMessage(error: unknown) {
  if (error instanceof ApiError && error.status === 401) return 'Credencial inválida. Ingresa una credencial de funcionario.';
  if (error instanceof ApiError && error.status === 403) return 'La API requiere acceso de funcionario autorizado.';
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
      (error: unknown) => { if (!controller.signal.aborted) setResult({ load, attempt, error }); },
    );
    return () => controller.abort();
  }, [load, attempt]);
  return {
    ...(result?.load === load && result.attempt === attempt ? result : {}),
    retry: () => setAttempt((value) => value + 1),
  };
}

// Replace this credential boundary with the shared authenticated session once available.
export function ObservationWorkspace({ title, description, icon: Icon, Workspace }: {
  title: string; description: string; icon: ComponentType<{ className?: string }>;
  Workspace: ComponentType<{ token: string; onUnauthorized: (message: string) => void }>;
}) {
  const [token, setToken] = useState('');
  const [message, setMessage] = useState('');
  const credentialId = useId();
  const close = useCallback((reason = '') => {
    setToken('');
    setMessage(reason);
  }, []);
  return <div className="space-y-5">
    <header className="flex flex-wrap items-start justify-between gap-4 rounded-xl border bg-card p-5">
      <div>
        <p className="text-sm font-medium text-muted-foreground">Datos sintéticos · Consulta operativa</p>
        <h1 className="my-1 flex items-center gap-2 text-2xl font-semibold"><span aria-hidden="true"><Icon className="size-6" /></span>{title}</h1>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      {token && <Button variant="outline" onClick={() => close()}>Cerrar acceso</Button>}
    </header>
    {token ? <Workspace token={token} onUnauthorized={close} /> : <Panel title="Acceso de funcionario">
      {message && <p role="alert">{message}</p>}
      <form className="flex flex-wrap items-end gap-3" onSubmit={(event) => {
        event.preventDefault();
        const field = event.currentTarget.elements.namedItem('credential') as HTMLInputElement;
        if (field.value.trim()) {
          setToken(field.value.trim());
          setMessage('');
          event.currentTarget.reset();
        }
      }}>
        <label htmlFor={credentialId} className="grid gap-1 text-sm">Credencial de desarrollo
          <Input id={credentialId} name="credential" type="password" required autoComplete="off" />
        </label>
        <Button type="submit">Consultar FastAPI</Button>
      </form>
    </Panel>}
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
