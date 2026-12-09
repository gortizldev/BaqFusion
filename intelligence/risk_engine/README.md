# RISK-001 · Motor de riesgo

El motor calcula un índice de priorización de 0 a 100 con evidencia del snapshot sintético DATA-002. Las tres estrategias y sus configuraciones funcionan independientemente de HTTP. El índice modela (R = 100 × A × V × E) y (V = w_f × V_f + w_s × V_s). Los parámetros son candidatos de diseño y requieren revisión de dominio. El índice carece de interpretación probabilística.

## Ejecutar

Desde la raíz, con el lote DATA-002 validado y Python 3.12.16 mediante uv:

```bash
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt python -m intelligence.risk_engine.batch --attempted-at 2026-12-09T17:00:00Z
uv run --no-project --python 3.12.16 --with-requirements intelligence/data_processing/requirements-data002.txt --with-requirements contracts/requirements-test.txt python -m unittest discover -s intelligence/tests -v
uv run --no-project --python 3.12.16 --with-requirements contracts/requirements-test.txt python -m unittest discover -s tests/integration -p test_contracts.py -v
```

`--input`, `--output`, `--reports` y `--config` admiten rutas alternativas. El instante con offset registra la ejecución del escenario y permite repetir la entrega con las mismas entradas. Para preparar DATA-002 desde el sample, consulta la [guía del pipeline](../data_processing/README.md).

El comando publica el paquete interno en `data/processed/risk-001/<sha256-del-manifiesto>/`. La activación del directorio es atómica y su manifiesto identifica el corte, instante de intento, origen, modelo, reglas de inspección, versiones de parámetros y huellas de archivos e informes. Repetir la ejecución con las mismas entradas produce los mismos archivos. Los informes agregados quedan en [Markdown](../../data/reports/RISK-001.md) y [JSON](../../data/reports/RISK-001.json).

## Configuración inicial

| Amenaza | Componente de amenaza | Componente físico |
| --- | --- | --- |
| Inundación | Nivel 80 %, distancia declarada al cauce 20 % | Estado 55 %, material 35 %, alcantarillado 10 % |
| Deslizamiento | Nivel 80 %, pendiente 20 % | Estado 55 %, material 30 %, muro 15 % |
| Incendio de cobertura vegetal | Nivel 80 %, distancia a vegetación 20 % | Estado 35 %, material 65 % |

**Amenaza.** El nivel bajo, medio y alto vale 0.25, 0.60 y 1. Se usa una sola fuente de nivel por par. El nivel más intenso dentro de la zona declarada representa el cruce, incluidos polígonos anidados. Las coincidencias con otras zonas de la misma amenaza se conservan para revisión. Una coincidencia con un polígono de otra amenaza habilita un par secundario y aporta su nivel, sujeto a revisión de campo. Sin coincidencia elegible, el nivel declarado conserva validez como evidencia de menor confirmación. El conteo de polígonos y la distancia al cauce calculada quedan en el cruce para revisión. Así se evita sumar por separado nivel declarado, cobertura, nivel poligonal y dos mediciones de la misma distancia.

Las distancias se transforman mediante `1 − min(distancia / límite, 1)` con 300 m para cauce y 250 m para vegetación. La pendiente usa `min(pendiente_pct / 50, 1)`. Las rampas representan monotonía y saturación con escalas redondas del orden del rango observado. La saturación y la proximidad carecen de una relación empírica de daño validada. Si pendiente o distancia participaron en la delimitación original, podrían quedar correlacionadas con el nivel. Se limita su influencia al 20 % y se prueba el 5 % como alternativa.

**Vulnerabilidad física.** El estado observado es un indicador de fragilidad general y vale 0.20, 0.60 o 1 al pasar de bueno a regular o malo. El catálogo de [configuración](config/v1.json) define la fragilidad por material y favorece una ponderación mayor del material frente al incendio. Alcantarillado y muro toman 0.25 si se observan y 1 si se observa su ausencia, con pesos acotados porque su presencia carece de evidencia sobre capacidad o mantenimiento. Edad y pisos quedan fuera hasta contar con una función de vulnerabilidad sustentada. El uso determina exposición.

**Vulnerabilidad social.** El peso interno se asigna al máximo de las tres proporciones observadas de menores de cinco años, adultos mayores y personas con discapacidad, cada una sobre habitantes agregados. El máximo evita sumar grupos solapados y permite que un cero observado sea distinto de un faltante. SISBÉN conserva su disponibilidad en calidad y queda fuera del score por cobertura desigual y falta de una transformación validada. Se propone 60 % físico y 40 % social como prioridad inicial de evidencia estructural, evaluada también a 40/60 y 80/20. Un comercial con cero hogares y población certificada usa 100 % físico. El campo social toma cero para la proyección numérica v1 en ese caso y el factor lleva estado `no_aplica` con peso nulo.

