import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Profile, Strategy } from '@/features/simulation/types';
import type { AmenazaCodigo } from '@/types/contracts';
import type { OptimizerHandoffPayload, TwinHandoffPayload } from '@/types/session';
import { isAuthRejectionError, isUnauthorizedError } from '@/types/session';
import {
  extractAmenazasForZone,
  fetchPlannerPropertyDetail,
  fetchScopedProperties,
  fetchScopedSummary,
  formatPlannerError,
  loadPlannerBootstrap,
  previewPlannerSelection,
} from './service';
import type {
  EnrichedPlanMeasure,
  ExtendedStrategyPreview,
  PlannerBootstrapData,
  PlannerFilters,
  PlannerSelectedDetail,
  TerritorialSummaryDTO,
} from './types';

export const DEFAULT_PLANNER_FILTERS: PlannerFilters = {
  search: '',
  localidad: '',
  barrio: '',
  id_zona: '',
  amenaza: 'all',
  nivelRiesgo: 'all',
  categoria: '',
  alcance: '',
  elegibilidad: 'all',
  prioridad: 'all',
  disponibilidadCosto: 'all',
  page: 1,
  pageSize: 12,
};

export interface SelectedStrategyEntry {
  compositeKey: string; // `${id_zona}::${id_estrategia}`
  strategy: Strategy;
}

export interface ZoneChangeConflict {
  nextZoneId: string;
  outOfScopeCount: number;
}

interface UsePreventionPlannerOptions {
  token: string;
  enabled: boolean;
  onUnauthorized: (message: string) => void;
}

export function makeStrategyCompositeKey(idZona: string, idEstrategia: string): string {
  return `${idZona}::${idEstrategia}`;
}

