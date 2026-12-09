# Matriz de revisión ARCH-001

| Decisión | Propuesta y motivo | Revisión requerida | Tareas |
| --- | --- | --- | --- |
| Taxonomía y API | Reutilizar los tres códigos DATA-002. Omitir el filtro para consulta global o repetirlo para subconjuntos. Rutas y DTO v1 con esquemas cerrados. | Intelligence y Fullstack comparan UI-001 y aprueban nombres, cambios incompatibles y filtros. | RISK-001, API-001, UI-002 |
| Riesgo | Fórmula multiplicativa, niveles iniciales 25/50/75 y configuración versionada por amenaza. | Intelligence define datos requeridos, pesos, sensibilidad, exposición y desempates con revisión de dominio. | RISK-001 |
| Calidad | Mantener motivos y ejes de DATA-002. Prioridad de inspección independiente. | Intelligence y equipo de campo validan severidad, antigüedad y criterios de revisión. | RISK-001, UI-002 |
| Cruce territorial | Mantener zona declarada y todas las coincidencias. Preservar evidencia para revisar discrepancias. | Intelligence y equipo de campo validan conflictos, polígonos anidados y reglas de asignación. | RISK-001, API-001 |
| Publicación | DTO limitado a zona. Suprimir celdas sensibles y prevenir reconstrucción. | Fullstack y responsable de datos eligen umbral y granularidad, y prueban autorización. | API-001, QA-001 |
| Sesión | Bearer como transporte propuesto. Validación de identidad y rol en servidor. | Fullstack decide emisor y ciclo de sesión. | API-001 |
| Optimización | Objetivo explícito en una unidad, presupuesto en COP y escenarios hipotéticos. | Intelligence y equipo de campo acuerdan efectos, costos, presupuesto y compatibilidad. | PLAN-001, SIM-001, OPT-001 |
| Monitoreo | Replay por etiqueta de hora local. Conservar cobertura declarada de estaciones a zonas. | Confirmar zona horaria, borde de la ventana, vigencia de umbrales y reglas multiestación. | RAIN-001 |
| Persistencia | Archivos verificados para el MVP y repositorios desacoplados. | Acordar requisitos de persistencia de planes y criterio de migración a SQLite o PostGIS. | API-001, PLAN-001 |
| Notificaciones | Integración externa diferida. | Revisar alcance, consentimiento, destinatarios y modo de demostración. | UI-004, QA-001 |
| Plan preventivo | PLAN-001 mantiene los objetivos en su zona declarada, usa RISK-001 como ranking principal y registra referencias de costo pendientes de cantidad. | Fullstack acuerda la exposición autorizada de las dos colas, el filtro multiamenaza y una extensión versionada de elegibilidad y costos. El equipo de dominio valida reglas, viabilidad y compatibilidad. | PLAN-001, API-001, SIM-001, OPT-001 |
| Simulación hipotética | BAQ Twin ajusta componentes normalizados y usa el cálculo RISK-001 v1. La aplicación combina componentes distintos y exige una hipótesis conjunta para solapamientos. Los traslados conservan personas con destino desconocido. | Revisión de eficacia y viabilidad por dominio. Fullstack e Intelligence deben acordar una extensión para selección vacía o multiplan, escenarios, revisión, indicadores y mapa operativo. | SIM-001, API-001, OPT-001 |
