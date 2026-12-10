import { useCallback, useEffect, useState } from 'react';
import { ApiError } from '@/services/apiClient';
import {
  clearPropertiesCache,
  DEFAULT_PROPERTY_FILTERS,
  loadPropertiesCatalog,
  loadPropertyDetail,
} from '@/services/propertiesService';
import type { AmenazaCodigo } from '@/types/contracts';
import type { UiPreviewState } from '@/types/domain';
import type {
  PropertyCatalogResponse,
  PropertyDetailResult,
  PropertyFilters,
} from '@/types/properties';
import { isAuthRejectionError } from '@/types/session';

export type PropertyDataStatus = 'loading' | 'ready' | 'error' | 'empty';
export type PropertyDrawerTab = 'explain' | 'ficha' | 'calidad';

interface UsePropertyIntelligenceOptions {
  initialPropertyId?: string | null;
  token: string;
  uiPreviewState?: UiPreviewState;
  enabled?: boolean;
  onUnauthorized?: (message: string) => void;
}

function formatPropertiesError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return 'La credencial operativa es inválida o expiró. Vuelve a conectarte.';
    if (err.status === 403) return 'Acceso denegado para consultar inmuebles individuales.';
    if (err.status === 404) return 'No se encontró el inmueble solicitado en el snapshot actual.';
    if (err.status === 503) return 'El snapshot territorial no está disponible en FastAPI (HTTP 503).';
    return err.detail || `Error de API territorial (HTTP ${err.status}).`;
  }
  return err instanceof Error
    ? err.message
    : 'No fue posible consultar el listado de inmuebles desde FastAPI.';
}

export function usePropertyIntelligence({
  initialPropertyId = null,
  token,
  uiPreviewState = 'ready',
  enabled = true,
  onUnauthorized,
}: UsePropertyIntelligenceOptions) {
  const [filters, setFilters] = useState<PropertyFilters>(DEFAULT_PROPERTY_FILTERS);
  const [searchInput, setSearchInput] = useState('');
  const [status, setStatus] = useState<PropertyDataStatus>('loading');
  const [catalog, setCatalog] = useState<PropertyCatalogResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);

  const [selectedPropertyId, setSelectedPropertyId] = useState<string | null>(
    initialPropertyId,
  );
  const [drawerTab, setDrawerTab] = useState<PropertyDrawerTab>('ficha');
  const [preferredAmenaza, setPreferredAmenaza] = useState<AmenazaCodigo | null>(
    null,
  );
  const [detailResult, setDetailResult] = useState<PropertyDetailResult | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);

  // Limpiar datos operativos al perder sesión o salir de modo funcionario
  useEffect(() => {
    if (!enabled || !token) {
      clearPropertiesCache();
      setCatalog(null);
      setDetailResult(null);
      setErrorMessage(null);
      setDetailError(null);
      setStatus('loading');
    }
  }, [enabled, token]);

  // Sincronizar parámetro de ruta si cambia externamente
  useEffect(() => {
    if (initialPropertyId) {
      setSelectedPropertyId(initialPropertyId);
    }
  }, [initialPropertyId]);

  // Búsqueda con debounce para evitar consultas repetidas al escribir
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 },
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    if (!enabled || !token) return;
    const controller = new AbortController();

    async function run() {
      if (uiPreviewState === 'loading') {
        setStatus('loading');
        return;
      }
      if (uiPreviewState === 'error') {
        setStatus('error');
        setErrorMessage(
          'Simulación de error de red para validar recuperación de Property Intelligence.',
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
        const result = await loadPropertiesCatalog(filters, token, controller.signal);
        if (controller.signal.aborted) return;
        setCatalog(result);
        setStatus(result.totalRows === 0 ? 'empty' : 'ready');
      } catch (err) {
        if (controller.signal.aborted) return;
        const msg = formatPropertiesError(err);
        if (isAuthRejectionError(err)) {
          clearPropertiesCache();
          setCatalog(null);
          setDetailResult(null);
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
  }, [enabled, token, filters, uiPreviewState, reloadNonce, onUnauthorized]);

  useEffect(() => {
    if (!enabled || !token || !selectedPropertyId) {
      setDetailResult(null);
      setDetailError(null);
      return;
    }

    const controller = new AbortController();
    setDetailLoading(true);
    setDetailError(null);

    void loadPropertyDetail(selectedPropertyId, token, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setDetailResult(res);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        const msg = formatPropertiesError(err);
        if (isAuthRejectionError(err)) {
          clearPropertiesCache();
          setCatalog(null);
          setDetailResult(null);
          onUnauthorized?.(msg);
          return;
        }
        setDetailError(msg);
        setDetailResult(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setDetailLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [enabled, token, selectedPropertyId, onUnauthorized]);

  const updateFilter = useCallback(
    <K extends keyof PropertyFilters>(key: K, value: PropertyFilters[K]) => {
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        page: key === 'page' ? (value as number) : 1,
      }));
    },
    [],
  );

  const resetFilters = useCallback(() => {
    setSearchInput('');
    setFilters(DEFAULT_PROPERTY_FILTERS);
  }, []);

  const openProperty = useCallback(
    (
      idInmueble: string,
      tab: PropertyDrawerTab = 'ficha',
      amenaza: AmenazaCodigo | null = null,
    ) => {
      setSelectedPropertyId(idInmueble);
      setDrawerTab(tab);
      setPreferredAmenaza(amenaza);
    },
    [],
  );

  const closeProperty = useCallback(() => {
    setSelectedPropertyId(null);
    setPreferredAmenaza(null);
    setDetailError(null);
  }, []);

  const reload = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  const hasActiveFilters =
    filters.search.trim().length > 0 ||
    filters.amenaza !== 'all' ||
    filters.localidad !== '' ||
    filters.barrio !== '' ||
    filters.id_zona !== '' ||
    filters.nivel !== 'all' ||
    filters.estado_evaluacion !== 'all' ||
    filters.prioridad_inspeccion !== 'all' ||
    filters.calidad !== 'all' ||
    filters.soloRecientes;

  return {
    filters,
    searchInput,
    setSearchInput,
    updateFilter,
    resetFilters,
    hasActiveFilters,
    status,
    catalog,
    errorMessage,
    reload,
    selectedPropertyId,
    drawerTab,
    setDrawerTab,
    preferredAmenaza,
    setPreferredAmenaza,
    detailResult,
    detailLoading,
    detailError,
    openProperty,
    closeProperty,
  };
}
