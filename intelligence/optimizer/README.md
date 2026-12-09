# BAQ Optimizer · OPT-001

Motor local de apoyo a revisión presupuestaria sobre la muestra sintética. Selecciona carteras de ensayo, conserva revisión profesional y usa BAQ Twin para calcular el índice conjunto y los indicadores. El traslado hipotético retira exposición en el origen y conserva a las personas con destino y riesgo desconocidos. ML-001 queda fuera del cálculo.

## Reproducción

Desde la raíz, con Python 3.12.16 y los snapshots disponibles del corte 2026-12-09. Para otro lote, usa los directorios que imprimen [RISK-001](../risk_engine/README.md), [PLAN-001](../prevention_planner/README.md) y [SIM-001](../digital_twin/README.md).

```bash
uv run --offline --no-project --python 3.12.16 \
  --with-requirements intelligence/data_processing/requirements-data002.txt \
  --with-requirements intelligence/optimizer/requirements-opt001.txt \
  python -m intelligence.optimizer.batch \
  --risk data/processed/risk-001/e012f1527c1be64f4803834cd4532ae256ac52e1ac2d5e1fcb0b3a5d227a40ec \
  --plan data/processed/plan-001/5fb32112dabb65132edfd1382494235881181b761e9f360663ada40bb0fb994e \
  --sim data/processed/sim-001/9b6eeef3e9a7ea8e4eaef7c01fc88e9cdf356aae284d9e252684c0c08b1ca85b
```

El comando verifica archivos y referencias cruzadas de los cuatro snapshots y reproduce el baseline RISK-001 antes de optimizar. Si faltan paquetes en la caché de uv, omite `--offline` en el primer uso. Configuración en `config/v1.json`; `--time-limit` reemplaza el límite por llamada MILP. Los presupuestos y escenarios son ilustrativos. El directorio interno `data/processed/opt-001/<huella>/` contiene catálogo, selección explicada, descartes, escenarios conjuntos, sensibilidad, proyecciones y manifiesto con huellas. Los tiempos son observaciones de cada ejecución, por lo que las huellas de salida pueden variar. Los agregados están en [OPT-001.md](../../data/reports/OPT-001.md) y [OPT-001.json](../../data/reports/OPT-001.json).

## Factibilidad y costos

PLAN-001 aporta 1.252 instancias preventivas. Las 736 con costo conocido requieren revisión y verificación de visita. Sus 513 líneas preventivas pendientes incluyen referencias sin cantidad y medidas sin referencia. El modo estricto excluye costos incompletos. Se aceptan candidatas condicionadas únicamente con aceptación explícita para simulación y supuestos por dependencia. Programar una visita por sí sola deja pendiente su verificación de campo. El ensayo base usa el supuesto explícito de visita verificada para examinar las alternativas condicionadas. La cola de inspecciones se costea y optimiza como beneficio informativo separado.

`--cantidades archivo.json` activa el modo exploratorio para las carteras condicionadas. El archivo es un objeto que asigna claves físicas `clave_costo` a cantidades enteras positivas expresadas en la unidad original. Solo se aceptan líneas pendientes con tarifa conocida. Se conserva la cantidad original y se marca el origen hipotético. Las líneas con costo desconocido quedan excluidas, y el control estricto sigue usando las cantidades de PLAN-001. El subtotal de PLAN-001 reúne alternativas y visitas de la muestra. Los importes de OPT-001 conservan COP, unidades y referencias del catálogo.

## Formulación

`portfolio.py` prepara candidatas, aplica elegibilidad y filtros y calcula beneficios unitarios con BAQ Twin. `solver.py` formula las restricciones y ejecuta MILP o selección voraz. Cada instancia tiene una variable binaria \(x_i\). Cada línea física pagada tiene una variable binaria \(z_k\), y cada ficha de beneficio tiene una variable binaria \(y_j\). El presupuesto exige \(\sum_k c_k z_k \le B\). Los enlaces \(x_i \le z_k \le \sum_{i \in k} x_i\) cobran una sola vez la línea física. El enlace \(y_j \le \sum_{i \in j} x_i\) habilita cada beneficio una vez. Para una dependencia de selección se usa \(x_i \le x_d\), para incompatibilidades \(x_i + x_l \le 1\), y para capacidades explícitas por medida \(\sum x_i \le L\). PLAN-001 y Twin determinan el alcance, la compatibilidad por amenaza y las precondiciones de simulación. El catálogo carece de capacidades institucionales verificadas. La selección vacía es factible con cualquier presupuesto válido.

