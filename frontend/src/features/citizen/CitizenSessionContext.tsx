import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAppContext } from '@/app/providers/AppContext';
import { ApiError } from '@/services/apiClient';
import {
  confirmCitizenRead,
  confirmCitizenReceived,
  consumeCitizenAlertStream,
  loadCitizenAlerts,
  loadCitizenProfile,
  updateCitizenPreferences,
} from './service';
import type {
  CitizenDeliveryItem,
  CitizenLocalityName,
  CitizenProfileDTO,
} from './types';

export type SseConnectionState =
  | 'disconnected'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'revoked';

interface CitizenSessionContextValue {
  citizenToken: string;
  clearCitizenSession: () => void;
  selectedLocality: CitizenLocalityName;
  setSelectedLocality: (loc: CitizenLocalityName) => void;
  profile: CitizenProfileDTO | null;
  deliveries: CitizenDeliveryItem[];
  unreadCount: number;
  sseState: SseConnectionState;
  latestIncoming: CitizenDeliveryItem | null;
  dismissIncoming: () => void;
  authError: string;
  loading: boolean;
  refreshAlerts: () => Promise<void>;
  markAsRead: (alertId: string) => Promise<void>;
  savePreferences: (payload: {
    locality?: CitizenLocalityName;
    consent_enabled?: boolean;
  }) => Promise<void>;
}

const CitizenSessionContext = createContext<CitizenSessionContextValue | undefined>(
  undefined,
);

export function CitizenSessionProvider({ children }: { children: ReactNode }) {
  const { session } = useAppContext();
  const citizenToken = session?.user.portal === 'citizen' ? `user:${session.user.id}` : '';
  return <CitizenAccountSession key={citizenToken} citizenToken={citizenToken}>{children}</CitizenAccountSession>;
}

