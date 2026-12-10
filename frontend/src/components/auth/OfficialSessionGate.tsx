import { Link } from 'react-router-dom';
import { LogOut, ShieldCheck } from 'lucide-react';
import { useAppContext } from '@/app/providers/AppContext';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface OfficialSessionGateProps {
  moduleName: string;
  description?: string;
  loading?: boolean;
  error?: string;
  /** Accepted for compatibility with older page components; credentials are never requested here. */
  onConnect?: (ignored: string) => void;
}

export function OfficialSessionGate({ moduleName, description, loading = false, error = '' }: OfficialSessionGateProps) {
  return (
    <Card className="max-w-xl border-petrol-200 dark:border-petrol-800">
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
            Acceso protegido · {moduleName}
          </CardTitle>
          <Badge variant="petrol">Sesión del servidor</Badge>
        </div>
        <CardDescription>{description ?? 'Este módulo requiere una sesión activa con los permisos correspondientes.'}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {loading && <p role="status" className="text-sm text-muted-foreground">Verificando la sesión…</p>}
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button asChild className="min-h-11">
          <Link to="/acceso">Iniciar sesión</Link>
        </Button>
        <p className="text-xs text-muted-foreground">
          FastAPI comprueba los permisos en cada solicitud. La aplicación no recibe ni almacena credenciales de sesión.
        </p>
      </CardContent>
    </Card>
  );
}

interface OfficialSessionStatusBarProps {
  onLogout?: () => void;
}

export function OfficialSessionStatusBar({ onLogout }: OfficialSessionStatusBarProps) {
  const { session, logout } = useAppContext();
  async function handleLogout() {
    try { await logout(); } catch { /* Local state is cleared even if the server cannot be reached. */ } finally { onLogout?.(); }
  }
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge variant="info" className="gap-1">
        <ShieldCheck className="size-3" aria-hidden="true" />
        Sesión activa{session?.user.email ? ` · ${session.user.email}` : ''}
      </Badge>
      <Button type="button" variant="outline" size="sm" onClick={() => void handleLogout()}
        className="h-8 gap-1.5 px-2.5 text-xs">
        <LogOut className="size-3.5" aria-hidden="true" /> Cerrar sesión
      </Button>
    </div>
  );
}
