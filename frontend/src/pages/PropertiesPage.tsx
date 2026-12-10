import { useCallback, useState } from 'react';
import { Lock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import {
  OfficialSessionGate,
  OfficialSessionStatusBar,
} from '@/components/auth/OfficialSessionGate';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Card, CardContent } from '@/components/ui/card';
import { PropertiesRankingTable } from '@/features/properties/PropertiesRankingTable';
import { PropertyDetailDrawer } from '@/features/properties/PropertyDetailDrawer';
import { PropertyFiltersBar } from '@/features/properties/PropertyFiltersBar';
import { PropertyIntelligenceHeader } from '@/features/properties/PropertyIntelligenceHeader';
import {
  usePropertyIntelligence,
  type PropertyDrawerTab,
} from '@/hooks/usePropertyIntelligence';
import { clearPropertiesCache } from '@/services/propertiesService';
import type { AmenazaCodigo } from '@/types/contracts';

export function PropertiesPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const {
    role,
    uiPreviewState,
    setUiPreviewState,
    officialToken,
    setOfficialToken,
    clearOfficialToken,
  } = useAppContext();
  const isFuncionario = role === 'funcionario';
  const [authError, setAuthError] = useState('');

  const handleUnauthorized = useCallback(
    (message: string) => {
      setAuthError(message);
      clearPropertiesCache();
      clearOfficialToken();
    },
    [clearOfficialToken],
  );

  const handleLogout = useCallback(() => {
    setAuthError('');
    clearPropertiesCache();
    clearOfficialToken();
  }, [clearOfficialToken]);

  const {
    filters,
    searchInput,
    setSearchInput,
    updateFilter,
    resetFilters,
    hasActiveFilters,
    status,
    catalog,
    errorMessage,
    reload,
    selectedPropertyId,
    drawerTab,
    setDrawerTab,
    preferredAmenaza,
    setPreferredAmenaza,
    detailResult,
    detailLoading,
    detailError,
    openProperty,
    closeProperty,
  } = usePropertyIntelligence({
    initialPropertyId: id ?? null,
    token: officialToken,
    uiPreviewState,
    enabled: isFuncionario,
    onUnauthorized: handleUnauthorized,
  });

  if (!isFuncionario) {
    return (
      <Card
        role="region"
        aria-label="Restricción de acceso para Property Intelligence"
        className="border-petrol-200 dark:border-petrol-800"
      >
        <CardContent className="flex flex-col items-start gap-4 py-8 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <div className="rounded-lg border border-border bg-secondary p-2.5 text-primary">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="max-w-2xl space-y-1.5">
              <h2 className="text-lg font-semibold text-foreground">
                Módulo reservado para funcionarios autorizados
              </h2>
              <p className="text-sm leading-relaxed text-muted-foreground">
                Property Intelligence y BAQ Explain exponen fichas individuales por
                inmueble, motivos de calidad e información técnica operativa. La vista de
                consulta pública únicamente permite acceder a información agregada por zona
                y barrio.
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>
                  El selector visual de rol en el encabezado es demostrativo; la
                  autorización efectiva la aplica FastAPI en cada solicitud.
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              to="/consulta-publica"
              className="inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:brightness-110"
            >
              Ir a Consulta pública
            </Link>
            <Link
              to="/panorama"
              className="inline-flex h-9 items-center rounded-md border border-border bg-background px-3.5 text-xs font-medium text-foreground hover:bg-secondary"
            >
              Volver al Panorama
            </Link>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!officialToken) {
    return (
      <div className="space-y-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Property Intelligence · Inmuebles y BAQ Explain
          </h1>
          <p className="text-sm text-muted-foreground">
            Requiere credencial operativa de funcionario en memoria para consultar el
            ranking real, fichas individuales, explicación de factores y medidas PLAN-001.
          </p>
        </div>
        <OfficialSessionGate
          moduleName="Property Intelligence"
          description="Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN). Se comparte en memoria con Panorama, Mapa, BAQ Planner, BAQ Twin y BAQ Optimizer."
          loading={false}
          error={authError}
          onConnect={(token) => {
            setAuthError('');
            setOfficialToken(token);
          }}
        />
      </div>
    );
  }

  const handleOpenProperty = (
    idInmueble: string,
    tab: PropertyDrawerTab,
    amenaza: AmenazaCodigo,
  ) => {
    openProperty(idInmueble, tab, amenaza);
  };

  const handleCloseDrawer = () => {
    closeProperty();
    if (id) {
      navigate('/inmuebles', { replace: true });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
        <OfficialSessionStatusBar onLogout={handleLogout} />
      </div>

      <PropertyIntelligenceHeader
        connectionStatus={
          status === 'error'
            ? 'degraded'
            : catalog?.connectionStatus ?? 'connected'
        }
        connectionLabel={
          status === 'error'
            ? 'Error de conexión con FastAPI'
            : catalog?.connectionLabel ?? 'Conectando con FastAPI…'
        }
        isSynthetic={catalog?.isSynthetic ?? true}
        fechaCorte={catalog?.fechaCorte ?? '—'}
        versionModelo={catalog?.versionModelo ?? '1.0.0'}
        kpis={
          catalog?.kpis ?? {
            inmueblesUnicos: 0,
            evaluacionesTotales: 0,
            evaluacionesDisponibles: 0,
            evaluacionesAltas: 0,
            evaluacionesCriticas: 0,
            evaluacionesNoEvaluables: 0,
            inspeccionesUrgentes: 0,
          }
        }
        requiredArtifacts={
          catalog?.requiredArtifacts ?? [
            'GET /api/v1/inmuebles',
            'GET /api/v1/riesgos',
            'GET /api/v1/inmuebles/{id}',
            'GET /api/v1/plan',
          ]
        }
        uiPreviewState={uiPreviewState}
        onUiPreviewStateChange={setUiPreviewState}
      />

      <PropertyFiltersBar
        searchInput={searchInput}
        filters={filters}
        totalRows={catalog?.totalRows ?? 0}
        hasActiveFilters={hasActiveFilters}
        clientOnlyFiltersActive={catalog?.clientOnlyFiltersActive ?? []}
        filterOptions={
          catalog?.filterOptions ?? { localidades: [], barrios: [], zonas: [] }
        }
        onSearchChange={setSearchInput}
        onUpdateFilter={updateFilter}
        onResetFilters={() => {
          resetFilters();
          setUiPreviewState('ready');
        }}
      />

      {status === 'loading' ? (
        <LoadingState
          title="Cargando inmuebles y evaluaciones RISK-001 desde FastAPI..."
          description="Consultando el ranking contractual y las explicaciones de factores."
        />
      ) : status === 'error' ? (
        <ErrorState
          title="No fue posible cargar Property Intelligence"
          detail={errorMessage ?? undefined}
          onRetry={() => {
            setUiPreviewState('ready');
            reload();
          }}
        />
      ) : status === 'empty' || !catalog || catalog.rows.length === 0 ? (
        <EmptyState
          title="No hay evaluaciones de inmuebles que coincidan"
          description="Ajusta la búsqueda o los filtros aplicados para consultar otros registros del catálogo."
          onReset={() => {
            resetFilters();
            setUiPreviewState('ready');
          }}
        />
      ) : (
        <PropertiesRankingTable
          rows={catalog.rows}
          totalRows={catalog.totalRows}
          page={catalog.page}
          totalPages={catalog.totalPages}
          onPageChange={(nextPage) => updateFilter('page', nextPage)}
          onSelectProperty={handleOpenProperty}
        />
      )}

      {selectedPropertyId ? (
        <PropertyDetailDrawer
          ficha={detailResult?.ficha ?? null}
          loading={detailLoading}
          error={detailError}
          connectionLabel={
            detailResult?.connectionLabel ?? 'FastAPI · Ficha individual'
          }
          associatedMeasures={detailResult?.associatedMeasures ?? []}
          mapContext={catalog?.mapContext}
          activeTab={drawerTab}
          onTabChange={setDrawerTab}
          preferredAmenaza={preferredAmenaza}
          onSelectAmenaza={setPreferredAmenaza}
          onClose={handleCloseDrawer}
        />
      ) : null}
    </div>
  );
}
