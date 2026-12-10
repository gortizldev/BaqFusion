# BAQ Copilot

El módulo opera en `/copilot`. FastAPI valida la identidad, activa el snapshot existente y coordina consultas directas a los servicios territoriales. QVAC recibe preguntas en español y proyecciones minimizadas de los resultados. La API devuelve por separado el texto de QVAC y la evidencia determinista con referencia, versión de snapshot, fecha de corte y naturaleza. El adaptador usa `content` y descarta `reasoning_content`. La interfaz conserva hasta 20 intercambios en memoria mientras dura la sesión de la aplicación.

## Configuración local

Desde la raíz del repositorio, usa Python 3.12.16. Instala las dependencias y activa los artefactos persistentes.

```bash
uv venv --python 3.12.16
uv pip install -r backend/requirements.txt
set -a
source /tmp/baq-territorial-local/snapshot.env
set +a
export BAQ_DATABASE_URL=sqlite:///./baq_identity.db
export BAQ_COOKIE_SECURE=false
export BAQ_CORS_ORIGINS=http://127.0.0.1:5175
```

Configura QVAC en el entorno del backend o carga tu archivo privado con `source`. Usa el alias indicado por los organizadores o por el listado de modelos de la instancia autorizada, si está habilitado.

| Variable | Valor |
| --- | --- |
| `QVAC_ENABLED` | `true` para activar la integración |
| `QVAC_BASE_URL` | Origen autorizado, prefijo de la API o URL completa de `chat/completions`. HTTPS para servidores remotos. HTTP solo en loopback. |
| `QVAC_API_TOKEN` | Credencial configurada localmente. Requerida para conexión remota. |
| `QVAC_MODEL` | Alias autorizado. Debe admitir tool calling en la instancia. |
| `QVAC_MAX_GENERATION_TOKENS` | Límite inicial por respuesta, 2048 por defecto. Intervalo de 256 a 4096. Una respuesta cortada se descarta y se reintenta una vez a 4096 si queda margen. |
| `QVAC_TIMEOUT_SECONDS` | Tiempo total por consulta. Predeterminado 45 segundos. Intervalo de 1 a 180 segundos. |

Inicia FastAPI en la misma terminal. `GET /ready` verifica que el snapshot esté activo.

```bash
.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002 --no-access-log
```

En otra terminal, inicia sesión en BAQ Fusion con una cuenta oficial que tenga `copilot:use`, luego abre `http://127.0.0.1:5175/copilot`. La identidad llega en la cookie `HttpOnly`; la credencial QVAC permanece exclusivamente en FastAPI.

```bash
npm --prefix frontend ci
npm --prefix frontend run dev
```

## API y verificación

- `GET /api/v1/copilot/status` informa el estado de configuración o el resultado de la última petición al modelo en ese proceso. `sin_verificar` permite enviar la primera consulta. Ambas rutas exigen `copilot:use` y una identidad oficial validada por la sesión.
- `POST /api/v1/copilot/chat` recibe `mensaje`, `contexto.id_zona` opcional y hasta tres `preguntas_previas` opcionales. Devuelve `id_solicitud`, estado, texto, evidencias, herramientas usadas y contexto validado. Swagger expone los esquemas en `http://127.0.0.1:8002/docs`.

Para verificar QVAC desde el navegador después de iniciar sesión como funcionario, envía una consulta sobre indicadores y zona `ZI-01`. La respuesta debe incluir evidencia del servidor y las herramientas que el permiso de la sesión autoriza.

Pruebas automatizadas con snapshot y transporte QVAC simulado:

```bash
set -a; source /tmp/baq-territorial-local/snapshot.env; set +a
.venv/bin/python -m unittest discover -s backend/tests
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm --prefix frontend run test:e2e
```

## Diagnóstico remoto

