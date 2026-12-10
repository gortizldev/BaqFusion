# BAQ Fusion 3.0

<img width="2172" height="724" alt="imagen" src="https://github.com/user-attachments/assets/7f03efb7-5952-4104-92e7-c51db4fca7e3" />


**Plataforma inteligente de prevención y gestión del riesgo territorial multiamenaza**, diseñada para conectar el diagnóstico científico explicable, la planificación preventiva, la simulación de escenarios, el trabajo en campo y la comunicación en tiempo real con la ciudadanía.

BAQ Fusion integra tres amenazas territoriales prioritarias:

- **Inundaciones por desbordamiento** (`inundacion`)
- **Deslizamientos** (`deslizamiento`)
- **Incendios de cobertura vegetal** (`incendio_forestal`)

> **Aviso metodológico y de demostración:** Los datos operativos incluidos en este prototipo corresponden a un **escenario sintético validado** (`DATA-002`, corte `2026-12-09`) compuesto por **910 inmuebles únicos**, **1.220 hogares agregados** (uso operativo exclusivo), **4.560 personas**, **14 zonas de amenaza**, **929 evaluaciones inmueble–amenaza** (`891` evaluadas y `38` no evaluables), **139 eventos históricos** y **2.880 registros horarios de precipitación**. **No constituye un diagnóstico oficial de Barranquilla** y requiere validación técnica profesional y datos oficiales antes de respaldar decisiones reales.

---

## Tabla de contenido

