# Arquitectura de BAQ Fusion 3.0

BAQ Fusion sigue un patrón de **monolito modular**. El cliente React/TypeScript consume DTO REST, GeoJSON y flujos Server-Sent Events (SSE). FastAPI autentica, autoriza por permisos en servidor, protege mutaciones con CSRF y valida entradas con Pydantic. Los servicios de aplicación coordinan consultas, reportes y persistencia operativa en SQLite, mientras los motores Python en `intelligence/` reciben tipos de dominio y configuración para entregar resultados deterministas independientes de HTTP.

```mermaid
flowchart LR
    CLI["Navegador / Móvil LAN"] --> NX["Nginx sin root (puerto 8080)"]
    NX -->|"Estáticos SPA"| UI["React 19 + TypeScript + MapLibre GL"]
    NX -->|"/api/* (mismo origen · SSE sin buffering)"| API["FastAPI (autenticación, RBAC y CSRF)"]

    API --> AUTH["Seguridad y Auditoría (identity.sqlite3)"]
    API --> FIELD["BAQ Field (field_visits.sqlite3)"]
    API --> ALERTS["BAQ Alerts + AlertBroker SSE (alerts.sqlite3)"]
    API -->|"Tool calling HTTPS opcional"| QVAC["Proveedor externo QVAC"]

    API --> APP["Servicios de aplicación y Reports (ReportLab)"]
    APP --> CORE["Motores Python (intelligence/)"]
    APP --> REPO["Repositorio de Snapshot"]
    CORE --> REPO
    REPO --> SNAP["Lote inmutable (DATA-002 · RISK-001 · PLAN-001)"]
    APP --> ML["Evidencia experimental ML-001 (solo lectura)"]
```

## Interfaces de dominio en `intelligence/`

| Interfaz | Firma conceptual | Responsabilidad |
| --- | --- | --- |
| `FeatureProvider` | `obtener(id_inmueble, amenaza, snapshot) -> Caracteristicas` | Entregar valores, disponibilidad, fecha y fuente, con un agregado social por inmueble. |
| `HazardStrategy` | `componentes(caracteristicas, configuracion) -> EvidenciaRiesgo` | Normalizar evidencias de una amenaza, identificar factores y señalar entradas insuficientes. |
| `RiskEvaluator` | `evaluar(id_inmueble, amenaza, contexto) -> Evaluacion` | Seleccionar estrategia por código, calcular puntaje y nivel, asociar calidad y trazabilidad. |
| `ImpactPredictor` | `estimar(evento, features_disponibles, instante) -> EstimacionImpacto` | Estimar impactos agregados de forma experimental y declarar versión y alcance (`operational_enabled: false`). |
| `InterventionSimulator` | `simular(plan, medidas, contexto) -> Escenario` | Aplicar efectos hipotéticos, reevaluar con la misma configuración y deduplicar cobertura. |

El contexto fija el snapshot, fecha de corte, versión de estrategia y configuración. Mantener estrategias desacopladas por código (`inundacion`, `deslizamiento`, `incendio_forestal`) permite añadir amenazas extendiendo el catálogo sin reescribir consumidores genéricos de factores. La optimización (`OPT-001`) usa aproximación lineal entera mixta (SciPy/HiGHS) y reevaluación conjunta con `BAQ Twin` respetando presupuesto en COP, compatibilidad y cobertura.

## Identidad, sesiones y RBAC

- **Autenticación y sesiones (`backend/app/core/identity.py`, `backend/app/api/auth.py`):** Contraseñas protegidas con Argon2 (`argon2-cffi`), sesiones persistidas en SQLite (`BAQ_DATABASE_URL`, por defecto `sqlite:///./baq_identity.db` en local o `/var/lib/baq-fusion/identity.sqlite3` en Docker), cookie `baq_session` (`HttpOnly`, `SameSite=Lax`, vigencia de 8 horas) y verificación obligatoria de `X-CSRF-Token` para mutaciones autenticadas.
- **Autorización basada en permisos (RBAC):** Existen 6 roles (`citizen`, `official_viewer`, `official_analyst`, `official_manager`, `official_operator`, `admin`) y 22 permisos granulares (`territory:read`, `properties:read`, `risk:read`, `plans:read`, `simulation:execute`, `optimization:execute`, `monitoring:read`, `history:read`, `ml_lab:read`, `copilot:use`, `field_visits:*`, `alerts:*`, `reports:*`, `users:manage`, `roles:manage`, `audit:read`).
- **Administración y auditoría (`backend/app/api/admin.py`):** Permite activar/desactivar usuarios, actualizar roles (sin autoedición, sin escalación y protegiendo al último administrador activo), revocar sesiones activas y consultar el registro `admin_audit`.
- El soporte Bearer heredado (`BAQ_LEGACY_TOKEN_DEV`) permanece deshabilitado por defecto y solo puede activarse explícitamente en entorno no productivo sobre loopback. Consulta [contrato de identidad](../contracts/security/identity.md).

## Flujo de datos e inmutabilidad del snapshot