export function usePreventionPlanner({
  token,
  enabled,
  onUnauthorized,
}: UsePreventionPlannerOptions) {
  const [bootstrap, setBootstrap] = useState<PlannerBootstrapData | null>(null);
  const [loading, setLoading] = useState(false);
  const [connectionError, setConnectionError] = useState('');
  const [reloadNonce, setReloadNonce] = useState(0);

  const [filters, setFilters] = useState<PlannerFilters>(() => {
    if (typeof window === 'undefined') return DEFAULT_PLANNER_FILTERS;
    const params = new URLSearchParams(window.location.search);
    const zona = params.get('zona') ?? '';
    const inmueble = params.get('inmueble') ?? '';
    return {
      ...DEFAULT_PLANNER_FILTERS,
      id_zona: zona,
      search: inmueble,
    };
  });
  const [searchInput, setSearchInput] = useState(() => {
    if (typeof window === 'undefined') return '';
    return new URLSearchParams(window.location.search).get('inmueble') ?? '';
  });

  // Resumen territorial dinámico por alcance desde FastAPI (cancela peticiones obsoletas)
  const [scopedSummary, setScopedSummary] = useState<TerritorialSummaryDTO | null>(null);
  const [scopedLoading, setScopedLoading] = useState(false);
  const [scopedError, setScopedError] = useState('');
  const [scopedPropertyIds, setScopedPropertyIds] = useState<Set<string> | null>(null);
  const [rankedTotal, setRankedTotal] = useState<number | null>(null);

  // Borrador en memoria "Mi plan preventivo"
  const [selectedStrategies, setSelectedStrategies] = useState<SelectedStrategyEntry[]>([]);
  const [selectedMeasureIds, setSelectedMeasureIds] = useState<string[]>([]);
  const [perfil, setPerfil] = useState<Profile>('intermedio');
  const [acceptConditions, setAcceptConditions] = useState(false);

  // Previsualización real POST /api/v1/simular/previsualizar
  const [previewResult, setPreviewResult] = useState<ExtendedStrategyPreview | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [previewStale, setPreviewStale] = useState(false);

  // Detalle seleccionado y conflicto al cambiar de zona
  const [selectedDetail, setSelectedDetail] = useState<PlannerSelectedDetail>(null);
  const [selectedPropertyDetail, setSelectedPropertyDetail] = useState<
    Awaited<ReturnType<typeof fetchPlannerPropertyDetail>> | null
  >(null);
  const [propertyDetailLoading, setPropertyDetailLoading] = useState(false);
  const [pendingZoneConflict, setPendingZoneConflict] =
    useState<ZoneChangeConflict | null>(null);

  const scopedAbortRef = useRef<AbortController | null>(null);
  const previewAbortRef = useRef<AbortController | null>(null);
  const propAbortRef = useRef<AbortController | null>(null);

  // Debounce del buscador de medidas
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFilters((prev) =>
        prev.search === searchInput ? prev : { ...prev, search: searchInput, page: 1 },
      );
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => () => {
    propAbortRef.current?.abort();
    previewAbortRef.current?.abort();
  }, [enabled, token]);

  // Carga inicial contra FastAPI
  useEffect(() => {
    if (!enabled || !token) {
      setBootstrap(null);
      setLoading(false);
      setFilters(DEFAULT_PLANNER_FILTERS);
      setSearchInput('');
      setScopedSummary(null);
      setScopedPropertyIds(null);
      setRankedTotal(null);
      setScopedError('');
      setScopedLoading(false);
      setSelectedStrategies([]);
      setSelectedMeasureIds([]);
      setPerfil('intermedio');
      setAcceptConditions(false);
      setPreviewResult(null);
      setPreviewError('');
      setPreviewLoading(false);
      setPreviewStale(false);
      setSelectedDetail(null);
      setSelectedPropertyDetail(null);
      setPropertyDetailLoading(false);
      setPendingZoneConflict(null);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setConnectionError('');

    loadPlannerBootstrap(token, controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        setBootstrap(data);
        setScopedSummary(data.summary);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const msg = formatPlannerError(error);
        if (isUnauthorizedError(error)) {
          onUnauthorized(msg);
          return;
        }
        if (isAuthRejectionError(error)) {
          onUnauthorized(msg);
          return;
        }
        setConnectionError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [enabled, token, reloadNonce, onUnauthorized]);

  // Actualización real desde FastAPI al cambiar filtros territoriales (con cancelación de obsoletas)
  useEffect(() => {
    if (!bootstrap || !token || !enabled) return;

    const hasTerritorialScope =
      Boolean(filters.localidad) ||
      Boolean(filters.barrio) ||
      Boolean(filters.id_zona) ||
      filters.amenaza !== 'all' ||
      filters.nivelRiesgo !== 'all';

    if (!hasTerritorialScope) {
      scopedAbortRef.current?.abort();
      setScopedSummary(bootstrap.summary);
      setScopedPropertyIds(null);
      setRankedTotal(bootstrap.summary?.evaluaciones ?? null);
      setScopedError('');
      setScopedLoading(false);
      return;
    }

    scopedAbortRef.current?.abort();
    const controller = new AbortController();
    scopedAbortRef.current = controller;
    setScopedLoading(true);
    setScopedError('');

    const needsPropertyLookup =
      Boolean(filters.barrio) || Boolean(filters.localidad) || Boolean(filters.id_zona);

    Promise.all([
      fetchScopedSummary(token, filters, controller.signal),
      needsPropertyLookup
        ? fetchScopedProperties(token, filters, controller.signal)
        : Promise.resolve(null),
    ])
      .then(([summaryResp, propsResp]) => {
        if (controller.signal.aborted) return;
        setScopedSummary(summaryResp.summary);
        setRankedTotal(summaryResp.totalRankedEvaluations);
        if (propsResp) {
          setScopedPropertyIds(new Set(propsResp.items.map((p) => p.id_inmueble)));
        } else {
          setScopedPropertyIds(null);
        }
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        const msg = formatPlannerError(error);
        if (isAuthRejectionError(error)) {
          onUnauthorized(msg);
          return;
        }
        setScopedError(msg);
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setScopedLoading(false);
        }
      });

    return () => controller.abort();
  }, [
    bootstrap,
    token,
    enabled,
    filters.localidad,
    filters.barrio,
    filters.id_zona,
    filters.amenaza,
    filters.nivelRiesgo,
    onUnauthorized,
  ]);

  // Cargar ficha de inmueble desde GET /api/v1/inmuebles/{id} al seleccionarlo en el mapa
  const selectPropertyOnMap = useCallback(
    (idInmueble: string | null) => {
      propAbortRef.current?.abort();
      if (!idInmueble) {
        setSelectedPropertyDetail(null);
        setSelectedDetail((prev) => (prev?.kind === 'property' ? null : prev));
        return;
      }

      setSelectedDetail({ kind: 'property', id_inmueble: idInmueble });
      if (!token) return;
      const controller = new AbortController();
      propAbortRef.current = controller;
      setPropertyDetailLoading(true);
      fetchPlannerPropertyDetail(token, idInmueble, controller.signal)
        .then((detail) => {
          if (!controller.signal.aborted) {
            setSelectedPropertyDetail(detail);
          }
        })
        .catch((error: unknown) => {
          if (controller.signal.aborted) return;
          setSelectedPropertyDetail(null);
          if (isAuthRejectionError(error)) {
            onUnauthorized('La credencial operativa fue rechazada. Vuelve a ingresarla.');
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setPropertyDetailLoading(false);
          }
        });
    },
    [token, onUnauthorized],
  );

  // Mapa rápido de metadatos de zona (localidad, barrios)
  const zoneMetaMap = useMemo(() => {
    const map = new Map<string, { nombre_zona: string; localidad: string; barrios: string[] }>();
    if (!bootstrap) return map;
    for (const f of bootstrap.zonesGeoJSON.features) {
      map.set(f.properties.id_zona, {
        nombre_zona: f.properties.nombre_zona,
        localidad: f.properties.localidad,
        barrios: f.properties.barrios ?? [],
      });
    }
    return map;
  }, [bootstrap]);

  // Opciones dinámicas de filtros desde los datos reales de FastAPI
  const filterOptions = useMemo(() => {
    if (!bootstrap) {
      return {
        localidades: [] as string[],
        barrios: [] as string[],
        zonas: [] as Array<{ id_zona: string; nombre_zona: string; localidad: string; orden: number }>,
        categorias: [] as string[],
        alcances: [] as string[],
      };
    }

    const localidades = Array.from(
      new Set(bootstrap.zonesGeoJSON.features.map((f) => f.properties.localidad)),
    ).sort((a, b) => a.localeCompare(b, 'es'));

    const barriosSet = new Set<string>();
    for (const f of bootstrap.zonesGeoJSON.features) {
      if (!filters.localidad || f.properties.localidad === filters.localidad) {
        if (!filters.id_zona || f.properties.id_zona === filters.id_zona) {
          for (const b of f.properties.barrios ?? []) {
            barriosSet.add(b);
          }
        }
      }
    }

    const planOrderByZone = new Map<string, number>();
    for (const p of bootstrap.plans) {
      const current = planOrderByZone.get(p.id_zona);
      if (current === undefined || p.orden < current) {
        planOrderByZone.set(p.id_zona, p.orden);
      }
    }

    const zonas = Array.from(zoneMetaMap.entries())
      .filter(([, meta]) => !filters.localidad || meta.localidad === filters.localidad)
      .map(([id_zona, meta]) => ({
        id_zona,
        nombre_zona: meta.nombre_zona,
        localidad: meta.localidad,
        orden: planOrderByZone.get(id_zona) ?? 99,
      }))
      .sort((a, b) => a.orden - b.orden || a.id_zona.localeCompare(b.id_zona));

    const categorias = Array.from(
      new Set(bootstrap.measuresCatalog.map((m) => m.categoria)),
    ).sort();
    const alcances = Array.from(
      new Set(bootstrap.measuresCatalog.map((m) => m.alcance)),
    ).sort();

    return {
      localidades,
      barrios: Array.from(barriosSet).sort((a, b) => a.localeCompare(b, 'es')),
      zonas,
      categorias,
      alcances,
    };
  }, [bootstrap, filters.localidad, filters.id_zona, zoneMetaMap]);

  // Estrategias filtradas según alcance actual
  const filteredStrategies = useMemo(() => {
    if (!bootstrap) return [] as Strategy[];
    return bootstrap.catalog.estrategias.filter((s) => {
      const zMeta = zoneMetaMap.get(s.id_zona);
      if (filters.localidad && zMeta?.localidad !== filters.localidad) return false;
      if (filters.barrio && !(zMeta?.barrios ?? []).includes(filters.barrio)) return false;
      if (filters.id_zona && s.id_zona !== filters.id_zona) return false;
      if (filters.amenaza !== 'all' && s.tipo_amenaza !== filters.amenaza) return false;
      if (filters.categoria) {
        const mappedCat = s.categoria === 'vigilar' ? 'vigilar_controlar_ocupacion' : s.categoria;
        if (mappedCat !== filters.categoria && s.categoria !== filters.categoria) return false;
      }
      if (filters.alcance && s.alcance !== filters.alcance) return false;
      if (filters.elegibilidad === 'elegible' && s.elegibles === 0) return false;
      if (filters.elegibilidad === 'requiere_revision_tecnica' && s.requieren_validacion === 0) {
        return false;
      }
      if (filters.disponibilidadCosto === 'conocido' && s.costos.subtotal_conocido_cop <= 0) {
        return false;
      }
      if (filters.disponibilidadCosto === 'pendiente' && s.costos.lineas_pendientes === 0) {
        return false;
      }
      return true;
    });
  }, [bootstrap, filters, zoneMetaMap]);

  // Conjunto de pares/inmuebles con nivel de riesgo activo cuando hay filtro por nivelRiesgo
  const propertiesAtRiskLevel = useMemo(() => {
    if (!bootstrap || filters.nivelRiesgo === 'all') return null;
    const set = new Set<string>();
    for (const item of bootstrap.catalog.baseline) {
      if (
        item.nivel_antes === filters.nivelRiesgo &&
        (filters.amenaza === 'all' || item.tipo_amenaza === filters.amenaza)
      ) {
        set.add(item.id_inmueble);
      }
    }
    return set;
  }, [bootstrap, filters.nivelRiesgo, filters.amenaza]);

  // Medidas individuales filtradas respetando orden PLAN-001
  const filteredMeasures = useMemo(() => {
    if (!bootstrap) return [] as EnrichedPlanMeasure[];
    const q = filters.search.trim().toLowerCase();

    return bootstrap.measuresCatalog.filter((m) => {
      if (filters.localidad && m.localidad !== filters.localidad) return false;
      if (filters.barrio && !m.barriosZona.includes(filters.barrio)) return false;
      if (filters.id_zona && m.id_zona !== filters.id_zona) return false;
      if (filters.amenaza !== 'all' && m.tipo_amenaza !== filters.amenaza) return false;
      if (filters.categoria && m.categoria !== filters.categoria) return false;
      if (filters.alcance && m.alcance !== filters.alcance) return false;
      if (filters.elegibilidad === 'elegible' && !m.elegible) return false;
      if (filters.elegibilidad === 'requiere_revision_tecnica' && !m.requiere_validacion) {
        return false;
      }
      if (filters.disponibilidadCosto === 'conocido' && m.costo_estimado_cop === null) {
        return false;
      }
      if (filters.disponibilidadCosto === 'pendiente' && m.costo_estimado_cop !== null) {
        return false;
      }
      if (
        filters.prioridad === 'con_alta_prioridad_riesgo' &&
        (m.posicion_riesgo === null || m.posicion_riesgo > 100)
      ) {
        return false;
      }
      if (scopedPropertyIds && m.inmuebles_objetivo.length > 0) {
        const matchesScopedProps = m.inmuebles_objetivo.some((id) =>
          scopedPropertyIds.has(id),
        );
        if (!matchesScopedProps) return false;
      }
      if (propertiesAtRiskLevel) {
        const matchesRisk = m.inmuebles_objetivo.some((id) =>
          propertiesAtRiskLevel.has(id),
        );
        if (!matchesRisk) return false;
      }
      if (q) {
        const hayMatch =
          m.id_intervencion.toLowerCase().includes(q) ||
          m.nombre.toLowerCase().includes(q) ||
          m.descripcion.toLowerCase().includes(q) ||
          m.id_zona.toLowerCase().includes(q) ||
          m.inmuebles_objetivo.some((id) => id.toLowerCase().includes(q));
        if (!hayMatch) return false;
      }
      return true;
    });
  }, [bootstrap, filters, scopedPropertyIds, propertiesAtRiskLevel]);

  const totalPages = Math.max(1, Math.ceil(filteredMeasures.length / filters.pageSize));
  const safePage = Math.min(Math.max(1, filters.page), totalPages);
  const paginatedMeasures = useMemo(() => {
    const start = (safePage - 1) * filters.pageSize;
    return filteredMeasures.slice(start, start + filters.pageSize);
  }, [filteredMeasures, safePage, filters.pageSize]);

  // Medidas seleccionadas enriquecidas + conflictos entre medidas del borrador
  const selectedMeasuresDetails = useMemo(() => {
    if (!bootstrap) return [] as EnrichedPlanMeasure[];
    const byId = new Map(
      bootstrap.measuresCatalog.map((m) => [m.id_intervencion, m] as const),
    );
    return selectedMeasureIds
      .map((id) => byId.get(id))
      .filter((m): m is EnrichedPlanMeasure => Boolean(m));
  }, [bootstrap, selectedMeasureIds]);

  const draftConflictsMap = useMemo(() => {
    const conflicts = new Map<string, string[]>();
    for (const m of selectedMeasuresDetails) {
      const colliding = selectedMeasureIds.filter(
        (otherId) => otherId !== m.id_intervencion && m.incompatible_con.includes(otherId),
      );
      if (colliding.length > 0) {
        conflicts.set(m.id_intervencion, colliding);
      }
    }
    return conflicts;
  }, [selectedMeasuresDetails, selectedMeasureIds]);

  // Inmuebles únicos cubiertos por medidas seleccionadas manualmente (las estrategias los resuelve el servidor en previsualizar)
  const draftIndicators = useMemo(() => {
    const uniqueProps = new Set<string>();
    let pendingValidation = 0;
    let knownCost = 0;
    let unknownCostCount = 0;

    for (const m of selectedMeasuresDetails) {
      for (const id of m.inmuebles_objetivo) uniqueProps.add(id);
      if (m.requiere_validacion) pendingValidation += 1;
      if (m.costo_estimado_cop !== null) knownCost += m.costo_estimado_cop;
      else unknownCostCount += 1;
    }

    for (const s of selectedStrategies) {
      if (s.strategy.requieren_validacion > 0) pendingValidation += 1;
    }

    return {
      strategiesCount: selectedStrategies.length,
      measuresCount: selectedMeasuresDetails.length,
      totalElements: selectedStrategies.length + selectedMeasuresDetails.length,
      uniqueManualProperties: uniqueProps.size,
      pendingValidation,
      manualKnownCostCop: knownCost,
      manualUnknownCostCount: unknownCostCount,
    };
  }, [selectedMeasuresDetails, selectedStrategies]);

  const markDraftDirty = useCallback(() => {
    setPreviewStale((prev) => prev || previewResult !== null);
    setPreviewError('');
  }, [previewResult]);

  // Cambio de zona con validación de selecciones incompatibles fuera del nuevo ámbito
  const applyZoneChange = useCallback(
    (nextZoneId: string, strategy: 'keep' | 'prune_incompatible' = 'prune_incompatible') => {
      setPendingZoneConflict(null);
      setFilters((prev) => ({
        ...prev,
        id_zona: nextZoneId,
        barrio: '',
        page: 1,
      }));
      setSelectedDetail(null);

      if (strategy === 'prune_incompatible' && nextZoneId) {
        setSelectedStrategies((prev) =>
          prev.filter((item) => item.strategy.id_zona === nextZoneId),
        );
        if (bootstrap) {
          const validZones = new Map(
            bootstrap.measuresCatalog.map((m) => [m.id_intervencion, m.id_zona]),
          );
          setSelectedMeasureIds((prev) =>
            prev.filter((id) => validZones.get(id) === nextZoneId),
          );
        }
        setPreviewResult(null);
        setPreviewStale(false);
        setPreviewError('');
      }
    },
    [bootstrap],
  );

  const requestZoneChange = useCallback(
    (nextZoneId: string) => {
      if (!nextZoneId) {
        applyZoneChange('', 'keep');
        return;
      }

      const outStrategies = selectedStrategies.filter(
        (item) => item.strategy.id_zona !== nextZoneId,
      ).length;

      let outMeasures = 0;
      if (bootstrap) {
        const validZones = new Map(
          bootstrap.measuresCatalog.map((m) => [m.id_intervencion, m.id_zona]),
        );
        outMeasures = selectedMeasureIds.filter(
          (id) => validZones.get(id) !== nextZoneId,
        ).length;
      }

      if (outStrategies + outMeasures > 0) {
        setPendingZoneConflict({
          nextZoneId,
          outOfScopeCount: outStrategies + outMeasures,
        });
        return;
      }

      applyZoneChange(nextZoneId, 'keep');
    },
    [applyZoneChange, bootstrap, selectedMeasureIds, selectedStrategies],
  );

  const updateFilter = useCallback(
    <K extends keyof PlannerFilters>(key: K, value: PlannerFilters[K]) => {
      if (key === 'id_zona') {
        requestZoneChange(value as string);
        return;
      }
      setFilters((prev) => ({
        ...prev,
        [key]: value,
        ...(key === 'localidad' ? { barrio: '', id_zona: '' } : {}),
        page: key === 'page' ? (value as number) : 1,
      }));
    },
    [requestZoneChange],
  );

  const resetFilters = useCallback(() => {
    setSearchInput('');
    setPendingZoneConflict(null);
    setFilters(DEFAULT_PLANNER_FILTERS);
  }, []);

  const toggleStrategy = useCallback(
    (strategy: Strategy) => {
      const compositeKey = makeStrategyCompositeKey(strategy.id_zona, strategy.id_estrategia);
      setSelectedStrategies((prev) => {
        const exists = prev.some((item) => item.compositeKey === compositeKey);
        return exists
          ? prev.filter((item) => item.compositeKey !== compositeKey)
          : [...prev, { compositeKey, strategy }];
      });
      setAcceptConditions(false);
      markDraftDirty();
    },
    [markDraftDirty],
  );

  const toggleMeasure = useCallback(
    (idIntervencion: string) => {
      setSelectedMeasureIds((prev) =>
        prev.includes(idIntervencion)
          ? prev.filter((id) => id !== idIntervencion)
          : [...prev, idIntervencion],
      );
      setAcceptConditions(false);
      markDraftDirty();
    },
    [markDraftDirty],
  );

  const resetDraft = useCallback(() => {
    previewAbortRef.current?.abort();
    setSelectedStrategies([]);
    setSelectedMeasureIds([]);
    setAcceptConditions(false);
    setPreviewResult(null);
    setPreviewError('');
    setPreviewStale(false);
  }, []);

  // Calcular ámbito efectivo para POST /api/v1/simular/previsualizar
  const resolvedPreviewScope = useMemo(() => {
    if (!bootstrap) return null;

    const zonesFromStrategies = Array.from(
      new Set(selectedStrategies.map((s) => s.strategy.id_zona)),
    );
    const zonesFromMeasures = Array.from(
      new Set(selectedMeasuresDetails.map((m) => m.id_zona)),
    );
    const allZones = Array.from(new Set([...zonesFromStrategies, ...zonesFromMeasures]));

    const effectiveZone =
      filters.id_zona || (allZones.length === 1 ? allZones[0] : null);

    const amenazasSet = new Set<AmenazaCodigo>();
    for (const s of selectedStrategies) amenazasSet.add(s.strategy.tipo_amenaza);
    for (const m of selectedMeasuresDetails) amenazasSet.add(m.tipo_amenaza);
    if (filters.amenaza !== 'all') amenazasSet.add(filters.amenaza);
    if (amenazasSet.size === 0 && effectiveZone) {
      for (const a of extractAmenazasForZone(bootstrap.plans, effectiveZone)) {
        amenazasSet.add(a);
      }
    }
    if (amenazasSet.size === 0) {
      amenazasSet.add('inundacion');
    }

    const planIds = Array.from(
      new Set([
        ...selectedMeasuresDetails.map((m) => m.id_plan),
        ...bootstrap.plans
          .filter(
            (p) =>
              (!effectiveZone || p.id_zona === effectiveZone) &&
              amenazasSet.has(p.tipo_amenaza),
          )
          .map((p) => p.id_plan),
      ]),
    ).slice(0, 14);

    return {
      effectiveZone,
      zonesFromStrategies,
      allZones,
      amenazas: Array.from(amenazasSet),
      planIds,
    };
  }, [bootstrap, filters.id_zona, filters.amenaza, selectedMeasuresDetails, selectedStrategies]);

  // Ejecutar previsualización real POST /api/v1/simular/previsualizar
  const runPreview = useCallback(async () => {
    if (!bootstrap || !token || !resolvedPreviewScope) return;
    setPreviewError('');

    const uniqueDraftElements = selectedStrategies.length + selectedMeasureIds.length;
    if (uniqueDraftElements === 0) {
      setPreviewError(
        'Agrega al menos una estrategia o medida individual a Mi plan preventivo antes de previsualizar.',
      );
      return;
    }

    if (selectedStrategies.length > 0 && !resolvedPreviewScope.effectiveZone) {
      setPreviewError(
        'Cuando el plan incluye estrategias generales, selecciona una sola zona territorial (FastAPI resuelve estrategias por zona).',
      );
      return;
    }

    if (resolvedPreviewScope.zonesFromStrategies.length > 1) {
      setPreviewError(
        `Las estrategias seleccionadas pertenecen a múltiples zonas (${resolvedPreviewScope.zonesFromStrategies.join(', ')}). El motor de previsualización resuelve estrategias dentro de una sola zona.`,
      );
      return;
    }

    if (selectedMeasureIds.length > 32) {
      setPreviewError(
        `Seleccionaste ${selectedMeasureIds.length} medidas individuales, lo cual supera el máximo contractual de 32 medidas únicas por solicitud. No se truncará la selección automáticamente.`,
      );
      return;
    }

    if (selectedStrategies.length > 18) {
      setPreviewError(
        `Seleccionaste ${selectedStrategies.length} estrategias (máximo contractual: 18 por solicitud).`,
      );
      return;
    }

    previewAbortRef.current?.abort();
    const controller = new AbortController();
    previewAbortRef.current = controller;
    setPreviewLoading(true);

    try {
      const payload = {
        snapshot: bootstrap.catalog.snapshot,
        id_zona: resolvedPreviewScope.effectiveZone,
        amenazas: resolvedPreviewScope.amenazas,
        ids_intervencion: selectedMeasureIds,
        ids_plan: resolvedPreviewScope.planIds,
        ids_estrategia: selectedStrategies.map((s) => s.strategy.id_estrategia),
        perfil,
        aceptar_validacion_condicionada: acceptConditions,
      };
      const result = await previewPlannerSelection(token, payload, controller.signal);
      if (controller.signal.aborted) return;
      setPreviewResult(result);
      setPreviewStale(false);
    } catch (error: unknown) {
      if (controller.signal.aborted) return;
      const msg = formatPlannerError(error);
      if (isAuthRejectionError(error)) {
        onUnauthorized(msg);
        return;
      }
      setPreviewError(msg);
    } finally {
      if (!controller.signal.aborted) {
        setPreviewLoading(false);
      }
    }
  }, [
    bootstrap,
    token,
    resolvedPreviewScope,
    selectedStrategies,
    selectedMeasureIds,
    perfil,
    acceptConditions,
    onUnauthorized,
  ]);

  const buildTwinHandoff = useCallback((): TwinHandoffPayload | null => {
    if (!bootstrap || !resolvedPreviewScope) return null;
    const resolvedIds =
      previewResult && !previewStale
        ? previewResult.medidas.map((m) => m.id_intervencion)
        : selectedMeasureIds;
    const resolvedStrategies =
      previewResult && !previewStale
        ? []
        : selectedStrategies.map((s) => s.strategy.id_estrategia);

    if (resolvedIds.length === 0 && resolvedStrategies.length === 0) return null;
    if (resolvedIds.length > 32) return null;

    return {
      source: 'planner',
      snapshot: bootstrap.catalog.snapshot,
      id_zona: resolvedPreviewScope.effectiveZone,
      amenazas: resolvedPreviewScope.amenazas,
      ids_plan:
        previewResult?.ids_plan?.length ? previewResult.ids_plan : resolvedPreviewScope.planIds,
      ids_intervencion: resolvedIds,
      ids_estrategia: resolvedStrategies,
      perfil,
      aceptar_validacion_condicionada: false,
      createdAt: new Date().toISOString(),
      summaryLabel: `${resolvedPreviewScope.effectiveZone ?? 'Multizona'} · ${resolvedIds.length || resolvedStrategies.length} elem.`,
    };
  }, [
    bootstrap,
    resolvedPreviewScope,
    previewResult,
    previewStale,
    selectedMeasureIds,
    selectedStrategies,
    perfil,
  ]);

  const buildOptimizerHandoff = useCallback((): OptimizerHandoffPayload | null => {
    if (!bootstrap) return null;
    const targetZone =
      resolvedPreviewScope?.effectiveZone ||
      filters.id_zona ||
      bootstrap.plans[0]?.id_zona ||
      '';
    const matchingPlan =
      bootstrap.plans.find(
        (p) =>
          p.id_zona === targetZone &&
          (filters.amenaza === 'all' || p.tipo_amenaza === filters.amenaza),
      ) ?? bootstrap.plans[0];

    if (!matchingPlan) return null;
    const loc = zoneMetaMap.get(matchingPlan.id_zona)?.localidad;

    return {
      source: 'planner',
      snapshot: bootstrap.catalog.snapshot,
      id_plan: matchingPlan.id_plan,
      id_zona: matchingPlan.id_zona,
      localidad: loc,
      createdAt: new Date().toISOString(),
      summaryLabel: `${matchingPlan.id_zona} · ${matchingPlan.id_plan}`,
    };
  }, [bootstrap, resolvedPreviewScope, filters.id_zona, filters.amenaza, zoneMetaMap]);

  const reload = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    bootstrap,
    loading,
    connectionError,
    reload,
    filters,
    searchInput,
    setSearchInput,
    updateFilter,
    resetFilters,
    filterOptions,
    scopedSummary,
    scopedLoading,
    scopedError,
    rankedTotal,
    filteredStrategies,
    filteredMeasures,
    paginatedMeasures,
    safePage,
    totalPages,
    selectedStrategies,
    selectedMeasureIds,
    selectedMeasuresDetails,
    draftConflictsMap,
    draftIndicators,
    toggleStrategy,
    toggleMeasure,
    resetDraft,
    perfil,
    setPerfil,
    acceptConditions,
    setAcceptConditions,
    previewResult,
    previewLoading,
    previewError,
    previewStale,
    runPreview,
    selectedDetail,
    setSelectedDetail,
    selectPropertyOnMap,
    selectedPropertyDetail,
    propertyDetailLoading,
    pendingZoneConflict,
    applyZoneChange,
    dismissZoneConflict: () => setPendingZoneConflict(null),
    buildTwinHandoff,
    buildOptimizerHandoff,
    zoneMetaMap,
  };
}
