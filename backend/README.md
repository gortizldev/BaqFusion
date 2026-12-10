# FastAPI, sesiones y BAQ Fusion

Arranque local desde la raíz del repositorio usando un snapshot sintético preparado previamente (`bash backend/prepare_snapshot.sh /ruta/nueva`):

```bash
uv venv --python 3.12.16
uv pip install -r backend/requirements.txt
set -a
source "$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env"
set +a
export BAQ_DATABASE_URL=sqlite:///./baq_identity.db
export BAQ_COOKIE_SECURE=false
export BAQ_CORS_ORIGINS=http://127.0.0.1:5175
export BAQ_LEGACY_TOKEN_DEV=false
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002 --no-access-log
```

`/health` indica que el proceso responde y `/ready` confirma el snapshot. El lote incluye DATA-002, RISK-001 y PLAN-001. Los datos y motores de Intelligence no se modifican en este flujo.

## Crear el administrador inicial

Ejecuta desde la raíz. El CLI solicita correo y contraseña (mínimo 12 caracteres) de forma interactiva; no crea credenciales predeterminadas.

```bash
export BAQ_DATABASE_URL=sqlite:///./baq_identity.db
export BAQ_COOKIE_SECURE=false
.venv/bin/python -m backend.scripts.create_admin
```

## Frontend

En otra terminal desde la raíz:

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

Abre `http://127.0.0.1:5175` e inicia sesión en `/acceso`. La aplicación usa una cookie de sesión `HttpOnly`; no pegues tokens en la interfaz. El bearer heredado está desactivado por defecto y no participa en el flujo normal. Swagger está en `http://127.0.0.1:8002/docs`.

## Persistencia SQLite operativa

Las operaciones con escritura usan tres bases SQLite independientes del snapshot oficial (`data/raw/` nunca se altera):

- **Identidad y auditoría (`BAQ_DATABASE_URL`):** por defecto `sqlite:///./baq_identity.db` en desarrollo local (o `/var/lib/baq-fusion/identity.sqlite3` en Docker Compose).
- **BAQ Field (`BAQ_FIELD_DB_PATH`):** por defecto `data/runtime/field_visits.sqlite3` (`field_visits`, `field_observations`, `field_visit_events`).
- **BAQ Alerts / Citizen (`BAQ_ALERTS_DB_PATH`):** por defecto `data/runtime/alerts.sqlite3` (`alerts`, `alert_subscriptions`, `alert_deliveries`, `alert_events`).

## Roles y permisos

- `citizen`: consulta territorial agregada y portal ciudadano (`/ciudadano/*`); no accede a inmuebles ni herramientas operativas.
- `official_viewer`: territorio, propiedades, riesgos, planes, monitoreo, histórico, alertas e informes de lectura.
- `official_analyst`: añade simulación (`BAQ Twin`), optimización (`BAQ Optimizer`), `BAQ Copilot` (QVAC), lectura de `BAQ Intelligence Lab`, lectura de visitas de campo y generación de informes.
- `official_manager`, `official_operator` y `admin`: catálogo completo de 22 permisos, incluyendo escritura/revisión en visitas de campo (`field_visits:write`, `field_visits:review`), gestión de alertas (`alerts:*`) y administración de cuentas (`users:manage`, `roles:manage`, `audit:read`).

El registro público crea únicamente ciudadanos. Las cuentas de funcionario se asignan desde BAQ Access Control (`/administracion`), con permisos validados de nuevo en backend. Toda mutación autenticada con cookie requiere cabecera `X-CSRF-Token`.