- **Snapshot de solo lectura:** Al iniciar FastAPI, `Snapshot.load` valida manifiestos, hashes SHA-256, cardinalidad y llaves de `DATA-002` (`BAQ_DATA_PATH`), `RISK-001` (`BAQ_RISK_PATH`) y `PLAN-001` (`BAQ_PLAN_PATH`). Mientras no exista un snapshot válido, `/ready` devuelve HTTP `503`.
- **Invariabilidad de origen:** Ningún servicio HTTP ni operación en terreno modifica `data/raw/`, el snapshot oficial activado ni el puntaje de riesgo calculado por `RISK-001`.
- **Evidencia experimental `ML-001`:** Se monta de solo lectura (`BAQ_ML_REPORT_PATH` y `BAQ_ML_PLOTS_PATH`) para visualización en `/laboratorio-ml` e inclusión en informes de evidencia; la API no deserializa modelos entrenados para inferencia operativa.

## Persistencia operativa SQLite y evolución

La escritura operativa se divide en **tres bases SQLite independientes** (almacenadas en `data/runtime/` en ejecución local o en el volumen nombrado `runtime` en Docker Compose):

1. **Identidad (`BAQ_DATABASE_URL`):** usuarios, roles, permisos, sesiones, invitaciones y auditoría administrativa.
2. **BAQ Field (`BAQ_FIELD_DB_PATH`):** tablas `field_visits`, `field_observations` y `field_visit_events`. Los endpoints `/api/v1/visitas*` verifican `field_visits:read`, `field_visits:write` y `field_visits:review`, requieren CSRF en escrituras y derivan `actor_id` de la sesión autenticada. [Contrato BAQ Field](../contracts/FIELD_VISITS.md)
3. **BAQ Alerts / Citizen (`BAQ_ALERTS_DB_PATH`):** tablas `alerts`, `alert_subscriptions`, `alert_deliveries` y `alert_events`. [Contrato Alertas](../contracts/CITIZEN_ALERTS.md)

Hacia un entorno institucional multiciudad, el diseño contempla migrar la persistencia hacia PostgreSQL/PostGIS, incorporar identidad municipal a claves y CRS métricos, habilitar terminación TLS externa (`BAQ_COOKIE_SECURE=true`) e integrar futuras capas satelitales CNN como proveedores de características versionadas ([hoja de ruta CNN](CNN_ROADMAP.md)).

## BAQ Citizen y BAQ Alerts (SSE en tiempo real)

- **Separación de portales:** `/ciudadano/*` utiliza `CitizenLayout` y consume únicamente rutas públicas (`/api/v1/public/*`) junto con rutas ciudadanas aisladas (`/api/v1/ciudadano/*`), suprimiendo conteos por celda y coordenadas individuales.
- **Canal SSE (`GET /api/v1/ciudadano/alertas/stream`):** `AlertBroker` mantiene suscripciones por cuenta ciudadana con cookie `baq_session`, envía `heartbeat` cada 15 segundos, recupera entregas pendientes mediante `Last-Event-ID` y verifica revocación de sesión antes de entregar alertas y en cada heartbeat.
- **Confirmación humana y simulacro:** Todo envío operativo desde `/alertas` exige confirmación explícita, está sujeto a límite de frecuencia (`BAQ_ALERTS_RATE_LIMIT`, por defecto 30/min) y el servidor fija la etiqueta `"SIMULACRO — BAQ Fusion. No corresponde a una emergencia real."`. Consulta [documentación de alertas](CITIZEN_ALERTS.md).

## BAQ Reports

`/api/v1/reports` reutiliza el snapshot activado por FastAPI y sus servicios de riesgo, prevención, Twin, optimización y evidencia ML. El adaptador de Reports valida sesión, permisos de origen, ámbito e identidad del snapshot (`backend/app/services/reports/access.py`). ReportLab genera 6 tipos de PDF A4 en memoria y la API exporta 4 formatos CSV UTF-8 con `Content-Disposition: attachment` y `Cache-Control: private, no-store`. [Documentación de Reports](REPORTS.md)

## BAQ Copilot

FastAPI exige `copilot:use` y una identidad de funcionario. QVAC propone llamadas a 9 herramientas declaradas en `backend/app/copilot/tools.py`, y el registro local valida argumentos y permisos del funcionario antes de consultar los motores deterministas. La respuesta incluye por separado el texto redactado y las tarjetas de evidencia con referencia, snapshot, fecha de corte y naturaleza (`simulacion_hipotetica` cuando procede). [Guía de Copilot](../backend/COPILOT.md)

## Despliegue con Compose

`compose.yaml` orquesta dos servicios sobre la red privada del proyecto:

- **backend:** Python 3.12.16 corriendo como UID/GID configurable (`1000:1000` por defecto), montajes de solo lectura para `/mnt/snapshot/{data,risk,plan}`, `/mnt/evidence/ML-001.json` y `/mnt/evidence/plots`, volumen persistente `runtime` en `/var/lib/baq-fusion` y salida HTTPS controlada para QVAC.
- **frontend:** Build de producción de React servido por Nginx sin root (UID 101, puerto interno `8080`, enlazado por defecto a `127.0.0.1:${BAQ_HTTP_PORT:-8080}`). Nginx sirve rutas SPA y reenvía `/api/` a FastAPI en el mismo origen con buffering, caché y compresión desactivados para soportar SSE en tiempo real. [Guía de despliegue](DEPLOYMENT.md) · [Validación integrada](RELEASE_VALIDATION.md)