**Exposición.** Para residentes se usa `min(personas / 8, 1)`, para comercio `min(área construida m² / 120, 1)` y para uso mixto el máximo de ambas escalas. La saturación permite comparar tamaños relativos con denominadores declarados, supuestos de política que se prueban a 12 personas y 150 m². En mixto se requieren ambas evidencias y se asigna peso efectivo 1 a la escala dominante. El componente preserva cero observado y deja en nulo el valor desconocido. El conteo absoluto solo escala la exposición residencial o mixta. Vulnerabilidad social mide composición.

**Disponibilidad.** Nivel de amenaza, material y estado estructural son requeridos. El uso determina los requisitos de exposición y el agregado poblacional determina la disponibilidad social. Los modificadores de amenaza y las protecciones son opcionales. Un valor opcional desconocido, inválido o no aplicable deja sus pesos fuera de la media ponderada y conserva su estado en la explicación. La política `exigir` convierte opcionales faltantes o inválidos en impedimentos y excluye los no aplicables. La renormalización cambia el peso efectivo y la comparación entre inmuebles con distinta cobertura merece revisión. Cada par intentado con evidencia requerida insuficiente queda `no_evaluable`, con intento fechado y motivo. `pendiente` se reserva para pares aún sin cálculo. La clasificación aplica 25, 50 y 75 antes de cualquier redondeo de presentación.

**Inspección.** La mayor prioridad aplica. Una construcción reciente pendiente es urgente. Discrepancia espacial, multizona, coordenada no utilizable o visita inválida es alta. Estructura incompleta, visita vencida o ausente y otras inconsistencias temporales son medias. Los casos restantes son bajos. Las coincidencias múltiples dentro de una sola zona conservan su información y reciben prioridad por las demás condiciones observadas. Las señales DATA-002 tienen efectos independientes del índice. La intervención se traduce de nivel a prioridad baja, media, alta o urgente.

## API-001

1. Validar el manifiesto de resultados y los hashes y fijar juntos el snapshot DATA-002 y el bundle RISK-001 para toda consulta. Unir evaluaciones por `(id_inmueble, tipo_amenaza)`. Proyectar la ficha desde DATA-002 con la zona declarada, todos los cruces y la calidad del bundle. `Data002Provider` permite usar las mismas entradas en Python y `RiskEvaluator.evaluar` recibe el contexto del snapshot.
2. `evaluaciones.json` y las entradas de `ranking.json` tienen forma ARCH-001 v1. Dar al ranking el conjunto completo ya filtrado y paginar después. El orden usa score descendente, ID de inmueble y código de amenaza. Exponer posición nula para filas pendientes o no evaluables.
3. `factores_explicativos.json` es un artefacto interno con valores, unidad, transformación, pesos, contribución y justificación del nivel. El DTO cerrado lleva detalles del factor en `descripcion` y exige motivo nulo para un cálculo realizado. Revisar con Fullstack antes de añadir una explicación estructurada del nivel al contrato.
4. En indicadores, agrupar por zona declarada. El denominador territorial incluye todos los inmuebles del conjunto. El de la distribución de riesgo por amenaza incluye todos los pares aplicables, incluidos los fallidos. Consolidar por inmueble usando el nivel máximo y sumar cada subgrupo crítico por inmueble único. `cobertura_poblacion_critica` cuenta cuántos inmuebles críticos tienen información conocida por métrica.
5. Mantener bundle, fichas y factores bajo autorización operativa. Aplicar proyecciones y supresión acordadas antes de ofrecer indicadores al rol público. La política de publicación sigue pendiente de revisión conjunta.

Para BAQ Twin, usar `features.hypothetical(physical=..., population=...)` y reevaluar con el mismo contexto y configuración mediante `RiskEvaluator.evaluate_features`. Los cambios operan sobre una copia de las características, con su disponibilidad explícita. Los ejes de calidad conservan el origen DATA-002 durante el ensayo. La política espacial, las funciones de ocupación y cualquier efecto de intervención requieren validación antes del uso real.

Los proveedores futuros pueden adaptar características derivadas de CNN, Dynamic World u otras imágenes mediante `FeatureProvider`. `ImpactPredictor` reserva una salida separada y tipada para estimaciones de impacto de Poisson, Random Forest o MLP. El baseline utiliza evidencia del snapshot y queda independiente de estimaciones experimentales.