El objetivo maximiza la suma de fichas ponderadas. Una penalización inferior a una unidad primaria favorece menor costo y menos instancias entre empates. Pueden persistir empates entre carteras equivalentes. Los objetivos se ejecutan por separado:

- **Índice.** Reducción aislada positiva por par, deduplicada por clave física y par y cuantizada a 0,00001 puntos. La reducción media usa el mismo denominador de pares comparables que BAQ Twin. Interacciones sobre componentes distintos y redondeo pueden producir diferencias respecto al cálculo conjunto. Twin rechaza efectos incompatibles sobre el mismo componente y par.
- **Cobertura.** Una ficha por inmueble con peso unitario o con población conocida. Las vistas territoriales y por amenaza pueden solaparse. Los totales desconocidos siguen siendo nulos y conservan el subtotal conocido.
- **Altas.** Cobertura única de inmuebles con una o más evaluaciones altas de origen. El indicador de altas reducidas corresponde a pares tras reevaluación.
- **Vulnerabilidad.** Suma del mayor de los tres subgrupos conocidos por inmueble, limitada a su población conocida. Es una cota inferior de la unión de menores de cinco años, mayores y personas con discapacidad, cuyos cruces se desconocen. Cada inmueble se cuenta una vez.
- **Inspecciones.** Beneficio informativo por visita única. Los pesos de ensayo son 4, 3, 2 y 1 para urgente, alta, media y baja, respectivamente. La asignación de una visita mantiene intacto el índice.
- **Cambio de nivel v1.** El modelo lineal usa cambios aislados del peor nivel evaluable de cada inmueble. El DTO ARCH-001 comunica el valor conjunto de Twin. Las personas trasladadas quedan fuera del objetivo de personas que bajan de nivel.

SciPy 1.18.1 usa HiGHS en CPU local. Se eligió por la dependencia ya disponible y la formulación binaria dispersa. La brecha y la optimalidad del solver se refieren a la formulación lineal. Ante un límite de tiempo, se distingue si existe un incumbente válido. La salida conserva el estado y la selección vacía de control cuando falte un incumbente. El método voraz elige beneficio marginal por COP incremental, incluye dependencias como paquetes y valida las mismas restricciones. Las dos carteras actúan como alternativas reevaluadas por Twin. Cualquiera puede tener un resultado conjunto superior. Los descartes verificados se registran por instancia y la ausencia de selección por el solver queda sin causa específica.

## Sensibilidad e integración

Por escenario se reevalúa la cartera MILP fija con los tres perfiles de eficacia de BAQ Twin y se vuelve a optimizar con cada perfil. Los rangos son mínimos y máximos de ensayos condicionados. Los porcentajes de reducción de críticos quedan en nulo con denominador inicial cero. El informe separa cobertura potencial, seleccionada y cambio de componentes de la población trasladada y restante.

La proyección `arch001` usa el DTO cerrado `Optimizacion` para los objetivos v1, un plan y una selección representable. Emite estado `factible` para una cartera verificada y su indicador conjunto. La vista operativa interna ofrece presupuesto, perfil, filtros, estado, comparación por par y llaves de inmueble, amenaza y zona, junto con amenaza secundaria y estado de cruce. FastAPI deberá autenticar, autorizar como Funcionario, validar filtros y unir las llaves con geometrías autorizadas. MapLibre puede usar niveles y diferencias entregados por el servidor. La integración requiere revisar con Fullstack un contrato versionado para objetivos nuevos, multiplan, inspecciones, costos exploratorios, supuestos, estados nativos, perfil y filtros. La granularidad pública y la supresión requieren revisión conjunta.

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
