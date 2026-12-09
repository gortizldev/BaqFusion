import {
  ArrowRight,
  Compass,
  DatabaseZap,
  Flame,
  Layers,
  LogIn,
  Mountain,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Users,
  Wallet,
  Waves,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BaqFusionMark } from '@/assets/BaqFusionMark';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { ThemeToggle } from '@/components/ui/ThemeToggle';

const THREATS = [
  {
    title: 'Inundaciones',
    description:
      'Zonas cercanas a cauces, drenajes insuficientes y eventos asociados a lluvias intensas.',
    icon: Waves,
  },
  {
    title: 'Deslizamientos',
    description:
      'Laderas con pendiente pronunciada, saturación del terreno y ocupación en zonas de retiro.',
    icon: Mountain,
  },
  {
    title: 'Incendios de cobertura vegetal',
    description:
      'Bordes urbano-rurales con vegetación seca y condiciones que facilitan la propagación.',
    icon: Flame,
  },
];

const CYCLE_STEPS = [
  {
    step: '01 · Datos',
    title: 'Auditoría e integración',
    detail:
      'Consolida registros físicos, hogares, zonas, lluvias e historial señalando faltantes.',
  },
  {
    step: '02 · Análisis',
    title: 'Riesgo explicable',
    detail:
      'Combina amenaza, vulnerabilidad y exposición con criterios transparentes (0–100).',
  },
  {
    step: '03 · Prevención',
    title: 'Planes y escenarios',
    detail:
      'Propone medidas de mitigación, reubicación, vigilancia y comunicación por zona.',
  },
  {
    step: '04 · Impacto',
    title: 'Priorización justa',
    detail:
      'Orienta recursos hacia la población con mayor exposición y vulnerabilidad social.',
  },
];

const CAPABILITIES = [
  {
    title: 'Evaluación multiamenaza',
    description:
      'Arquitectura preparada para inundaciones, deslizamientos e incendios vegetales sin acoplarse a un único modelo.',
    status: 'UI lista · Motor RISK-001 pendiente',
    available: false,
    icon: Layers,
  },
  {
    title: 'Inteligencia explicable',
    description:
      'Cada evaluación busca mostrar por qué existe el riesgo y qué datos faltan antes de decidir.',
    status: 'Diseño activo · Datos en RISK-001',
    available: false,
    icon: Sparkles,
  },
  {
    title: 'Calidad de información (BAQ Data Confidence)',
    description:
      'Visibiliza 37 inmuebles incompletos, 39 construcciones sin inspección y 153 sin coincidencia espacial.',
    status: 'Disponible · Base DATA-002',
    available: true,
    icon: DatabaseZap,
  },
  {
    title: 'Simulación de intervenciones',
    description:
      'Comparará escenarios hipotéticos antes y después por inmueble evitando duplicar beneficiarios.',
    status: 'Próxima fase · SIM-001 / UI-003',
    available: false,
    icon: SlidersHorizontal,
  },
  {
    title: 'Optimización de recursos',
    description:
      'Evaluará carteras factibles respetando tope presupuestario y compatibilidad entre medidas.',
    status: 'Próxima fase · OPT-001 / UI-004',
    available: false,
    icon: Wallet,
  },
];

