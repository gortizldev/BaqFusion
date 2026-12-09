# RAIN-001 · BAQ Monitor

Prioridad P1 · Intelligence · Rama `feat/rainfall-monitor`

Estado implementado y pendiente de revisión humana.

Dependencias DATA-002 y esquemas ARCH-001 para la proyección compatible.

- Replay determinista de septiembre de 2026 con datos sintéticos, filtros e historial a fecha de consulta.
- Auditoría de observaciones y cobertura declarada. Ventanas de 1, 3, 6, 12 y 24 horas. Umbrales originales evaluados con ventanas completas de una hora.
- Ciclo de vida y deduplicación de alertas simuladas, con estado desconocido por pérdida de información.
- Lote verificado con series, acumulaciones, evaluaciones, alertas, indicadores, proyecciones, seis gráficas y manifiesto.
- DTO compatible para observaciones ARCH-001. Extensión de Replay y acceso operativo pendientes de revisión conjunta con Fullstack.

[Motor y comandos](../../intelligence/rainfall_monitor/README.md) · [Informe agregado](../../data/reports/RAIN-001.md)
