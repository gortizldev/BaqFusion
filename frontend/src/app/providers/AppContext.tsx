import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';
import type {
  OptimizerHandoffPayload,
  TwinHandoffPayload,
} from '@/types/session';

interface AppContextValue {
  selectedHazard: HazardType;
  setSelectedHazard: (hazard: HazardType) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  uiPreviewState: UiPreviewState;
  setUiPreviewState: (state: UiPreviewState) => void;
  /** Credencial Bearer operativa mantenida exclusivamente en memoria de aplicación. */
  officialToken: string;
  setOfficialToken: (token: string) => void;
  clearOfficialToken: () => void;
  /** Transferencia en memoria hacia BAQ Twin (/simulador). */
  twinHandoff: TwinHandoffPayload | null;
  setTwinHandoff: (payload: TwinHandoffPayload | null) => void;
  clearTwinHandoff: () => void;
  /** Transferencia en memoria hacia BAQ Optimizer (/optimizacion). */
  optimizerHandoff: OptimizerHandoffPayload | null;
  setOptimizerHandoff: (payload: OptimizerHandoffPayload | null) => void;
  clearOptimizerHandoff: () => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
  initialRole?: UserRole;
  initialHazard?: HazardType;
  initialToken?: string;
}

export function AppProvider({
  children,
  initialRole = 'funcionario',
  initialHazard = 'all',
  initialToken = '',
}: AppProviderProps) {
  const [selectedHazard, setSelectedHazard] = useState<HazardType>(initialHazard);
  const [role, setRoleState] = useState<UserRole>(initialRole);
  const [uiPreviewState, setUiPreviewState] = useState<UiPreviewState>('ready');
  const [officialToken, setOfficialTokenState] = useState<string>(initialToken);
  const [twinHandoff, setTwinHandoff] = useState<TwinHandoffPayload | null>(null);
  const [optimizerHandoff, setOptimizerHandoff] =
    useState<OptimizerHandoffPayload | null>(null);

  const setOfficialToken = useCallback((token: string) => {
    setOfficialTokenState(token.trim());
  }, []);

  const clearOfficialToken = useCallback(() => {
    setOfficialTokenState('');
    setTwinHandoff(null);
    setOptimizerHandoff(null);
  }, []);

  const clearTwinHandoff = useCallback(() => {
    setTwinHandoff(null);
  }, []);

  const clearOptimizerHandoff = useCallback(() => {
    setOptimizerHandoff(null);
  }, []);

  const setRole = useCallback((nextRole: UserRole) => {
    setRoleState(nextRole);
    if (nextRole !== 'funcionario') {
      // Garantía en cliente al cambiar de perfil: retira sesión y transferencias operativas en memoria.
      clearOfficialToken();
    }
  }, [clearOfficialToken]);

  const value = useMemo<AppContextValue>(
    () => ({
      selectedHazard,
      setSelectedHazard,
      role,
      setRole,
      uiPreviewState,
      setUiPreviewState,
      officialToken,
      setOfficialToken,
      clearOfficialToken,
      twinHandoff,
      setTwinHandoff,
      clearTwinHandoff,
      optimizerHandoff,
      setOptimizerHandoff,
      clearOptimizerHandoff,
    }),
    [
      selectedHazard,
      role,
      setRole,
      uiPreviewState,
      officialToken,
      setOfficialToken,
      clearOfficialToken,
      twinHandoff,
      clearTwinHandoff,
      optimizerHandoff,
      clearOptimizerHandoff,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useAppContext(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useAppContext debe utilizarse dentro de AppProvider.');
  }
  return context;
}
