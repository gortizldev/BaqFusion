import { useState, type FormEvent } from 'react';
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
import { Link } from 'react-router-dom';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

export function AuthPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [serverNotice, setServerNotice] = useState<string | null>(null);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setServerNotice(null);

    const trimmedEmail = email.trim();
    const nextEmailError = !trimmedEmail
      ? 'Ingresa un correo electrónico institucional.'
      : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)
        ? 'El formato del correo electrónico no es válido.'
        : null;

    const nextPasswordError = !password
      ? 'Ingresa tu contraseña para continuar.'
      : password.length < 6
        ? 'La contraseña debe tener al menos 6 caracteres.'
        : null;

    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    window.setTimeout(() => {
      setIsSubmitting(false);
      setServerNotice(
        'El acceso operativo aún no está conectado al backend (API-001 pendiente). No se enviaron ni almacenaron credenciales ni se inició una sesión real.',
      );
    }, 220);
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
            <strong className="text-foreground">API-001</strong>). La ciudadanía puede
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
            <Badge variant="pending">Backend API-001 pendiente</Badge>
            <h1 className="text-2xl font-bold tracking-tight text-foreground">
              Acceso para funcionarios
            </h1>
            <p className="text-sm text-muted-foreground">
              Pantalla preparada para la autenticación institucional. La vista previa
              de roles en el panel no equivale a una autorización real.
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
              <strong>Sin conexión activa:</strong> este formulario valida accesibilidad
              y preparación visual; no almacena contraseñas en el navegador ni valida
              sesiones hasta integrar <span className="font-semibold">API-001</span>.
            </p>
          </div>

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
                  placeholder="nombre@entidad.gov.co"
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
                  autoComplete="current-password"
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
                'Iniciar sesión institucional'
              )}
            </Button>
          </form>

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
          BAQ Fusion 3.0 · Seguridad y autorización definitiva en backend (API-001).
        </p>
      </main>
    </div>
  );
}