- [Módulos de la plataforma](#módulos-de-la-plataforma)
- [Arquitectura general](#arquitectura-general)
- [Stack tecnológico](#stack-tecnológico)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Inicio rápido](#inicio-rápido)
  - [Opción A — Despliegue con Docker Compose (recomendada)](#opción-a--despliegue-con-docker-compose-recomendada)
  - [Opción B — Desarrollo local (FastAPI + Vite)](#opción-b--desarrollo-local-fastapi--vite)
- [Seguridad, roles y privacidad](#seguridad-roles-y-privacidad)
- [Pruebas y validación](#pruebas-y-validación)
- [Índice maestro de documentación](#índice-maestro-de-documentación)
- [Limitaciones y alcance](#limitaciones-y-alcance)

---

## Módulos de la plataforma

La plataforma ofrece **15 módulos funcionales** articulados bajo control de acceso basado en roles (RBAC) en servidor, además de la portada pública (`/`):

| Módulo | Ruta UI | Propósito principal | Motor / Persistencia |
| --- | --- | --- | --- |
| **BAQ Panorama** | `/panorama` | Centro de operaciones territorial: diferencia inmuebles únicos (`910`), evaluaciones (`929`), distribución de riesgo, prioridades de inspección y calidad de datos. | `DATA-002`, `RISK-001`, `PLAN-001` |
| **BAQ Risk Map 2D/3D** | `/mapa-riesgos` | Explorador cartográfico interactivo 2D/3D con MapLibre GL JS, capas por amenaza/inspección/calidad, estilo local sin teselas y respaldo 2D sin WebGL. | GeoJSON `EPSG:4326` + OpenFreeMap/local |
| **Property Intelligence + BAQ Explain** | `/inmuebles`, `/inmuebles/:id` | Listado filtrable, ranking determinista y ficha explicativa de cada inmueble (`R = 100 × A × V × E`), calidad e inspecciones. | `RISK-001` (`RiskEvaluator`) |
| **BAQ Planner** | `/planes-prevencion` | Exploración de 79 estrategias territoriales agrupadas y 1.252 medidas candidatas (`PLAN-001`), costos de referencia y construcción de planes hacia Twin. | `PLAN-001` (`prevention_planner`) |
| **BAQ Twin** | `/simulador` | Simulación hipotética antes/después con 3 perfiles de sensibilidad, validación condicionada, detección de incompatibilidades y deduplicación de beneficiarios. | `SIM-001` (`digital_twin`) |
| **BAQ Optimizer** | `/optimizacion` | Selección matemática de carteras factibles de intervención bajo presupuesto en COP mediante solver MILP (`SciPy/HiGHS`) y reevaluación conjunta con Twin. | `OPT-001` (`optimizer`) |
| **BAQ Monitor** | `/monitoreo` | Replay horario de precipitación sintética (septiembre de 2026), umbrales por zona/estación y derivación de borradores hacia BAQ Alerts. | `RAIN-001` (`rainfall_monitor`) |
| **BAQ TimeLens** | `/analisis-historico` | Exploración cronológica e impactos territoriales de los 139 eventos históricos sintéticos del lote. | `RAIN-001` + `DATA-002` |
| **BAQ Intelligence Lab** | `/laboratorio-ml` | Auditoría de solo lectura del experimento `ML-001` (comparación de baseline, Random Forest, Poisson y MLP, validación temporal y gráficas). Sin habilitación operativa. | `ML-001` (solo lectura) |
| **BAQ Copilot (QVAC)** | `/copilot` | Asistente conversacional que consulta herramientas deterministas autorizadas en FastAPI y devuelve respuestas junto con tarjetas de evidencia verificable. | QVAC HTTPS + `backend/app/copilot` |
| **BAQ Field** | `/visitas-campo` | Bandeja priorizada de inspecciones (`RISK-001`), programación de visitas, formulario mobile-first de campo y flujo de revisión técnica. | `field_visits.sqlite3` (`BAQ_FIELD_DB_PATH`) |
| **BAQ Reports** | `/informes` | Vista previa y descarga en memoria de 6 tipos de informes PDF A4 (ReportLab) y 4 exportaciones CSV trazables al snapshot activo. | `backend/app/services/reports` |
| **BAQ Alerts** | `/alertas` | Panel operativo para crear, previsualizar y emitir alertas de **simulacro** segmentadas por localidad con métricas de entrega en vivo. | `alerts.sqlite3` + `AlertBroker` SSE |
| **BAQ Citizen y Consulta Pública** | `/ciudadano/*`, `/consulta-publica` | Portal ciudadano *mobile-first* (`/ciudadano`, `/mapa`, `/alertas`, `/perfil`) con recepción SSE en tiempo real, consentimiento explícito y agregados públicos. | `/api/v1/public/*` + `/api/v1/ciudadano/*` |
| **BAQ Access Control** | `/acceso`, `/perfil`, `/administracion` | Inicio de sesión (`HttpOnly` + CSRF), registro ciudadano, gestión de usuarios/roles, revocación de sesiones y bitácora de auditoría. | `identity.sqlite3` (`BAQ_DATABASE_URL`) |

> Para profundizar en el flujo, permisos y reglas de cada módulo, consulta [docs/MODULES.md](docs/MODULES.md).

---

## Arquitectura general

BAQ Fusion 3.0 implementa un **monolito modular** con separación estricta entre presentación (`frontend/`), frontera HTTP y seguridad (`backend/`), lógica científica y de dominio (`intelligence/`), contratos versionados (`contracts/`) y datos inmutables (`data/`).

```mermaid
flowchart LR
    U["Navegador / Móvil LAN"] --> NX["Nginx (UID 101 · puerto 8080)"]
    NX -->|"Archivos estáticos SPA"| FE["React 19 + TypeScript + MapLibre GL"]
    NX -->|"/api/* (mismo origen · SSE sin buffering)"| API["FastAPI (puerto interno 8000 · RBAC + CSRF)"]

    API --> AUTH["Seguridad y Auditoría · identity.sqlite3"]
    API --> FIELD["BAQ Field · field_visits.sqlite3"]
    API --> ALERTS["BAQ Alerts / SSE · alerts.sqlite3"]
    API -->|"Tool calling HTTPS opcional"| QVAC["Proveedor externo QVAC"]

    API --> ENG["Motores Python (intelligence/)"]
    ENG --> SNAP["Snapshot inmutable (solo lectura: DATA-002 · RISK-001 · PLAN-001)"]
    API --> ML["Evidencia ML-001 (solo lectura: JSON + PNG)"]
```

- **Independencia del motor:** `intelligence/` recibe tipos de dominio y entrega resultados deterministas sin depender de FastAPI ni HTTP.
- **Inmutabilidad de datos:** `data/raw/` nunca se modifica en tiempo de ejecución ni forma parte del repositorio; las escrituras operativas (sesiones, visitas de campo y alertas) viven en bases SQLite independientes dentro de `data/runtime/` o el volumen Docker `runtime`.
- **Diferenciación conceptual:** El sistema separa explícitamente **amenaza** (susceptibilidad/fenómeno físico), **riesgo** (`R = 100 × A × V × E`), **incertidumbre/no evaluabilidad** (nunca convertida a riesgo `0`) y **prioridad de inspección** (un inmueble de riesgo bajo puede tener inspección urgente por datos faltantes).

Más detalles en [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

---

## Stack tecnológico

| Capa | Tecnologías verificadas en el repositorio |
| --- | --- |
| **Frontend** | React 19.1, TypeScript 5.8, Vite 6.3, React Router 7.5, Tailwind CSS 4.1, Radix UI 1.8 (`shadcn/ui` / tokens institucionales), Lucide React 0.503, Geist Variable, MapLibre GL JS 6.21, `react-map-gl` 8.1 |
| **Backend API** | Python 3.12.16, FastAPI 0.166, Uvicorn 0.56, SQLAlchemy 2.0.48, Alembic 1.16.5, Argon2 (`argon2-cffi` 25.1), `httpx` 0.28.1, ReportLab 4.5.1 |
| **Motores Intelligence & ML** | GeoPandas 1.2.1, Shapely 2.2.0, PyProj 3.8.0, Pyogrio 0.13.0, Pandas 3.1.2, NumPy 2.5.5, SciPy 1.18.1 (HiGHS), Matplotlib 3.11.2, OpenPyXL 3.1.5; `scikit-learn` 1.9.1 y `joblib` 1.6.0 en alcance experimental (`ML-001`) |
| **Calidad y pruebas** | Vitest 3.1, Testing Library (`@testing-library/react` 16.3), Playwright 1.65, `unittest` (Python), `openapi-spec-validator` 0.7.2, `jsonschema` 4.25.1 |
| **Contenedores y proxy** | Docker Compose, Nginx sin privilegios (`nginxinc/nginx-unprivileged` / UID 101) |

---

## Estructura del repositorio

```text
BaqFusion/
├── backend/                  # API FastAPI, autenticación/RBAC, reportes PDF/CSV, Copilot, SQLite stores
│   ├── app/                  # Routers, servicios, repositorios, esquemas y copilot
│   ├── scripts/              # Utilidad create_admin.py para aprovisionar el administrador inicial
│   ├── prepare_snapshot.sh   # Generación reproducible de snapshot DATA-002 + RISK-001 + PLAN-001 (+ ML opcional)
│   └── tests/                # Pruebas unitarias e integración backend (43 pruebas)
├── frontend/                 # Aplicación React + TypeScript + Vite + MapLibre GL 2D/3D
│   ├── src/                  # app/, components/, features/, layouts/, pages/, services/, mocks/, tests/
│   ├── tests/e2e/            # Pruebas End-to-End con Playwright
│   ├── Dockerfile            # Build multi-stage servido por Nginx
│   └── nginx.conf            # Proxy inverso /api/*, SSE sin buffering y fallback SPA
├── intelligence/             # Motores Python desacoplados de HTTP
│   ├── data_processing/      # DATA-001 (auditoría) y DATA-002 (limpieza, joins y GeoJSON)
│   ├── risk_engine/          # RISK-001 (estrategias por amenaza, R = 100·A·V·E, ranking e inspección)
│   ├── prevention_planner/   # PLAN-001 (catálogo de intervenciones, elegibilidad, costos y cobertura)
│   ├── digital_twin/         # SIM-001 (BAQ Twin: escenarios hipotéticos, compatibilidad y sensibilidad)
│   ├── optimizer/            # OPT-001 (BAQ Optimizer: MILP HiGHS bajo restricción presupuestaria COP)
│   ├── rainfall_monitor/     # RAIN-001 (BAQ Monitor & TimeLens: replay horario y eventos históricos)
│   ├── machine_learning/     # ML-001 (experimento temporal de impacto; deshabilitado para operación)
│   └── tests/                # Suite unitaria de motores Intelligence
├── contracts/                # Contratos compartidos ARCH-001 (openapi.yaml, JSON Schema, ejemplos y Markdown)
├── data/                     # raw/ (excluido de Git), processed/ (salida ignorada), reports/ (informes verificados)
├── ml/                       # Gráficas de evaluación ML-001 y directorios experimentales
├── docs/                     # Documentación de arquitectura, módulos, API, despliegue, privacidad y validación
├── tests/integration/        # Validación contractual OpenAPI + JSON Schema vs snapshot (test_contracts.py)
├── compose.yaml              # Orquestación backend + frontend/Nginx con volumen persistente runtime
└── .env.example              # Plantilla de variables de entorno sin credenciales
```

---

## Inicio rápido

El sample sintético original (`data/raw/`) se distribuye por separado y permanece excluido de Git. Antes de iniciar el backend por primera vez debes preparar un directorio de snapshot válido fuera de `data/raw/`.

### Paso previo — Generar un snapshot sintético operativo

Desde la raíz del repositorio con Python **3.12.16**:

```bash
uv venv --python 3.12.16
uv pip install -r intelligence/requirements-operational.txt
mkdir -p "$HOME/.local/share/baq-fusion"
bash backend/prepare_snapshot.sh "$HOME/.local/share/baq-fusion/snapshot-v1"
```

- Si el sample sintético está en una ruta externa, agrega `--raw /ruta/al/sample`.
- Para regenerar además el informe y las gráficas experimentales de `ML-001`, instala `intelligence/requirements-qa.txt` y agrega `--with-ml`.
- El script genera `$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env` con las variables `BAQ_DATA_PATH`, `BAQ_RISK_PATH`, `BAQ_PLAN_PATH`, `BAQ_ML_REPORT_PATH` y `BAQ_ML_PLOTS_PATH`.

---

### Opción A — Despliegue con Docker Compose (recomendada)

1. Crea `.env` a partir de la plantilla y carga el snapshot generado en la terminal actual:

```bash
umask 077 && cp .env.example .env
set -a
source "$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env"
set +a
export BAQ_UID="$(id -u)" BAQ_GID="$(id -g)"
```

*(También puedes fijar `BAQ_DATA_PATH`, `BAQ_RISK_PATH`, `BAQ_PLAN_PATH`, `BAQ_UID` y `BAQ_GID` directamente dentro de `.env`, o cargar credenciales externas de QVAC desde un archivo privado separado).*

2. Valida la configuración y levanta los servicios:

```bash
docker compose config --quiet
docker compose up --build -d --wait
```

3. Crea la cuenta administradora inicial (el asistente solicita correo y contraseña de al menos 12 caracteres por consola interactiva):

```bash
docker compose exec backend python -m backend.scripts.create_admin
```

4. Verifica que el sistema esté operativo:

```bash
docker compose exec -T backend python -c 'from urllib.request import urlopen; print(urlopen("http://127.0.0.1:8000/ready").read().decode())'
curl -fsS http://127.0.0.1:8080/api/v1/public/indicadores
```

5. Abre `http://127.0.0.1:8080` en el navegador e inicia sesión en `/acceso`. Desde `/administracion` puedes crear o promover cuentas sintéticas de funcionario (`official_viewer`, `official_analyst`, etc.).

> Para instrucciones detalladas de LAN con dispositivos móviles, QVAC externo y operación de contenedores, consulta [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

### Opción B — Desarrollo local (FastAPI + Vite)

1. **Backend (`127.0.0.1:8002`):**

```bash
uv pip install -r backend/requirements.txt
set -a
source "$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env"
set +a
export BAQ_DATABASE_URL=sqlite:///./baq_identity.db
export BAQ_COOKIE_SECURE=false
export BAQ_CORS_ORIGINS=http://127.0.0.1:5175
export BAQ_LEGACY_TOKEN_DEV=false
.venv/bin/python -m backend.scripts.create_admin
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002 --no-access-log
```

2. **Frontend (`127.0.0.1:5175`)** en una segunda terminal:

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Abre `http://127.0.0.1:5175` (Swagger OpenAPI interactivo en `http://127.0.0.1:8002/docs`). Consulta [backend/README.md](backend/README.md) y [frontend/README.md](frontend/README.md) para más opciones.

---

## Seguridad, roles y privacidad

- **Sesiones y CSRF:** FastAPI emite la cookie `baq_session` (`HttpOnly`, `SameSite=Lax`, vigencia de 8 horas) y exige la cabecera `X-CSRF-Token` (emitida en login/registro o `/api/v1/auth/csrf`) en toda operación `POST`, `PUT`, `PATCH` o `DELETE` autenticada. El bearer heredado (`BAQ_LEGACY_TOKEN_DEV`) está deshabilitado por defecto.
- **Matriz de roles (RBAC en servidor):**
  - `citizen`: acceso a información territorial pública agregada y a su portal ciudadano (`/ciudadano/*`). El registro público en `/acceso` crea exclusivamente cuentas ciudadanas.
  - `official_viewer`: lectura de panorama, mapa operativo, inmuebles, riesgos, planes, monitoreo, histórico, alertas e informes.
  - `official_analyst`: añade ejecución de simulación (`BAQ Twin`), optimización (`BAQ Optimizer`), `BAQ Copilot` (QVAC), lectura de `BAQ Intelligence Lab`, lectura de visitas de campo y generación de informes PDF/CSV.
  - `official_manager`, `official_operator` y `admin`: catálogo completo de permisos, incluyendo escritura/revisión de visitas de campo (`field_visits:write`, `field_visits:review`), gestión de alertas (`alerts:*`) y administración de usuarios, roles y auditoría (`users:manage`, `roles:manage`, `audit:read`).
- **Privacidad por diseño:**
  - `/api/v1/public/indicadores` y `/api/v1/public/zonas` suprimen conteos por zona (`suprimido`) y nunca exponen coordenadas, identificadores de inmuebles ni datos individuales de hogares.
  - El consentimiento de alertas ciudadanas inicia desactivado por defecto y toda alerta emitida garantiza en servidor la etiqueta: `"SIMULACRO — BAQ Fusion. No corresponde a una emergencia real."`

Consulta [docs/PRIVACY.md](docs/PRIVACY.md) y [contracts/security/identity.md](contracts/security/identity.md).

---

## Pruebas y validación

Para ejecutar la batería completa de pruebas con el entorno QA y un snapshot válido cargado:

```bash
uv pip install -r backend/requirements.txt -r backend/tests/requirements-reports.txt -r contracts/requirements-test.txt -r intelligence/requirements-qa.txt
set -a
source "$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env"
set +a

# Backend (43 pruebas: API territorial, identidad/RBAC, Field, Alerts/SSE, Reports, Copilot, ML Lab)
.venv/bin/python -m unittest discover -v -s backend/tests

# Motores Intelligence (87+ pruebas verificadas en QA)
.venv/bin/python -m unittest discover -v -s intelligence/tests

# Contratos ARCH-001 (7 pruebas OpenAPI 3.1 + JSON Schema vs snapshot real)
.venv/bin/python -m unittest discover -v -s tests/integration -p test_contracts.py

# Frontend (Vitest 81 pruebas, TypeScript estricto y compilación Vite)
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run typecheck
npm --prefix frontend run build

# End-to-End Playwright (requiere snapshot.env)
BAQ_SNAPSHOT_ENV="$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env" npm --prefix frontend run test:e2e
```

La validación integrada más reciente (`RELEASE-002`, sobre el candidato integrado con Docker Compose, QVAC HTTPS real y Playwright) está documentada en [docs/RELEASE_VALIDATION.md](docs/RELEASE_VALIDATION.md) y el cierre QA de los motores en [data/reports/QA-INTELLIGENCE.md](data/reports/QA-INTELLIGENCE.md).

---

## Índice maestro de documentación

| Categoría | Documento | Descripción |
| --- | --- | --- |
| **Visión y requisitos** | [docs/PROJECT.md](docs/PROJECT.md) · [docs/REQUIREMENTS.md](docs/REQUIREMENTS.md) · [docs/ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md) | Alcance oficial del reto, requisitos y criterios de aceptación. |
| **Arquitectura y módulos** | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · [docs/MODULES.md](docs/MODULES.md) · [docs/DECISIONS.md](docs/DECISIONS.md) | Monolito modular, diagrama real del sistema, guía de los 15 módulos y decisiones técnicas. |
| **API y contratos** | [docs/API_REFERENCE.md](docs/API_REFERENCE.md) · [contracts/README.md](contracts/README.md) · [contracts/openapi.yaml](contracts/openapi.yaml) | Endpoints REST/SSE consolidados, OpenAPI 3.1 y contratos de [Field](contracts/FIELD_VISITS.md), [Alertas](contracts/CITIZEN_ALERTS.md) e [Identidad](contracts/security/identity.md). |
| **Guías de componentes** | [backend/README.md](backend/README.md) · [frontend/README.md](frontend/README.md) · [backend/COPILOT.md](backend/COPILOT.md) | Arranque local de FastAPI y React, scripts disponibles y configuración de BAQ Copilot / QVAC. |
| **Despliegue y validación** | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) · [docs/RELEASE_VALIDATION.md](docs/RELEASE_VALIDATION.md) · [docs/PROGRESS.md](docs/PROGRESS.md) | Docker Compose, demo en red LAN, evidencias de QVAC/SSE/Nginx y trazabilidad de entregas. |
| **Riesgo, datos y privacidad** | [docs/RISK_MODEL.md](docs/RISK_MODEL.md) · [docs/DATA_DICTIONARY.md](docs/DATA_DICTIONARY.md) · [docs/PRIVACY.md](docs/PRIVACY.md) · [docs/UX_GUIDELINES.md](docs/UX_GUIDELINES.md) | Fórmula `R = 100 × A × V × E`, diccionario de variables, controles de privacidad y lineamientos UX/accesibilidad. |
| **Módulos específicos e IA** | [docs/REPORTS.md](docs/REPORTS.md) · [docs/CITIZEN_ALERTS.md](docs/CITIZEN_ALERTS.md) · [docs/INTELLIGENCE_INTEGRATION.md](docs/INTELLIGENCE_INTEGRATION.md) · [docs/ML_STRATEGY.md](docs/ML_STRATEGY.md) · [docs/CNN_ROADMAP.md](docs/CNN_ROADMAP.md) | Detalle operativo de BAQ Reports, BAQ Citizen/Alerts, integración de motores y hoja de ruta ML/CNN. |
| **Informes verificados** | [DATA-001](data/reports/DATA-001.md) · [DATA-002](data/reports/DATA-002.md) · [RISK-001](data/reports/RISK-001.md) · [PLAN-001](data/reports/PLAN-001.md) · [SIM-001](data/reports/SIM-001.md) · [OPT-001](data/reports/OPT-001.md) · [RAIN-001](data/reports/RAIN-001.md) · [ML-001](data/reports/ML-001.md) · [QA-INTELLIGENCE](data/reports/QA-INTELLIGENCE.md) | Resultados reproducibles emitidos por los motores de Intelligence. |

---

## Limitaciones y alcance

1. **Datos exclusivamente sintéticos:** Las cifras (`910` inmuebles, `1.220` hogares, `4.560` personas, `14` zonas, `929` evaluaciones, `139` eventos y `2.880` registros horarios) pertenecen al lote de demostración `DATA-002`.
2. **Simulaciones y modelos experimentales:** Los escenarios de `BAQ Twin` y las carteras de `BAQ Optimizer` representan estimaciones hipotéticas sujetas a validación de ingeniería; `ML-001` permanece restringido a análisis exploratorio (`operational_enabled: false`).
3. **Alertas solo de simulacro:** El canal SSE entrega mensajes únicamente dentro de la aplicación web abierta y garantiza la etiqueta de simulacro desde el backend; no reemplaza canales oficiales de emergencia ni envía SMS/WhatsApp/Web Push.
4. **Pendientes hacia producción institucional:** Terminación HTTPS/TLS en proxy externo (`BAQ_COOKIE_SECURE=true`), pruebas físicas con múltiples teléfonos en red LAN, migraciones formales con Alembic, MFA, invitaciones de funcionarios y base espacial PostgreSQL/PostGIS para escalamiento multiciudad.

---

### Flujo de ramas

- `main`: base inicial estable de referencia.
- `develop`: rama de integración que recibe las funcionalidades validadas por Pull Request.
- `Intelligence` mantiene los motores Python (`intelligence/`, `ml/`); `Fullstack` mantiene la API (`backend/`) y la interfaz (`frontend/`). Todo cambio en `contracts/` requiere revisión conjunta.
