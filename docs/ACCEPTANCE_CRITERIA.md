# Definition of Done
P0: auditoría reproducible, integridad de claves/población, puntajes válidos y explicables, tres amenazas, mapa y filtros, ranking, plan 14 zonas verificadas, metas calculadas antes/después, indicadores vulnerables, roles probados en API, exportaciones, arranque local documentado. Pruebas de faltantes, límites, deduplicación, privacidad y simulación. P1: probar presupuesto, compatibilidad, umbrales de lluvia y consentimiento si implementados. UX: probar tareas con usuarios, teclado y móvil. Entregar integración <=3 páginas y pitch. Ninguna métrica inventada.

## ARCH-001

- Documento OpenAPI 3.1 válido y catálogo JSON Schema Draft 2020-12 versionado y coherente con sus componentes.
- Todos los cuerpos de éxito y solicitud tienen ejemplos sintéticos válidos. Suites rechazan campos privados en cualquier nivel de un DTO público y estados de riesgo incoherentes.
- Proyecciones verificadas contra DATA-002 si está disponible el lote. Horas de lluvia sin offset y variables desconocidas con nulos explícitos.
- Se conservan las 16 pruebas de Intelligence. La revisión conjunta es necesaria para aprobar taxonomía, mapeos UI-001, políticas espaciales y privacidad.
