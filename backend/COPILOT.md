# BAQ Copilot

El módulo opera en `/copilot`. FastAPI valida la identidad, activa el snapshot existente y coordina consultas directas a los servicios territoriales. QVAC recibe preguntas en español y proyecciones minimizadas de los resultados. La API devuelve por separado el texto de QVAC y la evidencia determinista con referencia, versión de snapshot, fecha de corte y naturaleza. El adaptador usa `content` y descarta `reasoning_content`. La interfaz conserva hasta 20 intercambios en memoria mientras dura la sesión de la aplicación.

## Configuración local

Desde la raíz del repositorio, usa Python 3.12.16. Instala las dependencias y activa los artefactos persistentes.

```bash
uv venv --python 3.12.16
source .venv/bin/activate
uv pip install -r backend/requirements.txt
source ~/.local/share/baq-fusion/snapshot-v1/snapshot.env
export BAQ_CORS_ORIGINS=http://127.0.0.1:5176
export BAQ_OFFICIAL_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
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
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8003 --no-access-log
```

En una segunda terminal inicia el frontend. Abre `http://127.0.0.1:5176/copilot` e introduce la credencial operativa de BAQ, `BAQ_OFFICIAL_TOKEN`, en el formulario. Conserva la credencial QVAC en el backend.

```bash
npm --prefix frontend ci
VITE_API_BASE_URL=http://127.0.0.1:8003/api/v1 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5176 --strictPort
```

## API y verificación

- `GET /api/v1/copilot/status` informa el estado de configuración o el resultado de la última petición al modelo en ese proceso. `sin_verificar` permite enviar la primera consulta.
- `POST /api/v1/copilot/chat` recibe `mensaje`, `contexto.id_zona` opcional y hasta tres `preguntas_previas` opcionales. Devuelve `id_solicitud`, estado, texto, evidencias, herramientas usadas y contexto validado. Swagger expone los esquemas en `http://127.0.0.1:8003/docs`.

Con el mismo `BAQ_OFFICIAL_TOKEN` exportado en la terminal de prueba, ejecuta este chequeo después de activar QVAC. Las tres herramientas deben aportar evidencia de `ZI-01`.

```bash
source .venv/bin/activate
python - <<'PY'
import os
import httpx

with httpx.Client(
    base_url="http://127.0.0.1:8003",
    headers={"Authorization": "Bearer " + os.environ["BAQ_OFFICIAL_TOKEN"]},
    timeout=190,
) as client:
    client.get("/ready").raise_for_status()
    status = client.get("/api/v1/copilot/status")
    status.raise_for_status()
    print("Estado inicial", status.json()["estado"])
    result = client.post("/api/v1/copilot/chat", json={
        "mensaje": "Para ZI-01, consulta los niveles de amenaza de la zona, "
                   "los indicadores por nivel de riesgo y las medidas del plan preventivo. "
                   "Usa una herramienta por cada tema y cita sus evidencias.",
        "contexto": {"id_zona": "ZI-01"},
    })
    if result.is_error:
        raise SystemExit(result.json())
    data = result.json()
    expected = {"consultar_indicadores", "consultar_zonas", "consultar_plan_prevencion"}
    assert expected <= set(data["herramientas_utilizadas"]), data["herramientas_utilizadas"]
    assert all(item["datos_sinteticos"] and item["snapshot"] for item in data["evidencias"])
    print(data["id_solicitud"], data["herramientas_utilizadas"])
    print(data["respuesta"])
PY
```

Pruebas automatizadas con snapshot y transporte QVAC simulado dentro de la suite.

```bash
source .venv/bin/activate
uv pip install -r intelligence/requirements-qa.txt
source ~/.local/share/baq-fusion/snapshot-v1/snapshot.env
python -m unittest discover -s backend/tests
python -m unittest intelligence.tests.test_risk_engine intelligence.tests.test_prevention_planner \
  intelligence.tests.test_digital_twin intelligence.tests.test_optimizer intelligence.tests.test_rainfall_monitor
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run build
```

