import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { clearAuthClientState, fetchJson, setAuthSessionActive, setCsrfToken } from '@/services/apiClient';
import { clearDashboardCache } from '@/services/dashboardService';
import { clearMapServiceCache } from '@/services/mapService';
import { clearPropertiesCache } from '@/services/propertiesService';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';
import type { OptimizerHandoffPayload, TwinHandoffPayload } from '@/types/session';

export interface ServerSession {
  user: { id: string; email: string; portal: 'government' | 'citizen' };
  roles: string[];
  permissions: string[];
}

function isServerSession(value: unknown): value is ServerSession {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<ServerSession>;
  return Boolean(candidate.user && typeof candidate.user.id === 'string'
    && typeof candidate.user.email === 'string'
    && (candidate.user.portal === 'government' || candidate.user.portal === 'citizen')
    && Array.isArray(candidate.roles) && candidate.roles.every((role) => typeof role === 'string')
    && Array.isArray(candidate.permissions) && candidate.permissions.every((permission) => typeof permission === 'string'));
}

export type AuthStatus = 'loading' | 'anonymous' | 'authenticated' | 'expired' | 'error';

interface AppContextValue {
  selectedHazard: HazardType;
  setSelectedHazard: (hazard: HazardType) => void;
  role: UserRole;
  sessionUserId: string;
  clearSession: () => void;
  authStatus: AuthStatus;
  session: ServerSession | null;
  permissions: ReadonlySet<string>;
  login: (email: string, password: string) => Promise<ServerSession>;
  registerCitizen: (email: string, password: string) => Promise<ServerSession>;
  logout: () => Promise<void>;
  uiPreviewState: UiPreviewState;
  setUiPreviewState: (state: UiPreviewState) => void;
  twinHandoff: TwinHandoffPayload | null;
  setTwinHandoff: (payload: TwinHandoffPayload | null) => void;
  clearTwinHandoff: () => void;
  optimizerHandoff: OptimizerHandoffPayload | null;
  setOptimizerHandoff: (payload: OptimizerHandoffPayload | null) => void;
  clearOptimizerHandoff: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);
let recoveryRequest: Promise<ServerSession | null> | null = null;

function clearPrivateCaches() {
  clearDashboardCache();
  clearMapServiceCache();
  clearPropertiesCache();
}

async function recoverSession(): Promise<ServerSession | null> {
  if (!recoveryRequest) {
    recoveryRequest = (async () => {
      try {
        const result = await fetchJson<unknown>('/auth/session');
        if (!isServerSession(result)) throw new Error('La API devolvió una sesión inválida.');
        const session = result;
        setAuthSessionActive(true);
        const csrf = await fetchJson<{ csrf_token: string }>('/auth/csrf');
        setCsrfToken(csrf.csrf_token);
        return session;
      } catch {
        clearAuthClientState();
        return null;
      } finally {
        recoveryRequest = null;
      }
    })();
  }
  return recoveryRequest;
}

interface AppProviderProps {
  children: ReactNode;
  /** Ignored. Authorization and portal are always read from FastAPI. */
  initialRole?: UserRole;
  initialHazard?: HazardType;
  /** Ignored. Browser supplied credentials are never accepted. */
  initialToken?: string;
}

export function AppProvider({ children, initialHazard = 'all' }: AppProviderProps) {
  const [selectedHazard, setSelectedHazard] = useState<HazardType>(initialHazard);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('loading');
  const [session, setSession] = useState<ServerSession | null>(null);
  const [uiPreviewState, setUiPreviewState] = useState<UiPreviewState>('ready');
  const [twinHandoff, setTwinHandoff] = useState<TwinHandoffPayload | null>(null);
  const [optimizerHandoff, setOptimizerHandoff] = useState<OptimizerHandoffPayload | null>(null);

  const clearLocalSession = useCallback((expired = false) => {
    clearPrivateCaches();
    clearAuthClientState();
    setSession(null);
    setTwinHandoff(null);
    setOptimizerHandoff(null);
    setAuthStatus(expired ? 'expired' : 'anonymous');
  }, []);

  useEffect(() => {
    let mounted = true;
    const expired = () => {
      clearAuthClientState();
      if (mounted) clearLocalSession(true);
    };
    window.addEventListener('baq:session-expired', expired);
    void recoverSession().then((next) => {
      if (!mounted) return;
      setSession(next);
      setAuthStatus(next ? 'authenticated' : 'anonymous');
    });
    return () => {
      mounted = false;
      window.removeEventListener('baq:session-expired', expired);
    };
  }, [clearLocalSession]);

  const establishSession = useCallback(async (path: '/auth/login' | '/auth/register', email: string, password: string) => {
    const result = await fetchJson<{ csrf_token: string }>(path, {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    setCsrfToken(result.csrf_token);
    clearPrivateCaches();
    setAuthSessionActive(true);
    try {
      const result = await fetchJson<unknown>('/auth/session');
      if (!isServerSession(result)) throw new Error('La API devolvió una sesión inválida.');
      const next = result;
      setSession(next);
      setAuthStatus('authenticated');
      setTwinHandoff(null);
      setOptimizerHandoff(null);
      return next;
    } catch (error) {
      clearLocalSession();
      throw error;
    }
  }, [clearLocalSession]);

  const login = useCallback((email: string, password: string) =>
    establishSession('/auth/login', email.trim(), password), [establishSession]);
  const registerCitizen = useCallback((email: string, password: string) =>
    establishSession('/auth/register', email.trim(), password), [establishSession]);

  const logout = useCallback(async () => {
    try {
      if (session) await fetchJson<{ ok: boolean }>('/auth/logout', { method: 'POST' });
    } finally {
      clearLocalSession();
    }
  }, [session, clearLocalSession]);

  const clearSession = useCallback(() => {
    void logout().catch(() => undefined);
  }, [logout]);

  const clearTwinHandoff = useCallback(() => setTwinHandoff(null), []);
  const clearOptimizerHandoff = useCallback(() => setOptimizerHandoff(null), []);
  const role: UserRole = session?.user?.portal === 'government' ? 'funcionario' : 'publico';
  const permissions = useMemo(() => new Set(session?.permissions ?? []), [session]);

  const value = useMemo<AppContextValue>(() => ({
    selectedHazard,
    setSelectedHazard,
    role,
    sessionUserId: session?.user?.id ?? '',
    clearSession,
    authStatus,
    session,
    permissions,
    login,
    registerCitizen,
    logout,
    uiPreviewState,
    setUiPreviewState,
    twinHandoff,
    setTwinHandoff,
    clearTwinHandoff,
    optimizerHandoff,
    setOptimizerHandoff,
    clearOptimizerHandoff,
  }), [selectedHazard, role, session, clearSession, authStatus, permissions, login,
    registerCitizen, logout, uiPreviewState, twinHandoff, clearTwinHandoff,
    optimizerHandoff, clearOptimizerHandoff]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) throw new Error('useAppContext debe utilizarse dentro de AppProvider.');
  return context;
}
