import { useCallback, useMemo, useState } from 'react';
import { ClipboardList, History, Lock, Map, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import {
  OfficialSessionGate,
  OfficialSessionStatusBar,
} from '@/components/auth/OfficialSessionGate';
import { ErrorState } from '@/components/feedback/ErrorState';
import { LoadingState } from '@/components/feedback/LoadingState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PRIORIDAD_META } from '@/utils/contractMeta';
import { cn } from '@/utils/cn';
import { FieldDashboardHeader } from './FieldDashboardHeader';
import { FieldInboxTable, VISIT_STATUS_META } from './FieldInboxTable';
import { FieldInspectionMap } from './FieldInspectionMap';
import { FieldScheduleModal } from './FieldScheduleModal';
import { FieldVisitFormDrawer } from './FieldVisitFormDrawer';
import { useFieldVisits } from './useFieldVisits';

type ActiveTab = 'bandeja' | 'mapa' | 'historial';

export function FieldVisitsPage() {
  const { role, officialToken, setOfficialToken, clearOfficialToken } = useAppContext();
  const isFuncionario = role === 'funcionario';
  const [authError, setAuthError] = useState('');
  const [activeTab, setActiveTab] = useState<ActiveTab>('bandeja');

  const handleUnauthorized = useCallback(
    (message: string) => {
      setAuthError(message);
      clearOfficialToken();
    },
    [clearOfficialToken],
  );

  const field = useFieldVisits({
    token: officialToken,
    enabled: isFuncionario,
    onUnauthorized: handleUnauthorized,
  });

  const filterCatalogs = useMemo(() => {
    const localidades = new Set<string>();
    const zonas = new Set<string>();
    const barrios = new Set<string>();

    if (field.mapData) {
      for (const z of field.mapData.zonesGeoJSON.features) {
        if (z.properties.localidad) localidades.add(z.properties.localidad);
        if (z.properties.id_zona) zonas.add(z.properties.id_zona);
        for (const b of z.properties.barrios ?? []) barrios.add(b);
      }
      for (const p of field.mapData.records) {
        if (p.inmueble.localidad) localidades.add(p.inmueble.localidad);
        if (p.inmueble.barrio) barrios.add(p.inmueble.barrio);
        if (p.inmueble.id_zona_declarada) zonas.add(p.inmueble.id_zona_declarada);
      }
    }
    return {
      localidades: Array.from(localidades).sort(),
      zonas: Array.from(zonas).sort(),
      barrios: Array.from(barrios).sort(),
    };
  }, [field.mapData]);

  if (!isFuncionario) {
    return (
      <Card role="region" aria-label="Restricción operativa de BAQ Field">
        <CardContent className="flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <div className="rounded-lg border border-border bg-secondary p-2.5 text-primary">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="max-w-2xl space-y-1.5">
              <h1 className="text-lg font-semibold text-foreground">
                BAQ Field está reservado para funcionarios autorizados
              </h1>
              <p className="text-sm text-muted-foreground">
                La programación de visitas de campo y el registro de observaciones operativas por
                inmueble requieren autorización Bearer en FastAPI y permisos{' '}
                <code>field_visits:read</code> / <code>field_visits:write</code>.
              </p>
              <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                <span>La consulta ciudadana no expone visitas ni predios individuales.</span>
              </p>
            </div>
          </div>
          <Link
            to="/consulta-publica"
            className="inline-flex h-9 items-center rounded-md bg-primary px-3.5 text-xs font-medium text-primary-foreground hover:brightness-110"
          >
            Ir a Consulta pública
          </Link>
        </CardContent>
      </Card>
    );
  }

  if (!officialToken.trim()) {
    return (
      <OfficialSessionGate
        moduleName="BAQ Field"
        description="Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN) para consultar la bandeja priorizada de inspecciones, programar visitas y registrar observaciones en SQLite."
        error={authError}
        onConnect={(nextToken: string) => {
          setAuthError('');
          setOfficialToken(nextToken);
        }}
      />
    );
  }

  return (
    <div className="space-y-5">
      <OfficialSessionStatusBar
        onLogout={() => {
          setAuthError('');
          clearOfficialToken();
        }}
      />

      <FieldDashboardHeader indicators={field.indicators} />

      {field.error ? (
        <ErrorState
          title="No fue posible consultar BAQ Field"
          detail={field.error}
          onRetry={() => void field.refreshAll()}
        />
      ) : null}

      {/* Selector de subvistas */}
      <div
        role="tablist"
        aria-label="Vistas de BAQ Field"
        className="inline-flex flex-wrap gap-1 rounded-xl border border-border bg-card p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'bandeja'}
          onClick={() => setActiveTab('bandeja')}
          className={cn(
            'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition',
            activeTab === 'bandeja'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <ClipboardList className="h-4 w-4" aria-hidden="true" />
          Bandeja de visitas ({field.inboxTotal.toLocaleString('es-CO')})
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'mapa'}
          onClick={() => setActiveTab('mapa')}
          className={cn(
            'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition',
            activeTab === 'mapa'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Map className="h-4 w-4" aria-hidden="true" />
          Mapa de inspecciones
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'historial'}
          onClick={() => setActiveTab('historial')}
          className={cn(
            'inline-flex min-h-10 items-center gap-1.5 rounded-lg px-3.5 text-xs font-medium transition',
            activeTab === 'historial'
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <History className="h-4 w-4" aria-hidden="true" />
          Visitas registradas ({field.historyTotal.toLocaleString('es-CO')})
        </button>
      </div>

      {field.loading && !field.indicators ? (
        <LoadingState title="Consultando prioridades de RISK-001 y visitas registradas…" />
      ) : null}

      {activeTab === 'bandeja' && field.indicators ? (
        <FieldInboxTable
          items={field.inboxItems}
          total={field.inboxTotal}
          filters={field.filters}
          localidades={filterCatalogs.localidades}
          zonas={filterCatalogs.zonas}
          barrios={filterCatalogs.barrios}
          onFilterChange={field.updateFilter}
          onResetFilters={field.resetFilters}
          onOpenSchedule={(item) => void field.openScheduleForItem(item)}
          onOpenFieldForm={(visitId, item) => void field.openFieldFormForVisit(visitId, item)}
        />
      ) : null}

      {activeTab === 'mapa' ? (
        <FieldInspectionMap
          mapData={field.mapData}
          inboxItems={field.inboxItems}
          visitsHistory={field.visitsHistory}
          onOpenSchedule={(item) => void field.openScheduleForItem(item)}
          onOpenFieldForm={(visitId, item) => void field.openFieldFormForVisit(visitId, item)}
        />
      ) : null}

      {activeTab === 'historial' ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Visitas programadas y ejecutadas</CardTitle>
            <p className="text-xs text-muted-foreground">
              Registros persistidos en SQLite independiente del snapshot oficial ({field.historyTotal} total).
            </p>
          </CardHeader>
          <CardContent className="space-y-3">
            {field.visitsHistory.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Aún no se han programado visitas en la base de campo. Selecciona un inmueble en la
                bandeja o mapa para programar la primera inspección.
              </p>
            ) : (
              <div className="space-y-2.5">
                {field.visitsHistory.map((visit) => {
                  const statusMeta = VISIT_STATUS_META[visit.status];
                  const prioMeta = PRIORIDAD_META[visit.inspection_priority];
                  return (
                    <div
                      key={visit.id}
                      className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-card p-4 sm:flex-row sm:items-center"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-foreground">
                            {visit.property_id}
                          </span>
                          <Badge variant="outline">{visit.id}</Badge>
                          <Badge variant={statusMeta.badgeVariant}>{statusMeta.label}</Badge>
                          <span
                            className={cn(
                              'inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-semibold',
                              prioMeta.badgeClasses,
                            )}
                          >
                            {prioMeta.label}
                          </span>
                        </div>
                        <p className="text-xs text-foreground">
                          {visit.objective || visit.inspection_reason}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {visit.inmueble.barrio ?? '—'} · Programada:{' '}
                          {visit.scheduled_at?.slice(0, 10) ?? '—'}
                          {visit.visited_at ? ` · Realizada: ${visit.visited_at.slice(0, 10)}` : ''} · Actor:{' '}
                          {visit.created_by}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => void field.openFieldFormForVisit(visit.id)}
                          className="min-h-10"
                        >
                          Ficha / observaciones
                        </Button>
                        <Link
                          to={`/inmuebles/${encodeURIComponent(visit.property_id)}`}
                          className="inline-flex min-h-10 items-center rounded-md border border-border px-3 text-xs font-medium text-foreground hover:bg-secondary"
                        >
                          BAQ Explain
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      ) : null}

      <FieldScheduleModal
        open={field.drawerMode === 'schedule'}
        target={field.scheduleTarget}
        visit={field.activeVisit}
        busy={field.actionBusy}
        actionError={field.actionError}
        actionMessage={field.actionMessage}
        onClose={field.closeModals}
        onSchedule={field.submitSchedule}
        onUpdateVisit={field.submitUpdateVisit}
        onOpenFieldForm={(visitId, item) => void field.openFieldFormForVisit(visitId, item)}
      />

      <FieldVisitFormDrawer
        open={field.drawerMode === 'field'}
        visit={field.activeVisit}
        busy={field.actionBusy}
        actionError={field.actionError}
        actionMessage={field.actionMessage}
        onClose={field.closeModals}
        onSaveObservations={field.submitAddObservations}
        onFinalize={field.submitFinalizeVisit}
        onApproveReview={(visitId, status, reason) =>
          field.submitUpdateVisit(
            visitId,
            { status, reason },
            `Visita ${visitId} aprobada como revisada.`,
          )
        }
      />
    </div>
  );
}