## Diagnóstico remoto

El evento estructurado `qvac_rechazo_remoto` correlaciona el HTTP original con `id_solicitud`. Registra el código local, el conteo de mensajes y herramientas, los parámetros de generación y si habrá reintento. Los códigos y frases remotos se registran únicamente si coinciden con una lista permitida. Los cuerpos de solicitud, cabeceras, credenciales y textos arbitrarios del proveedor se descartan del diagnóstico.

La instancia autorizada devolvió HTTP 503 con «The server is busy, try again later» y aceptó el mismo payload después. Copilot reintenta únicamente esa señal de saturación, hasta tres veces por ronda con esperas de 0,75, 1,5 y 3 segundos, dentro del plazo de la consulta. Usa `Retry-After` expresado en segundos cuando supera la espera programada y aún cabe en el plazo. Si se agotan los reintentos, devuelve `qvac_ocupado`. Los errores de autenticación, contexto, herramientas, alias y transporte tienen códigos distintos.

## Herramientas y permisos

| Herramienta | Fuente |
| --- | --- |
| `consultar_indicadores`, `consultar_zonas`, `consultar_riesgo_inmueble` | Servicios territoriales y evaluaciones RISK-001. La muestra de evaluaciones por zona está ordenada por riesgo. |
| `consultar_plan_prevencion` | PLAN-001 con página de planes y una muestra de intervenciones por plan. |
| `consultar_simulacion` | BAQ Twin, con plan e intervenciones concretas del catálogo. |
| `consultar_optimizacion` | BAQ Optimizer, con plan, presupuesto COP y objetivo soportado por el contrato vigente. |
| `consultar_alertas` | BAQ Monitor, con episodios del replay sintético por zona. |
| `consultar_eventos_historicos` | BAQ TimeLens, con fechas e impactos registrados en la muestra. |
| `consultar_resultados_ml` | Informe experimental ML-001 con coincidencia del manifiesto DATA-002. |

Las herramientas autorizan y validan cada propuesta, y entregan campos seleccionados del motor. No hay acceso desde el modelo a SQL, comandos, URLs ni rutas de escritura. Las carteras y simulaciones son ensayos sin persistencia. El servidor cancela peticiones HTTP activas al desconectarse el navegador. Una operación determinista ya iniciada en un hilo termina bajo sus límites de concurrencia y soluciona únicamente la hipótesis en memoria.

**Security.** Sustituir `current_principal` en `backend/app/copilot/api.py` por una dependencia que derive identidad y permisos de la sesión validada en servidor. Devuelve `Principal(role, permissions)` con los nombres de las herramientas concedidas. Si RBAC introduce jurisdicciones por zona o inmueble, la dependencia y el registro deben aplicar ese ámbito antes de cada consulta. El Bearer compartido de desarrollo concede acceso operativo al snapshot sintético completo. Los esquemas ciudadanos de zonas e indicadores existen y conservan la supresión pública. El endpoint ciudadano permanece deshabilitado.

**Fullstack.** La interfaz usa `router.tsx` y `navigation.ts` para registrar Copilot. `AppShell.tsx` muestra en esa ruta un aviso específico del snapshot sintético consultado mediante FastAPI. El proveedor de memoria rodea el AppShell y reutiliza la sesión de `AppContext`. En backend, `main.py` registra las rutas y gestiona el cliente HTTP. Twin y Optimizer alojan semáforos que comparten Copilot y los endpoints existentes. Los DTO del módulo se publican en el OpenAPI de FastAPI para revisar antes de incorporarlos a `contracts/`.

El filtrado de texto libre cubre credenciales configuradas y patrones reconocibles. El límite de privacidad del piloto es el snapshot sintético. El texto generativo puede interpretar incorrectamente una evidencia, que se entrega por separado para contraste. Una instancia remota debe tener una política de retención compatible con el piloto.
