# ML-001 · Impacto condicionado a un evento

El módulo estima viviendas afectadas por evento y zona con un escenario que fija la amenaza, la fecha y la zona. El histórico DATA-002 contiene exclusivamente eventos sintéticos con impactos positivos. La salida describe el impacto dentro de esa población de eventos. El uso operativo está deshabilitado.

## Reproducción local

Ejecutar desde la raíz del repositorio con el lote DATA-002 preparado. El entorno de referencia usa Python 3.12.16 y dependencias fijadas. Para operar sin red, disponer previamente de las ruedas compatibles en la caché de uv o en un directorio local.

```bash
uv run --offline --no-project --python 3.12.16 --with-requirements intelligence/machine_learning/requirements-ml001.txt python -m intelligence.machine_learning.training
```

Para ejecutar las 66 pruebas, usar las tres listas de dependencias en el mismo entorno:

```bash
uv run --offline --no-project --python 3.12.16 --with-requirements intelligence/machine_learning/requirements-ml001.txt --with-requirements intelligence/data_processing/requirements-data002.txt --with-requirements contracts/requirements-test.txt python -m unittest discover -s intelligence/tests -v
uv run --offline --no-project --python 3.12.16 --with-requirements intelligence/machine_learning/requirements-ml001.txt --with-requirements intelligence/data_processing/requirements-data002.txt --with-requirements contracts/requirements-test.txt python -m unittest discover -s tests/integration -p test_contracts.py -v
```

El entrenamiento limita BLAS y el paralelismo del bosque a un hilo. Los parámetros y semillas figuran en [configuración v1](config/v1.json). El comando verifica los hashes y las claves de los archivos históricos y el catálogo DATA-002. Los resultados quedan en [informes](../../data/reports/ML-001.md), las ocho gráficas en `ml/evaluation/ML-001/` y los modelos en `ml/models/<sha256-del-manifiesto>/`, ignorado por Git. Los tiempos de ejecución, la hora de entrenamiento y las huellas de los manifiestos cambian entre corridas.

## Diseño experimental

| Familia | Diseño |
| --- | --- |
| DummyRegressor | Mediana histórica del bloque de ajuste. |
| PoissonRegressor | Enlace log, penalización L2 y búsqueda de tres valores de alfa. El conteo es válido. La varianza marginal y la ausencia de ceros indican que la distribución Poisson convencional es una aproximación. |
| RandomForestRegressor | Tres configuraciones de bosque de 64–96 árboles, profundidad 3–5, hojas de 3–8 casos como mínimo y 70–100 % de variables por división. |
| MLPRegressor | Redes 8, 16 y 16–8, activación ReLU, penalización L2 y L-BFGS. Entradas one-hot escaladas sin centrar. Semilla principal 42 y dos semillas adicionales para sensibilidad de la mejor configuración. |

El preprocesamiento se ajusta en cada prefijo temporal. Las categorías desconocidas producen bloques cero. Los faltantes opcionales de zona pasan por un marcador de ausencia y producen el mismo bloque si el marcador no se observó durante el ajuste. La amenaza y la fecha son requeridas. El protocolo no acepta lluvia ni señales físicas o sociales. La opción de lluvia observada requeriría evidencia del cierre de la ventana al instante de consulta. La opción de lluvia hipotética requeriría entrenamiento y evaluación calibrados para esa semántica. La zona del catálogo sintético opera como identidad territorial fija, con alcance limitado para zonas nuevas.

## Inferencia local e integración con API-001

`ExperimentalImpactPredictor.estimar(evento, features_disponibles, instante)` implementa el puerto conceptual `ImpactPredictor` de [ARCH-001](../../docs/ARCHITECTURE.md). Los tipos Python se mantienen en [inference.py](inference.py). La versión actual toma los supuestos de `Evento`. El contenedor `FeaturesDisponibles` está vacío y tipado hasta que exista una extensión aprobada.

```python
from datetime import date, datetime, timezone
from pathlib import Path

from intelligence.machine_learning.inference import (
    Evento, ExperimentalImpactPredictor, FeaturesDisponibles,
)

# La huella proviene del registro local de una corrida propia, conservado en un canal de confianza.
predictor = ExperimentalImpactPredictor(Path("ml/models") / huella_confiable, "dummy", huella_confiable)
impacto = predictor.estimar(
    Evento(date(2026, 12, 15), "inundacion", "ZI-01"),
    FeaturesDisponibles(),
    datetime(2026, 12, 9, tzinfo=timezone.utc),
)
```

El cargador requiere una huella de confianza del manifiesto guardada aparte del artefacto. Antes de deserializar verifica versión de entorno, familia, variables y SHA-256 del archivo. Joblib ejecuta código al deserializar. La huella debe venir de una corrida propia verificada y nunca de cargas subidas por un consumidor del API.

Una futura extensión ARCH-001 requiere acuerdo con Fullstack sobre el DTO de escenario, instante con offset, catálogo territorial, unidad, versión, advertencias, autorización y política de publicación. API-001 podría cargar una versión aprobada al inicializar un servicio experimental aislado y mapear errores de dominio a respuestas sanitizadas. El usuario debe ver supuestos y limitaciones junto a la cifra. El servicio experimental queda separado de puntajes RISK-001, planes PLAN-001, efectos SIM-001 y prioridades de inspección.

## Proveedores futuros

Un adaptador de `FeatureProvider` podría entregar coberturas zonales fechadas de Dynamic World y Sentinel, o estadísticas territoriales a partir de segmentación semántica con CNN o U-Net. Google Earth Engine podría funcionar como fuente para un proceso de preparación previo al entrenamiento. Cada variable necesitaría fecha de captura y de disponibilidad, resolución, CRS, ventana, versión y procedencia. La validación debe separar periodos y áreas e impedir fuga entre escenas o teselas vecinas. Entrenar un nuevo `ImpactPredictor` requeriría etiquetas reales y exposición contemporánea enlazadas con esas variables, con el puerto de dominio y las advertencias versionados. [Hoja de ruta BAQ Vision](../../docs/CNN_ROADMAP.md)

## BAQ Intelligence Lab

BAQ Intelligence Lab es una propuesta de interfaz experimental para revisión interna. Mostraría la comparación temporal con la mediana, el soporte por amenaza y zona, las gráficas agregadas, la arquitectura y el preprocesamiento de cada modelo, y la procedencia de los artefactos. Cada vista identificaría el lote, las fechas de corte, la versión del pipeline y el carácter sintético de los datos.

Un modo de inferencia controlada permitiría a revisores autorizados fijar amenaza, fecha y zona y consultar un pipeline experimental verificado. La vista presentaría el conteo estimado, los supuestos, las advertencias y las limitaciones. La autorización y la selección de artefactos corresponden al servidor. La habilitación operativa sigue desactivada. La interfaz, los endpoints y su contrato se reservan para una tarea futura coordinada con Fullstack.
