# FastAPI y BAQ Twin

Ejecuta estos comandos desde la raíz con los insumos sintéticos originales en `data/raw/`.

```bash
uv venv --python 3.12.16
source .venv/bin/activate
uv pip install -r backend/requirements.txt
bash backend/prepare_snapshot.sh /tmp/baq-local-v1
source /tmp/baq-local-v1/snapshot.env
export BAQ_CORS_ORIGINS=http://127.0.0.1:5173
export BAQ_OFFICIAL_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

El script usa la fecha de corte de referencia de QA y ejecuta DATA-002, RISK-001 y PLAN-001. Usa un directorio de salida nuevo por lote. Para activar un lote nuevo, actualiza juntas las tres rutas del entorno y reinicia el proceso. Los manifiestos y relaciones se verifican al inicio. `/health` indica que el proceso responde. `/ready` devuelve 503 si el lote no se puede activar.

En otra terminal desde la raíz:

```bash
npm --prefix frontend ci
VITE_API_BASE_URL=http://127.0.0.1:8000/api/v1 npm --prefix frontend run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abre `http://127.0.0.1:5173/simulador`. Pega el valor de `BAQ_OFFICIAL_TOKEN` en el formulario de BAQ Twin. La credencial se mantiene en memoria en esa página. Swagger está en `http://127.0.0.1:8000/docs` y usa el token mediante **Authorize**.

## Acceso y rutas

Los endpoints operativos requieren un Bearer de desarrollo de al menos 32 caracteres. Genera un token aleatorio y deja la variable vacía para deshabilitar el acceso. Restringe el servidor de desarrollo a loopback. El mecanismo de transición usa una credencial compartida y debe reemplazarse por sesiones institucionales antes del despliegue; no ofrece identidad individual, expiración ni revocación selectiva.

| Prefijo | Operaciones |
| --- | --- |
| `/` | GET `health`, `ready`, `docs`, `openapi.json` |
| `/api/v1` | GET `indicadores`, `zonas`, `inmuebles`, `inmuebles/{id}`, `riesgos`, `plan`, `simular/catalogo`. GET `historico`, `monitoreo`. POST `simular`, `optimizar`. |
| `/api/v1/reports` | GET `catalogo` y POST `generar` (PDF), `exportar` (CSV). Consulta [BAQ Reports](../docs/REPORTS.md). |
| `/api/v1/public` | GET `indicadores`, `zonas`. |

Se suprimen todos los conteos públicos por zona mientras se acuerdan umbrales y supresión complementaria. Se publican solo polígonos, atributos permitidos y metadatos sin linaje interno. El frontend de consulta pública y los módulos territoriales previos aún tienen fixtures sintéticos. El bundle de demostración conserva esos artefactos y el replay de Twin. Los datos operativos futuros deben mantenerse fuera de los recursos estáticos y el bundle de producción.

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
uv pip install -r intelligence/requirements-qa.txt httpx
source /tmp/baq-local-v1/snapshot.env
python -m unittest discover -s backend/tests
python -m unittest discover -s intelligence/tests
python -m unittest discover -s tests/integration
npm --prefix frontend test
npm --prefix frontend run build
```

Para reproducir la comprobación de navegador, selecciona ZI-01 con Inundaciones y Control de inundación. Luego selecciona ZD-02 con Deslizamientos y Estabilidad de ladera. Ejecuta con Intermedio y Optimista y verifica el POST, la sección de indicadores y el mapa simulado. Las dos medidas por zona están fuera de las 18 variantes del replay. Detén FastAPI e intenta ejecutar de nuevo para verificar la alerta de desconexión.

## Pendientes de integración

El segundo desarrollador debe integrar las credenciales de los demás clientes operativos, migrar Dashboard, mapa, inmuebles y consulta pública a sus endpoints, y retirar fixtures operativos sintéticos del bundle de producción. Quedan pendientes las interfaces de optimización, monitoreo e histórico y la exposición experimental de ML. El análisis experimental conserva la mediana como referencia y no participa en las decisiones operativas.
