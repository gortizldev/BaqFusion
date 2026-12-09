# Evaluación de riesgo y calidad

Baseline propuesto por inmueble y amenaza: `R = 100 × A × V × E` y `V = wf × Vf + ws × Vs`. Amenaza, vulnerabilidad física, vulnerabilidad social y exposición son componentes de 0 a 1. Interpretar el puntaje exclusivamente como índice de priorización. No estima la probabilidad de desastre. Los factores explican la evidencia, normalización y peso aplicado, con disponibilidad y fuente verificables.

| Estrategia | Evidencia candidata de amenaza |
| --- | --- |
| inundacion | Nivel de amenaza, cobertura y distancia al cauce |
| deslizamiento | Nivel, cobertura y pendiente |
| incendio_forestal | Nivel, cobertura y distancia a vegetación |

La vulnerabilidad física considera material, estado, pisos, antigüedad y atributos aplicables como muro o alcantarillado. La social usa composición y condiciones del hogar agregadas previamente. La exposición usa alcance de personas o activos según el uso del inmueble. Revisar sensibilidad, sesgo por faltantes y doble conteo entre vulnerabilidad y exposición.

Por amenaza, versionar las variables requeridas, fuente y transformaciones por variable, pesos internos de cada componente, pesos `wf/ws` que suman 1, tratamiento explícito de faltantes, umbrales y regla de prioridad. Validar rangos, suma de pesos y cortes crecientes al cargar la configuración. RISK-001 deberá acordar pesos y requisitos de cada estrategia.

| Código | Etiqueta | Intervalo inicial |
| --- | --- | --- |
| bajo | Bajo | [0, 25) |
| moderado | Moderado | [25, 50) |
| alto | Alto | [50, 75) |
| critico | Crítico | [75, 100] |

Umbrales iniciales configurables sin calibración empírica. Clasificar con el valor sin redondear. El rango del score y los estados se validan en el contrato. La función de clasificación corresponde a la configuración de RISK-001. `pendiente` indica cálculo aún sin ejecutar. `no_evaluable` registra un intento con evidencia insuficiente o inválida. Ambos llevan nivel, puntaje y posición nulos. Una evaluación fallida por datos expone un motivo y una fecha de intento.

## Configuración por amenaza

Cada registro de configuración tendrá esta forma conceptual. Los campos numéricos y catálogos se concretarán en RISK-001.

| Campo | Contenido |
| --- | --- |
| `amenaza`, `version` | Código estable y versión reproducible de parámetros. |
| `variables` | Entradas por componente con código, origen, unidad, normalizador, peso interno y condición de aplicabilidad. |
| `faltantes` | Comportamiento explícito por variable y estado. La falta de una entrada requerida produce `no_evaluable`. Cualquier alternativa requiere evidencia y trazabilidad. |
| `pesos_vulnerabilidad` | Pesos físico y social que suman 1. |
| `umbrales_riesgo` | Tres límites inferiores para moderado, alto y crítico. |
| `reglas_prioridad` | Criterio de intervención por nivel, evidencia y contexto de cobertura. Versionar las reglas de inspección de manera independiente. |

## BAQ Data Confidence

DATA-002 registra ejes independientes para estructura, social, coordenadas, temporalidad, inspección y cruce. La inspección vigente usa 365 días inclusive en ese lote. Hubo 41 construcciones recientes, 39 pendientes de inspección y 37 inmuebles con estructura incompleta. Un estado desconocido conserva la incertidumbre. La calidad insuficiente puede impedir la evaluación si falta evidencia requerida. No se aplica como penalización multiplicativa del riesgo.

Prioridades separadas. Propuesta de inspección urgente para construcción reciente pendiente, alta para discrepancia espacial o visita inválida, media para inspección vencida o registro ausente y baja para seguimiento ordinario. Usar la mayor aplicable, con nulo cuando no haya evidencia suficiente. La prioridad de intervención se decide con riesgo evaluado y reglas del plan. Una misma ficha puede tener prioridad alta de inspección sin intervención asignada.

## Escenarios

Reevaluar por inmueble con las mismas estrategias y parámetros, manteniendo entradas y cambios hipotéticos trazables. Una reubicación segura puede eliminar exposición en el sitio original. Vigilar o comunicar requieren un efecto explícito validado antes de modificar componentes. Contar los cambios de nivel solo en pares comparables y deduplicar cobertura por inmueble y hogares agregados. La revisión humana califica costos, eficacia y compatibilidad. Optimización devuelve condición de factibilidad y costo en COP.
