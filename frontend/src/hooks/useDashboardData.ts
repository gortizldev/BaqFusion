import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/services/apiClient';
import {
  clearDashboardCache,
  loadDashboardSnapshot,
} from '@/services/dashboardService';
import type {
  DashboardFilters,
  DashboardSnapshotResponse,
} from '@/types/dashboard';
import type { HazardType, UiPreviewState, UserRole } from '@/types/domain';
import { isAuthRejectionError } from '@/types/session';
import { hazardTypeToAmenazaCodigo } from '@/utils/contractMeta';

export type DashboardDataStatus = 'loading' | 'ready' | 'error' | 'empty';

interface UseDashboardDataOptions {
  hazard: HazardType;
  role: UserRole;
  token: string;
  uiPreviewState?: UiPreviewState;
  onHazardChange?: (hazard: HazardType) => void;
  onUnauthorized?: (message: string) => void;
}

function formatDashboardError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'La credencial operativa es inválida o expiró. Vuelve a conectarte.';
    if (err.status === 403) return 'Acceso denegado para consultar indicadores operativos.';
    if (err.status === 503) return 'El snapshot territorial no está disponible en el servidor (HTTP 503).';
    return err.detail || `Error de API territorial (HTTP ${err.status}).`;
  }
  return err instanceof Error
    ? err.message
    : 'No fue posible cargar el panorama territorial desde FastAPI.';
}

export function useDashboardData({
  hazard,
  role,
  token,
  uiPreviewState = 'ready',
  onHazardChange,
  onUnauthorized,
}: UseDashboardDataOptions) {
  const [localidad, setLocalidad] = useState<string | null>(null);
  const [zoneId, setZoneId] = useState<string | null>(null);
  const [status, setStatus] = useState<DashboardDataStatus>('loading');
  const [snapshot, setSnapshot] = useState<DashboardSnapshotResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  // Limpiar información operativa inmediatamente cuando se pierde autorización en modo funcionario
  useEffect(() => {
    if (role === 'funcionario' && !token) {
      clearDashboardCache();
      setSnapshot(null);
      setErrorMessage(null);
      setStatus('loading');
    }
  }, [role, token]);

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
    if (role === 'funcionario' && !token) return;

    const controller = new AbortController();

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

      setStatus('loading');
      setErrorMessage(null);

      try {
        const filters: DashboardFilters = {
          hazard,
          localidad,
          zoneId,
        };
        const data = await loadDashboardSnapshot(
          filters,
          role,
          token,
          controller.signal,
        );
        if (controller.signal.aborted) return;

        setSnapshot(data);
        if (
          data.priorityZones.length === 0 &&
          (data.kpis.inmueblesUnicos === 0 || data.kpis.zonasAmenaza === 0)
        ) {
          setStatus('empty');
        } else {
          setStatus('ready');
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = formatDashboardError(err);
        if (isAuthRejectionError(err)) {
          clearDashboardCache();
          setSnapshot(null);
          onUnauthorized?.(msg);
          return;
        }
        setStatus('error');
        setErrorMessage(msg);
      }
    }

    void run();

    return () => {
      controller.abort();
    };
  }, [hazard, localidad, zoneId, role, token, uiPreviewState, reloadNonce, onUnauthorized]);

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
