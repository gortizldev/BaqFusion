import { useRef, type FormEvent } from 'react';
import { LockKeyhole, LogOut, ShieldCheck } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';

interface OfficialSessionGateProps {
  moduleName: string;
  description?: string;
  loading?: boolean;
  error?: string;
  onConnect: (token: string) => void;
}

/**
 * Formulario compartido en memoria para introducir la credencial Bearer de desarrollo
 * de FastAPI sin almacenarla en localStorage, sessionStorage ni URLs.
 */
export function OfficialSessionGate({
  moduleName,
  description = 'Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN). Se comparte en memoria con BAQ Planner, BAQ Twin, BAQ Optimizer, BAQ Monitor y BAQ TimeLens.',
  loading = false,
  error = '',
  onConnect,
}: OfficialSessionGateProps) {
  const credentialRef = useRef<HTMLInputElement>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const entered = credentialRef.current?.value.trim() ?? '';
    if (!entered) return;
    if (credentialRef.current) {
      credentialRef.current.value = '';
    }
    onConnect(entered);
  }

  return (
    <Card className="max-w-xl border-petrol-200 dark:border-petrol-800">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <LockKeyhole className="h-4 w-4 text-primary" aria-hidden="true" />
            Acceso operativo · {moduleName}
          </CardTitle>
          <Badge variant="petrol">Sesión en memoria</Badge>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <form onSubmit={handleSubmit} className="grid gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="shared-official-token"
              className="block text-sm font-medium text-foreground"
            >
              Credencial de funcionario
            </label>
            <Input
              id="shared-official-token"
              ref={credentialRef}
              type="password"
              required
              autoComplete="off"
              placeholder="Pega el token Bearer configurado en FastAPI"
              disabled={loading}
              className="min-h-11"
            />
          </div>

          <Button
            type="submit"
            variant="primary"
            disabled={loading}
            className="min-h-11 w-fit"
          >
            {loading ? 'Verificando acceso con FastAPI…' : 'Conectar con FastAPI'}
          </Button>
        </form>

        {loading ? (
          <p role="status" className="text-xs text-muted-foreground">
            Validando credencial y cargando snapshot territorial desde FastAPI…
          </p>
        ) : null}

        {error ? (
          <div
            role="alert"
            className="rounded-lg border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-sm text-foreground"
          >
            {error}
          </div>
        ) : null}

        <p className="flex items-start gap-2 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span>
            La credencial permanece únicamente en memoria durante esta sesión de navegador,
            no se persiste en almacenamiento local ni se expone en URLs. La autorización
            efectiva es validada por FastAPI en cada solicitud.
          </span>
        </p>
      </CardContent>
    </Card>
  );
}

interface OfficialSessionStatusBarProps {
  onLogout: () => void;
}

export function OfficialSessionStatusBar({ onLogout }: OfficialSessionStatusBarProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="info" className="gap-1">
        <ShieldCheck className="h-3 w-3" aria-hidden="true" />
        Sesión operativa compartida activa
      </Badge>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onLogout}
        className="h-8 gap-1.5 px-2.5 text-xs"
      >
        <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
        Cerrar sesión operativa
      </Button>
    </div>
  );
}
