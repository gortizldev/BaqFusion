import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ChevronLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { NAV_MODULES } from '@/app/navigation';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AuthPage() {
  const { authStatus, session, login, registerCitizen } = useAppContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [mode, setMode] = useState<'login' | 'register'>(location.state?.mode === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverNotice, setServerNotice] = useState<string | null>(null);

  useEffect(() => {
    if (authStatus !== 'authenticated' || !session) return;
    const from = (location.state as { from?: { pathname?: string; search?: string } } | null)?.from;
    const requested = from?.pathname;
    const requestedModule = requested ? NAV_MODULES.find((module) =>
      requested === module.path || (module.path === '/inmuebles' && requested.startsWith('/inmuebles/'))) : undefined;
    const isPublicPath = requested === '/' || requested === '/consulta-publica';
    const citizenAlerts = requested === '/ciudadano/alertas' && session.user.portal === 'citizen';
    const canOpenRequested = isPublicPath || citizenAlerts || Boolean(requestedModule?.requiredPermission
      && session.permissions.includes(requestedModule.requiredPermission));
    const defaultPath = session.user.portal === 'citizen' ? '/ciudadano' :
      NAV_MODULES.find((module) => module.requiredPermission
        && module.allowedRoles.includes('funcionario')
        && session.permissions.includes(module.requiredPermission))?.path ?? '/acceso-denegado';
    const destination = canOpenRequested && requested
      ? `${requested}${from?.search ?? ''}`
      : defaultPath;
    navigate(destination, { replace: true });
  }, [authStatus, session, location.state, navigate]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerNotice(null);

    const trimmedEmail = email.trim();
    const nextEmailError = !trimmedEmail
      ? 'Ingresa tu correo electrónico.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
        ? 'El formato del correo electrónico no es válido.'
        : null;

    const nextPasswordError = !password
      ? 'Ingresa tu contraseña para continuar.'
      : mode === 'register' && password.length < 12
        ? 'La contraseña debe tener al menos 12 caracteres.'
        : null;

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (mode === 'register') await registerCitizen(trimmedEmail, password);
      else await login(trimmedEmail, password);
      setPassword('');
      setIsSubmitting(false);
    } catch (error) {
      setIsSubmitting(false);
      setServerNotice(error instanceof Error ? error.message : 'No fue posible iniciar sesión.');
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-2">
      {/* Panel institucional izquierdo adaptado de @efferd/auth-5 */}
      <aside
        aria-label="Información institucional de acceso"
        className="relative hidden flex-col justify-between border-r border-border bg-secondary/50 p-10 lg:flex"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(65%_55%_at_15%_15%,rgba(15,76,92,0.12),transparent)] dark:bg-[radial-gradient(65%_55%_at_15%_15%,rgba(42,163,188,0.16),transparent)]"
        />

        <div className="relative z-10 flex items-center gap-3">
          <BaqFusionMark className="h-9 w-9" />
          <div>
            <p className="text-sm font-bold tracking-tight text-foreground">
              BAQ Fusion 3.0
            </p>
            <p className="text-xs text-muted-foreground">
              Prevención territorial multiamenaza
            </p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-4">
          <Badge variant="petrol">Privacidad desde el diseño</Badge>
          <h2 className="text-2xl font-bold tracking-tight text-foreground">
            Acceso diferenciado para proteger datos sensibles del territorio
          </h2>
          <p className="text-sm leading-relaxed text-muted-foreground">
            Los módulos operativos por inmueble y las visitas de campo estarán
            protegidos mediante autenticación en el servidor (FastAPI en{' '}
            <strong className="text-foreground">FastAPI</strong>). La ciudadanía puede
            consultar información agregada por zona sin iniciar sesión.
          </p>
        </div>

        <div className="relative z-10 flex items-center gap-4 text-xs text-muted-foreground">
          <Link to="/" className="hover:text-foreground hover:underline">
            Página principal
          </Link>
          <span aria-hidden="true">·</span>
          <Link to="/consulta-publica" className="hover:text-foreground hover:underline">
            Consulta pública agregada
          </Link>
        </div>
      </aside>

      {/* Panel de formulario derecho */}
      <main className="relative flex min-h-screen flex-col justify-between px-4 py-6 sm:px-8">
        <div className="flex items-center justify-between gap-3">
          <Button asChild variant="ghost" size="sm">
            <Link to="/">
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              Volver al inicio
            </Link>
          </Button>
          <ThemeToggle compact />
        </div>

        <div className="mx-auto my-8 w-full max-w-sm space-y-6">
          <div className="flex items-center gap-2.5 lg:hidden">
            <BaqFusionMark className="h-8 w-8" />
            <span className="text-sm font-bold text-foreground">BAQ Fusion 3.0</span>
          </div>

          <div className="space-y-1.5">
            <Badge variant="petrol">Sesión protegida por servidor</Badge>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              {mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta ciudadana'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {mode === 'login'
                ? 'Ingresa con tu cuenta. El servidor determina tu identidad y permisos.'
                : 'El registro público crea únicamente una cuenta ciudadana.'}
            </p>
          </div>

          <div
            role="note"
            className="flex items-start gap-2.5 rounded-lg border border-petrol-200 bg-accent/60 p-3 text-xs leading-relaxed text-accent-foreground dark:border-petrol-800"
          >
            <ShieldAlert
              className="mt-0.5 h-4 w-4 shrink-0 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            <p>
              <strong>Tu cuenta está protegida:</strong> la contraseña se envía al servidor
              por la solicitud de autenticación y nunca se guarda en el almacenamiento web.
            </p>
          </div>

          {authStatus === 'expired' && <p role="alert" className="rounded-lg border border-risk-moderate-border bg-risk-moderate-bg p-3 text-sm text-risk-moderate-fg">Tu sesión expiró o fue revocada. Inicia sesión nuevamente.</p>}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="auth-email">Correo electrónico</Label>
              <div className="relative">
                <Mail
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="auth-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nombre@correo.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(null);
                  }}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? 'auth-email-error' : undefined}
                  className="pl-9"
                />
              </div>
              {emailError ? (
                <p
                  id="auth-email-error"
                  role="alert"
                  className="flex items-center gap-1 text-xs text-risk-critical-fg"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {emailError}
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="auth-password">Contraseña</Label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  placeholder="Ingresa tu contraseña"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(null);
                  }}
                  aria-invalid={Boolean(passwordError)}
                  aria-describedby={passwordError ? 'auth-password-error' : undefined}
                  className="pr-10 pl-9"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={
                    showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                  }
                  aria-pressed={showPassword}
                  className="absolute top-1/2 right-1.5 inline-flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground hover:bg-secondary hover:text-foreground"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {passwordError ? (
                <p
                  id="auth-password-error"
                  role="alert"
                  className="flex items-center gap-1 text-xs text-risk-critical-fg"
                >
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {passwordError}
                </p>
              ) : null}
            </div>

            {serverNotice ? (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-lg border border-risk-moderate-border bg-risk-moderate-bg p-3 text-xs leading-relaxed text-risk-moderate-fg"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <p>{serverNotice}</p>
              </div>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              className="w-full"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Verificando conexión...
                </>
              ) : (
                  mode === 'login' ? 'Iniciar sesión' : 'Crear cuenta ciudadana'
              )}
            </Button>
          </form>

          <button type="button" className="w-full text-sm text-primary underline underline-offset-4"
            onClick={() => { setMode((current) => current === 'login' ? 'register' : 'login'); setServerNotice(null); }}>
            {mode === 'login' ? '¿Eres ciudadano? Crear cuenta' : 'Ya tienes cuenta. Iniciar sesión'}
          </button>

          <div className="space-y-2 border-t border-border pt-4 text-center text-xs text-muted-foreground">
            <p>¿Buscas información territorial abierta para la ciudadanía?</p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
              <Button asChild variant="outline" size="sm">
                <Link to="/consulta-publica">
                  <Users className="h-3.5 w-3.5" aria-hidden="true" />
                  Ir a consulta pública
                </Link>
              </Button>
              <Button asChild variant="ghost" size="sm">
                <Link to="/panorama">Explorar panorama (demo)</Link>
              </Button>
            </div>
          </div>
        </div>

        <p className="text-center text-xs text-muted-foreground">
        BAQ Fusion 3.0 · La sesión y autorización se verifican en FastAPI.
        </p>
      </main>
    </div>
  );
}
