# BAQ Fusion 3.0

Prototipo de prevención territorial para inundación por desbordamiento, deslizamiento e incendio de cobertura vegetal. El reto requiere un mapa, evaluaciones explicables por inmueble, un ranking, planes por zona e indicadores antes y después de las intervenciones.

DATA-001 y DATA-002 se integraron en `develop` mediante el PR #2. El lote sintético preparado contiene 910 inmuebles, 1220 hogares agregados para uso operativo, 4560 personas y 14 zonas. UI-001 fue completada por Fullstack según el estado comunicado, con 16 pruebas exitosas y refinamiento visual en curso. Los contratos ARCH-001 están propuestos para revisión conjunta.

## Desarrollo local

- Inteligencia con Python 3.12.16 y [comandos reproducibles de DATA-002](intelligence/data_processing/README.md). El sample se distribuye aparte y se lee desde `data/raw/`.
- BAQ Monitor con [replay de precipitación sintética](intelligence/rainfall_monitor/README.md) e [informe de resultados](data/reports/RAIN-001.md).
- Contratos y pruebas con la [guía de integración](contracts/README.md).
- [Arquitectura](docs/ARCHITECTURE.md), [requisitos](docs/REQUIREMENTS.md) y [progreso](docs/PROGRESS.md).

`main` contiene la base estable y `develop` recibe los PR revisados. Las ramas del trabajo actual son `feat/data-engine`, `feat/frontend-core` y `feat/shared-contracts`. Intelligence mantiene el procesamiento y motor Python. Fullstack mantiene API, autorización e interfaz. Ambos revisan cambios en los contratos.

La muestra es sintética. El prototipo requiere validación profesional y datos oficiales para respaldar decisiones reales.
