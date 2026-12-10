import { useCallback, useState } from 'react';
import { useAppContext } from '@/app/providers/AppContext';
import {
  OfficialSessionGate,
  OfficialSessionStatusBar,
} from '@/components/auth/OfficialSessionGate';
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
import { clearDashboardCache } from '@/services/dashboardService';

export function OverviewPage() {
  const {
    role,
    selectedHazard,
    setSelectedHazard,
    uiPreviewState,
    setUiPreviewState,
    officialToken,
    setOfficialToken,
    clearOfficialToken,
  } = useAppContext();
  const [authError, setAuthError] = useState('');

  const handleUnauthorized = useCallback(
    (message: string) => {
      setAuthError(message);
      clearOfficialToken();
    },
    [clearOfficialToken],
  );

  const handleLogout = useCallback(() => {
    setAuthError('');
    clearDashboardCache();
    clearOfficialToken();
  }, [clearOfficialToken]);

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
    token: officialToken,
    uiPreviewState,
    onHazardChange: setSelectedHazard,
    onUnauthorized: handleUnauthorized,
  });

  if (role === 'funcionario' && !officialToken) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Panorama territorial
          </h1>
          <p className="text-sm text-muted-foreground">
            Conecta la sesión operativa en memoria para cargar indicadores, zonas
            prioritarias, mapa e inspecciones directamente desde FastAPI.
          </p>
        </div>
        <OfficialSessionGate
          moduleName="Panorama territorial"
          description="Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN). Se comparte en memoria con Mapa, Inmuebles, BAQ Planner, BAQ Twin y BAQ Optimizer."
          loading={false}
          error={authError}
          onConnect={(token) => {
            setAuthError('');
            setOfficialToken(token);
          }}
        />
        <RolePrivacyNotice />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {role === 'funcionario' && officialToken ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <OfficialSessionStatusBar onLogout={handleLogout} />
        </div>
      ) : null}

      <DashboardHeader
        role={role}
        fechaCorte={snapshot?.fechaCorte ?? '—'}
        versionModelo={snapshot?.versionModelo ?? '1.0.0'}
        isSynthetic={snapshot?.isSynthetic ?? true}
        connectionStatus={
          status === 'error'
            ? 'degraded'
            : snapshot?.connectionStatus ?? 'connected'
        }
        connectionLabel={
          status === 'error'
            ? 'Error de conexión con FastAPI'
            : snapshot?.connectionLabel ?? 'Conectando con FastAPI…'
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
          title="Cargando panorama territorial desde FastAPI..."
          description="Sincronizando indicadores agregados, distribución de riesgo y prioridades de inspección."
        />
      ) : status === 'error' ? (
        <ErrorState
          title="No fue posible cargar el panorama territorial"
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
                  role={role}
                  selectedPlanZoneId={filters.zoneId}
                  mapData={snapshot.mapData}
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
