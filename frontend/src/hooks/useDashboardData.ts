import { useCallback, useEffect, useState } from 'react';
import { loadDashboardSnapshot } from '@/services/dashboardService';
import type {
  DashboardFilters,
  DashboardSnapshotResponse,
} from '@/types/dashboard';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';
import { hazardTypeToAmenazaCodigo } from '@/utils/contractMeta';

export type DashboardDataStatus = 'loading' | 'ready' | 'error' | 'empty';

interface UseDashboardDataOptions {
  hazard: HazardType;
  role: UserRole;
  uiPreviewState?: UiPreviewState;
  onHazardChange?: (hazard: HazardType) => void;
}

export function useDashboardData({
  hazard,
  role,
  uiPreviewState = 'ready',
  onHazardChange,
}: UseDashboardDataOptions) {
  const [localidad, setLocalidad] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [status, setStatus] = useState<DashboardDataStatus>('loading');
  const [snapshot, setSnapshot] = useState<DashboardSnapshotResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Si cambia la amenaza y la zona seleccionada ya no pertenece a ella, limpiar zoneId
  useEffect(() => {
    if (!zoneId || !snapshot) return;
    const expectedAmenaza = hazardTypeToAmenazaCodigo(hazard);
    if (!expectedAmenaza) return;
    const match = snapshot.allZonesCatalog.find((z) => z.id_zona === zoneId);
    if (match && match.tipo_amenaza !== expectedAmenaza) {
      setZoneId(null);
    }
  }, [hazard, snapshot, zoneId]);

  useEffect(() => {
    let active = true;

    async function run() {
      if (uiPreviewState === 'loading') {
        setStatus('loading');
        return;
      }
      if (uiPreviewState === 'error') {
        setStatus('error');
        setErrorMessage(
          'Simulación de fallo de consulta territorial para validar recuperación.',
        );
        return;
      }
      if (uiPreviewState === 'empty') {
        setStatus('empty');
        return;
      }

      if (!snapshot) {
        setStatus('loading');
      }
      setErrorMessage(null);

      try {
        const filters: DashboardFilters = {
          hazard,
          localidad,
          zoneId,
        };
        const data = await loadDashboardSnapshot(filters, role);
        if (!active) return;

        setSnapshot(data);
        if (
          data.priorityZones.length === 0 &&
          data.kpis.inmueblesUnicos === 0
        ) {
          setStatus('empty');
        } else {
          setStatus('ready');
        }
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No fue posible cargar el panorama territorial.',
        );
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [hazard, localidad, zoneId, role, uiPreviewState, reloadNonce]);

  const reload = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const resetFilters = useCallback(() => {
    setLocalidad(null);
    setZoneId(null);
    onHazardChange?.('all');
  }, [onHazardChange]);

  const hasActiveFilters =
    hazard !== 'all' || localidad !== null || zoneId !== null;

  return {
    filters: { hazard, localidad, zoneId } satisfies DashboardFilters,
    setLocalidad,
    setZoneId,
    status,
    snapshot,
    errorMessage,
    hasActiveFilters,
    reload,
    resetFilters,
  };
}
