# BAQ Twin · SIM-001

Simulador de decisiones preventivas para el lote sintético. Cada escenario
compara el índice RISK-001 bajo supuestos explícitos. La revisión técnica,
la factibilidad y la evidencia de efectos físicos quedan pendientes.

## Lote reproducible

Desde la raíz con Python 3.12.16 y los snapshots del corte 2026-12-09:

```bash
uv run --no-project --python 3.12.16 \
  --with-requirements intelligence/data_processing/requirements-data002.txt \
  python -m intelligence.digital_twin.batch \
  --risk data/processed/risk-001/e012f1527c1be64f4803834cd4532ae256ac52e1ac2d5e1fcb0b3a5d227a40ec \
  --plan data/processed/plan-001/5fb32112dabb65132edfd1382494235881181b761e9f360663ada40bb0fb994e
```

Usa los directorios con manifiesto generados por RISK-001 y PLAN-001 para
otros lotes. Consulta las guías de [DATA-002](../data_processing/README.md),
[RISK-001](../risk_engine/README.md) y [PLAN-001](../prevention_planner/README.md).
SIM-001 verifica las huellas de los tres lotes, sus referencias y la
reproducción exacta de RISK-001 con la configuración del snapshot. La fecha
de evaluación se toma de su manifiesto para hacer la salida determinista.

La salida interna en `data/processed/sim-001/<huella-del-manifiesto>/`
contiene un escenario y una proyección por perfil. Cada escenario incluye
comparaciones por par, matrices, cobertura, costos y, cuando aplica, el
registro de traslado. El manifiesto fija fuentes, configuración de efectos,
fecha y hashes de los artefactos e informes. Los agregados sintéticos de
revisión quedan en [SIM-001.md](../../data/reports/SIM-001.md) y
[SIM-001.json](../../data/reports/SIM-001.json).

## Interfaz y reglas

`DigitalTwin.simular(plan, medidas, contexto)` implementa
`InterventionSimulator`. Se aceptan identificadores de uno o varios planes
verificados y las candidatas PLAN-001 de esos planes. La selección individual
respeta el inmueble de cada candidata. Las medidas zonales y compartidas conservan
su alcance y el conjunto elegible de PLAN-001. Los planes se consolidan sobre
el universo completo del snapshot.

La configuración versionada [effects_v1.json](config/effects_v1.json)
declara el componente, el modo, la unidad, la magnitud con signo y la
justificación por medida y perfil. Un efecto absoluto modifica puntos en
la escala de 0 a 1. Uno relativo multiplica el componente existente por
uno más la fracción indicada. El valor se acota entre 0 y 1. Los cuatro
componentes están disponibles en el motor. El catálogo actual asigna
efectos cuantitativos a amenaza, vulnerabilidad física y exposición.
La vulnerabilidad social requiere una medida futura con componente y
justificación explícitos. Comunicación y vigilancia tienen cobertura y
costos según PLAN-001. Las visitas se administran en la cola separada de
PLAN-001 y sus resultados verificados son una precondición cuando proceda.

RISK-001 obtiene los componentes observados de una copia de características,
acepta los ajustes tras comprobar evidencia suficiente y ejecuta su cálculo
v1. Los factores observados preceden a los ajustes. La comparación registra
componentes modificados y supuestos aplicados por par. Una medida sin
hipótesis configurada conserva el índice. Los casos sin evidencia suficiente
mantienen motivo y puntuación nula.

La selección se ordena por identificador y colapsa identificadores repetidos.
El costo se agrupa mediante la clave física de PLAN-001. Cada medida física
puede actuar una vez por componente y par autorizado. Los efectos de
componentes diferentes se aplican de forma independiente en orden alfabético.
Se rechazan efectos de medidas distintas sobre el mismo componente y par
hasta que exista un supuesto conjunto. Las exclusiones aplican sobre los
inmuebles coincidentes o cuando ambas medidas de alcance colectivo coinciden
en una zona. Las dependencias de revisión requieren aceptación explícita de
la hipótesis condicionada y un supuesto para cada dependencia faltante.
La aceptación registra una condición de ensayo. Los presupuestos declarados
exigen que todos los costos sean conocidos y que su suma sea factible.

