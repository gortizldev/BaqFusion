import { ReportLink } from '@/features/reports/ReportLink';
import { useCallback, useMemo, useState } from 'react';
import { AlertTriangle, Lock, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import { OfficialSessionGate } from '@/components/auth/OfficialSessionGate';
import { EmptyState } from '@/components/feedback/EmptyState';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { AdvancedMeasuresPanel } from '@/features/prevention/AdvancedMeasuresPanel';
import { MeasureDetailCard } from '@/features/prevention/MeasureDetailCard';
import { PlanBuilderPanel } from '@/features/prevention/PlanBuilderPanel';
import { PlannerFiltersBar } from '@/features/prevention/PlannerFiltersBar';
import { PlannerHeader } from '@/features/prevention/PlannerHeader';
import { PlannerMapPanel } from '@/features/prevention/PlannerMapPanel';
import { StrategyCatalogPanel } from '@/features/prevention/StrategyCatalogPanel';
import { usePreventionPlanner } from '@/features/prevention/usePreventionPlanner';

export function PreventionPlannerPage() {
  const {
    role,
    officialToken,
    setOfficialToken,
    clearOfficialToken,
    setTwinHandoff,
    setOptimizerHandoff,
  } = useAppContext();
  const navigate = useNavigate();
  const isFuncionario = role === 'funcionario';
  const [authError, setAuthError] = useState('');

  const handleUnauthorized = useCallback(
    (message: string) => {
      setAuthError(message);
      clearOfficialToken();
    },
    [clearOfficialToken],
  );

  const planner = usePreventionPlanner({
    token: officialToken,
    enabled: isFuncionario,
    onUnauthorized: handleUnauthorized,
  });

  // Inmuebles resaltados en el mapa según detalle o selección activa
  const highlightedPropertyIds = useMemo(() => {
    const set = new Set<string>();
    if (planner.selectedDetail?.kind === 'property') {
      set.add(planner.selectedDetail.id_inmueble);
    } else if (planner.selectedDetail?.kind === 'measure') {
      for (const id of planner.selectedDetail.measure.inmuebles_objetivo) set.add(id);
    } else if (planner.selectedDetail?.kind === 'strategy' && planner.bootstrap) {
      const strat = planner.selectedDetail.strategy;
      for (const m of planner.bootstrap.measuresCatalog) {
        if (
          m.id_zona === strat.id_zona &&
          m.tipo_amenaza === strat.tipo_amenaza &&
          m.alcance === strat.alcance
        ) {
          for (const id of m.inmuebles_objetivo) set.add(id);
        }
      }
    }

    for (const m of planner.selectedMeasuresDetails) {
      for (const id of m.inmuebles_objetivo) set.add(id);
    }
    return set;
  }, [planner.bootstrap, planner.selectedDetail, planner.selectedMeasuresDetails]);

  if (!isFuncionario) {
    return (
      <Card
        role="region"
        aria-label="Restricción operativa de BAQ Planner"
        className="border-petrol-200 dark:border-petrol-800"
      >
        <CardContent className="flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="rounded-lg border border-border bg-secondary p-2.5 text-primary">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="max-w-2xl space-y-1.5">
              <h1 className="text-lg font-semibold text-foreground">
                Módulo reservado para funcionarios autorizados
              </h1>
              <p className="text-sm text-muted-foreground">
                BAQ Planner opera exclusivamente sobre endpoints autenticados de FastAPI
                (planes, medidas por inmueble y simulación preventiva). La consulta pública
                muestra únicamente resúmenes agregados por zona.
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>
                  El selector de rol en el frontend es solo contextual; la autorización real
                  la aplica FastAPI en cada solicitud.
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
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
          BAQ Planner · Planificación Preventiva
        </h1>
        <OfficialSessionGate
          moduleName="BAQ Planner"
          description="Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN) para consultar los planes PLAN-001, las 79 estrategias del catálogo, el mapa territorial y la previsualización real."
          loading={planner.loading}
          error={authError || planner.connectionError}
          onConnect={(token) => {
            setAuthError('');
            setOfficialToken(token);
          }}
        />
      </div>
    );
  }

  if (planner.loading && !planner.bootstrap) {
    return (
      <LoadingState
        title="Conectando BAQ Planner con FastAPI…"
        description="Cargando planes PLAN-001, estrategias generales, polígonos zonales e indicadores territoriales."
      />
    );
  }

  if (planner.connectionError && !planner.bootstrap) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="No fue posible cargar BAQ Planner desde FastAPI"
          description="El módulo no sustituye fallos de servidor con datos simulados. Verifica que uvicorn esté activo y la credencial sea válida."
          detail={planner.connectionError}
          onRetry={planner.reload}
        />
        <Button type="button" variant="outline" onClick={clearOfficialToken}>
          Cambiar o limpiar credencial operativa
        </Button>
      </div>
    );
  }

  const bootstrap = planner.bootstrap;
  if (!bootstrap) {
    return (
      <EmptyState
        title="Catálogo de planificación no disponible"
        description="No se recibieron datos operativos desde FastAPI."
        onReset={planner.reload}
        resetLabel="Volver a consultar"
      />
    );
  }

  const zonesCoveredCount = new Set(
    planner.filteredMeasures.map((m) => m.id_zona),
  ).size;

  const canSendToTwin = planner.buildTwinHandoff() !== null;

  return (
    <div className="min-w-0 space-y-5">
      <PlannerHeader
        bootstrap={bootstrap}
        scopedSummary={planner.scopedSummary}
        scopedLoading={planner.scopedLoading}
        filteredMeasures={planner.filteredMeasures}
        zonesCount={zonesCoveredCount}
        draftCount={planner.draftIndicators.totalElements}
        onLogout={clearOfficialToken}
      />

      <PlannerFiltersBar
        searchInput={planner.searchInput}
        filters={planner.filters}
        filterOptions={planner.filterOptions}
        scopedError={planner.scopedError}
        onSearchChange={planner.setSearchInput}
        onUpdateFilter={planner.updateFilter}
        onResetFilters={planner.resetFilters}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card px-4 py-2.5 text-xs">
        <span className="text-muted-foreground">
          ¿Necesitas verificar vigencia física o inspecciones pendientes para este territorio antes
          de ejecutar medidas?
        </span>
        <Link
          to={
            planner.filters.id_zona
              ? `/visitas-campo?zona=${encodeURIComponent(planner.filters.id_zona)}`
              : planner.selectedDetail?.kind === 'property'
                ? `/visitas-campo?inmueble=${encodeURIComponent(planner.selectedDetail.id_inmueble)}`
                : '/visitas-campo'
          }
          className="inline-flex h-8 items-center rounded-md border border-border bg-background px-3 font-medium text-foreground hover:bg-secondary"
        >
          Consultar inspecciones en BAQ Field
        </Link>
      </div>

      <ReportLink label="Preparar informe del plan" report={{
        tipo: 'prevencion', snapshot: bootstrap.catalog.snapshot, id_zona: planner.filters.id_zona || undefined,
        amenaza: planner.filters.amenaza !== 'all' ? planner.filters.amenaza : undefined,
      }} />

      {/* Confirmación cuando el usuario cambia de zona con selecciones previas en el borrador */}
      {planner.pendingZoneConflict ? (
        <div
          role="alertdialog"
          aria-labelledby="zone-conflict-title"
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-risk-high-border bg-risk-high-bg/35 p-4 text-xs text-foreground"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-4 w-4 shrink-0 text-risk-high-fg"
              aria-hidden="true"
            />
            <div>
              <p id="zone-conflict-title" className="font-semibold">
                Cambio a zona {planner.pendingZoneConflict.nextZoneId} con{' '}
                {planner.pendingZoneConflict.outOfScopeCount} selecciones de otra zona en
                Mi plan preventivo
              </p>
              <p className="mt-0.5 text-muted-foreground">
                La previsualización con estrategias en FastAPI opera sobre una sola zona.
                ¿Deseas limpiar las selecciones incompatibles fuera de{' '}
                {planner.pendingZoneConflict.nextZoneId}?
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() =>
                planner.applyZoneChange(
                  planner.pendingZoneConflict!.nextZoneId,
                  'prune_incompatible',
                )
              }
            >
              Cambiar zona y limpiar incompatibles
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                planner.applyZoneChange(
                  planner.pendingZoneConflict!.nextZoneId,
                  'keep',
                )
              }
            >
              Cambiar conservando borrador
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={planner.dismissZoneConflict}
            >
              Cancelar
            </Button>
          </div>
        </div>
      ) : null}

      {/* Distribución principal escritorio: Estrategias + Mapa + Detalle + Constructor */}
      <div className="grid min-w-0 gap-5 xl:grid-cols-12">
        <div className="min-w-0 space-y-5 xl:col-span-7">
          <PlannerMapPanel
            bootstrap={bootstrap}
            filters={planner.filters}
            selectedDetail={planner.selectedDetail}
            highlightedPropertyIds={highlightedPropertyIds}
            onSelectZone={(zoneId) => planner.updateFilter('id_zona', zoneId)}
            onSelectProperty={planner.selectPropertyOnMap}
          />

          <StrategyCatalogPanel
            strategies={planner.filteredStrategies}
            selectedStrategies={planner.selectedStrategies}
            activeZoneFilter={planner.filters.id_zona}
            onToggleStrategy={planner.toggleStrategy}
            onInspectStrategy={(strategy) =>
              planner.setSelectedDetail({ kind: 'strategy', strategy })
            }
          />
        </div>

        <div className="min-w-0 space-y-5 xl:col-span-5">
          <MeasureDetailCard
            detail={planner.selectedDetail}
            propertyDetail={planner.selectedPropertyDetail}
            propertyDetailLoading={planner.propertyDetailLoading}
            measuresCatalog={bootstrap.measuresCatalog}
            selectedStrategies={planner.selectedStrategies}
            selectedMeasureIds={planner.selectedMeasureIds}
            onToggleStrategy={planner.toggleStrategy}
            onToggleMeasure={planner.toggleMeasure}
            onInspectMeasure={(measure) =>
              planner.setSelectedDetail({ kind: 'measure', measure })
            }
            onClose={() => planner.setSelectedDetail(null)}
          />

          <PlanBuilderPanel
            selectedStrategies={planner.selectedStrategies}
            selectedMeasures={planner.selectedMeasuresDetails}
            draftConflictsMap={planner.draftConflictsMap}
            perfil={planner.perfil}
            acceptConditions={planner.acceptConditions}
            previewResult={planner.previewResult}
            previewLoading={planner.previewLoading}
            previewError={planner.previewError}
            previewStale={planner.previewStale}
            canSendToTwin={canSendToTwin}
            onChangePerfil={planner.setPerfil}
            onChangeAcceptConditions={planner.setAcceptConditions}
            onToggleStrategy={planner.toggleStrategy}
            onToggleMeasure={planner.toggleMeasure}
            onPreview={planner.runPreview}
            onReset={planner.resetDraft}
            onSendToTwin={() => {
              const payload = planner.buildTwinHandoff();
              if (!payload) return;
              setTwinHandoff(payload);
              navigate('/simulador');
            }}
            onSendToOptimizer={() => {
              const payload = planner.buildOptimizerHandoff();
              if (payload) {
                setOptimizerHandoff(payload);
              }
              navigate('/optimizacion');
            }}
          />
        </div>
      </div>

      {/* Modo avanzado plegable con las medidas individuales de PLAN-001 */}
      <AdvancedMeasuresPanel
        measures={planner.paginatedMeasures}
        totalCount={planner.filteredMeasures.length}
        page={planner.safePage}
        totalPages={planner.totalPages}
        selectedMeasureIds={planner.selectedMeasureIds}
        onPageChange={(nextPage) => planner.updateFilter('page', nextPage)}
        onToggleMeasure={planner.toggleMeasure}
        onInspectMeasure={(measure) =>
          planner.setSelectedDetail({ kind: 'measure', measure })
        }
      />
    </div>
  );
}
