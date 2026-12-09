# PLAN-001 · Plan preventivo por zona y cobertura

- Prioridad P0
- Responsable Intelligence
- Dependencias DATA-002, ARCH-001 y RISK-001
- Estado implementado, pendiente de revisión humana en `feat/prevention-planner`

El lote sintético genera 14 planes en sus zonas declaradas, una cola preventiva
por riesgo y una cola de inspección independiente. Contempla las 39 urgencias
y la verificación de los 38 pares no evaluables. La cobertura potencial
deduplicada es de 910 inmuebles y 4.560 personas.

[Implementación, decisiones operativas y reproducción](../../intelligence/prevention_planner/README.md).
[Resultados agregados](../../data/reports/PLAN-001.md).
[Pruebas](../../intelligence/tests/test_prevention_planner.py).

Revisar con Fullstack la extensión de contrato, los filtros multiamenaza y la
autorización operativa antes de publicar. Validar reglas candidatas, dimensiones,
costos y dependencias con el equipo de dominio antes de seleccionar medidas.
