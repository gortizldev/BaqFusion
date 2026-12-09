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

      <header className="sticky top-0 z-40 border-b border-border bg-surface-ink/90 backdrop-blur-md">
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
        <section className="relative overflow-hidden px-4 py-8 sm:px-6 sm:py-12">
          <div className="dashboard-hero topographic-field mx-auto grid min-h-[420px] max-w-7xl items-center gap-6 p-6 sm:p-10 lg:grid-cols-[1.1fr_.9fr] lg:p-14">
            <div className="relative z-10 max-w-2xl">
              <div className="eyebrow inline-flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-brand-coral" />BAQ FUSION 3.0 <span className="text-border">/</span> PLATAFORMA TERRITORIAL</div>
              <h1 className="mt-5 text-balance text-3xl font-medium leading-tight tracking-tight text-foreground sm:text-5xl lg:text-[56px]">
                Inteligencia territorial, en una sola lectura.
              </h1>
              <p className="mt-5 max-w-xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                Explora capas territoriales, calidad de datos y contexto multiamenaza desde un espacio de trabajo común. Los registros de esta demostración son sintéticos.
              </p>
              <div className="mt-7 flex flex-col gap-2 sm:flex-row">
                <Button asChild size="lg" variant="primary" className="rounded-md">
                  <Link to="/panorama"><Compass className="h-4 w-4" aria-hidden="true" />Abrir centro de análisis<ArrowRight className="h-4 w-4" aria-hidden="true" /></Link>
                </Button>
                <Button asChild size="lg" variant="outline" className="rounded-md"><Link to="/consulta-publica"><Users className="h-4 w-4" aria-hidden="true" />Vista pública</Link></Button>
              </div>
              <p className="mt-5 font-mono text-[10px] text-muted-foreground">DATA-002 · UI DEMO · API-001 NO CONECTADA</p>
            </div>
            <div className="relative z-10 hidden min-h-[280px] items-center justify-center lg:flex" aria-hidden="true">
              <svg viewBox="0 0 460 340" className="w-full max-w-[460px]">
                <defs><radialGradient id="territory-glow"><stop stopColor="#ff6363" stopOpacity=".22"/><stop offset="1" stopColor="#ff6363" stopOpacity="0"/></radialGradient></defs>
                <circle cx="256" cy="170" r="150" fill="url(#territory-glow)" />
                <g fill="none" stroke="rgb(255 255 255 / .12)"><ellipse cx="256" cy="170" rx="184" ry="82" transform="rotate(-27 256 170)"/><ellipse cx="256" cy="170" rx="155" ry="68" transform="rotate(-27 256 170)"/><ellipse cx="256" cy="170" rx="122" ry="53" transform="rotate(-27 256 170)"/></g>
                <path d="M69 230 113 189l48 11 33-57 57 12 43-48 48 16 36-37 55 9-16 48 24 36-40 47-55-12-41 46-62-18-46 35-67-30-52 18z" fill="rgb(255 99 99 / .08)" stroke="rgb(255 99 99 / .56)" strokeWidth="1.5"/>
                <path d="M63 106c54 18 72 8 111 42s66 2 100 37 61 20 106 59 58 19 48 44" fill="none" stroke="rgb(99 161 255 / .52)" strokeWidth="2" strokeDasharray="4 8"/>
                <g fill="#ff7777" stroke="#111214" strokeWidth="5">{[[113,189],[194,143],[251,155],[294,107],[342,123],[381,86],[326,218],[264,200],[175,230]].map(([x,y],i)=><circle key={i} cx={x} cy={y} r={i%3===0?5:3}/>)}</g>
                <text x="326" y="290" fill="rgb(255 255 255 / .45)" fontFamily="monospace" fontSize="9">VIEW / TERRITORIAL SIGNAL</text>
              </svg>
            </div>
          </div>
        </section>

        {/* Tres amenazas */}
        <section
          aria-labelledby="threats-heading"
          className="mx-auto max-w-7xl px-4 py-12 sm:px-6"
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
          className="border-y border-border bg-surface-ink/60"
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