La reubicación simula traslado completo y retiro de la exposición de origen
en todos sus pares. Se requiere población conocida y un supuesto explícito
de que el traslado y el retiro de exposición se realizaron. Se conserva la
población en un registro cuyo destino y riesgo son desconocidos. Un par
inicialmente no evaluable sigue en ese estado aunque su población se traslade.
El perfil de reubicación es fijo en los tres ensayos porque se compara el
mismo retiro completo de exposición.

## Indicadores y sensibilidad

Cada inmueble se consolida por el peor nivel evaluable y queda no evaluable
si ninguno de sus pares tiene puntaje. Los indicadores por nivel cuentan una
vez a cada residente en su inmueble de origen. Los trasladados figuran por
separado con destino desconocido. Las vistas por amenaza se solapan y cada
una deduplica por inmueble. Las matrices incluyen el estado no evaluable.
Los inmuebles sin cambio corresponden a la diagonal de la matriz, incluido
el estado no evaluable persistente.

La reducción del índice es el promedio de las diferencias antes menos
después en pares con ambos puntajes. La reducción porcentual divide por
la media inicial comparable y devuelve nulo cuando el denominador es
cero. Las transiciones, máximos, medias, cobertura potencial y cobertura
con cambios de componentes acompañan el índice. La reducción de altos y
críticos usa pares y su denominador inicial. Los índices y transiciones
representan resultados matemáticos del ensayo. La población trasladada
queda fuera de `personas_bajan_nivel` por incertidumbre en destino.

La demostración toma para cada medida la candidata con mejor posición
evaluable de PLAN-001, con desempate por identificador. Se ensayan control
de inundación, estabilidad de ladera, gestión de vegetación y reubicación.
El escenario multiamenaza reúne las tres primeras y el control usa selección
vacía. Los perfiles conservador, intermedio y optimista prueban ajustes
de magnitud 0,05, 0,15 y 0,25. Son perturbaciones del índice elegidas para
observar sensibilidad, sin calibración empírica. Los rangos son mínimos y
máximos de esos tres resultados condicionados.

## MapLibre y API-001

`projection.project` emite el cuerpo cerrado `Simulacion` ARCH-001 para
un plan con selección de candidatas. Las filas incluyen pares objetivo,
incluidos los que conservan el índice o carecen de puntaje. El mapa
operativo interno incluye todos los pares, zonas declaradas, estados,
magnitud de cambio e identificadores de intervención. API-001 puede unir
por `id_inmueble` y `tipo_amenaza` a geometrías operativas autorizadas.
Los puntajes previos y posteriores permiten aplicar estilos y alturas
analíticas 3D. El cliente usa los niveles y diferencias del servidor.

El control vacío y la selección de varios planes tienen únicamente la
proyección operativa interna. Con Fullstack queda por acordar una extensión
versionada para ambos casos, identidad y catálogo de escenarios, perfil
solicitado, estado de revisión, indicadores y claves de zona. El DTO v1
exige un plan y una selección no vacía. Para API-001 se requiere fijar los
snapshots en servidor, aplicar autorización Funcionario y validar la
selección antes de simular. El mapa operativo y los registros individuales
son insumos restringidos. La publicación ciudadana requiere una política
de agregación y supresión.

## OPT-001

`sensitivity.evaluate_profiles` y `sensitivity.benefit` permiten ensayar
una intervención o un conjunto. Exponen selección, costos, restricciones,
dependencias, compatibilidad declarada, cobertura, reducción del índice y
rangos condicionados. OPT-001 puede llamar al mismo simulador para validar
y reevaluar la cartera. Las combinaciones se calculan en conjunto porque
comparten componentes y población y la fórmula de riesgo es multiplicativa.

## Pruebas

```bash
uv run --no-project --python 3.12.16 \
  --with-requirements intelligence/data_processing/requirements-data002.txt \
  --with-requirements contracts/requirements-test.txt \
  python -m unittest discover -s intelligence/tests -v

uv run --no-project --python 3.12.16 \
  --with-requirements intelligence/data_processing/requirements-data002.txt \
  --with-requirements contracts/requirements-test.txt \
  python -m unittest discover -s tests/integration -v
```