function CitizenAccountSession({ children, citizenToken }: { children: ReactNode; citizenToken: string }) {
  const { clearSession } = useAppContext();
  const [selectedLocality, setSelectedLocality] =
    useState<CitizenLocalityName>('Riomar');
  const [profile, setProfile] = useState<CitizenProfileDTO | null>(null);
  const [deliveries, setDeliveries] = useState<CitizenDeliveryItem[]>([]);
  const [sseState, setSseState] = useState<SseConnectionState>('disconnected');
  const [latestIncoming, setLatestIncoming] = useState<CitizenDeliveryItem | null>(
    null,
  );
  const [authError, setAuthError] = useState('');
  const [loading, setLoading] = useState(false);

  const lastEventIdRef = useRef<string | null>(null);
  const seenDeliveryIdsRef = useRef<Set<string>>(new Set());

  const clearCitizenSession = useCallback(() => {
    clearSession();
    setProfile(null);
    setDeliveries([]);
    setLatestIncoming(null);
    setSseState('disconnected');
    lastEventIdRef.current = null;
    seenDeliveryIdsRef.current.clear();
  }, [clearSession]);

  const mergeAndConfirmDelivery = useCallback(
    async (incoming: CitizenDeliveryItem, token: string) => {
      seenDeliveryIdsRef.current.add(incoming.delivery_id);

      let confirmed = incoming;
      if (incoming.delivery_status === 'pendiente') {
        try {
          const ack = await confirmCitizenReceived(token, incoming.alert.id);
          confirmed = ack.entrega;
        } catch {
          // Mantener entrega visible si falla confirmación temporal
        }
      }

      setDeliveries((prev) => {
        const idx = prev.findIndex((item) => item.delivery_id === confirmed.delivery_id);
        if (idx === -1) {
          return [confirmed, ...prev];
        }
        const copy = [...prev];
        copy[idx] = confirmed;
        return copy;
      });
      setLatestIncoming(confirmed);
    },
    [],
  );

  const refreshAlerts = useCallback(async () => {
    if (!citizenToken) return;
    setLoading(true);
    try {
      const [profResp, alertsResp] = await Promise.all([
        loadCitizenProfile(citizenToken),
        loadCitizenAlerts(citizenToken),
      ]);
      setProfile(profResp.perfil);
      setSelectedLocality(profResp.perfil.locality);

      // Confirmar recepción real para entregas aún en 'pendiente' cuando abre historial
      const updatedItems = await Promise.all(
        alertsResp.items.map(async (item) => {
          seenDeliveryIdsRef.current.add(item.delivery_id);
          if (item.delivery_status === 'pendiente') {
            try {
              const ack = await confirmCitizenReceived(citizenToken, item.alert.id);
              return ack.entrega;
            } catch {
              return item;
            }
          }
          return item;
        }),
      );
      setDeliveries(updatedItems);
      setAuthError('');
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        setAuthError('Sesión ciudadana inválida o revocada.');
        clearCitizenSession();
        setSseState('revoked');
      }
    } finally {
      setLoading(false);
    }
  }, [citizenToken, clearCitizenSession]);

  useEffect(() => {
    if (!citizenToken) {
      setSseState('disconnected');
      setProfile(null);
      setDeliveries([]);
      setLatestIncoming(null);
      setAuthError('');
      return;
    }

    void refreshAlerts();

    const controller = new AbortController();
    let reconnectTimer: number | undefined;
    let attempt = 0;

    const connectLoop = async () => {
      if (controller.signal.aborted) return;
      setSseState(attempt === 0 ? 'connecting' : 'reconnecting');

      try {
        await consumeCitizenAlertStream(citizenToken, {
          lastEventId: lastEventIdRef.current,
          signal: controller.signal,
          onConnected: () => {
            attempt = 0;
            setSseState('connected');
          },
          onAlert: (delivery, eventId) => {
            if (eventId) lastEventIdRef.current = eventId;
            if (
              seenDeliveryIdsRef.current.has(delivery.delivery_id) &&
              delivery.delivery_status !== 'pendiente'
            ) {
              return;
            }
            void mergeAndConfirmDelivery(delivery, citizenToken);
          },
          onRevoked: () => {
            setAuthError('Tu sesión fue revocada desde el centro operativo.');
            clearCitizenSession();
            setSseState('revoked');
            controller.abort();
          },
        });
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err instanceof ApiError && err.status === 401) {
          setAuthError('Credencial ciudadana rechazada o revocada.');
          clearCitizenSession();
          setSseState('revoked');
          return;
        }
      }

      if (!controller.signal.aborted) {
        attempt += 1;
        setSseState('reconnecting');
        const delayMs = Math.min(8000, 1000 * 2 ** Math.min(attempt, 3));
        reconnectTimer = window.setTimeout(() => {
          void connectLoop();
        }, delayMs);
      }
    };

    void connectLoop();

    return () => {
      controller.abort();
      if (reconnectTimer) window.clearTimeout(reconnectTimer);
    };
  }, [citizenToken, refreshAlerts, mergeAndConfirmDelivery, clearCitizenSession]);

  const markAsRead = useCallback(
    async (alertId: string) => {
      if (!citizenToken) return;
      const res = await confirmCitizenRead(citizenToken, alertId);
      setDeliveries((prev) =>
        prev.map((item) =>
          item.delivery_id === res.entrega.delivery_id ? res.entrega : item,
        ),
      );
      if (latestIncoming?.alert.id === alertId) {
        setLatestIncoming(null);
      }
    },
    [citizenToken, latestIncoming],
  );

  const savePreferences = useCallback(
    async (payload: { locality?: CitizenLocalityName; consent_enabled?: boolean }) => {
      if (!citizenToken) {
        if (payload.locality) setSelectedLocality(payload.locality);
        return;
      }
      const res = await updateCitizenPreferences(citizenToken, payload);
      setProfile(res.perfil);
      setSelectedLocality(res.perfil.locality);
    },
    [citizenToken],
  );

  const unreadCount = useMemo(
    () => deliveries.filter((d) => d.delivery_status !== 'leida').length,
    [deliveries],
  );

  const value = useMemo<CitizenSessionContextValue>(
    () => ({
      citizenToken,
      clearCitizenSession,
      selectedLocality,
      setSelectedLocality,
      profile,
      deliveries,
      unreadCount,
      sseState,
      latestIncoming,
      dismissIncoming: () => setLatestIncoming(null),
      authError,
      loading,
      refreshAlerts,
      markAsRead,
      savePreferences,
    }),
    [
      citizenToken,
      clearCitizenSession,
      selectedLocality,
      profile,
      deliveries,
      unreadCount,
      sseState,
      latestIncoming,
      authError,
      loading,
      refreshAlerts,
      markAsRead,
      savePreferences,
    ],
  );

  return (
    <CitizenSessionContext.Provider value={value}>
      {children}
    </CitizenSessionContext.Provider>
  );
}

export function useCitizenSession() {
  const ctx = useContext(CitizenSessionContext);
  if (!ctx) {
    throw new Error('useCitizenSession debe usarse dentro de CitizenSessionProvider.');
  }
  return ctx;
}