El evento estructurado `qvac_rechazo_remoto` correlaciona el HTTP original con `id_solicitud`. Registra el código local, el conteo de mensajes y herramientas, los parámetros de generación y si habrá reintento. Los códigos y frases remotos se registran únicamente si coinciden con una lista permitida. Los cuerpos de solicitud, cabeceras, credenciales y textos arbitrarios del proveedor se descartan del diagnóstico.

La instancia autorizada devolvió HTTP 503 con «The server is busy, try again later» y aceptó el mismo payload después. Copilot reintenta únicamente esa señal de saturación, hasta tres veces por ronda con esperas de 0,75, 1,5 y 3 segundos, dentro del plazo de la consulta. Usa `Retry-After` expresado en segundos cuando supera la espera programada y aún cabe en el plazo. Si se agotan los reintentos, devuelve `qvac_ocupado`. Los errores de autenticación, contexto, herramientas, alias y transporte tienen códigos distintos.

## Herramientas y permisos

| Herramienta | Fuente |
| --- | --- |
| `consultar_indicadores`, `consultar_zonas`, `consultar_riesgo_inmueble` | Servicios territoriales y evaluaciones RISK-001. El resumen operativo cubre todo el alcance filtrado e incluye inmuebles únicos por prioridad de inspección y evaluaciones por nivel. Las filas por zona y amenaza siguen paginadas. |
| `consultar_plan_prevencion` | PLAN-001 con página de planes y una muestra de intervenciones por plan. |
| `consultar_simulacion` | BAQ Twin, con plan e intervenciones concretas del catálogo. |
| `consultar_optimizacion` | BAQ Optimizer, con plan, presupuesto COP y objetivo soportado por el contrato vigente. |
| `consultar_alertas` | BAQ Monitor, con episodios del replay sintético por zona. |
| `consultar_eventos_historicos` | BAQ TimeLens, con fechas e impactos registrados en la muestra. |
| `consultar_resultados_ml` | Informe experimental ML-001 con coincidencia del manifiesto DATA-002. |

Las herramientas autorizan y validan cada propuesta, y entregan campos seleccionados del motor. No hay acceso desde el modelo a SQL, comandos, URLs ni rutas de escritura. Las carteras y simulaciones son ensayos sin persistencia. El servidor cancela peticiones HTTP activas al desconectarse el navegador. Una operación determinista ya iniciada en un hilo termina bajo sus límites de concurrencia y soluciona únicamente la hipótesis en memoria.

**Security.** `current_principal` deriva roles y permisos de la sesión validada en servidor y construye `Principal(role, permissions)`. FastAPI exige `copilot:use`; el registro de herramientas comprueba el permiso requerido en cada llamada y limita la identidad ciudadana a proyecciones públicas, aunque la ruta Copilot actual requiere un rol oficial. El cliente QVAC y sus reintentos se mantienen en el backend.

**Fullstack.** La interfaz usa `router.tsx` y `navigation.ts` para registrar Copilot. `AppShell.tsx` muestra en esa ruta un aviso específico del snapshot sintético consultado mediante FastAPI. El proveedor de memoria rodea el AppShell y reutiliza la sesión de `AppContext`. En backend, `main.py` registra las rutas y gestiona el cliente HTTP. Twin y Optimizer alojan semáforos que comparten Copilot y los endpoints existentes. Los DTO del módulo se publican en el OpenAPI de FastAPI para revisar antes de incorporarlos a `contracts/`.

El filtrado de texto libre cubre credenciales configuradas y patrones reconocibles. El límite de privacidad del piloto es el snapshot sintético. El texto generativo puede interpretar incorrectamente una evidencia, que se entrega por separado para contraste. Una instancia remota debe tener una política de retención compatible con el piloto.

RELEASE-002 verificó `qwen4-mtp` con una sesión de analista a través de Nginx. La evidencia de inferencia real, los casos controlados con transporte simulado y el recorrido alternativo durante saturación se documentan en el [informe de validación](../docs/RELEASE_VALIDATION.md).