| Prefijo | Operaciones principales | Referencia |
| --- | --- | --- |
| `/` | `GET` `health`, `ready`, `docs`, `openapi.json` | [Referencia de API](../docs/API_REFERENCE.md) |
| `/api/v1/auth` | `POST` `login`, `register`, `logout`; `GET` `session`, `csrf` | [Identidad y sesiones](../contracts/security/identity.md) |
| `/api/v1/admin` | `GET` `users`, `audit`; `PATCH` `active`, `roles`; `POST` `revoke-sessions` | [Referencia de API](../docs/API_REFERENCE.md) |
| `/api/v1` | `indicadores`, `zonas`, `inmuebles`, `inmuebles/{id}`, `riesgos`, `plan`, `simular/catalogo`, `simular/previsualizar`, `simular`, `historico`, `monitoreo`, `optimizar`, `laboratorio-ml`, `laboratorio-ml/graficas/{plot_id}` | [OpenAPI 3.1](../contracts/openapi.yaml) |
| `/api/v1/copilot` | `GET` `status`; `POST` `chat` (tool calling QVAC) | [Guía de Copilot](COPILOT.md) |
| `/api/v1/visitas` | `indicadores`, `pendientes`, listado, detalle, crear, editar, `observaciones`, `finalizar` | [Contrato BAQ Field](../contracts/FIELD_VISITS.md) |
| `/api/v1/alertas` | listado, `destinatarios`, detalle, crear, `enviar`, `sesiones/{citizen_id}/revocar` | [Contrato Alertas](../contracts/CITIZEN_ALERTS.md) |
| `/api/v1/ciudadano` | `perfil`, `preferencias`, `alertas`, `alertas/stream` (SSE), `recibir`, `leer` | [BAQ Citizen & Alerts](../docs/CITIZEN_ALERTS.md) |
| `/api/v1/reports` | `GET` `catalogo`; `POST` `generar` (PDF), `exportar` (CSV) | [BAQ Reports](../docs/REPORTS.md) |
| `/api/v1/public` | `GET` `indicadores`, `zonas` (agregados públicos suprimidos) | [Privacidad](../docs/PRIVACY.md) |

Se suprimen todos los conteos públicos por zona mientras se acuerdan umbrales y supresión complementaria. Se publican solo polígonos, atributos permitidos y metadatos sin linaje interno.

## Extensiones de ARCH-001

El POST de simulación conserva el cuerpo y la respuesta del caso histórico de un plan. La variante dinámica usa `snapshot`, `id_zona` opcional, `amenazas`, `ids_intervencion`, `ids_plan` opcional y `perfil`. Una selección vacía funciona como control. Los identificadores deben venir de `GET /api/v1/simular/catalogo`. Cada solicitud evalúa tres perfiles para calcular sensibilidad, con hasta 32 medidas y dos simulaciones concurrentes por proceso. El motor conserva la granularidad por par. La UI filtra los mapas por el alcance seleccionado y etiqueta los indicadores globales del lote. El servidor declara la revisión condicionada, dependencias como supuestos y la reubicación como traslado hipotético con destino desconocido. Los cambios y coordenadas del catálogo requieren autorización.

Los GET mantienen por defecto sus DTO originales. `incluir_resumen=true` en indicadores añade totales deduplicados sobre todo el conjunto filtrado. `incluir_evaluaciones=true` añade evaluaciones asociadas en el listado paginado de inmuebles. `incluir_detalle=true` devuelve la elegibilidad, restricciones, precedencias y estado de costo de las candidatas del plan. PLAN-001 conserva las alternativas como candidatas. La UI muestra las simuladas como medidas del escenario. Ninguna ruta registra ejecución.

`VITE_TWIN_DEMO=true` habilita explícitamente la reproducción local. Si la API activa falla, Twin muestra el error. El token de funcionario nunca debe configurarse como variable `VITE_*`.

## Estrategias de BAQ Twin

`GET /api/v1/simular/catalogo` añade `estrategias` sin cambiar `candidates`. Una tarjeta agrupa las candidatas de una zona por amenaza, categoría y alcance. Su identificador estable es `amenaza:categoria:alcance`. El desglose por tipo conserva el nombre, descripción y componente publicados en PLAN-001. La cobertura deduplica inmuebles, y los costos deduplican las referencias físicas. Las cifras de la tarjeta describen alternativas potenciales.

