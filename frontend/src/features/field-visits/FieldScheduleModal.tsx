import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, ClipboardEdit, ExternalLink, History, X, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { VISIT_STATUS_META } from './FieldInboxTable';
import type { FieldPendingItem, FieldVisitDTO, FieldVisitStatus } from './types';

interface FieldScheduleModalProps {
  open: boolean;
  target: FieldPendingItem | null;
  visit: FieldVisitDTO | null;
  busy: boolean;
  actionError: string | null;
  actionMessage: string | null;
  onClose: () => void;
  onSchedule: (payload: {
    property_id: string;
    scheduled_at: string;
    objective: string;
    planning_notes: string;
  }) => Promise<void>;
  onUpdateVisit: (
    visitId: string,
    payload: {
      status?: FieldVisitStatus;
      scheduled_at?: string;
      objective?: string;
      planning_notes?: string;
      reason?: string;
    },
    successText: string,
  ) => Promise<void>;
  onOpenFieldForm: (visitId: string, item?: FieldPendingItem) => void;
}

export function FieldScheduleModal({
  open,
  target,
  visit,
  busy,
  actionError,
  actionMessage,
  onClose,
  onSchedule,
  onUpdateVisit,
  onOpenFieldForm,
}: FieldScheduleModalProps) {
  const [scheduledAt, setScheduledAt] = useState('2026-12-15');
  const [objective, setObjective] = useState('');
  const [planningNotes, setPlanningNotes] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelBox, setShowCancelBox] = useState(false);

  useEffect(() => {
    if (!open) return;
    setScheduledAt(visit?.scheduled_at?.slice(0, 10) || '2026-12-15');
    setObjective(
      visit?.objective || target?.motivo_inspeccion || 'Verificación técnica en terreno',
    );
    setPlanningNotes(visit?.planning_notes || '');
    setCancelReason('');
    setShowCancelBox(false);
  }, [open, target, visit]);

  if (!open || (!target && !visit)) return null;

  const propertyId = visit?.property_id ?? target?.id_inmueble ?? '';
  const zoneId = visit?.inmueble.id_zona ?? target?.id_zona ?? '';
  const barrio = visit?.inmueble.barrio ?? target?.barrio ?? '';
  const canModifySchedule =
    !visit || visit.status === 'programada' || visit.status === 'cancelada';

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-schedule-title"
      className="fixed inset-0 z-[70] flex items-end justify-center bg-slate-950/60 p-0 sm:items-center sm:p-4"
    >
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-border bg-card p-5 shadow-xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="petrol">{propertyId}</Badge>
              {visit ? (
                <Badge variant={VISIT_STATUS_META[visit.status].badgeVariant}>
                  {VISIT_STATUS_META[visit.status].label}
                </Badge>
              ) : (
                <Badge variant="outline">Sin visita activa</Badge>
              )}
            </div>
            <h2 id="field-schedule-title" className="mt-1.5 text-lg font-semibold text-foreground">
              Programación e historial de inspección
            </h2>
            <p className="text-xs text-muted-foreground">
              {barrio} · Zona {zoneId} · Responsable registrado mediante identidad operativa en servidor
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar">
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Enlaces cruzados */}
          <div className="flex flex-wrap gap-2">
            <Link
              to={`/inmuebles/${encodeURIComponent(propertyId)}`}
              className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-secondary"
            >
              <span>Consultar BAQ Explain</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
            {zoneId ? (
              <Link
                to={`/planes-prevencion?zona=${encodeURIComponent(zoneId)}&inmueble=${encodeURIComponent(propertyId)}`}
                className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-3 text-xs font-medium text-foreground hover:bg-secondary"
              >
                <span>Ver medidas en BAQ Planner</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            ) : null}
            {visit && (visit.status === 'programada' || visit.status === 'pendiente_revision' || visit.status === 'realizada' || visit.status === 'revisada') ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => onOpenFieldForm(visit.id, target ?? undefined)}
                className="gap-1.5"
              >
                <ClipboardEdit className="h-3.5 w-3.5" aria-hidden="true" />
                Abrir formulario de campo
              </Button>
            ) : null}
          </div>

          {actionError ? (
            <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs text-foreground">
              {actionError}
            </div>
          ) : null}
          {actionMessage ? (
            <div role="status" className="rounded-lg border border-petrol-300 bg-accent/50 p-3 text-xs text-foreground dark:border-petrol-700">
              {actionMessage}
            </div>
          ) : null}

          {/* Formulario programar / reprogramar */}
          {canModifySchedule ? (
            <form
              className="space-y-3 rounded-xl border border-border bg-muted/25 p-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!visit) {
                  void onSchedule({
                    property_id: propertyId,
                    scheduled_at: scheduledAt,
                    objective,
                    planning_notes: planningNotes,
                  });
                } else {
                  void onUpdateVisit(
                    visit.id,
                    {
                      status: visit.status === 'cancelada' ? 'programada' : undefined,
                      scheduled_at: scheduledAt,
                      objective,
                      planning_notes: planningNotes,
                      reason:
                        visit.status === 'cancelada'
                          ? 'Reapertura de visita cancelada'
                          : `Reprogramada para ${scheduledAt}`,
                    },
                    `Visita ${visit.id} actualizada para ${scheduledAt}.`,
                  );
                }
              }}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-foreground">Fecha programada</span>
                  <input
                    type="date"
                    required
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                  />
                </label>
                <label className="block space-y-1 text-xs">
                  <span className="font-medium text-foreground">Objetivo de inspección</span>
                  <input
                    type="text"
                    required
                    maxLength={400}
                    value={objective}
                    onChange={(e) => setObjective(e.target.value)}
                    placeholder="Ej. Verificar condiciones estructurales y vigencia"
                    className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                  />
                </label>
              </div>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Observaciones de planificación</span>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={planningNotes}
                  onChange={(e) => setPlanningNotes(e.target.value)}
                  placeholder="Indicaciones operativas o variables a verificar sin incluir datos personales."
                  className="w-full rounded-md border border-input bg-background p-2.5 text-xs text-foreground"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <Button type="submit" variant="primary" disabled={busy} className="min-h-11 gap-1.5">
                  <CalendarClock className="h-4 w-4" aria-hidden="true" />
                  {visit
                    ? visit.status === 'cancelada'
                      ? 'Volver a programar'
                      : 'Guardar reprogramación'
                    : 'Programar visita'}
                </Button>

                {visit && visit.status === 'programada' ? (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setShowCancelBox((v) => !v)}
                    className="min-h-11 gap-1.5 text-destructive"
                  >
                    <XCircle className="h-4 w-4" aria-hidden="true" />
                    Cancelar visita
                  </Button>
                ) : null}
              </div>
            </form>
          ) : null}

          {showCancelBox && visit ? (
            <div className="space-y-2 rounded-xl border border-destructive/40 bg-destructive/5 p-3.5">
              <label className="block space-y-1 text-xs">
                <span className="font-semibold text-foreground">Motivo de cancelación obligatorio</span>
                <input
                  type="text"
                  value={cancelReason}
                  onChange={(e) => setCancelReason(e.target.value)}
                  placeholder="Ej. Acceso bloqueado o reprogramación de sector"
                  className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                />
              </label>
              <Button
                type="button"
                variant="outline"
                disabled={busy || !cancelReason.trim()}
                onClick={() =>
                  void onUpdateVisit(
                    visit.id,
                    { status: 'cancelada', reason: cancelReason.trim() },
                    `Visita ${visit.id} cancelada.`,
                  )
                }
              >
                Confirmar cancelación
              </Button>
            </div>
          ) : null}

          {/* Bitácora / historial de eventos */}
          <div className="space-y-2 border-t border-border pt-3">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <History className="h-3.5 w-3.5" aria-hidden="true" />
              Historial de gestión
            </h3>
            {visit?.events && visit.events.length > 0 ? (
              <ul className="space-y-2">
                {visit.events.map((evt) => (
                  <li
                    key={evt.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-secondary/25 px-3 py-2 text-xs"
                  >
                    <div>
                      <span className="font-semibold capitalize text-foreground">
                        {evt.event_type.replace('_', ' ')}
                      </span>
                      {evt.reason ? (
                        <span className="text-muted-foreground"> · {evt.reason}</span>
                      ) : null}
                    </div>
                    <span className="tabular-nums text-[11px] text-muted-foreground">
                      {evt.actor_id} · {evt.timestamp.slice(0, 16).replace('T', ' ')}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted-foreground">
                Sin eventos registrados todavía para este inmueble.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
