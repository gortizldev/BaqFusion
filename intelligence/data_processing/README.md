# Auditoría DATA-001

Desde la raíz del repositorio, con Python 3.15 y uv, coloca los nueve insumos
del sample en `data/raw/`. El comando valida el inventario antes de generar
los informes. El sample se distribuye por separado y Git lo ignora.

```bash
uv run --no-project --python 3.15 --with geopandas==1.2.1 --with shapely==2.2.0 --with openpyxl==3.1.5 python -m intelligence.data_processing.audit --cutoff 2026-12-09
uv run --no-project --python 3.15 --with geopandas==1.2.1 --with shapely==2.2.0 --with openpyxl==3.1.5 python -m unittest discover -s intelligence/tests -v
```

La auditoría admite `--raw` y `--output`. La salida predeterminada es
`data/reports/`. La fecha de corte controla validaciones temporales y define
como recientes las construcciones del mismo año. Para repetir esta entrega,
usa la fecha indicada y el mismo sample. La segunda ejecución de uv puede
hacerse con `--offline` si el entorno ya está en caché.

Los CSV son la fuente tabular de auditoría. Se contrastan las hojas del Excel
por multiconjunto de filas, con equivalencia explícita de números y fechas
para columnas tipadas. Los códigos se comparan como texto. Para las relaciones,
se retiene una copia de cada duplicado exacto y se excluyen claves que tienen
versiones incompatibles. Las reglas de dominio están en el módulo de auditoría.
Los resultados contienen perfiles y agregados. El proceso abre los originales
en modo lectura y no descarga capas, entrena modelos ni genera datos limpios.

Las pruebas unitarias usan registros mínimos de prueba. Las de integración
verifican el sample completo cuando está presente.

## Preparación DATA-002

Desde la raíz del repositorio, con los cinco CSV operativos y el GeoJSON
del sample en data/raw/:

    uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m intelligence.data_processing.prepare --cutoff 2026-12-09 --inspection-days 365
    uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m unittest discover -s intelligence/tests -v

El entorno fija CPython 3.12.16 y dependencias directas y transitivas para
Linux x86_64. Reutiliza GeoPandas, Shapely y openpyxl de DATA-001, incluido
Excel para las pruebas de auditoría. Las versiones recientes documentadas
de scikit-learn y TensorFlow cubren Python 3.12 y 3.13 en Linux. Se eligió
3.12 por disponibilidad local y compatibilidad con más versiones anteriores.
scikit-learn y TensorFlow quedan fuera del entorno de preparación.
[scikit-learn](https://scikit-learn.org/stable/install.html)
[TensorFlow](https://www.tensorflow.org/install/pip)

La vigencia de inspección de 365 días es una decisión operativa configurable.
Se considera reciente una construcción del año de corte. Una inspección
válida tiene fecha desde el año de construcción hasta el corte. Se conserva
la serie de lluvia de origen completa para replay. El corte excluye eventos
del histórico y evalúa visitas. Las predictoras históricas no incorporan
atributos del snapshot territorial ni la serie de lluvia de septiembre.

El comando admite --raw, --output y --reports. Los resultados operativos
se escriben en data/processed/, ignorado por Git. Los informes agregados se
escriben en data/reports/. El manifiesto se publica al final y el consumidor
puede verificar los hashes antes de activar el lote. Los procesados y su
trazabilidad deben permanecer en acceso interno.
