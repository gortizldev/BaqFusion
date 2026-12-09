import { useCallback, useEffect, useState } from 'react';
import {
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

export type PropertyDataStatus = 'loading' | 'ready' | 'error' | 'empty';
export type PropertyDrawerTab = 'explain' | 'ficha' | 'calidad';

interface UsePropertyIntelligenceOptions {
  initialPropertyId?: string | null;
  uiPreviewState?: UiPreviewState;
  enabled?: boolean;
}

export function usePropertyIntelligence({
  initialPropertyId = null,
  uiPreviewState = 'ready',
  enabled = true,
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
    if (!enabled) return;
    let active = true;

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

      if (!catalog) {
        setStatus('loading');
      }
      setErrorMessage(null);

      try {
        const result = await loadPropertiesCatalog(filters);
        if (!active) return;
        setCatalog(result);
        setStatus(result.totalRows === 0 ? 'empty' : 'ready');
      } catch (err) {
        if (!active) return;
        setStatus('error');
        setErrorMessage(
          err instanceof Error
            ? err.message
            : 'No fue posible consultar el listado de inmuebles.',
        );
      }
    }

    void run();

    return () => {
      active = false;
    };
  }, [enabled, filters, uiPreviewState, reloadNonce]);

  useEffect(() => {
    if (!enabled || !selectedPropertyId) {
      setDetailResult(null);
      return;
    }

    let active = true;
    setDetailLoading(true);

    void loadPropertyDetail(selectedPropertyId).then((res) => {
      if (!active) return;
      setDetailResult(res);
      setDetailLoading(false);
    });

    return () => {
      active = false;
    };
  }, [enabled, selectedPropertyId]);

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
    openProperty,
    closeProperty,
  };
}
