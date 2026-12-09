# RAIN-001 · BAQ Monitor

Reproducción histórica de datos sintéticos entre `2026-09-01T00:00` y `2026-09-30T23:00`, con zona horaria desconocida. El manifiesto y los artefactos operativos se generan localmente en `data/processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/`.

## Auditoría

- 2880 registros de origen y 2880 esperados. 2880 válidos, incluidos 2663 ceros.
- 0 horas faltantes, 0 registros desconocidos, 0 inválidos, 0 duplicados y 0 inversiones cronológicas.
- 4 de 4 estaciones con registros válidos. 14 zonas cubiertas y 0 sin cobertura.

| Zona | Estación declarada | Umbral original (mm en 1 h) |
| --- | --- | ---: |
| ZD-01 | EST-03 | 35 |
| ZD-02 | EST-01 | 35 |
| ZD-03 | EST-01 | 30 |
| ZD-04 | EST-01 | 30 |
| ZD-05 | EST-01 | 35 |
| ZF-01 | EST-01 | No aplica |
| ZF-02 | EST-04 | No aplica |
| ZI-01 | EST-02 | 25 |
| ZI-02 | EST-03 | 30 |
| ZI-03 | EST-03 | 30 |
| ZI-04 | EST-01 | 20 |
| ZI-05 | EST-01 | 20 |
| ZI-06 | EST-04 | 25 |
| ZI-07 | EST-04 | 40 |

## Resultados

Las ventanas de 1, 3, 6, 12 y 24 horas usan etiquetas en `(t − ventana, t]`. Las primeras horas de las ventanas largas tienen cobertura parcial. Los umbrales de la muestra corresponden a una hora. Los valores diarios de eventos históricos se conservan como contexto de otra escala temporal.

| Estación | Total observado (mm) | Máx. 1 h | Máx. 3 h | Máx. 6 h | Máx. 12 h | Máx. 24 h |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| EST-01 | 353 | 31.9 | 39.1 | 61.4 | 65.6 | 68.9 |
| EST-02 | 380.1 | 38 | 70.5 | 86.2 | 97.3 | 103.1 |
| EST-03 | 377.3 | 43 | 56.8 | 82.2 | 95.7 | 95.7 |
| EST-04 | 454.6 | 47 | 83.4 | 124.4 | 124.4 | 132.6 |

- 12 umbrales originales. 8640 evaluaciones zona-hora comparables y 1440 sin comparación.
- 24 horas-zona con umbral alcanzado. 23 episodios iniciados, 23 finalizados y 0 condiciones activas al corte.
- El [informe JSON](RAIN-001.json) conserva las duraciones y la distribución territorial y diaria. Una condición continua cuenta como un episodio.

## Gráficas

- [01-lluvia-horaria.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/01-lluvia-horaria.png)
- [02-acumulacion-24h.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/02-acumulacion-24h.png)
- [03-comparacion-estaciones.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/03-comparacion-estaciones.png)
- [04-umbrales.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/04-umbrales.png)
- [05-condiciones.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/05-condiciones.png)
- [06-cobertura.png](../processed/rain-001/1c9329c78cff6ac62dcb764bad8c661ceee4684e66f02c5f279a8de17bb86088/06-cobertura.png)

## Rendimiento local

Python 3.12.16. Lote completo 1922.1 ms, acumulaciones 53.6 ms y evaluación de umbrales 31.1 ms. Consulta de fotograma e historial en memoria, p50 0.006 ms y p95 0.007 ms en 720 consultas. Artefactos operativos 13,190,884 bytes.

Consulta la [guía del motor](../../intelligence/rainfall_monitor/README.md) para reproducir el lote y revisar la integración pendiente.
