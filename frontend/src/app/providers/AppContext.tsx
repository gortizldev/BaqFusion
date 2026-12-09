import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';

interface AppContextValue {
  selectedHazard: HazardType;
  setSelectedHazard: (hazard: HazardType) => void;
  role: UserRole;
  setRole: (role: UserRole) => void;
  uiPreviewState: UiPreviewState;
  setUiPreviewState: (state: UiPreviewState) => void;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

interface AppProviderProps {
  children: ReactNode;
  initialRole?: UserRole;
  initialHazard?: HazardType;
}

export function AppProvider({
  children,
  initialRole = 'funcionario',
  initialHazard = 'all',
}: AppProviderProps) {
  const [selectedHazard, setSelectedHazard] = useState<HazardType>(initialHazard);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [uiPreviewState, setUiPreviewState] = useState<UiPreviewState>('ready');

  const value = useMemo<AppContextValue>(
    () => ({
      selectedHazard,
      setSelectedHazard,
      role,
      setRole,
      uiPreviewState,
      setUiPreviewState,
    }),
    [selectedHazard, role, uiPreviewState],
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
