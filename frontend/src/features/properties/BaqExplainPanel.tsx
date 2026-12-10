import {
  AlertCircle,
  CheckCircle2,
  CircleDashed,
  Info,
  Layers,
  Sparkles,
} from 'lucide-react';
import { RiskLevelBadge } from '@/components/indicators/RiskLevelBadge';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import type {
  AmenazaCodigo,
  EvaluacionRiesgoDTO,
  FactorExplicativoDTO,
} from '@/types/contracts';
import {
  AMENAZA_CONTRACT_META,
  DISPLAY_RISK_META,
  PRIORIDAD_META,
  resolveDisplayRiskState,
} from '@/utils/contractMeta';
import { cn } from '@/utils/cn';

interface BaqExplainPanelProps {
  evaluaciones: EvaluacionRiesgoDTO[];
  selectedAmenaza: AmenazaCodigo;
  onSelectAmenaza: (amenaza: AmenazaCodigo) => void;
}

const FACTOR_LABELS: Record<string, string> = {
  nivel_amenaza: 'Nivel de amenaza en zona / cruce',
  distancia_cauce_m: 'Distancia declarada al cauce',
  distancia_vegetacion_m: 'Distancia a cobertura vegetal',
  pendiente_terreno_pct: 'Pendiente del terreno',
  estado_estructural: 'Estado estructural de la edificación',
  material_predominante: 'Material predominante',
  tiene_alcantarillado: 'Disponibilidad de alcantarillado pluvial',
  tiene_muro_contencion: 'Presencia de muro de contención',
  composicion_hogares: 'Composición social agregada del hogar',
  uso: 'Tipo de ocupación / uso del inmueble',
  uso_y_personas: 'Uso residencial y personas registradas',
  uso_mixto_area: 'Uso mixto (personas y área construida)',
  area_construida_m2: 'Área construida (uso comercial / mixto)',
};

const COMPONENT_LABELS: Record<FactorExplicativoDTO['componente'], string> = {
  amenaza: 'Amenaza (A)',
  vulnerabilidad_fisica: 'Vulnerabilidad física (Vf)',
  vulnerabilidad_social: 'Vulnerabilidad social (Vs)',
  exposicion: 'Exposición (E)',
};

function buildDeterministicExplanation(ev: EvaluacionRiesgoDTO): string {
  const amenazaLabel = AMENAZA_CONTRACT_META[ev.tipo_amenaza].label.toLowerCase();
  const c = ev.componentes;
  const availableFactors = ev.factores.filter((f) => f.estado === 'disponible');
  const strongestFactor = [...availableFactors]
    .filter((f) => f.valor_normalizado !== null)
    .sort((a, b) => (b.valor_normalizado ?? 0) - (a.valor_normalizado ?? 0))[0];

  const parts: string[] = [
    `Para ${amenazaLabel}, el motor RISK-001 (v${ev.version_modelo}) obtuvo un índice de ${ev.puntaje?.toFixed(2)}/100 combinando multiplicativamente amenaza (${c.amenaza?.toFixed(2) ?? 'N/D'}), vulnerabilidad (${c.vulnerabilidad?.toFixed(2) ?? 'N/D'}) y exposición (${c.exposicion?.toFixed(2) ?? 'N/D'}).`,
  ];

  if (strongestFactor) {
    const label = FACTOR_LABELS[strongestFactor.codigo] ?? strongestFactor.codigo;
    parts.push(
      `Dentro de la evidencia observada, "${label}" presenta la mayor intensidad normalizada (${strongestFactor.valor_normalizado?.toFixed(2)} en escala 0–1).`,
    );
  }

  return parts.join(' ');
}

function ComponentBarRow({
  label,
  value,
  note,
}: {
  label: string;
  value: number | null;
  note: string;
}) {
  const pct = value !== null ? Math.max(0, Math.min(100, value * 100)) : 0;
  return (
    <div className="space-y-1 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="tabular-nums font-bold text-foreground">
          {value !== null ? value.toFixed(3) : 'Sin dato'}
        </span>
      </div>
      <div
        className="h-2.5 w-full overflow-hidden rounded-full bg-secondary"
        role="img"
        aria-label={`${label}: ${value !== null ? `${value.toFixed(3)} de 1.000` : 'sin dato'}`}
      >
        {value !== null ? (
          <div
            style={{ width: `${Math.max(pct, 2)}%` }}
            className="h-full rounded-full bg-primary transition-[width] duration-300 motion-reduce:transition-none"
          />
        ) : null}
      </div>
      <p className="text-[11px] text-muted-foreground">{note}</p>
    </div>
  );
}

