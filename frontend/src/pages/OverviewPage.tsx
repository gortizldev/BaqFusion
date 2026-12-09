import { useAppContext } from '@/app/providers/AppContext';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { HazardSelector } from '@/components/hazards/HazardSelector';
import { IndicatorCard } from '@/components/indicators/IndicatorCard';
import { RiskDistributionBar } from '@/components/indicators/RiskDistributionBar';
import { RiskLegend } from '@/components/indicators/RiskLegend';
import { SectionHeader } from '@/components/ui/SectionHeader';
import { DecisionCycleCards } from '@/features/overview/DecisionCycleCards';
import { HeroPurposeBanner } from '@/features/overview/HeroPurposeBanner';
import { PriorityZonesTable } from '@/features/overview/PriorityZonesTable';
import { RolePrivacyNotice } from '@/features/overview/RolePrivacyNotice';
import { getOverviewSnapshot } from '@/services/territorialService';
import type { UiPreviewState } from '@/types/domain';
import { cn } from '@/utils/cn';
import { HAZARD_META } from '@/utils/riskMeta';

const UI_STATE_OPTIONS: Array<{ id: UiPreviewState; label: string }> = [
  { id: 'ready', label: 'Datos demo' },
  { id: 'loading', label: 'Cargando' },
  { id: 'error', label: 'Error' },
  { id: 'empty', label: 'Sin datos' },
];

export function OverviewPage() {
  const { selectedHazard, setSelectedHazard, uiPreviewState, setUiPreviewState } =
    useAppContext();

  const snapshot = getOverviewSnapshot(selectedHazard);
  const hazardMeta = HAZARD_META[selectedHazard];

  return (
    <div className="space-y-8">
      <HeroPurposeBanner />

      <section aria-labelledby="hazard-filter-heading" className="space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2
              id="hazard-filter-heading"
              className="text-lg font-semibold tracking-tight text-ink"
            >
              Explora por tipo de amenaza
            </h2>
            <p className="text-sm text-ink-muted">
              Selecciona una amenaza para actualizar los indicadores territoriales y las
              zonas prioritarias de demostración.
            </p>
          </div>

          <div
            role="group"
            aria-label="Simulación de estados de interfaz"
            className="inline-flex w-fit shrink-0 flex-wrap items-center gap-1 rounded-lg border border-border bg-surface p-1"
          >
            <span className="whitespace-nowrap px-2 text-[11px] font-medium text-ink-muted">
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
                    ? 'bg-petrol-800 text-white'
                    : 'text-ink-muted hover:bg-canvas hover:text-ink',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <HazardSelector value={selectedHazard} onChange={setSelectedHazard} />
      </section>

      <section aria-labelledby="territorial-summary-heading" className="space-y-4">
        <SectionHeader
          title={`Panorama de riesgo · ${hazardMeta.label}`}
          description={snapshot.updatedLabel}
        />

        {uiPreviewState === 'loading' ? (
          <LoadingState />
        ) : uiPreviewState === 'error' ? (
          <ErrorState
            detail="Simulación visual de estado de error para validar recuperación en UI-001."
            onRetry={() => setUiPreviewState('ready')}
          />
        ) : uiPreviewState === 'empty' ? (
          <EmptyState
            onReset={() => {
              setSelectedHazard('all');
              setUiPreviewState('ready');
            }}
          />
        ) : (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {snapshot.indicators.map((indicator) => (
                <IndicatorCard key={indicator.id} indicator={indicator} />
              ))}
            </div>

            <div className="grid gap-6 xl:grid-cols-12">
              <div className="xl:col-span-6">
                <RiskDistributionBar items={snapshot.distribution} />
              </div>
              <div className="xl:col-span-6">
                <RiskLegend />
              </div>
            </div>

            <PriorityZonesTable zones={snapshot.priorityZones} />
          </div>
        )}
      </section>

      <section aria-labelledby="decision-cycle-heading" className="space-y-4">
        <SectionHeader
          title="Ciclo completo de prevención territorial"
          description="Estructura modular preparada para conectar el motor explicable, mapas interactivos, simulador y optimizador."
        />
        <DecisionCycleCards />
      </section>

      <RolePrivacyNotice />
    </div>
  );
}
