
# Progreso

| Tarea | Rama de entrega | Estado | Evidencia |
| --- | --- | --- | --- |
| DATA-001 | `feat/data-engine` | Completada, integrada en `develop` mediante PR #2 | [Auditoría](../data/reports/DATA-001.md) |
| DATA-002 | `feat/data-engine` | Completada, integrada en `develop` mediante PR #2 | [Preparación](../data/reports/DATA-002.md) |
| UI-001 | `feat/frontend-core` | Completada según Fullstack, con refinamiento visual en curso | 16 pruebas reportadas. La referencia remota inspeccionada contiene el esqueleto anterior. |
| ARCH-001 | `feat/shared-contracts` | Entregada para revisión conjunta | [Especificación, ejemplos y pruebas](../contracts/README.md) |
| RISK-001 | `feat/risk-engine` | Baseline verificado en la rama QA | [Baseline explicable](../data/reports/RISK-001.md) |
| PLAN-001 | `feat/prevention-planner` | Implementada, pendiente de revisión humana | [Planes, cobertura y costos](../data/reports/PLAN-001.md) |
| SIM-001 | `feat/digital-twin` | Implementada, pendiente de revisión humana y coordinación con Fullstack | [BAQ Twin](../intelligence/digital_twin/README.md) · [Informe](../data/reports/SIM-001.md) |
| ML-001 | `feat/machine-learning` | Motor experimental evaluado en Python 3.12.16, pendiente de revisión humana | [Auditoría y evaluación en CPU local](../data/reports/ML-001.md) |
| OPT-001 | `feat/optimizer` | Motor y lote implementados, pendientes de revisión humana | [BAQ Optimizer](../intelligence/optimizer/README.md) · [Informe](../data/reports/OPT-001.md) |
| RAIN-001 | `feat/rainfall-monitor` | Incorporada mediante PR #11 y verificada en la rama QA. Pendiente de revisión humana y coordinación con Fullstack | [BAQ Monitor](../intelligence/rainfall_monitor/README.md) · [Informe](../data/reports/RAIN-001.md) |
| Integración Intelligence | `test/intelligence-integration` | Nueve módulos verificados en `7342e00`, 87 pruebas aprobadas y 15 cifras reproducidas. Traspaso pendiente de revisión humana | [Informe QA](../data/reports/QA-INTELLIGENCE.md) · [Guía para Fullstack](INTELLIGENCE_INTEGRATION.md) |
| FIELD-001 | `feat/field-visits` | Implementada con SQLite independiente (`BAQ_FIELD_DB_PATH`), API `/api/v1/visitas*`, bandeja mobile-first, mapa de inspecciones e integración cruzada | [Contrato BAQ Field](../contracts/FIELD_VISITS.md) · [Arquitectura](ARCHITECTURE.md) |
| REPORT-001 | `feat/reports` | Seis PDF, cuatro exportaciones CSV y vista previa. Verificado con 32 pruebas backend, 80 de Vitest, 7 de contrato y Playwright. Integración de permisos SEC-002 y revisión de contrato pendientes. | [Arranque, API y validación](REPORTS.md) |
| DEPLOY-001 | `chore/deployment` | Build y arranque con Docker verificados. Reports y Field comprobados con perfiles móviles emulados. SQLite verificado tras reinicio y recreación. Segunda validación pendiente de SEC-002/003 y Citizen/Alerts. | [Arranque, configuración y plan de pruebas](DEPLOYMENT.md) |
| CITIZEN-001 + ALERT-001 | `feat/citizen-alerts` | Portal ciudadano independiente (`/ciudadano/*`), panel `/alertas`, SQLite (`BAQ_ALERTS_DB_PATH`), canal SSE autenticado con confirmaciones reales e integración Monitor | [Contrato Alertas](../contracts/CITIZEN_ALERTS.md) · [Arquitectura y guía LAN](CITIZEN_ALERTS.md) |
| RELEASE-002 | `fix/release-final` | Validación del candidato integrado con el snapshot persistente, QVAC real y Compose aislado | [Resultados, limitaciones y demostración](RELEASE_VALIDATION.md) |

Tras revisar ARCH-001, RISK-001 y API-001 pueden usar el contrato como base de implementación. UI-002 puede preparar sus adaptadores y fixtures. La integración operativa de UI-002 depende del motor y del API.

Validación de ARCH-001 con Python 3.12.16: 7 pruebas de contrato y 16 pruebas de Intelligence exitosas con el sample disponible.
