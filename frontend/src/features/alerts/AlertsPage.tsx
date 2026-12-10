import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Eye,
  Lock,
  Radio,
  RefreshCw,
  Send,
  ShieldAlert,
  UserX,
  Users,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppContext } from '@/app/providers/AppContext';
import {
  OfficialSessionGate,
  OfficialSessionStatusBar,
} from '@/components/auth/OfficialSessionGate';
import { ErrorState } from '@/components/feedback/ErrorState';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { ApiError } from '@/services/apiClient';
import { CITIZEN_LOCALITIES, type AlertLevel, type AlertSourceContext } from '@/features/citizen/types';
import {
  createOperationalAlert,
  loadOperationalAlertDetail,
  loadOperationalAlerts,
  loadOperationalRecipients,
  revokeCitizenDeviceSession,
  type OperationalAlertItem,
  type OperationalAlertsResponse,
  type OperationalRecipientItem,
} from './service';

const MANDATORY_DRILL_LABEL = 'SIMULACRO — BAQ Fusion. No corresponde a una emergencia real.';

function readMonitorProposal(): {
  isMonitor: boolean;
  title: string;
  message: string;
  zone: string;
  sourceContext: AlertSourceContext;
} {
  if (typeof window === 'undefined') {
    return {
      isMonitor: false,
      title: '',
      message: '',
      zone: '',
      sourceContext: { origen: 'manual' },
    };
  }
  const params = new URLSearchParams(window.location.search);
  if (params.get('origen') !== 'monitor') {
    return {
      isMonitor: false,
      title: '',
      message: '',
      zone: '',
      sourceContext: { origen: 'manual' },
    };
  }
  const zona = params.get('zona') ?? 'ZI-05';
  const estacion = params.get('estacion') ?? 'EST-01';
  const fecha = params.get('fecha') ?? '';
  const prec = params.get('precipitacion') ? Number(params.get('precipitacion')) : null;
  const umbral = params.get('umbral') ? Number(params.get('umbral')) : null;
  return {
    isMonitor: true,
    zone: zona,
    title: `Simulacro lluvia intensa · Zona ${zona}`,
    message: `Reproducción histórica sintética (RAIN-001) en zona ${zona}, estación ${estacion}${fecha ? ` (${fecha})` : ''}: precipitación ${prec ?? '—'} mm/h frente a umbral ${umbral ?? '—'} mm/h. Revisa recomendaciones preventivas.`,
    sourceContext: {
      origen: 'monitor',
      zona,
      estacion,
      fecha_historica: fecha || null,
      precipitacion_mm_h: prec,
      umbral_mm_h: umbral,
      es_reproduccion_sintetica: true,
    },
  };
}

