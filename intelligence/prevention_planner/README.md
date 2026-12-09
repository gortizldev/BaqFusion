# PLAN-001 · BAQ Planner

BAQ Planner convierte el ranking RISK-001 y el lote DATA-002 en candidatas explicables, planes por zona declarada y una cola independiente de inspecciones. Los insumos y resultados corresponden a un lote sintético. El módulo produce decisiones operativas internas para revisión humana.

## Reproducción

Desde la raíz, con uv y los insumos originales en `data/raw/`. Si DATA-002 ya está preparado, comienza en el segundo comando. Asigna a `BAQ_RISK_SNAPSHOT` el directorio exacto que imprime RISK-001 antes del tercer comando.

```bash
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m intelligence.data_processing.prepare --cutoff 2026-12-09 --inspection-days 365
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m intelligence.risk_engine.batch --attempted-at 2026-12-09T17:00:00Z
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m intelligence.prevention_planner.batch --risk "$BAQ_RISK_SNAPSHOT"
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt --with-requirements contracts/requirements-test.txt python -m unittest discover -s intelligence/tests -v
uv run --no-project --python 3.12.16 --with-requirements contracts/requirements-test.txt python -m unittest discover -s tests/integration -p test_contracts.py -v
```

El batch admite `--data`, `--costs`, `--config`, `--output` y `--reports`. Reutiliza el proveedor DATA-002 y verifica manifiestos, hashes, versiones, corte, claves, cardinalidad, factores y ranking antes de generar resultados. El paquete interno se activa de forma atómica en `data/processed/plan-001/<sha256-del-manifiesto>/`. El manifiesto fija huellas de las entradas, configuraciones, resultados e informes. La repetición sobre las mismas entradas genera los mismos archivos.

| Artefacto | Contenido |
| --- | --- |
| `catalogo.json` | Definiciones de medidas y referencias originales de costo. |
| `decisiones.json` | Decisiones por inmueble, amenaza y medida compatible. Incluye descartes y faltantes. |
| `ranking_preventivo.json` | Instancias candidatas ordenadas con alcance, cobertura, restricciones y costo. |
| `cola_inspecciones.json` | Una entrada por inmueble, con tareas por amenaza y verificación de pares sin puntaje. |
| `planes.json` | Plan territorial por zona declarada con candidatas, diagnóstico e inspecciones. |
| `planes_arch001.json` | Proyección operativa v1 para integración. |
| `indicadores.json`, `resumen_costos.json` | Agregados operativos para revisión. |

## Catálogo y elegibilidad

Las estrategias por amenaza se expresan mediante reglas declarativas en `config/interventions_v1.json`. Cada medida tiene identificador, versión, amenazas, alcance, condición, evidencia requerida y requisitos de campo. Cambiar una regla implica revisar la versión. La visita especializada se representa en la cola de inspección.

| Amenaza | Medidas propuestas |
| --- | --- |
| Inundación | Visita técnica, mejoramiento, drenaje local, control de inundaciones, vigilancia de cauce, monitoreo de lluvia, comunicación y evaluación de alternativas de reubicación. |
| Deslizamiento | Inspección geotécnica, estabilidad, contención, drenaje de ladera, mejoramiento, vigilancia, comunicación y evaluación de alternativas de reubicación. |
| Incendio de cobertura vegetal | Inspección preventiva, gestión de vegetación, evaluación de cortafuego, mejoramiento, vigilancia, comunicación y revisión de exposición. |

Un valor observado fuera de la regla da `no_aplicable`. Si la regla sigue siendo posible pero falta evidencia, queda `pendiente_informacion`. Si cumple y requiere aprobación de la medida o revisión espacial del objetivo no zonal, queda `requiere_revision_tecnica`. Las demás quedan `aplicable`. El motor usa el nivel y los factores observados de RISK-001, junto con el uso declarado, calidad e inventario de estaciones. Los booleanos desconocidos mantienen su condición pendiente. Los pares secundarios conservan la zona declarada y se marcan para revisión espacial. Comunicación usa la aplicabilidad del par como condición mínima y propone orientación territorial. La vigilancia de lluvia utiliza enlaces declarados y requiere confirmar disponibilidad operativa.

Los umbrales categóricos del catálogo son criterios provisionales de cribado. Por ejemplo, evaluar alternativas a la permanencia exige amenaza alta, estado estructural malo, vivienda residencial o mixta y exposición disponible. El mejoramiento exige estado regular o malo y material conocido. El costo de la alternativa y el diagnóstico de campo siguen separados. Las obras y la reubicación requieren concepto profesional, cantidades verificadas cuando correspondan y decisión humana.