export function BaqExplainPanel({
  evaluaciones,
  selectedAmenaza,
  onSelectAmenaza,
}: BaqExplainPanelProps) {
  const evaluacion =
    evaluaciones.find((e) => e.tipo_amenaza === selectedAmenaza) ?? evaluaciones[0];

  if (!evaluacion) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          No hay evaluaciones registradas para este inmueble.
        </CardContent>
      </Card>
    );
  }

  const displayState = resolveDisplayRiskState(
    evaluacion.estado_evaluacion,
    evaluacion.nivel,
  );
  const displayMeta = DISPLAY_RISK_META[displayState];
  const AmenazaMeta = AMENAZA_CONTRACT_META[evaluacion.tipo_amenaza];
  const AmenazaIcon = AmenazaMeta.icon;
  const inspMeta = evaluacion.calidad.prioridad_inspeccion
    ? PRIORIDAD_META[evaluacion.calidad.prioridad_inspeccion]
    : null;

  const missingFactors = evaluacion.factores.filter((f) => f.estado === 'faltante');

  return (
    <div className="space-y-4">
      {/* Selector multiamenaza cuando existe más de una evaluación */}
      {evaluaciones.length > 1 ? (
        <div
          className="rounded-xl border border-border bg-card p-3.5"
          role="region"
          aria-label="Evaluaciones multiamenaza del inmueble"
        >
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
              <Layers className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              Evaluaciones disponibles por amenaza ({evaluaciones.length})
            </span>
            <span className="text-[11px] text-muted-foreground">
              Cada amenaza conserva su propio índice (no se promedian entre sí)
            </span>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Amenazas evaluadas">
            {evaluaciones.map((ev) => {
              const meta = AMENAZA_CONTRACT_META[ev.tipo_amenaza];
              const Icon = meta.icon;
              const isSelected = ev.tipo_amenaza === evaluacion.tipo_amenaza;
              return (
                <button
                  key={ev.tipo_amenaza}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectAmenaza(ev.tipo_amenaza)}
                  className={cn(
                    'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors',
                    isSelected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-border bg-background text-foreground hover:bg-secondary',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{meta.shortLabel}</span>
                  <span className="tabular-nums opacity-85">
                    {ev.puntaje !== null ? ev.puntaje.toFixed(1) : 'Sin puntaje'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {/* Cabecera BAQ Explain */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />
                <CardTitle>BAQ Explain · Explicación del modelo de riesgo</CardTitle>
                <Badge variant="petrol">
                  <AmenazaIcon className="h-3 w-3" aria-hidden="true" />
                  {AmenazaMeta.label}
                </Badge>
              </div>
              <CardDescription>
                Estructura multiplicativa oficial{' '}
                <code className="font-mono text-foreground">R = 100 × A × V × E</code>{' '}
                sin recálculo en navegador ni atribuciones SHAP inventadas.
              </CardDescription>
            </div>
            {evaluacion.nivel ? (
              <RiskLevelBadge
                level={evaluacion.nivel}
                score={evaluacion.puntaje ?? undefined}
              />
            ) : (
              <Badge variant="pending">{displayMeta.label}</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {evaluacion.estado_evaluacion !== 'evaluable' ? (
            <div
              role="region"
              aria-label="Evaluación no disponible"
              className="space-y-3 rounded-xl border border-border bg-secondary/40 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <CircleDashed className="h-4 w-4 text-risk-none-fg" aria-hidden="true" />
                  <span>
                    {evaluacion.estado_evaluacion === 'pendiente'
                      ? 'Evaluación pendiente de completar información'
                      : 'Evaluación no disponible (no evaluable)'}
                  </span>
                </div>
                {inspMeta ? (
                  <span
                    className={cn(
                      'rounded-full border px-2.5 py-0.5 text-xs font-semibold',
                      inspMeta.badgeClasses,
                    )}
                  >
                    Prioridad de inspección: {inspMeta.label}
                  </span>
                ) : null}
              </div>

              <p className="text-xs leading-relaxed text-foreground">
                <strong className="font-semibold">Motivo registrado:</strong>{' '}
                {evaluacion.motivo_evaluacion ??
                  'Evidencia requerida insuficiente para calcular el índice R.'}
              </p>

              {missingFactors.length > 0 ? (
                <div className="space-y-1.5">
                  <p className="text-xs font-semibold text-foreground">
                    Variables faltantes detectadas:
                  </p>
                  <ul className="list-inside list-disc space-y-1 text-xs text-muted-foreground">
                    {missingFactors.map((mf) => (
                      <li key={mf.codigo}>
                        <span className="font-medium text-foreground">
                          {FACTOR_LABELS[mf.codigo] ?? mf.codigo}
                        </span>{' '}
                        ({mf.codigo}) — {mf.descripcion}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}

              {evaluacion.calidad.motivos.length > 0 ? (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-foreground">
                    Verificación necesaria en terreno:
                  </span>
                  {evaluacion.calidad.motivos.map((m) => (
                    <Badge key={m} variant="outline">
                      {m}
                    </Badge>
                  ))}
                </div>
              ) : null}

              <p className="text-[11px] text-muted-foreground">
                No se asigna puntaje 0 ni índice inventado cuando faltan variables
                requeridas. Completa el levantamiento físico en visitas de campo para
                habilitar el cálculo.
              </p>
            </div>
          ) : (
            <>
              {/* Resumen de puntaje y explicación determinista */}
              <div className="grid gap-3 md:grid-cols-3">
                <div className="flex flex-col justify-center rounded-xl border border-border bg-background p-4">
                  <span className="text-xs font-medium text-muted-foreground">
                    Índice de riesgo (0–100)
                  </span>
                  <p className="mt-1 tabular-nums text-3xl font-bold text-foreground">
                    {evaluacion.puntaje?.toFixed(2)}
                    <span className="ml-1 text-sm font-medium text-muted-foreground">
                      / 100
                    </span>
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Modelo v{evaluacion.version_modelo} · Config v
                    {evaluacion.version_configuracion}
                  </p>
                </div>

                <div className="rounded-xl border border-border bg-background p-4 md:col-span-2">
                  <p className="text-xs font-semibold text-foreground">
                    Lectura determinista del resultado
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
                    {buildDeterministicExplanation(evaluacion)}
                  </p>
                </div>
              </div>

              {/* Barras de los componentes multiplicativos */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Componentes del modelo (escala normalizada 0.00 a 1.00)
                  </h4>
                  <span className="text-[11px] text-muted-foreground">
                    Factores multiplicativos · No son % aditivos
                  </span>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <ComponentBarRow
                    label="Amenaza (A)"
                    value={evaluacion.componentes.amenaza}
                    note="Nivel espacial/declarado e intensidad de entorno (80% nivel + 20% distancia/pendiente)."
                  />
                  <ComponentBarRow
                    label="Vulnerabilidad física (Vf)"
                    value={evaluacion.componentes.vulnerabilidad_fisica}
                    note="Fragilidad por estado estructural, material predominante y protecciones."
                  />
                  <ComponentBarRow
                    label="Vulnerabilidad social (Vs)"
                    value={evaluacion.componentes.vulnerabilidad_social}
                    note={
                      evaluacion.calidad.estado_social === 'no_aplica'
                        ? 'No aplica en uso comercial sin hogares (vulnerabilidad usa 100% Vf).'
                        : 'Máxima proporción observada entre menores de 5, adultos mayores y discapacidad.'
                    }
                  />
                  <ComponentBarRow
                    label="Vulnerabilidad combinada (V)"
                    value={evaluacion.componentes.vulnerabilidad}
                    note="Combina Vf y Vs (60% físico / 40% social en uso residencial o mixto)."
                  />
                  <ComponentBarRow
                    label="Exposición (E)"
                    value={evaluacion.componentes.exposicion}
                    note="Personas registradas (residencial) o área construida (comercial/mixto)."
                  />
                </div>
              </div>
            </>
          )}

          {/* Aviso metodológico obligatorio */}
          <div className="flex items-start gap-2 rounded-lg border border-petrol-200 bg-accent/45 px-3.5 py-2.5 text-xs text-foreground dark:border-petrol-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Nota de interpretabilidad:</strong> como{' '}
              <code className="font-mono">R = 100 × A × V × E</code> es multiplicativo,
              los valores mostrados representan la magnitud normalizada [0–1] de cada
              dimensión,{' '}
              <strong>
                no porcentajes aditivos de contribución ni valores SHAP de causalidad
              </strong>
              .
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Factores explicativos reales */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Factores explicativos registrados ({evaluacion.factores.length})
          </CardTitle>
          <CardDescription>
            Evidencia declarada y normalizada proveniente de RISK-001 y DATA-002.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {evaluacion.factores.length === 0 ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <AlertCircle className="h-4 w-4" aria-hidden="true" />
              No existen factores calculados para esta evaluación.
            </p>
          ) : (
            evaluacion.factores.map((factor) => {
              const title = FACTOR_LABELS[factor.codigo] ?? factor.codigo;
              const isAvailable = factor.estado === 'disponible';
              return (
                <div
                  key={`${factor.componente}-${factor.codigo}`}
                  className="rounded-lg border border-border bg-background p-3 text-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-foreground">{title}</span>
                        <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
                          {factor.codigo}
                        </code>
                        <Badge variant="outline">
                          {COMPONENT_LABELS[factor.componente]}
                        </Badge>
                      </div>
                      <p className="text-muted-foreground">{factor.descripcion}</p>
                    </div>

                    <div className="flex flex-col items-end gap-1 tabular-nums">
                      <Badge variant={isAvailable ? 'petrol' : 'pending'}>
                        {isAvailable ? (
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <CircleDashed className="h-3 w-3" aria-hidden="true" />
                        )}
                        {isAvailable ? 'Disponible' : 'Faltante'}
                      </Badge>
                      <span className="text-[11px] text-foreground">
                        Norm.:{' '}
                        <strong>
                          {factor.valor_normalizado !== null
                            ? factor.valor_normalizado.toFixed(3)
                            : 'N/D'}
                        </strong>
                        {factor.peso !== null
                          ? ` · Peso: ${(factor.peso * 100).toFixed(0)}%`
                          : ' · Peso: N/A'}
                      </span>
                    </div>
                  </div>
                  <p className="mt-1.5 border-t border-border/60 pt-1.5 text-[11px] text-muted-foreground">
                    Fuente: {factor.fuente.conjunto} · Corte {factor.fuente.fecha_corte}
                  </p>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
