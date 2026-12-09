import { useAppContext } from '@/app/providers/AppContext';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { InsufficientDataState } from '@/components/feedback/InsufficientDataState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { HazardSelector } from '@/components/hazards/HazardSelector';
import { IndicatorCard } from '@/components/indicators/IndicatorCard';
import { RiskDistributionBar } from '@/components/indicators/RiskDistributionBar';
import { RiskLegend } from '@/components/indicators/RiskLegend';
import { Badge } from '@/components/ui/badge';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { AuditedContextStrip } from '@/features/overview/AuditedContextStrip';
import { DataConfidencePanel } from '@/features/overview/DataConfidencePanel';
import { DecisionCycleCards } from '@/features/overview/DecisionCycleCards';
import { PriorityZonesTable } from '@/features/overview/PriorityZonesTable';
import { RolePrivacyNotice } from '@/features/overview/RolePrivacyNotice';
import { TerritorialMapPlaceholder } from '@/features/overview/TerritorialMapPlaceholder';
import {
  getAuditedBaseline,
  getDataConfidenceSummary,
  getOverviewSnapshot,
} from '@/services/territorialService';
import type { UiPreviewState } from '@/types/domain';
import { cn } from '@/utils/cn';
import { HAZARD_META } from '@/utils/riskMeta';

const UI_STATE_OPTIONS: Array<{ id: UiPreviewState; label: string }> = [
  { id: 'ready', label: 'Vista activa' },
  { id: 'loading', label: 'Cargando' },
  { id: 'error', label: 'Error' },
  { id: 'empty', label: 'Sin datos' },
  { id: 'insufficient', label: 'Info. insuficiente' },
];

export function OverviewPage() {
  const {
    role,
    selectedHazard,
    setSelectedHazard,
    uiPreviewState,
    setUiPreviewState,
  } = useAppContext();

  const snapshot = getOverviewSnapshot(selectedHazard);
  const baseline = getAuditedBaseline();
  const confidenceMetrics = getDataConfidenceSummary();
  const hazardMeta = HAZARD_META[selectedHazard];

  return (
    <div className="space-y-8">
      {/* Encabezado del Centro de Inteligencia Territorial */}
      <section
        aria-labelledby="panorama-heading"
        className="rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6"
      >
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
          <div className="max-w-3xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="petrol">Centro de inteligencia territorial</Badge>
              <Badge variant="outline">Referencia DATA-002</Badge>
              <Badge variant="pending">Backend y RISK-001 pendientes</Badge>
            </div>
            <h2
              id="panorama-heading"
              className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
            >
              Panorama territorial
            </h2>
            <p className="text-sm leading-relaxed text-muted-foreground">
              Consulta el estado general de las 14 zonas territoriales, identifica qué
              información necesita verificación previa (BAQ Data Confidence) y prepara
              la priorización explicable frente a inundaciones, deslizamientos e incendios
              de cobertura vegetal.
            </p>
          </div>

          <div
            role="group"
            aria-label="Simulación de estados de interfaz"
            className="inline-flex w-fit shrink-0 flex-wrap items-center gap-1 rounded-lg border border-border bg-secondary/70 p-1"
          >
            <span className="whitespace-nowrap px-2 text-[11px] font-medium text-muted-foreground">
              Estado UI:
            </span>
            {UI_STATE_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={uiPreviewState === option.id}
                onClick={() => setUiPreviewState(option.id)}
                className={cn(
                  'whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                  uiPreviewState === option.id
                    ? 'bg-primary text-primary-foreground shadow-xs'
                    : 'text-muted-foreground hover:bg-card hover:text-foreground',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-5 space-y-2 border-t border-border/70 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
            <span className="font-medium text-foreground">
              Amenaza seleccionada: {hazardMeta.label}
            </span>
            <span>{snapshot.updatedLabel}</span>
          </div>
          <HazardSelector value={selectedHazard} onChange={setSelectedHazard} />
        </div>
      </section>

      {uiPreviewState === 'loading' ? (
        <LoadingState />
      ) : uiPreviewState === 'error' ? (
        <ErrorState
          detail="Simulación visual de estado de error para validar recuperación en interfaz."
          onRetry={() => setUiPreviewState('ready')}
        />
      ) : uiPreviewState === 'empty' ? (
        <EmptyState
          onReset={() => {
            setSelectedHazard('all');
            setUiPreviewState('ready');
          }}
        />
      ) : uiPreviewState === 'insufficient' ? (
        <InsufficientDataState onReviewConfidence={() => setUiPreviewState('ready')} />
      ) : (
        <div className="space-y-8">
          {/* Indicadores principales */}
          <section aria-labelledby="kpi-heading" className="space-y-4">
            <SectionHeader
              title="Indicadores principales"
              description="Separa la base estática confirmada por DATA-002 de los resultados que dependen del motor de riesgo RISK-001."
            />
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {snapshot.indicators.map((indicator) => (
                <IndicatorCard key={indicator.id} indicator={indicator} />
              ))}
            </div>
            <AuditedContextStrip baseline={baseline} />
          </section>

          {/* Visualización territorial + Distribución de riesgo */}
          <section aria-labelledby="spatial-heading" className="space-y-4">
            <SectionHeader
              title="Visualización territorial y escala de riesgo"
              description="Espacio preparado para el mapa interactivo (UI-002) junto con la guía de niveles de riesgo."
            />
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <TerritorialMapPlaceholder hazard={selectedHazard} role={role} />
              </div>
              <div className="lg:col-span-5">
                <RiskDistributionBar items={snapshot.distribution} />
              </div>
            </div>
            <RiskLegend />
          </section>

          {/* BAQ Data Confidence */}
          <DataConfidencePanel metrics={confidenceMetrics} />

          {/* Prioridades territoriales */}
          <PriorityZonesTable zones={snapshot.priorityZones} />
        </div>
      )}

      {/* Inteligencia y prevención */}
      <section aria-labelledby="prevention-access-heading" className="space-y-4">
        <SectionHeader
          title="Inteligencia y prevención"
          description="Accesos hacia los módulos de planificación, gemelo digital, optimización presupuestaria y monitoreo ambiental."
        />
        <DecisionCycleCards />
      </section>

      <RolePrivacyNotice />
    </div>
  );
}
