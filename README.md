# BAQ Fusion 3.0

Prototipo de prevención territorial para inundación por desbordamiento, deslizamiento e incendio de cobertura vegetal. El reto requiere un mapa, evaluaciones explicables por inmueble, un ranking, planes por zona e indicadores antes y después de las intervenciones.

DATA-001 y DATA-002 se integraron en `develop` mediante el PR #2. El lote sintético preparado contiene 910 inmuebles, 1220 hogares agregados para uso operativo, 4560 personas y 14 zonas. UI-001 fue completada por Fullstack según el estado comunicado, con 16 pruebas exitosas y refinamiento visual en curso. Los contratos ARCH-001 están propuestos para revisión conjunta. La rama `test/intelligence-integration` verificó los nueve módulos en `7342e00`, incluido RAIN-001 (PR #11), con 87 pruebas aprobadas y 15 cifras de referencia reproducidas. [Informe QA](data/reports/QA-INTELLIGENCE.md)

## Desarrollo local

- [Validación integrada RELEASE-002 y recorrido de demostración](docs/RELEASE_VALIDATION.md).
- [Arranque con Docker Compose, QVAC y administrador inicial](docs/DEPLOYMENT.md).

- [FastAPI y BAQ Twin conectado](backend/README.md).
- [BAQ Reports en `/informes`](docs/REPORTS.md).

- Inteligencia con Python 3.12.16, [guía de preparación e integración](docs/INTELLIGENCE_INTEGRATION.md) y [comandos reproducibles de DATA-002](intelligence/data_processing/README.md). El sample se distribuye aparte y se lee desde `data/raw/`.
- BAQ Monitor con [replay de precipitación sintética](intelligence/rainfall_monitor/README.md) e [informe de resultados](data/reports/RAIN-001.md).
- QA integral desde la raíz con el entorno QA instalado. Ejecuta `python -m intelligence.prepare_integration --output /tmp/baq-intelligence-validacion --with-ml` con un directorio de salida nuevo.
- Contratos y pruebas con la [guía de integración](contracts/README.md).
- [Arquitectura](docs/ARCHITECTURE.md), [requisitos](docs/REQUIREMENTS.md) y [progreso](docs/PROGRESS.md).

`main` contiene la base estable y `develop` recibe los PR revisados. El cierre integrado se valida en `fix/release-final`. Intelligence mantiene el procesamiento y el motor Python. Fullstack mantiene la API, la autorización y la interfaz. Ambos revisan los cambios en los contratos.

La muestra es sintética. El prototipo requiere validación profesional y datos oficiales para respaldar decisiones reales.
