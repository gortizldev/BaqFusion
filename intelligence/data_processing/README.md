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
