# QA de integración de Intelligence

La rama `test/intelligence-integration` validó los nueve módulos desde el árbol de trabajo en `7342e00` con CPython 3.12.16 en Linux x86_64. RAIN-001 quedó incorporado mediante el PR #11. La ejecución central usó una salida nueva e incluyó el entrenamiento experimental mediante `--with-ml`.

El lote completo tomó **134,526 s** y ocupó **209.857.369 bytes**, incluidos informes, logs, gráficos y caché. El resumen JSON se escribe después de medir el tamaño. Las 87 pruebas y las 15 cifras de referencia coincidieron con la ejecución aislada anterior.

## Motores y mediciones

| Módulo | Resultado | Tiempo (s) | Bytes de salida |
| --- | --- | ---: | ---: |
| DATA-001 | Auditoría regenerada y originales cotejados | 0,997 | 64.359 |
| DATA-002 | Snapshot, referencias y población verificados | 0,746 | 4.035.824 |
| RISK-001 | Baseline explicable, ranking y DTO verificados | 1,901 | 21.718.335 |
| PLAN-001 | Candidatas, visitas y cobertura verificados | 1,679 | 28.804.517 |
| SIM-001 | Control sin medidas y población verificados | 2,248 | 16.779.410 |
| OPT-001 | Carteras factibles y reevaluadas con Twin | 65,88 | 123.299.600 |
| RAIN-001 | Replay y episodios verificados en la rama | 2,901 | 13.190.884 |
| ML-001 | Cuatro modelos experimentales reevaluados | 15,775 | 45.574 |
| ARCH-001 | Esquemas, OpenAPI, proyecciones y privacidad verificados | 2,053 | — |

El tiempo de cada lote incluye la escritura. El tamaño incluye cada snapshot y su manifiesto. En DATA-001 mide los dos informes y en ML-001 los modelos serializados y su manifiesto. ARCH-001 valida las especificaciones existentes.

## Resultados frente a la referencia

| Métrica | Referencia | Regenerado |
| --- | ---: | ---: |
| Inmuebles | 910 | 910 |
| Personas | 4.560 | 4.560 |
| Zonas | 14 | 14 |
| Pares inmueble–amenaza | 929 | 929 |
| Evaluaciones con puntaje | 891 | 891 |
| Evaluaciones no realizables | 38 | 38 |
| Evaluaciones altas | 28 | 28 |
| Evaluaciones críticas | 0 | 0 |
| Medidas candidatas | 1.252 | 1.252 |
| Variantes de simulación | 18 | 18 |
| Escenarios de optimización | 17 | 17 |
| Eventos históricos | 139 | 139 |
| Modelos experimentales | 4 | 4 |
| Registros horarios | 2.880 | 2.880 |
| Episodios de alerta simulada | 23 | 23 |

Los informes DATA-001, DATA-002, RISK-001, PLAN-001 y SIM-001 conservaron su contenido JSON frente a la exportación aislada. OPT-001 y RAIN-001 variaron en tiempos medidos. En ML-001 variaron tiempos, fecha de entrenamiento, rutas y huella del manifiesto. Los MAE de validación y prueba de las cuatro familias se reprodujeron. La mediana conservó el menor MAE de validación y la inferencia operativa sigue deshabilitada. OPT-001 registra los tiempos del solver en artefactos bajo manifiesto, por lo que su huella puede variar entre corridas.

## Pruebas e interoperabilidad

| Suite | Aprobadas | Fallidas | Errores | Omitidas | Tiempo (s) |
| --- | ---: | ---: | ---: | ---: | ---: |
| intelligence | 80 | 0 | 0 | 0 | 33,823 |
| arch001 | 7 | 0 | 0 | 0 | 2,053 |

- Las suites se ejecutaron con la auditoría y los procesados recién generados.
- Se verificaron cardinalidad, claves, relaciones, CRS, población y huellas de snapshots e informes. Los nueve originales conservaron su SHA-256.
- Twin y Optimizer reprodujeron el baseline RISK-001 por par. Las carteras conservaron el catálogo de PLAN-001, IDs únicos y presupuesto. La población de cada escenario coincide con la suma restante y trasladada.
- Los esquemas vigentes validaron 929 DTO de evaluación, 929 entradas de ranking, un lote de planes, 12 simulaciones, dos optimizaciones y un lote de monitoreo. Las pruebas del contrato rechazaron campos privados en cada nivel de los DTO públicos y validaron polígonos regenerados. La publicación de agregados y la supresión quedan pendientes de API-001.
- DATA-002, RISK-001, PLAN-001 y SIM-001 conservaron sus huellas frente al lote parcial histórico ejecutado sin entrenamiento ni replay. El linaje confirma que estos motores no consumen sus artefactos. RAIN-001 generó la misma huella en un entorno independiente de 20 paquetes operativos, usando DATA-002 como único snapshot de entrada y cotejando los originales.

## Comparación con las ejecuciones anteriores

| Ejecución | Pruebas aprobadas | Tiempo (s) | Bytes |
| --- | ---: | ---: | ---: |
| Exportación aislada completa de `d6e2648` | 87 | 149,968 | 209.857.057 |
| Corrida parcial histórica en `7baf04c` | 76 | 130,149 | 196.172.362 |
| Rama QA en `7342e00` | 87 | 134,526 | 209.857.369 |

Frente a la exportación aislada, la diferencia fue de **-15,442 s** y **312 bytes**. Las mediciones corresponden a ejecuciones con distinta carga. DATA-002, RISK-001, PLAN-001, SIM-001 y RAIN-001 conservaron su hash de manifiesto. Se reprodujeron los MAE y los estados del MILP, con 16 óptimos lineales y 1 escenario sin candidatas factibles.

## Dependencias y entrega

Se fijaron 20 paquetes operativos y 43 de QA, preservando las versiones previas. Se fijó `cloudpickle==3.1.3`, dependencia transitiva de `joblib`, a la versión instalada en la verificación. `uv pip check` aprobó ambos entornos. Para la futura imagen queda verificar las ruedas de la plataforma de destino.

El comando central es `python -m intelligence.prepare_integration --output /tmp/baq-intelligence-validacion --with-ml`. La guía contiene la instalación limpia, la ejecución experimental y las interfaces para conectar FastAPI. [Guía para Fullstack](../../docs/INTELLIGENCE_INTEGRATION.md)

La ejecución integral cerró el bloqueo de RAIN-001. Antes de habilitar publicación, Fullstack e Intelligence deben revisar las extensiones ARCH-001, aplicar autorización de servidor y acordar la supresión de celdas y el control de reconstrucción por filtros. Como mejoras opcionales quedan medir las consultas bajo concurrencia y evaluar los perfiles para otras plataformas si se requieren.

El lote quedó fuera del repositorio. En las rutas de originales, procesados y modelos, Git solo rastrea los archivos `.gitkeep`. Los datos son sintéticos, el riesgo expresa prioridad, los efectos y costos de intervención son hipotéticos, y los umbrales de lluvia y la zona horaria requieren validación antes de un despliegue real.

El informe JSON conserva tiempos, huellas, versiones y diferencias por campo. [Evidencia JSON](QA-INTELLIGENCE.json)
