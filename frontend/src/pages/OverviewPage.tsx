import { useAppContext } from '@/app/providers/AppContext';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { DashboardHeader } from '@/features/overview/DashboardHeader';
import { DashboardKpiGrid } from '@/features/overview/DashboardKpiGrid';
import { DashboardTerritorialMap } from '@/features/overview/DashboardTerritorialMap';
import { DataConfidencePanel } from '@/features/overview/DataConfidencePanel';
import { InspectionPriorityPanel } from '@/features/overview/InspectionPriorityPanel';
import { OperationalActionsGrid } from '@/features/overview/OperationalActionsGrid';
import { PriorityZonesTable } from '@/features/overview/PriorityZonesTable';
import { RiskDistributionPanel } from '@/features/overview/RiskDistributionPanel';
import { RolePrivacyNotice } from '@/features/overview/RolePrivacyNotice';
import { ReportLink } from '@/features/reports/ReportLink';
import { hazardTypeToAmenazaCodigo } from '@/utils/contractMeta';
import { useDashboardData } from '@/hooks/useDashboardData';
import {
  SNAPSHOT_CUTOFF_DATE,
  SNAPSHOT_MODEL_VERSION,
} from '@/mocks/dashboardSnapshotFixture';

export function OverviewPage() {
  const {
    role,
    selectedHazard,
    setSelectedHazard,
    uiPreviewState,
    setUiPreviewState,
  } = useAppContext();

  const {
    filters,
    setLocalidad,
    setZoneId,
    status,
    snapshot,
    errorMessage,
    hasActiveFilters,
    reload,
    resetFilters,
  } = useDashboardData({
    hazard: selectedHazard,
    role,
    uiPreviewState,
    onHazardChange: setSelectedHazard,
  });

  return (
    <div className="space-y-6">
      <DashboardHeader
        role={role}
        fechaCorte={snapshot?.fechaCorte ?? SNAPSHOT_CUTOFF_DATE}
        versionModelo={snapshot?.versionModelo ?? SNAPSHOT_MODEL_VERSION}
        isSynthetic={snapshot?.isSynthetic ?? true}
        connectionStatus={snapshot?.connectionStatus ?? 'demo_snapshot'}
        connectionLabel={
          snapshot?.connectionLabel ?? 'Snapshot validado · API-001 pendiente'
        }
        filters={filters}
        zonesCatalog={snapshot?.allZonesCatalog ?? []}
        availableLocalidades={snapshot?.availableLocalidades ?? []}
        localidadFilterAvailable={snapshot?.localidadFilterAvailable ?? false}
        hasActiveFilters={hasActiveFilters}
        uiPreviewState={uiPreviewState}
        onUiPreviewStateChange={setUiPreviewState}
        onHazardChange={setSelectedHazard}
        onLocalidadChange={setLocalidad}
        onZoneChange={setZoneId}
        onResetFilters={() => {
          resetFilters();
          setUiPreviewState('ready');
        }}
      />

      {role === 'funcionario' && <ReportLink label="Preparar diagnóstico" report={{
        tipo: 'diagnostico', id_zona: filters.zoneId ?? undefined, localidad: filters.localidad ?? undefined,
        amenaza: hazardTypeToAmenazaCodigo(filters.hazard) ?? undefined,
      }} />}

      {status === 'loading' ? (
        <LoadingState
          title="Cargando panorama territorial..."
          description="Sincronizando indicadores agregados, distribución de riesgo y prioridades de inspección."
        />
      ) : status === 'error' ? (
        <ErrorState
          detail={errorMessage ?? undefined}
          onRetry={() => {
            setUiPreviewState('ready');
            reload();
          }}
        />
      ) : status === 'empty' || !snapshot ? (
        <EmptyState
          onReset={() => {
            resetFilters();
            setUiPreviewState('ready');
          }}
        />
      ) : (
        <div className="space-y-7">
          {/* 1. Indicadores principales */}
          <DashboardKpiGrid
            kpis={snapshot.kpis}
            role={role}
            scopeNote={snapshot.scopeNote}
          />

          {/* 2. Mapa territorial + Distribución de riesgo */}
          <section aria-labelledby="spatial-risk-heading" className="space-y-4">
            <div>
              <h3
                id="spatial-risk-heading"
                className="text-lg font-semibold tracking-tight text-foreground"
              >
                Distribución espacial y análisis de riesgo
              </h3>
              <p className="text-xs text-muted-foreground">
                Explora la cartografía territorial y contrasta los niveles calculados
                por RISK-001 frente a los casos no evaluables.
              </p>
            </div>

            <div className="grid gap-4 xl:grid-cols-12">
              <div className="xl:col-span-7">
                <DashboardTerritorialMap
                  hazard={selectedHazard}
                  role={role}
                  selectedPlanZoneId={filters.zoneId}
                />
              </div>
              <div className="xl:col-span-5">
                <RiskDistributionPanel
                  distribution={snapshot.riskDistribution}
                  threatComparison={snapshot.threatComparison}
                  priorityZones={snapshot.priorityZones}
                  selectedZoneId={filters.zoneId}
                  onSelectZone={setZoneId}
                />
              </div>
            </div>
          </section>

          {/* 3. Zonas prioritarias (14 zonas PLAN-001) */}
          <section aria-labelledby="priority-zones-heading">
            <h3 id="priority-zones-heading" className="sr-only">
              Tabla de zonas prioritarias
            </h3>
            <PriorityZonesTable
              zones={snapshot.priorityZones}
              role={role}
              selectedZoneId={filters.zoneId}
              onSelectZone={setZoneId}
            />
          </section>

          {/* 4. Prioridades de inspección + Calidad de información */}
          <section
            aria-labelledby="inspection-quality-heading"
            className="grid gap-4 lg:grid-cols-2"
          >
            <h3 id="inspection-quality-heading" className="sr-only">
              Prioridades de inspección y calidad de información
            </h3>
            <InspectionPriorityPanel summary={snapshot.inspectionPriority} role={role} />
            <DataConfidencePanel
              quality={snapshot.dataQuality}
              fechaCorte={snapshot.fechaCorte}
              sources={snapshot.sources}
            />
          </section>

          {/* 5. Acciones operativas */}
          <OperationalActionsGrid role={role} />

          {/* 6. Privacidad por diseño */}
          <RolePrivacyNotice />
        </div>
      )}
    </div>
  );
}
