# BAQ Monitor · RAIN-001

Motor Python para reproducir septiembre de 2026 con las precipitaciones sintéticas de DATA-002. Las condiciones describen la comparación con un umbral de la muestra. El riesgo territorial y las decisiones de prevención viven en sus motores respectivos.

## Reproducción local

Con los insumos DATA-002 preparados según su [guía](../data_processing/README.md), ejecuta desde la raíz con Python 3.12.16:

```bash
uv run --offline --no-project --python 3.12.16 \
  --with-requirements intelligence/machine_learning/requirements-ml001.txt \
  python -m intelligence.rainfall_monitor.batch
```

El motor usa la biblioteca estándar. El lote reutiliza la versión de Matplotlib fijada en el repositorio para exportar PNG en CPU. En una instalación nueva, omite `--offline` para descargar las dependencias. Si la caché normal es de solo lectura, usa `UV_CACHE_DIR` con una ruta escribible que contenga los paquetes para el modo offline.

La carga valida la versión, el CRS y las huellas de los archivos del manifiesto DATA-002. Si está disponible el directorio original, también valida las cuatro huellas de origen y coteja los registros horarios y las relaciones estación-zona. El diccionario especifica mm, frecuencia horaria y umbral en mm en una hora. Su hash se registra como evidencia adicional. Los eventos históricos tienen un acumulado diario asociado al evento y quedan fuera del cálculo horario. Los umbrales provienen del GeoJSON, conservan el hash de la fuente como versión y tienen estado de validación sintética sin validación operativa.

Los artefactos internos se publican por huella en `data/processed/rain-001/<huella>/`. El manifiesto documenta configuración, versiones, tamaño y SHA-256 por archivo. Los tiempos medidos se registran en los [informes agregados](../../data/reports/RAIN-001.md). Cada salida de replay contiene únicamente datos ambientales, geometrías de zona e identificadores territoriales.

## Datos, ventanas y condiciones

- Las etiquetas horarias de origen carecen de zona horaria y de semántica documentada sobre inicio o final físico de la medición. En el replay cada registro pasa a estar disponible en su propia etiqueta. El intervalo de consulta incluye ambos extremos. La ventana móvil contiene etiquetas `(t − horas, t]`.
- Se rechazan claves duplicadas, referencias desconocidas y horas desalineadas o fuera del calendario configurado. Se auditan inversiones de orden antes de indexar. El cero representa una medición válida. Una fila ausente, una medición desconocida y un valor inválido tienen estados diferentes. Una ventana incompleta conserva el conteo de válidos y devuelve precipitación nula.
- Las ventanas de 1, 3, 6, 12 y 24 horas se calculan por estación. Solo la ventana completa de una hora es comparable con el umbral original. La igualdad alcanza el umbral. Las zonas de incendio carecen de un criterio pluviométrico aplicable.
- La cobertura surge de las relaciones declaradas en `estaciones_lluvia.csv`. Si en otro lote una zona tiene varias estaciones, basta que una ventana completa alcance el umbral para abrir la condición. Se requieren todas las ventanas completas y por debajo del umbral para cerrarla. Una estación faltante conserva incertidumbre si las disponibles están bajo el umbral. La precipitación territorial mostrada en una comparación corresponde al máximo válido, con evidencia individual por estación.
- Cada episodio tiene un identificador estable por zona, amenaza e inicio. Las revisiones registran persistencia, cambios en la evidencia, pérdida, recuperación y cierre. La pérdida conserva el episodio abierto como desconocido. Tras un cierre, una nueva superación abre otro episodio. La duración mide las horas entre inicio y cierre, o hasta la última etiqueta consultada si el episodio sigue abierto. La distribución por horas-zona cuenta horas con evidencia de umbral alcanzado, incluso dentro del mismo episodio.

## Consultas

`stations.load` carga el snapshot y construye el índice una vez. `Replay.at` recupera un fotograma, `Replay.interval` recorre un intervalo inclusivo y `Replay.history` usa búsqueda por instante dentro de las revisiones de cada episodio para recuperar su versión a la fecha de consulta. Los filtros se intersectan. Un filtro de estación selecciona las zonas vinculadas y conserva la evidencia completa de cada evaluación territorial. Esto permite que la visualización filtrada conserve la decisión tomada con todas las estaciones vinculadas.

```python
from datetime import datetime
from pathlib import Path
from intelligence.rainfall_monitor.replay import Selection
from intelligence.rainfall_monitor.stations import load

replay, provenance, geo = load(
    Path("data/processed"), Path("intelligence/rainfall_monitor/config/v1.json")
)
when = datetime(2026, 9, 15, 12)
selection = Selection(zonas=frozenset({"ZI-01"}))
frame = replay.at(when, selection)
history = replay.history(when, selection)
```

## Integración con Fullstack

- **FastAPI.** ARCH-001 define `GET /api/v1/monitoreo` para Funcionario, fechas inclusivas y paginación. `monitoring_dto` genera sus observaciones y metadatos con el esquema existente. Las horas sin fila quedan fuera de esa lista. FastAPI deberá aplicar autorización y traducir el rango de fechas y los filtros antes de proyectar.
- **Extensión para revisión conjunta.** Versionar Replay con instante y rango horario inclusivo, selección múltiple de estaciones, zonas y amenazas, acumulaciones con calidad y completitud, historial y revisiones de alertas, indicadores y estado desconocido. Conservar `zona_horaria: null` y las etiquetas sin offset. La introducción de una zona horaria conocida requiere acordar su semántica con las fuentes. Para incluir horas sin fila en un DTO futuro, incorporar un estado explícito de ausencia de registro.
- **Recharts.** `replay.json` expone los fotogramas, valores nulos, ventanas, estados, umbrales e indicadores ya calculados. Usar las etiquetas horarias como categorías ordenadas y dibujar las líneas de umbral solo en la serie de una hora. `series.json` y `acumulaciones.json` ofrecen los detalles de calidad. Consultar el historial con corte en el fotograma visible.
- **MapLibre.** `mapa.geojson.json` incluye colecciones de estaciones y zonas, cobertura declarada y paleta de monitoreo. Unir `estados_zona` con las propiedades `id_zona` de cada polígono, incluidas las zonas con varios polígonos. Usar `id_zona` y `amenaza` para vincular las medidas autorizadas de PLAN-001.
- **Límites del prototipo.** La muestra usa estaciones ficticias y un mes de replay. Los umbrales requieren revisión profesional para un uso operativo. La lluvia y la falta de lluvia por sí solas son insuficientes para evaluar condiciones de incendio.

## Pruebas

```bash
uv run --offline --no-project --python 3.12.16 \
  --with-requirements intelligence/data_processing/requirements-data002.txt \
  --with-requirements intelligence/machine_learning/requirements-ml001.txt \
  --with-requirements contracts/requirements-test.txt \
  python -m unittest discover -s intelligence/tests -v

uv run --offline --no-project --python 3.12.16 \
  --with-requirements contracts/requirements-test.txt \
  python -m unittest discover -s tests/integration -v
```
