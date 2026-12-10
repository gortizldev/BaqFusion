# Progreso e historial de entregas — BAQ Fusion 3.0

Registro consolidado de entregas por módulo y validación integrada en `origin/develop`.

## Motores Intelligence, datos y contratos

| Tarea | Rama / Referencia | Estado | Evidencia |
| --- | --- | --- | --- |
| `DATA-001` | `feat/data-engine` (PR #2) | Integrada | [Auditoría de muestra sintética](../data/reports/DATA-001.md) |
| `DATA-002` | `feat/data-engine` (PR #2) | Integrada | [Preparación reproducible y GeoJSON](../data/reports/DATA-002.md) |
| `ARCH-001` | `feat/shared-contracts` (PR #3) | Integrada y verificada por contrato | [Guía](../contracts/README.md) · [OpenAPI 3.1](../contracts/openapi.yaml) |
| `RISK-001` | `feat/risk-engine` (PR #5) | Integrada y conectada en vivo | [Baseline explicable](../data/reports/RISK-001.md) |
| `PLAN-001` | `feat/prevention-planner` (PR #6) | Integrada y conectada en vivo | [Planes, cobertura y costos](../data/reports/PLAN-001.md) |
| `SIM-001` | `feat/digital-twin` (PR #7) | Integrada y conectada en vivo | [BAQ Twin](../intelligence/digital_twin/README.md) · [Informe](../data/reports/SIM-001.md) |
| `ML-001` | `feat/machine-learning` (PR #8) | Integrada en modo experimental de solo lectura | [BAQ Intelligence Lab](../intelligence/machine_learning/README.md) · [Informe](../data/reports/ML-001.md) |
| `OPT-001` | `feat/optimizer` (PR #9) | Integrada y conectada en vivo | [BAQ Optimizer](../intelligence/optimizer/README.md) · [Informe](../data/reports/OPT-001.md) |
| `RAIN-001` | `feat/rainfall-monitor` (PR #10 / PR #11) | Integrada y conectada en vivo | [BAQ Monitor](../intelligence/rainfall_monitor/README.md) · [Informe](../data/reports/RAIN-001.md) |
| Integración Intelligence | `test/intelligence-integration` (PR #12) | Verificada (87 pruebas aprobadas y 15 cifras reproducidas en `7342e00`) | [Informe QA](../data/reports/QA-INTELLIGENCE.md) · [Guía de integración](INTELLIGENCE_INTEGRATION.md) |

## Backend, interfaz de usuario e integración operativa

| Tarea / Módulo | Rama / Referencia | Estado | Evidencia |
| --- | --- | --- | --- |
| `UI-001` (AppShell y sistema visual) | `feat/frontend-core` (PR #4) | Integrada | Shell responsivo, temas claro/oscuro/auto y navegación modular. |
| `UI-002` (Mapa interactivo 2D/3D) | `feat/interactive-map` (PR #13), `fix/basemap-hotfix` (PR #29) | Integrada | MapLibre GL JS 2D/3D, estilo local, respaldo 2D sin WebGL y corrección de mapa base. |
| Dashboard territorial | `feat/dashboard` (PR #14) | Integrada | Panorama operativo (`/panorama`) con KPIs diferenciados y zonas prioritarias. |
| `BAQ Twin` UI | `feat/simulation-ui` (PR #15) | Integrada | Estrategias agrupadas, validación condicionada, sensibilidad y comparación en mapa. |
| `UI-003` (Property Intelligence + Explain) | `feat/properties-ui` (PR #16) | Integrada | Ranking, filtros, ficha individual y desglose multiplicativo `R = 100 × A × V × E`. |
| `API-001` (Intelligence API FastAPI) | `feat/intelligence-api` (PR #17) | Integrada | Endpoints `/api/v1/*` y `/api/v1/public/*` validados sobre snapshot persistente. |
| `BAQ Optimizer` UI | `feat/optimization-ui` (PR #18) | Integrada | Optimización presupuestaria en COP y transferencia directa hacia BAQ Twin. |
| `BAQ Planner` UI | `feat/prevention-ui` (PR #19) | Integrada | 79 estrategias territoriales, 1.252 candidatas y constructor de plan preventivo. |
| `BAQ Monitor` y `BAQ TimeLens` UI | `feat/monitoring-ui` (PR #20) | Integrada | Replay horario de precipitación sintética y análisis de 139 eventos históricos. |
| `BAQ Intelligence Lab` | `feat/intelligence-lab` (PR #21) | Integrada | Visor de solo lectura del experimento `ML-001` y sus gráficas PNG. |
| `BAQ Copilot` (QVAC) | `feat/qvac-copilot` (PR #22) | Integrada y validada con QVAC HTTPS real | [Guía de Copilot](../backend/COPILOT.md) · [RELEASE-002](RELEASE_VALIDATION.md#2-qvac-real) |
| Integración territorial en vivo | `feat/territorial-integration` (PR #23) | Integrada | Dashboard, Mapa e Inmuebles conectados a FastAPI + corrección de `BUG-UI-001`. |
| `REPORT-001` (BAQ Reports) | `feat/reports` (PR #24) | Integrada | 6 PDF A4 (ReportLab) y 4 exportaciones CSV protegidos por RBAC y ámbito ([docs/REPORTS.md](REPORTS.md)). |
| `FIELD-001` (BAQ Field) | `feat/field-visits` (PR #25) | Integrada | Bandeja `/visitas-campo`, formulario mobile-first, revisión técnica y SQLite `field_visits.sqlite3` ([Contrato](../contracts/FIELD_VISITS.md)). |
| `DEPLOY-001` (Docker + Nginx) | `chore/deployment` (PR #26), `chore/production-readiness` (PR #30) | Integrada | Contenedores sin root, volumen `runtime`, `prepare_snapshot.sh` mejorado ([docs/DEPLOYMENT.md](DEPLOYMENT.md)). |
| `CITIZEN-001` + `ALERT-001` | `feat/citizen-alerts` (PR #27) | Integrada | Portal ciudadano `/ciudadano/*`, panel `/alertas`, `alerts.sqlite3` y canal SSE en vivo ([docs/CITIZEN_ALERTS.md](CITIZEN_ALERTS.md)). |
| `SEC-002` + `SEC-003` e integración final | `feat/auth-rbac` / `fix/final-integration` | Integrada | Sesiones `HttpOnly`, CSRF, 6 roles RBAC, `/administracion` y bitácora ([Identidad](../contracts/security/identity.md)). |
| `RELEASE-002` | `fix/release-final` (PR #28) | Validada | 43 pruebas backend, 7 de contratos, 81 de Vitest, `tsc`, Vite build, 4 E2E Playwright, Docker y QVAC real ([Informe](RELEASE_VALIDATION.md)). |

---

## Estado actual y pendientes hacia producción institucional

El prototipo funcional completo se encuentra integrado en `develop` sobre el escenario sintético validado (`DATA-002-v1:89ae7864fb61d2c9ee13eba9a16ed6db5ee25ab9996b13a18e7a74458ef1a92a`). De cara a un futuro despliegue operativo real, permanecen como pendientes documentados:

1. **Seguridad de transporte y acceso:** terminación HTTPS/TLS con certificado institucional (`BAQ_COOKIE_SECURE=true`), autenticación multifactor (MFA) e invitaciones formales para cuentas de funcionario.
2. **Validación física en red local y proveedores:** pruebas de usuario en teléfonos físicos conectados por Wi-Fi LAN y verificación de degradación natural ante eventual HTTP `503` en proveedor QVAC productivo.
3. **Persistencia y datos oficiales:** migraciones formales con Alembic, evolución hacia PostgreSQL/PostGIS para operación multiusuario/multiciudad, calibración de supresión estadística pública para conteos reales por zona y reemplazo controlado de datos sintéticos por fuentes catastrales e hidrológicas oficiales.
4. **Capacidades diferidas de investigación:** calibración y validación externa de modelos experimentales (`ML-001`) e ingestión de rasgos satelitales mediante CNN ([docs/CNN_ROADMAP.md](CNN_ROADMAP.md)).
