import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ShieldCheck, ShieldAlert, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { VISIT_STATUS_META } from './FieldInboxTable';
import type {
  FieldVisitDTO,
  FieldVisitStatus,
  HazardSignalCode,
  ObservationFieldName,
} from './types';

const OBSERVATION_OPTIONS: Record<
  ObservationFieldName,
  { label: string; choices: Array<{ value: string; label: string }> }
> = {
  estado_fisico_observado: {
    label: 'Estado físico observado',
    choices: [
      { value: 'consolidado', label: 'Consolidado' },
      { value: 'deterioro_moderado', label: 'Deterioro moderado' },
      { value: 'deterioro_severo', label: 'Deterioro severo' },
      { value: 'obra_en_curso', label: 'Obra en curso' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
  material_predominante: {
    label: 'Material predominante observado',
    choices: [
      { value: 'Bloque/concreto', label: 'Bloque/concreto' },
      { value: 'Mixto', label: 'Mixto' },
      { value: 'Madera', label: 'Madera' },
      { value: 'Bahareque', label: 'Bahareque' },
      { value: 'Materiales recuperados', label: 'Materiales recuperados' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
  estado_estructural: {
    label: 'Condición estructural',
    choices: [
      { value: 'Bueno', label: 'Bueno' },
      { value: 'Regular', label: 'Regular' },
      { value: 'Malo', label: 'Malo' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
  tiene_alcantarillado: {
    label: 'Condición de alcantarillado',
    choices: [
      { value: 'si', label: 'Disponible (Sí)' },
      { value: 'no', label: 'Sin conexión (No)' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
  tiene_muro_contencion: {
    label: 'Estado de muro de contención',
    choices: [
      { value: 'si_buen_estado', label: 'Sí, en buen estado' },
      { value: 'si_con_deterioro', label: 'Sí, con deterioro' },
      { value: 'no', label: 'No cuenta con muro' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
  senales_amenaza: {
    label: 'Señal principal en entorno',
    choices: [
      { value: 'sin_senales_visibles', label: 'Sin señales visibles' },
      { value: 'encharcamiento_o_socavacion', label: 'Encharcamiento o socavación' },
      { value: 'grietas_o_inestabilidad_talud', label: 'Grietas o inestabilidad de talud' },
      { value: 'cobertura_seca_o_quema_cercana', label: 'Cobertura seca o quema cercana' },
      { value: 'no_observado', label: 'No observado' },
      { value: 'no_aplica', label: 'No aplica' },
      { value: 'desconocido', label: 'Desconocido' },
    ],
  },
};

const HAZARD_SIGNAL_TAGS: Array<{ code: HazardSignalCode; label: string }> = [
  { code: 'socavacion_o_encharcamiento', label: 'Socavación o encharcamiento' },
  { code: 'grietas_terreno_o_talud', label: 'Grietas en terreno o talud' },
  { code: 'humedad_o_filtracion', label: 'Humedad o filtración' },
  { code: 'combustible_vegetal_cercano', label: 'Cobertura vegetal seca cercana' },
  { code: 'sin_senales_visibles', label: 'Sin señales visibles' },
  { code: 'no_observado', label: 'No observado' },
];

interface FieldVisitFormDrawerProps {
  open: boolean;
  visit: FieldVisitDTO | null;
  busy: boolean;
  actionError: string | null;
  actionMessage: string | null;
  onClose: () => void;
  onSaveObservations: (
    visitId: string,
    observations: Array<{
      field_name: ObservationFieldName;
      observed_value: string;
      observation: string;
    }>,
  ) => Promise<void>;
  onFinalize: (
    visitId: string,
    payload: {
      visited_at: string;
      observations: Array<{
        field_name: ObservationFieldName;
        observed_value: string;
        observation: string;
      }>;
      hazard_signals: HazardSignalCode[];
      technical_notes: string;
      recommendations: string;
      needs_specialist_review: boolean;
    },
  ) => Promise<void>;
  onApproveReview: (visitId: string, status: FieldVisitStatus, reason: string) => Promise<void>;
}

export function FieldVisitFormDrawer({
  open,
  visit,
  busy,
  actionError,
  actionMessage,
  onClose,
  onSaveObservations,
  onFinalize,
  onApproveReview,
}: FieldVisitFormDrawerProps) {
  const [visitedAt, setVisitedAt] = useState('2026-12-15');
  const [values, setValues] = useState<Record<ObservationFieldName, string>>({
    estado_fisico_observado: 'no_observado',
    material_predominante: 'no_observado',
    estado_estructural: 'no_observado',
    tiene_alcantarillado: 'no_observado',
    tiene_muro_contencion: 'no_observado',
    senales_amenaza: 'no_observado',
  });
  const [fieldNote, setFieldNote] = useState('');
  const [signals, setSignals] = useState<HazardSignalCode[]>([]);
  const [technicalNotes, setTechnicalNotes] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [needsSpecialist, setNeedsSpecialist] = useState(false);

  useEffect(() => {
    if (!visit) return;
    setVisitedAt(visit.visited_at?.slice(0, 10) || visit.scheduled_at?.slice(0, 10) || '2026-12-15');
    setSignals(visit.hazard_signals || []);
    setTechnicalNotes(visit.technical_notes || '');
    setRecommendations(visit.recommendations || '');
    setNeedsSpecialist(Boolean(visit.needs_specialist_review));
  }, [visit]);

  if (!open || !visit) return null;

  const isEditable = visit.status === 'programada' || visit.status === 'pendiente';
  const canApproveReview = visit.status === 'pendiente_revision' || visit.status === 'realizada';

  const collectObservationEntries = () =>
    (Object.keys(OBSERVATION_OPTIONS) as ObservationFieldName[]).map((field_name) => ({
      field_name,
      observed_value: values[field_name],
      observation: fieldNote.trim(),
    }));

  const toggleSignal = (code: HazardSignalCode) => {
    setSignals((prev) =>
      prev.includes(code) ? prev.filter((item) => item !== code) : [...prev, code],
    );
  };

  const content = (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="field-form-title"
      className="fixed inset-0 z-[70] flex justify-end bg-slate-950/60"
    >
      <div className="h-full w-full max-w-2xl overflow-y-auto border-l border-border bg-card p-4 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="petrol">{visit.property_id}</Badge>
              <Badge variant="outline">{visit.id}</Badge>
              <Badge variant={VISIT_STATUS_META[visit.status].badgeVariant}>
                {VISIT_STATUS_META[visit.status].label}
              </Badge>
            </div>
            <h2 id="field-form-title" className="mt-1.5 text-lg font-semibold text-foreground">
              Formulario técnico de campo
            </h2>
            <p className="text-xs text-muted-foreground">
              {visit.inmueble.barrio} · {visit.inmueble.localidad} · Zona {visit.inmueble.id_zona}
            </p>
          </div>
          <Button type="button" variant="ghost" size="sm" onClick={onClose} aria-label="Cerrar formulario">
            <X className="h-5 w-5" aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-4 space-y-4">
          {/* Aviso de privacidad obligatorio */}
          <div className="flex items-start gap-2 rounded-lg border border-petrol-200 bg-accent/45 p-3 text-xs text-foreground dark:border-petrol-800">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
            <p>
              <strong>Privacidad en terreno:</strong> registra únicamente condiciones físicas y
              señales del entorno. No ingreses nombres de habitantes, documentos, teléfonos,
              fotografías de personas ni ubicación personal.
            </p>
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

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void onFinalize(visit.id, {
                visited_at: visitedAt,
                observations: collectObservationEntries(),
                hazard_signals: signals,
                technical_notes: technicalNotes,
                recommendations,
                needs_specialist_review: needsSpecialist,
              });
            }}
          >
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Inmueble</span>
                <input
                  type="text"
                  readOnly
                  value={visit.property_id}
                  className="min-h-11 w-full rounded-md border border-input bg-muted/50 px-3 font-mono text-xs text-foreground"
                />
              </label>
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Fecha de inspección en campo</span>
                <input
                  type="date"
                  required
                  disabled={!isEditable}
                  value={visitedAt}
                  onChange={(e) => setVisitedAt(e.target.value)}
                  className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                />
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {(Object.keys(OBSERVATION_OPTIONS) as ObservationFieldName[]).map((field) => {
                const config = OBSERVATION_OPTIONS[field];
                return (
                  <label key={field} className="block space-y-1 text-xs">
                    <span className="font-medium text-foreground">{config.label}</span>
                    <select
                      disabled={!isEditable}
                      value={values[field]}
                      onChange={(e) =>
                        setValues((prev) => ({ ...prev, [field]: e.target.value }))
                      }
                      className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                    >
                      {config.choices.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-foreground">Detalle común de observaciones de campo</span>
              <input
                type="text"
                disabled={!isEditable}
                maxLength={600}
                value={fieldNote}
                onChange={(e) => setFieldNote(e.target.value)}
                placeholder="Ej. Verificación exterior de fachada, drenaje y entorno."
                className="min-h-11 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
              />
            </label>

            <div className="space-y-2">
              <span className="block text-xs font-medium text-foreground">
                Señales observadas relacionadas con amenazas
              </span>
              <div className="grid gap-2 sm:grid-cols-2">
                {HAZARD_SIGNAL_TAGS.map((tag) => {
                  const selected = signals.includes(tag.code);
                  return (
                    <button
                      key={tag.code}
                      type="button"
                      disabled={!isEditable}
                      aria-pressed={selected}
                      onClick={() => toggleSignal(tag.code)}
                      className={`min-h-11 rounded-lg border px-3 text-left text-xs font-medium transition ${
                        selected
                          ? 'border-primary bg-primary/10 text-foreground ring-1 ring-primary'
                          : 'border-border bg-background text-muted-foreground hover:bg-secondary'
                      }`}
                    >
                      {tag.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-foreground">Observaciones técnicas</span>
              <textarea
                rows={3}
                disabled={!isEditable}
                maxLength={1500}
                value={technicalNotes}
                onChange={(e) => setTechnicalNotes(e.target.value)}
                placeholder="Hallazgos físicos objetivos verificados durante la visita."
                className="w-full rounded-md border border-input bg-background p-3 text-xs text-foreground"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-foreground">Recomendaciones preventivas</span>
              <textarea
                rows={2}
                disabled={!isEditable}
                maxLength={1200}
                value={recommendations}
                onChange={(e) => setRecommendations(e.target.value)}
                placeholder="Acciones sugeridas para revisión técnica o planificación."
                className="w-full rounded-md border border-input bg-background p-3 text-xs text-foreground"
              />
            </label>

            <label className="flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg border border-border bg-muted/25 px-3 text-xs text-foreground">
              <input
                type="checkbox"
                disabled={!isEditable}
                checked={needsSpecialist}
                onChange={(e) => setNeedsSpecialist(e.target.checked)}
                className="h-4 w-4 accent-primary"
              />
              <span>Requiere revisión técnica especializada antes de actualizar catálogo</span>
            </label>

            {isEditable ? (
              <div className="grid gap-2.5 pt-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void onSaveObservations(visit.id, collectObservationEntries())}
                  className="min-h-11 w-full"
                >
                  Guardar observaciones parciales
                </Button>
                <Button type="submit" variant="primary" disabled={busy} className="min-h-11 w-full gap-1.5">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Finalizar visita
                </Button>
              </div>
            ) : null}
          </form>

          {canApproveReview ? (
            <div className="space-y-2 rounded-xl border border-amber-300/60 bg-amber-50/60 p-4 dark:border-amber-800 dark:bg-amber-950/30">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <ShieldAlert className="h-4 w-4 text-risk-high-fg" aria-hidden="true" />
                Revisión técnica posterior (permiso field_visits:review)
              </p>
              <p className="text-xs text-muted-foreground">
                Las observaciones permanecen trazables en SQLite sin sobrescribir el snapshot
                DATA-002 ni el puntaje RISK-001.
              </p>
              <Button
                type="button"
                variant="primary"
                disabled={busy}
                onClick={() =>
                  void onApproveReview(
                    visit.id,
                    'revisada',
                    'Revisión técnica aprobada en BAQ Field',
                  )
                }
                className="min-h-11 w-full sm:w-auto"
              >
                Marcar como revisada
              </Button>
            </div>
          ) : null}

          {/* Observaciones persistidas */}
          {visit.observations && visit.observations.length > 0 ? (
            <div className="space-y-2 border-t border-border pt-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Observaciones registradas ({visit.observations.length})
              </h3>
              <ul className="space-y-2">
                {visit.observations.map((obs) => (
                  <li
                    key={obs.id}
                    className="rounded-lg border border-border bg-secondary/20 p-2.5 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1 font-medium text-foreground">
                      <span>{OBSERVATION_OPTIONS[obs.field_name]?.label ?? obs.field_name}</span>
                      <Badge variant="outline">{obs.observed_value}</Badge>
                    </div>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Snapshot previo: {obs.previous_value ?? 'Sin registro'}
                      {obs.observation ? ` · ${obs.observation}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(content, document.body) : content;
}
