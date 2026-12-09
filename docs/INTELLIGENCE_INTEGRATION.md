# Integración de Intelligence con Fullstack

## Reproducir desde una instalación limpia

Se verificó CPython 3.12.16 en Linux x86_64. Instala [uv](https://docs.astral.sh/uv/), coloca los nueve archivos sintéticos suministrados por el proyecto en `data/raw/` y ejecuta desde la raíz del árbol con esta entrega de QA. La validación se ejecutó directamente en `test/intelligence-integration` sobre `7342e00`, con RAIN-001 incorporado por el PR #11.

```bash
uv python install 3.12.16
uv venv --python 3.12.16 .venv
uv pip sync --python .venv/bin/python intelligence/requirements-qa.txt
uv pip check --python .venv/bin/python
.venv/bin/python -m intelligence.prepare_integration --output /tmp/baq-intelligence-validacion --with-ml
```

Usa otro directorio de salida nuevo para repetir. `--raw /ruta/sample` selecciona una copia distinta del original. `--with-ml` entrena y mide los cuatro modelos de laboratorio. La suite acumulada prueba módulos experimentales aunque el lote omita el entrenamiento experimental completo. El comando sale con error ante una prueba fallida u omitida, una huella inválida, una mutación detectada o una diferencia con el sample de referencia. Conserva los logs y `resumen.json` si falla tras crear el directorio. La preparación fija el corte al 9 de diciembre de 2026, una vigencia de inspección de 365 días y un intento de evaluación a las 17:00 UTC de ese día.

La corrida integral aprobó 87 pruebas y reprodujo 15 cifras de referencia. El resumen incluye el inventario, las huellas y el linaje de los lotes. Conserva la salida fuera de Git y de las rutas públicas de la aplicación. [Informe QA](../data/reports/QA-INTELLIGENCE.md)

`intelligence/requirements-operational.txt` instala GeoPandas y su pila espacial, openpyxl, SciPy/HiGHS y Matplotlib. Este perfil sirve a los motores y al lote operativo de lluvia. El perfil QA lo amplía con los validadores ARCH-001 y el entorno experimental de scikit-learn. Para una futura imagen, fijar la versión de Python, usar el perfil correspondiente y verificar disponibilidad de ruedas para la plataforma elegida. Los archivos históricos por módulo conservan sus comandos y versiones de referencia.

## Conectar los motores

`processed/` contiene DATA-002 en la raíz del resultado. Los demás motores publican en `<motor>/<sha256 del manifiesto>/`. El resumen identifica la huella, el tamaño y el directorio de cada snapshot. `reports/` contiene informes de los lotes. Para abrir los PNG de lluvia, usa la ruta registrada en el resumen. Los enlaces del informe RAIN-001 siguen la estructura de su comando individual. Cada proceso consume rutas explícitas. La activación de un lote en API-001 debe verificar versión, inventario, huellas y linaje antes de intercambiar la referencia del repositorio. Mantener la referencia fija durante cada solicitud. Evitar regenerar lotes o ejecutar entrenamiento desde una solicitud HTTP.

| Motor y punto de entrada | Insumos y dependencias | Salidas, DTO y restricciones |
| --- | --- | --- |
| DATA-001 · `data_processing.audit.audit` | Nueve originales, corte, GeoPandas, Shapely y openpyxl. | Auditoría de inventario, claves, calidad y Excel/CSV. Solo revisión interna. ARCH-001 carece de DTO de auditoría. |
| DATA-002 · `data_processing.prepare.prepare` y `risk_engine.feature_provider.Data002Provider` | CSV operativos, GeoJSON, corte y vigencia. Reglas auditadas en DATA-001 y pila geoespacial. | `manifiesto.json` y tablas JSON/GeoJSON. ARCH-001 describe las proyecciones de inmueble, eventos, zonas y observaciones. Los puntos, agregados por inmueble y trazabilidad se mantienen bajo acceso operativo. |
| ARCH-001 · `contracts/openapi.yaml` y catálogo `schemas/v1` | Esquemas, ejemplos y mapeos DATA-002. JSON Schema y validador OpenAPI durante QA. | DTO v1 cerrado para dos operaciones públicas y operaciones de Funcionario. La propuesta requiere revisión conjunta. |
| RISK-001 · `RiskEvaluator.evaluar`, `ranking.rank`, lote `risk_engine.batch` | `Data002Provider`, contexto, estrategias y configuración versionada. Requiere el manifiesto y tablas DATA-002. | `evaluaciones.json`, `ranking.json`, factores e indicadores internos. DTO `EvaluacionRiesgo` y `EntradaRanking`. Mapear proyecciones de ficha e indicadores en servicios. Filtrar antes de ordenar y paginar. El score es un índice de prioridad. |
| PLAN-001 · `prevention_planner.batch.build`, `projection.plans_v1` | DATA-002, snapshot RISK-001, referencias COP y catálogos versionados. | `planes_arch001.json` usa DTO `Planes`. Las colas de prevención e inspección, candidatas, costos incompletos y filtros multiamenaza requieren una extensión conjunta. Toda candidata exige el tratamiento operativo definido por sus condiciones. |
| SIM-001 · `digital_twin.batch.prepare`, `DigitalTwin.simular`, `projection.project` | DATA-002, snapshots RISK-001 y PLAN-001, perfiles de efectos, contexto, plan y selección. | Reevaluación por par, indicadores y proyección de mapa operativo. DTO `Simulacion` para selecciones representables. Acordar selección vacía, multiplan, hipótesis, indicadores y mapa. Los traslados conservan población con destino desconocido. |
| OPT-001 · `PortfolioEngine.prepare/evaluate`, `solver.solve`, `projection.project_portfolio` | Preparación Twin, candidatos y visitas PLAN-001, presupuesto COP, filtros y perfil. El lote coteja el snapshot SIM-001. SciPy/HiGHS. | Carteras, estado del solver, sensibilidad y reevaluación conjunta. DTO `Optimizacion` para el subconjunto v1. Acordar objetivos, filtros, multiplan, cantidades hipotéticas, inspecciones y estados del solver. Gestionar tiempo límite y distinguir incumbente de optimalidad. |
| RAIN-001 · `rainfall_monitor.stations.load`, `Replay.at/interval/history`, `projection.monitoring_dto` | DATA-002, configuración, originales para cotejo, biblioteca estándar. Matplotlib para PNG del lote. | DTO `Monitoreo` con observaciones y horas locales sin offset. Acordar acumulaciones, fotogramas, calidad, filtros y episodios. Umbrales sintéticos, alertas de replay y ninguna emisión externa. |
| ML-001 · `machine_learning.training`, `machine_learning.inference` | Histórico DATA-002, configuración, SciPy, scikit-learn y joblib. Manifiesto de confianza y entorno idéntico para carga experimental local. | Cuatro pipelines experimentales y evaluación temporal. Sin DTO operativo aprobado. Mantener inferencia fuera de API y restringir el laboratorio a revisión interna. |

Los tiempos corresponden a lotes, con lectura, cálculo y escritura, según el [informe QA](../data/reports/QA-INTELLIGENCE.md). ARCH-001 usa el tiempo de su suite contractual. Medir latencia de consulta y concurrencia por separado al implementar los servicios.

## Manejo en la frontera HTTP

- **DATA-001 y DATA-002.** Entradas ausentes o ilegibles, claves/CRS incompatibles o SHA-256 inválido son errores de ingesta. DATA-001 retorna código 2 en los errores de esquema o lectura que maneja el CLI. En DATA-002 y los loaders de los motores, tratar `OSError`, `ValueError` y claves de snapshot inválidas como fallos internos de preparación. Conservar el último lote válido y registrar un identificador de diagnóstico.
- **RISK-001 y PLAN-001.** Resolver identificadores mediante el repositorio antes de invocar el motor. `KeyError` puede indicar un identificador o par inexistente. `ValueError` señala, entre otros casos, contexto o configuración incompatibles. Distinguir una evaluación `no_evaluable` válida de una excepción de infraestructura.
- **SIM-001 y OPT-001.** Las entradas con medidas, perfiles, filtros, dependencias o presupuestos incompatibles producen `ValueError`. Los solvers también devuelven estados de resolución en resultados. Traducir una entrada inválida al DTO `Error` de ARCH-001 y mantener el detalle del solver en la proyección autorizada que se acuerde.
- **RAIN-001.** `ValueError` cubre horas fuera del rango, duplicados, referencias inválidas y configuración o snapshot incompatibles. Separar un filtro inválido de un fallo de carga. Permitir valores nulos y ceros según el estado observado.
- **ML-001.** `ValueError` cubre huellas, entorno o artefactos incompatibles y escenarios experimentales inválidos. Cargar solo archivos locales de confianza y mantener `operational_enabled: false`.
- **ARCH-001 y autorización.** Validar sesión y rol Funcionario en servidor antes de consultar resultados operativos. Los DTO y el contrato especifican 401/403, sin sustituir la autorización. Sanitizar errores de validación con `id_solicitud`. Publicar únicamente geometrías de zona y agregados permitidos mediante listas explícitas. Mientras se acuerda la supresión y se controla la reconstrucción mediante filtros y totales, usar fixtures sintéticos en consulta pública. Los informes y resultados internos quedan fuera del directorio de recursos estáticos. [Política de privacidad](PRIVACY.md)

## Secuencia de integración con Fullstack

API-001 puede conectar los motores mediante los snapshots verificados y usar las proyecciones v1 previstas para cada rol. Fullstack e Intelligence aún deben acordar las extensiones de ARCH-001 y los criterios de activación. React puede preparar adaptadores y fixtures sintéticos para mapa, ficha, ranking, planificación, simulación y replay. La conexión operativa requiere API-001 y las verificaciones de autorización, supresión y resistencia a reconstrucción por filtros de QA-001. Los efectos de intervención, costos, umbrales de lluvia y marcas horarias requieren revisión de dominio para uso real.