BAQ Twin envía `ids_estrategia` con una zona, amenazas, snapshot y perfil. Usa `POST /api/v1/simular/previsualizar` para revisar la propuesta. Para cada estrategia seleccionada, el servidor propone una sola candidata elegible dentro del ámbito y de los planes especificados, en orden de posición RISK-001, orden PLAN-001 e identificador estable. Respeta la población conocida de reubicación y la disponibilidad de efectos del perfil. Comunicación y vigilancia pueden formar parte del escenario con cobertura y sin un cambio directo del índice. La validación técnica, la visita y el traslado se declaran como supuestos del ensayo. Tras verlos, el usuario puede enviar `aceptar_validacion_condicionada: true`. La simulación repite la misma resolución determinista usando el snapshot.

BAQ Planner puede seguir enviando `ids_intervencion` con el cuerpo ARCH-001 o con el cuerpo dinámico existente. Para usar el mismo flujo de revisión, envía el cuerpo dinámico con `aceptar_validacion_condicionada` explícito y consulta primero la previsualización. BAQ Twin puede combinar estrategias con medidas individuales. Ambas vías deduplican la misma intervención antes de calcular el total. Se rechazan incompatibilidades y solapamientos de efectos en vez de cambiar silenciosamente la propuesta. El límite de 32 medidas se aplica también al conjunto expandido. La respuesta dinámica con revisión incluye `resolucion` con medidas, bloqueos, costos y cobertura verificables. El modo avanzado permite elegir alternativas concretas cuando la primera propuesta entra en conflicto.

## Optimización y replay

`POST /api/v1/optimizar` admite los dos objetivos ARCH-001, un plan y un presupuesto entero en COP. Trabaja con costos conocidos y confirma la factibilidad mediante OPT-001 y BAQ Twin. `incluir_detalle=true` añade los estados MILP y voraz, cobertura, restricciones y sensibilidad. La respuesta legacy usa `factible` para una cartera válida. En el detalle, `optima_lineal` se refiere al objetivo lineal del solver. Si no existe incumbente utilizable, se devuelve 503 con el estado del solver. El límite de resolución es tres segundos y se admite una optimización concurrente por proceso.

`GET /api/v1/historico` filtra por zona, localidad, barrio, amenazas y fechas inclusivas. `GET /api/v1/monitoreo` reproduce septiembre de 2026 con zona horaria desconocida. `incluir_replay=true` añade estaciones y cobertura de la página, acumulaciones, umbrales y episodios del intervalo consultado. Los filtros de fecha usan las etiquetas de calendario del lote.

## Pruebas

```bash
uv pip install -r backend/requirements.txt -r backend/tests/requirements-reports.txt -r contracts/requirements-test.txt -r intelligence/requirements-qa.txt
set -a; source "$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env"; set +a
.venv/bin/python -m unittest discover -s backend/tests
.venv/bin/python -m unittest discover -s intelligence/tests
.venv/bin/python -m unittest discover -s tests/integration
npm --prefix frontend test
npm --prefix frontend run typecheck
npm --prefix frontend run build
BAQ_SNAPSHOT_ENV="$HOME/.local/share/baq-fusion/snapshot-v1/snapshot.env" npm --prefix frontend run test:e2e
```

Para reproducir la comprobación de navegador, selecciona ZI-01 con Inundaciones y Control de inundación. Luego selecciona ZD-02 con Deslizamientos y Estabilidad de ladera. Ejecuta con Intermedio y Optimista y verifica el POST, la sección de indicadores y el mapa simulado. Las dos medidas por zona están fuera de las 18 variantes del replay. Detén FastAPI e intenta ejecutar de nuevo para verificar la alerta de desconexión.

## Pendientes de despliegue institucional

MFA, migraciones formales con Alembic, invitaciones de funcionarios, terminación TLS con `BAQ_COOKIE_SECURE=true` y evolución hacia PostgreSQL/PostGIS quedan pendientes para entorno institucional productivo. El bearer de transición solo puede activarse explícitamente en un entorno de desarrollo loopback; no lo habilites en producción.