## Orden y cobertura

El ranking preventivo conserva como criterio principal la mejor posición de RISK-001 entre objetivos con evidencia suficiente para cada candidata. Si todos requieren información, se usa la mejor posición disponible del grupo y se marca la candidata como pendiente. Los casos sin posición quedan al final. Los desempates utilizan estado de elegibilidad, necesidad de revisión, cobertura por inmuebles, alcance configurado e identificador estable. El orden de zona usa su primera candidata y, en empate, el código de zona. Los factores del índice se usan para determinar elegibilidad y explicar la decisión.

La inspección conserva la prioridad RISK-001. Dentro de cada prioridad se atienden primero los inmuebles con evaluaciones no realizables y luego se ordena por identificador. La hipótesis operativa de costo registra una visita de evaluación para prioridades urgente, alta y media, y para cualquier par no evaluable. Baja sin verificación pendiente queda como seguimiento ordinario. Una visita por inmueble agrupa las tareas por amenaza. El tipo de visita especializada requiere confirmación de personal y tarifas.

Los alcances individuales agrupan por inmueble. Los compartidos agrupan preliminarmente inmuebles de una zona y amenaza con la misma medida, hasta delimitar el sitio. Las medidas zonales agrupan los objetivos de la misma zona y amenaza que cumplen las condiciones de la medida. La cobertura potencial incluye aplicables y casos con revisión técnica, se deduplica por inmueble antes de sumar población y conserva por separado los pendientes de información. Los conteos de elegibles, revisión y pendientes pueden solaparse entre medidas. En esta versión hay cero seleccionados. Si algún objetivo tiene población desconocida, se publica el subtotal conocido, el número de inmuebles afectados y un total de personas nulo. Los subgrupos demográficos pueden superponerse. Las vistas por amenaza y los conjuntos de medidas también pueden superponerse.

## Costo y combinaciones

Las referencias de las ocho filas de `costos_referencia.csv` son sintéticas y preservan unidades y COP. Se utiliza una vivienda como unidad de referencia para una alternativa individual residencial o mixta que supera las reglas de evidencia. Esa cifra representa la alternativa sobre una unidad, sujeta a confirmación en campo. La limpieza de cauce se vincula como posible mantenimiento y conserva su unidad anual original. Las alternativas cobradas por longitud o área conservan cantidad y total nulos hasta contar con mediciones verificadas. Las medidas sin referencia también quedan pendientes.

Se deduplican líneas que describen la misma medida y objetivo territorial o individual a través de varias amenazas. Las referencias conocidas, pendientes y fuera de alcance se cuentan por separado. Cuando falta una línea, el total queda nulo. Los subtotales suman referencias de candidatas, incluidas alternativas mutuamente excluyentes, y visitas según la hipótesis de seguimiento. Para presupuesto se requiere primero una selección factible de medidas.

## Integración y próximos módulos

- **API-001 y mapa.** Cargar en conjunto los tres snapshots verificados. La proyección `plans_v1` conserva los campos cerrados de ARCH-001 y aplica filtros antes de paginar. Vincular inmueble, amenaza y zona al catálogo y a las geometrías autorizadas existentes. Las medidas secundarias mantienen su código de amenaza dentro del plan de la zona declarada. Las colas y los detalles de elegibilidad son operativos. Servirlos requiere autorización de Funcionario y un acuerdo de contrato para publicar campos adicionales. Los informes agregados se destinan a revisión interna hasta acordar supresión.
- **Propuesta para revisión conjunta.** Acordar campos de alcance, estado de elegibilidad, línea de costo y cantidad, cobertura desconocida, evidencia y cola de inspección en una extensión versionada. Acordar la presentación de amenazas secundarias, el identificador de instancia y el alcance de los filtros. La proyección v1 existente usa el identificador de instancia y resuelve conflictos entre instancias mostradas.
- **SIM-001.** Usar el identificador de instancia, clave de medida, objetivo, componente potencial, condiciones, supuestos y restricciones. Resolver superposición de objetivos con sus identificadores de inmueble y verificar compatibilidad y revisión profesional. Los efectos y las interacciones pertenecen al escenario. Con denominador crítico cero, la reducción porcentual se registra como no aplicable.
- **OPT-001.** Consumir el estado de elegibilidad, referencias y cantidades, cobertura de objetivos, dependencias y relaciones de compatibilidad. `compatible_con` registra relaciones declaradas, mientras que las combinaciones sin relación requieren evaluación contextual. La clave de costo identifica líneas compartidas. La dependencia `visita_verificada` representa una precondición de campo. El beneficio hipotético permanece nulo hasta SIM-001.