export function LandingPage() {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <a
        href="#landing-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-foreground focus:shadow-lg"
      >
        Saltar al contenido principal
      </a>

      {/* Header público adaptado de @efferd/hero-1 */}
      <header className="sticky top-0 z-40 border-b border-border bg-background/95 backdrop-blur-xs">
        <nav
          aria-label="Navegación pública"
          className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6"
        >
          <Link to="/" className="flex items-center gap-2.5 rounded-lg p-1">
            <BaqFusionMark className="h-8 w-8 shrink-0" />
            <div>
              <span className="text-sm font-bold tracking-tight text-foreground">
                BAQ Fusion 3.0
              </span>
              <span className="hidden text-xs text-muted-foreground sm:block">
                Prevención territorial inteligente
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
              <Link to="/panorama">Panorama territorial</Link>
            </Button>
            <Button asChild variant="ghost" size="sm" className="hidden md:inline-flex">
              <Link to="/consulta-publica">Consulta pública</Link>
            </Button>
            <ThemeToggle compact />
            <Button asChild variant="outline" size="sm">
              <Link to="/acceso">
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Acceso</span>
              </Link>
            </Button>
          </div>
        </nav>
      </header>

      <main id="landing-main" tabIndex={-1}>
        {/* Hero adaptado de @efferd/hero-1 */}
        <section className="relative overflow-hidden border-b border-border">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_65%_at_50%_0%,rgba(20,125,146,0.14),transparent)] dark:bg-[radial-gradient(55%_65%_at_50%_0%,rgba(42,163,188,0.18),transparent)]"
          />

          <div className="mx-auto flex max-w-5xl flex-col items-center px-4 py-16 text-center sm:px-6 md:py-24">
            <div className="mb-6 inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs shadow-xs">
              <span className="font-semibold text-primary dark:text-petrol-300">
                Prototipo Territorio Previene
              </span>
              <span className="h-3.5 w-px bg-border" aria-hidden="true" />
              <span className="text-muted-foreground">
                Base auditada DATA-002 · Muestra sintética
              </span>
            </div>

            <h1 className="max-w-4xl text-balance text-3xl font-bold tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Inteligencia territorial para prevenir, proteger y transformar.
            </h1>

            <p className="mt-5 max-w-2xl text-pretty text-base leading-relaxed text-muted-foreground sm:text-lg">
              Una plataforma que integra datos, inteligencia artificial y análisis
              territorial para comprender el riesgo, priorizar intervenciones y
              proteger comunidades.
            </p>

            <div className="mt-8 flex flex-col items-stretch justify-center gap-3 sm:flex-row sm:items-center">
              <Button asChild size="lg" variant="primary" className="rounded-full">
                <Link to="/panorama">
                  <Compass className="h-4 w-4" aria-hidden="true" />
                  Explorar panorama territorial
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </Button>

              <Button asChild size="lg" variant="outline" className="rounded-full">
                <Link to="/consulta-publica">
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Consultar información pública
                </Link>
              </Button>
            </div>
          </div>
        </section>

        {/* Tres amenazas */}
        <section
          aria-labelledby="threats-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <Badge variant="petrol">Enfoque multiamenaza</Badge>
            <h2
              id="threats-heading"
              className="text-2xl font-bold tracking-tight text-foreground"
            >
              Tres amenazas evaluadas con criterios comprensibles
            </h2>
            <p className="text-sm text-muted-foreground">
              Diseñado para que funcionarios, equipos en campo y ciudadanía entiendan qué
              ocurre en el territorio sin necesitar conocimientos técnicos de GIS o
              Machine Learning.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            {THREATS.map((threat) => {
              const Icon = threat.icon;
              return (
                <Card key={threat.title} className="h-full">
                  <CardContent className="space-y-3 py-5">
                    <div className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-primary dark:text-petrol-300">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="text-base font-semibold text-foreground">
                      {threat.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {threat.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Ciclo de prevención */}
        <section
          aria-labelledby="cycle-heading"
          className="border-y border-border bg-secondary/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
            <div className="mb-8 max-w-2xl space-y-2">
              <Badge variant="outline">Ciclo de decisión</Badge>
              <h2
                id="cycle-heading"
                className="text-2xl font-bold tracking-tight text-foreground"
              >
                Datos → Análisis → Prevención → Impacto
              </h2>
              <p className="text-sm text-muted-foreground">
                Cada etapa conecta la calidad real de la información con decisiones
                preventivas verificables.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {CYCLE_STEPS.map((item) => (
                <Card key={item.step} className="h-full">
                  <CardContent className="space-y-2 py-5">
                    <p className="text-xs font-semibold uppercase tracking-wider text-primary dark:text-petrol-300">
                      {item.step}
                    </p>
                    <h3 className="text-base font-semibold text-foreground">
                      {item.title}
                    </h3>
                    <p className="text-xs leading-relaxed text-muted-foreground">
                      {item.detail}
                    </p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* Capacidades diferenciales: implementadas vs futuras */}
        <section
          aria-labelledby="capabilities-heading"
          className="mx-auto max-w-6xl px-4 py-14 sm:px-6"
        >
          <div className="mb-8 max-w-2xl space-y-2">
            <Badge variant="petrol">Transparencia funcional</Badge>
            <h2
              id="capabilities-heading"
              className="text-2xl font-bold tracking-tight text-foreground"
            >
              Capacidades disponibles y hoja de ruta
            </h2>
            <p className="text-sm text-muted-foreground">
              Diferenciamos explícitamente las capacidades ya visibles en esta etapa de
              las funcionalidades en desarrollo con Intelligence y Backend.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CAPABILITIES.map((cap) => {
              const Icon = cap.icon;
              return (
                <Card key={cap.title} className="h-full">
                  <CardContent className="flex h-full flex-col justify-between gap-4 py-5">
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-accent text-primary dark:text-petrol-300">
                          <Icon className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <Badge variant={cap.available ? 'petrol' : 'pending'}>
                          {cap.status}
                        </Badge>
                      </div>
                      <h3 className="text-base font-semibold text-foreground">
                        {cap.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted-foreground">
                        {cap.description}
                      </p>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-card px-4 py-6 text-xs text-muted-foreground sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck
              className="h-4 w-4 text-primary dark:text-petrol-300"
              aria-hidden="true"
            />
            <span>
              <strong className="text-foreground">BAQ Fusion 3.0</strong> · Prototipo
              académico sobre muestra sintética (no representa amenazas oficiales).
            </span>
          </div>
          <div className="flex flex-wrap gap-4">
            <Link to="/panorama" className="hover:text-foreground hover:underline">
              Panorama territorial
            </Link>
            <Link
              to="/consulta-publica"
              className="hover:text-foreground hover:underline"
            >
              Consulta pública
            </Link>
            <Link to="/acceso" className="hover:text-foreground hover:underline">
              Acceso funcionarios
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
