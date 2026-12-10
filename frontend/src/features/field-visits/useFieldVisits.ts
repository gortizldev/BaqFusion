import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '@/services/apiClient';
import { loadOperationalMapData, type OperationalMapDataResult } from '@/services/mapService';
import {
  addFieldObservations,
  createFieldVisit,
  finalizeFieldVisit,
  loadFieldInbox,
  loadFieldIndicators,
  loadFieldVisitDetail,
  loadFieldVisits,
  updateFieldVisit,
} from './service';
import type {
  FieldInboxFilters,
  FieldIndicatorsDTO,
  FieldPendingItem,
  FieldVisitDTO,
  FieldVisitStatus,
  HazardSignalCode,
  ObservationFieldName,
} from './types';

function readInitialUrlParams(): {
  buscar: string;
  id_zona: string;
  preselectInmueble: string | null;
  accion: string | null;
} {
  if (typeof window === 'undefined') {
    return { buscar: '', id_zona: '', preselectInmueble: null, accion: null };
  }
  const params = new URLSearchParams(window.location.search);
  const inmueble = params.get('inmueble')?.trim() || null;
  const zona = params.get('zona')?.trim() || '';
  const accion = params.get('accion')?.trim() || null;
  return {
    buscar: inmueble ?? '',
    id_zona: zona,
    preselectInmueble: inmueble,
    accion,
  };
}

const DEFAULT_FILTERS: FieldInboxFilters = {
  buscar: '',
  localidad: '',
  barrio: '',
  id_zona: '',
  amenaza: '',
  prioridad: '',
  estado: '',
  calidad_datos: '',
  pagina: 1,
  limite: 25,
};

interface UseFieldVisitsOptions {
  sessionUserId: string;
  enabled: boolean;
  onUnauthorized: (message: string) => void;
}

