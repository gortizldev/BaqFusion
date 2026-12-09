import { Lock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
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
import {
  PROPERTY_FIXTURE_CUTOFF,
  PROPERTY_MODEL_VERSION,
  REQUIRED_INTELLIGENCE_ARTIFACTS,
} from '@/mocks/propertyIntelligenceFixture';
import type { AmenazaCodigo } from '@/types/contracts';

export function PropertiesPage() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { role, uiPreviewState, setUiPreviewState } = useAppContext();
  const isFuncionario = role === 'funcionario';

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
    openProperty,
    closeProperty,
  } = usePropertyIntelligence({
    initialPropertyId: id ?? null,
    uiPreviewState,
    enabled: isFuncionario,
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
                  autorización efectiva deberá aplicarse en FastAPI (API-001).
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
      <PropertyIntelligenceHeader
        connectionStatus={catalog?.connectionStatus ?? 'contract_fixture'}
        connectionLabel={
          catalog?.connectionLabel ?? 'Ejemplos contractuales verificables · API-001 pendiente'
        }
        isSynthetic={catalog?.isSynthetic ?? true}
        fechaCorte={catalog?.fechaCorte ?? PROPERTY_FIXTURE_CUTOFF}
        versionModelo={catalog?.versionModelo ?? PROPERTY_MODEL_VERSION}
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
        requiredArtifacts={catalog?.requiredArtifacts ?? REQUIRED_INTELLIGENCE_ARTIFACTS}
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
          title="Cargando inmuebles y evaluaciones RISK-001..."
          description="Consultando el ranking contractual y las explicaciones de factores."
        />
      ) : status === 'error' ? (
        <ErrorState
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
          connectionLabel={
            detailResult?.connectionLabel ?? 'Ficha contractual verificable'
          }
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