export function AlertsPage() {
  const { role, officialToken, setOfficialToken, clearOfficialToken } = useAppContext();
  const isFuncionario = role === 'funcionario';
  const [authError, setAuthError] = useState('');

  const monitorSeed = useMemo(() => readMonitorProposal(), []);

  const [alertsResp, setAlertsResp] = useState<OperationalAlertsResponse | null>(null);
  const [recipients, setRecipients] = useState<OperationalRecipientItem[]>([]);
  const [selectedAlertDetail, setSelectedAlertDetail] = useState<OperationalAlertItem | null>(null);
  const selectedAlertIdRef = useRef<string | null>(null);
  selectedAlertIdRef.current = selectedAlertDetail?.id ?? null;
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Estado del compositor
  const [title, setTitle] = useState(monitorSeed.title);
  const [message, setMessage] = useState(monitorSeed.message);
  const [level, setLevel] = useState<AlertLevel>('preventiva');
  const [locality, setLocality] = useState<string>('Todas');
  const [zoneId, setZoneId] = useState(monitorSeed.zone);
  const [selectedRecipientIds, setSelectedRecipientIds] = useState<string[]>([]);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendNotice, setSendNotice] = useState<string | null>(null);

  const refreshData = useCallback(
    async (signal?: AbortSignal) => {
      if (!isFuncionario || !officialToken.trim()) return;
      try {
        const [aResp, rResp] = await Promise.all([
          loadOperationalAlerts(officialToken, signal),
          loadOperationalRecipients(officialToken, signal),
        ]);
        if (signal?.aborted) return;
        setAlertsResp(aResp);
        setRecipients(rResp.items);
        setError(null);

        const activeId = selectedAlertIdRef.current ?? aResp.items[0]?.id ?? null;
        if (activeId) {
          const detail = await loadOperationalAlertDetail(officialToken, activeId);
          if (!signal?.aborted) setSelectedAlertDetail(detail.alerta);
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          setAuthError('Sesión operativa inválida o sin permiso alerts:read.');
          clearOfficialToken();
          return;
        }
        setError(err instanceof Error ? err.message : 'Error consultando BAQ Alerts.');
      } finally {
        setLoading(false);
      }
    },
    [isFuncionario, officialToken, clearOfficialToken],
  );

  useEffect(() => {
    if (!isFuncionario || !officialToken.trim()) return;
    setLoading(true);
    const controller = new AbortController();
    void refreshData(controller.signal);

    // Refresco periódico discreto para confirmar recepciones y lecturas SSE en vivo
    const interval = window.setInterval(() => {
      void refreshData();
    }, 3000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [isFuncionario, officialToken, refreshData]);

  if (!isFuncionario) {
    return (
      <Card>
        <CardContent className="flex flex-col items-start justify-between gap-4 py-8 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Lock className="mt-1 h-5 w-5 text-primary" aria-hidden="true" />
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">Panel de alertas reservado a funcionarios</h1>
              <p className="text-sm text-muted-foreground">
                Los ciudadanos consultan sus avisos en{' '}
                <Link to="/ciudadano/alertas" className="underline text-primary">
                  BAQ Citizen (/ciudadano/alertas)
                </Link>
                .
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!officialToken.trim()) {
    return (
      <OfficialSessionGate
        moduleName="BAQ Alerts"
        description="Ingresa la credencial operativa Bearer de FastAPI (BAQ_OFFICIAL_TOKEN) para redactar, previsualizar y emitir simulacros SSE a dispositivos ciudadanos autorizados."
        error={authError}
        onConnect={(nextToken) => {
          setAuthError('');
          setOfficialToken(nextToken);
        }}
      />
    );
  }

  const toggleRecipient = (cid: string) => {
    setSelectedRecipientIds((prev) =>
      prev.includes(cid) ? prev.filter((item) => item !== cid) : [...prev, cid],
    );
  };

  const handleConfirmSend = async () => {
    setBusy(true);
    setSendError(null);
    setSendNotice(null);
    try {
      const res = await createOperationalAlert(officialToken, {
        title: title.trim(),
        message: message.trim(),
        level,
        locality,
        zone_id: zoneId.trim() || null,
        recipient_ids: selectedRecipientIds,
        confirmar_envio: true,
        source_context: monitorSeed.sourceContext,
      });
      setPreviewOpen(false);
      setTitle('');
      setMessage('');
      setSelectedAlertDetail(res.alerta);
      setSendNotice(
        `Alerta ${res.alerta.id} enviada a ${res.enviadas} destinatario(s) autorizado(s).`,
      );
      await refreshData();
    } catch (err) {
      setSendError(
        err instanceof Error ? err.message : 'No fue posible emitir la alerta de simulacro.',
      );
    } finally {
      setBusy(false);
    }
  };

  const resumen = alertsResp?.resumen;

  return (
    <div className="space-y-5">
      <OfficialSessionStatusBar
        onLogout={() => {
          setAuthError('');
          clearOfficialToken();
        }}
      />

      {/* Encabezado operativo */}
      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-5 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-primary">
              <Radio className="h-3.5 w-3.5" aria-hidden="true" />
              BAQ Alerts · Comunicación SSE en tiempo real
            </span>
            <Badge variant="pending">{MANDATORY_DRILL_LABEL}</Badge>
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Centro operativo de simulacros territoriales
          </h1>
          <p className="text-sm text-muted-foreground">
            Emite simulacros auditables por localidad a dispositivos ciudadanos autenticados mediante
            SSE, con confirmación real de recepción y lectura.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void refreshData()}
          disabled={loading}
          className="gap-1.5 self-start"
        >
          <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
          Actualizar panel
        </Button>
      </div>

      {error ? <ErrorState title="Error en BAQ Alerts" detail={error} onRetry={() => void refreshData()} /> : null}

      {/* KPIs en vivo */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Alertas creadas</span>
              <Bell className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen?.total_alertas ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Conexiones SSE activas</span>
              <Radio className="h-4 w-4 text-emerald-600" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen?.conexiones_activas ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Recepciones confirmadas</span>
              <Eye className="h-4 w-4 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen?.recepciones_confirmadas ?? 0} / {resumen?.total_entregas ?? 0}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Lecturas confirmadas</span>
              <CheckCheck className="h-4 w-4 text-risk-low-fg" aria-hidden="true" />
            </div>
            <p className="mt-2 tabular-nums text-2xl font-bold text-foreground">
              {resumen?.lecturas_confirmadas ?? 0} / {resumen?.total_entregas ?? 0}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-12">
        {/* Compositor de alerta */}
        <Card className="xl:col-span-7">
          <CardHeader>
            <CardTitle className="text-lg">Redactar alerta de simulacro</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {monitorSeed.isMonitor ? (
              <div className="rounded-lg border border-petrol-300 bg-accent/50 p-3 text-xs text-foreground">
                <strong>Propuesta desde BAQ Monitor (reproducción histórica sintética RAIN-001):</strong>{' '}
                zona {monitorSeed.sourceContext.zona}, estación {monitorSeed.sourceContext.estacion}.
                Requiere revisión y confirmación humana explícita antes de enviar.
              </div>
            ) : null}

            <div className="flex items-center gap-2 rounded-lg border border-amber-400/70 bg-amber-50/70 px-3 py-2 text-xs font-semibold text-slate-900 dark:border-amber-700 dark:bg-amber-950/40 dark:text-amber-100">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <span>Etiqueta obligatoria garantizada en servidor: {MANDATORY_DRILL_LABEL}</span>
            </div>

            {sendError ? (
              <div role="alert" className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-xs">
                {sendError}
              </div>
            ) : null}
            {sendNotice ? (
              <div role="status" className="rounded-lg border border-petrol-300 bg-accent/50 p-3 text-xs">
                {sendNotice}
              </div>
            ) : null}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Título de la alerta</span>
                <input
                  type="text"
                  aria-label="Título de la alerta"
                  value={title}
                  maxLength={120}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Simulacro preventivo de lluvias"
                  className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Nivel del aviso</span>
                <select
                  aria-label="Nivel del aviso"
                  value={level}
                  onChange={(e) => setLevel(e.target.value as AlertLevel)}
                  className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                >
                  <option value="informativa">Informativa</option>
                  <option value="preventiva">Preventiva</option>
                  <option value="alerta">Alerta de simulacro</option>
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Localidad objetivo</span>
                <select
                  aria-label="Localidad objetivo"
                  value={locality}
                  onChange={(e) => setLocality(e.target.value)}
                  className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                >
                  <option value="Todas">Todas las localidades</option>
                  {CITIZEN_LOCALITIES.map((loc) => (
                    <option key={loc.name} value={loc.name}>
                      {loc.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs">
                <span className="font-medium text-foreground">Zona referencial (opcional)</span>
                <input
                  type="text"
                  aria-label="Zona referencial"
                  value={zoneId}
                  onChange={(e) => setZoneId(e.target.value)}
                  placeholder="Ej. ZI-05"
                  className="min-h-10 w-full rounded-md border border-input bg-background px-3 text-xs text-foreground"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="font-medium text-foreground">Mensaje ciudadano</span>
              <textarea
                rows={3}
                aria-label="Mensaje ciudadano"
                value={message}
                maxLength={600}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Instrucciones claras sin datos personales."
                className="w-full rounded-md border border-input bg-background p-3 text-xs text-foreground"
              />
            </label>

            {/* Selección de destinatarios de prueba */}
            <div className="space-y-2">
              <span className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                <Users className="h-3.5 w-3.5" aria-hidden="true" />
                Destinatarios autorizados (si no seleccionas ninguno, aplica a todos los elegibles de la localidad)
              </span>
              {recipients.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No hay dispositivos ciudadanos configurados en <code>BAQ_CITIZEN_TOKENS</code>.
                </p>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {recipients.map((rec) => {
                    const checked = selectedRecipientIds.includes(rec.citizen_id);
                    return (
                      <div
                        key={rec.citizen_id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border p-2.5 text-xs"
                      >
                        <label className="flex cursor-pointer items-center gap-2">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRecipient(rec.citizen_id)}
                            className="h-4 w-4 accent-primary"
                          />
                          <div>
                            <p className="font-semibold text-foreground">{rec.citizen_id}</p>
                            <p className="text-[11px] text-muted-foreground">
                              {rec.locality} ·{' '}
                              {rec.session_revoked
                                ? 'Revocada'
                                : rec.consent_enabled
                                  ? rec.conectado_sse
                                    ? 'SSE en línea'
                                    : 'Desconectado'
                                  : 'Sin consentimiento'}
                            </p>
                          </div>
                        </label>

                        {!rec.session_revoked ? (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            title="Revocar sesión ciudadana"
                            onClick={() =>
                              void revokeCitizenDeviceSession(officialToken, rec.citizen_id).then(() =>
                                refreshData(),
                              )
                            }
                          >
                            <UserX className="h-3.5 w-3.5 text-destructive" aria-hidden="true" />
                          </Button>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {!previewOpen ? (
              <Button
                type="button"
                variant="primary"
                disabled={title.trim().length < 4 || message.trim().length < 10}
                onClick={() => setPreviewOpen(true)}
                className="gap-1.5"
              >
                <Eye className="h-4 w-4" aria-hidden="true" />
                Previsualizar alerta antes de enviar
              </Button>
            ) : (
              <div className="space-y-3 rounded-xl border-2 border-primary bg-accent/35 p-4 text-xs">
                <p className="font-bold uppercase text-primary">
                  Confirmación previa de envío (no automático)
                </p>
                <div className="rounded-lg border border-border bg-card p-3 space-y-1">
                  <Badge variant="pending">{MANDATORY_DRILL_LABEL}</Badge>
                  <p className="text-sm font-bold text-foreground">{title}</p>
                  <p className="text-foreground">{message}</p>
                  <p className="text-muted-foreground">
                    Localidad: {locality} · Nivel: {level} · Destinatarios:{' '}
                    {selectedRecipientIds.length > 0
                      ? selectedRecipientIds.join(', ')
                      : `Todos elegibles (${locality})`}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void handleConfirmSend()}
                    className="gap-1.5"
                  >
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Confirmar envío de simulacro
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={busy}
                    onClick={() => setPreviewOpen(false)}
                  >
                    Editar mensaje
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Historial y trazabilidad de entregas */}
        <Card className="xl:col-span-5">
          <CardHeader>
            <CardTitle className="text-lg">Historial y confirmaciones reales</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {!alertsResp?.items.length ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
                Aún no se han emitido alertas de simulacro.
              </p>
            ) : (
              <div className="space-y-2">
                {alertsResp.items.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      void loadOperationalAlertDetail(officialToken, item.id).then((res) =>
                        setSelectedAlertDetail(res.alerta),
                      )
                    }
                    className={`w-full rounded-lg border p-3 text-left text-xs transition ${
                      selectedAlertDetail?.id === item.id
                        ? 'border-primary bg-primary/10'
                        : 'border-border hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1">
                      <span className="font-mono font-bold text-foreground">{item.id}</span>
                      <Badge variant="petrol">{item.locality}</Badge>
                    </div>
                    <p className="mt-1 font-semibold text-foreground">{item.title}</p>
                    <p className="mt-1 text-[11px] text-muted-foreground">
                      Total: {item.resumen_entregas.total} · Recibidas:{' '}
                      {item.resumen_entregas.recibidas} · Leídas: {item.resumen_entregas.leidas}
                    </p>
                  </button>
                ))}
              </div>
            )}

            {selectedAlertDetail?.entregas ? (
              <div className="space-y-2 border-t border-border pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Estado por destinatario ({selectedAlertDetail.id})
                </h3>
                <ul className="space-y-1.5 text-xs">
                  {selectedAlertDetail.entregas.map((del) => (
                    <li
                      key={del.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/25 px-3 py-2"
                    >
                      <span className="font-mono font-semibold">{del.citizen_id}</span>
                      <Badge
                        variant={
                          del.status === 'leida'
                            ? 'info'
                            : del.status === 'recibida'
                              ? 'petrol'
                              : 'pending'
                        }
                      >
                        {del.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