export function useFieldVisits({ sessionUserId, enabled, onUnauthorized }: UseFieldVisitsOptions) {
  const initialUrl = useRef(readInitialUrlParams());
  const [filters, setFilters] = useState<FieldInboxFilters>(() => ({
    ...DEFAULT_FILTERS,
    buscar: initialUrl.current.buscar,
    id_zona: initialUrl.current.id_zona,
  }));

  const [indicators, setIndicators] = useState<FieldIndicatorsDTO | null>(null);
  const [inboxItems, setInboxItems] = useState<FieldPendingItem[]>([]);
  const [inboxTotal, setInboxTotal] = useState(0);
  const [visitsHistory, setVisitsHistory] = useState<FieldVisitDTO[]>([]);
  const [historyTotal, setHistoryTotal] = useState(0);
  const [mapData, setMapData] = useState<OperationalMapDataResult | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Estado de modales / drawers
  const [scheduleTarget, setScheduleTarget] = useState<FieldPendingItem | null>(null);
  const [activeVisit, setActiveVisit] = useState<FieldVisitDTO | null>(null);
  const [drawerMode, setDrawerMode] = useState<'field' | 'schedule' | null>(null);

  const handleApiError = useCallback(
    (err: unknown, fallbackMessage: string): string => {
      if (err instanceof ApiError && err.status === 401) {
        const msg = 'La sesión operativa expiró o la credencial no es válida.';
        onUnauthorized(msg);
        return msg;
      }
      if (err instanceof ApiError && err.status === 403) {
        return 'No cuentas con permisos suficientes para gestionar visitas de campo.';
      }
      if (err instanceof ApiError && err.status === 503) {
        return 'El snapshot territorial no está disponible en el servidor.';
      }
      if (err instanceof Error && err.message) {
        return err.message;
      }
      return fallbackMessage;
    },
    [onUnauthorized],
  );

  const refreshAll = useCallback(
    async (signal?: AbortSignal) => {
      if (!enabled || !sessionUserId.trim()) {
        setIndicators(null);
        setInboxItems([]);
        setInboxTotal(0);
        setVisitsHistory([]);
        setMapData(null);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [indResp, inboxResp, histResp] = await Promise.all([
          loadFieldIndicators(sessionUserId, signal),
          loadFieldInbox(sessionUserId, filters, signal),
          loadFieldVisits(sessionUserId, { pagina: 1, limite: 50 }, signal),
        ]);
        if (signal?.aborted) return;
        setIndicators(indResp);
        setInboxItems(inboxResp.items);
        setInboxTotal(inboxResp.paginacion.total);
        setVisitsHistory(histResp.items);
        setHistoryTotal(histResp.paginacion.total);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(handleApiError(err, 'No fue posible consultar la bandeja de BAQ Field.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [enabled, sessionUserId, filters, handleApiError],
  );

  useEffect(() => {
    if (!enabled || !sessionUserId.trim()) {
      setMapData(null);
      return;
    }
    let cancelled = false;
    void loadOperationalMapData(sessionUserId, { hazard: 'all' })
      .then((opMap) => {
        if (!cancelled) setMapData(opMap);
      })
      .catch(() => {
        // El mapa de inspecciones gestionará reintento si falla la carga diferida.
      });
    return () => {
      cancelled = true;
    };
  }, [enabled, sessionUserId]);

  useEffect(() => {
    const controller = new AbortController();
    void refreshAll(controller.signal);
    return () => controller.abort();
  }, [refreshAll]);

  // Abrir automáticamente ficha de programación si llegó ?inmueble=...&accion=programar
  const handledPrefillRef = useRef(false);
  useEffect(() => {
    if (handledPrefillRef.current || inboxItems.length === 0) return;
    const preId = initialUrl.current.preselectInmueble;
    if (!preId) return;
    const match = inboxItems.find((item) => item.id_inmueble === preId);
    if (!match) return;
    handledPrefillRef.current = true;
    setScheduleTarget(match);
    if (initialUrl.current.accion === 'campo' && match.visita_id) {
      void loadFieldVisitDetail(sessionUserId, match.visita_id)
        .then((res) => {
          setActiveVisit(res.visita);
          setDrawerMode('field');
        })
        .catch(() => {
          setDrawerMode('schedule');
        });
    } else {
      setDrawerMode('schedule');
    }
  }, [inboxItems, sessionUserId]);

  const updateFilter = useCallback(
    <K extends keyof FieldInboxFilters>(key: K, value: FieldInboxFilters[K]) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        pagina: key === 'pagina' ? (value as number) : 1,
      }));
    },
    [],
  );

  const resetFilters = useCallback(() => {
    setFilters(DEFAULT_FILTERS);
  }, []);

  const openScheduleForItem = useCallback(
    async (item: FieldPendingItem) => {
      setActionError(null);
      setActionMessage(null);
      setScheduleTarget(item);
      if (item.visita_id) {
        try {
          const detail = await loadFieldVisitDetail(sessionUserId, item.visita_id);
          setActiveVisit(detail.visita);
        } catch (err) {
          setActionError(handleApiError(err, 'No se pudo cargar el detalle de la visita.'));
          setActiveVisit(null);
        }
      } else {
        setActiveVisit(null);
      }
      setDrawerMode('schedule');
    },
    [sessionUserId, handleApiError],
  );

  const openFieldFormForVisit = useCallback(
    async (visitId: string, item?: FieldPendingItem) => {
      setActionError(null);
      setActionMessage(null);
      if (item) setScheduleTarget(item);
      try {
        const detail = await loadFieldVisitDetail(sessionUserId, visitId);
        setActiveVisit(detail.visita);
        setDrawerMode('field');
      } catch (err) {
        setActionError(handleApiError(err, 'No se pudo cargar el formulario de campo.'));
      }
    },
    [sessionUserId, handleApiError],
  );

  const closeModals = useCallback(() => {
    setDrawerMode(null);
    setActionError(null);
  }, []);

  const submitSchedule = useCallback(
    async (payload: {
      property_id: string;
      scheduled_at: string;
      objective: string;
      planning_notes: string;
    }) => {
      setActionBusy(true);
      setActionError(null);
      setActionMessage(null);
      try {
        const res = await createFieldVisit(sessionUserId, payload);
        setActiveVisit(res.visita);
        setActionMessage(`Visita ${res.visita.id} programada para ${payload.property_id}.`);
        await refreshAll();
      } catch (err) {
        setActionError(handleApiError(err, 'No fue posible programar la visita.'));
      } finally {
        setActionBusy(false);
      }
    },
    [sessionUserId, refreshAll, handleApiError],
  );

  const submitUpdateVisit = useCallback(
    async (
      visitId: string,
      payload: {
        status?: FieldVisitStatus;
        scheduled_at?: string;
        objective?: string;
        planning_notes?: string;
        reason?: string;
      },
      successText: string,
    ) => {
      setActionBusy(true);
      setActionError(null);
      setActionMessage(null);
      try {
        const res = await updateFieldVisit(sessionUserId, visitId, payload);
        setActiveVisit(res.visita);
        setActionMessage(successText);
        await refreshAll();
      } catch (err) {
        setActionError(handleApiError(err, 'No fue posible actualizar la visita.'));
      } finally {
        setActionBusy(false);
      }
    },
    [sessionUserId, refreshAll, handleApiError],
  );

  const submitAddObservations = useCallback(
    async (
      visitId: string,
      observations: Array<{
        field_name: ObservationFieldName;
        observed_value: string;
        observation: string;
      }>,
      reason?: string,
    ) => {
      setActionBusy(true);
      setActionError(null);
      setActionMessage(null);
      try {
        const res = await addFieldObservations(sessionUserId, visitId, { observations, reason });
        setActiveVisit(res.visita);
        setActionMessage(
          `Se registraron ${observations.length} observación(es) para revisión técnica posterior.`,
        );
        await refreshAll();
      } catch (err) {
        setActionError(handleApiError(err, 'No fue posible guardar las observaciones.'));
      } finally {
        setActionBusy(false);
      }
    },
    [sessionUserId, refreshAll, handleApiError],
  );

  const submitFinalizeVisit = useCallback(
    async (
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
    ) => {
      setActionBusy(true);
      setActionError(null);
      setActionMessage(null);
      try {
        const res = await finalizeFieldVisit(sessionUserId, visitId, payload);
        setActiveVisit(res.visita);
        setActionMessage(
          res.visita.status === 'pendiente_revision'
            ? `Visita ${res.visita.id} finalizada y enviada a revisión técnica.`
            : `Visita ${res.visita.id} finalizada correctamente.`,
        );
        await refreshAll();
      } catch (err) {
        setActionError(handleApiError(err, 'No fue posible finalizar la visita de campo.'));
      } finally {
        setActionBusy(false);
      }
    },
    [sessionUserId, refreshAll, handleApiError],
  );

  return {
    filters,
    updateFilter,
    resetFilters,
    indicators,
    inboxItems,
    inboxTotal,
    visitsHistory,
    historyTotal,
    mapData,
    loading,
    error,
    actionBusy,
    actionMessage,
    actionError,
    scheduleTarget,
    activeVisit,
    drawerMode,
    openScheduleForItem,
    openFieldFormForVisit,
    closeModals,
    refreshAll,
    submitSchedule,
    submitUpdateVisit,
    submitAddObservations,
    submitFinalizeVisit,
  };
}
