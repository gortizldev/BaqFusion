# BAQ Optimizer

La ruta `/optimizacion` carga un espacio de trabajo operativo con formularios y resultados independientes de BAQ Twin. `model.ts` tipa el contrato y formatea los valores. `service.ts` usa el cliente HTTP de la aplicación para las consultas autorizadas. `OptimizationPage.tsx` controla la configuración y el ciclo de la solicitud. `Results.tsx` presenta las cifras del motor e `InvestmentMap.tsx` proyecta las geometrías disponibles en MapCanvas.

## API y alcance

| Ruta | Uso |
| --- | --- |
| GET `/api/v1/zonas` | Polígonos operativos para el mapa y filtro local por localidad. La respuesta incluye cauces, que el adaptador excluye de la fuente de polígonos. |
| GET `/api/v1/indicadores` | Amenazas evaluadas en el ámbito de cada plan. |
| GET `/api/v1/plan?incluir_detalle=true` | Planes autorizados, justificación y cobertura por medida. |
| GET `/api/v1/simular/catalogo` | Snapshot, nombre de medidas, evaluaciones de base y coordenadas autorizadas. |
| POST `/api/v1/optimizar?incluir_detalle=true` | Selección, comparación MILP/voraz y reevaluación por perfiles de una cartera fija. |

El POST usa un plan, versión `1.0.0` y pesos enteros entre 0 y 10¹² COP. Los objetivos son `maximizar_inmuebles_bajan_nivel` y `maximizar_personas_bajan_nivel`. Localidad reduce las opciones de plan en el navegador. El solver considera las amenazas del plan seleccionado. Usa costos conocidos, admite candidatas condicionadas bajo visita verificada hipotéticamente y convierte los traslados en ensayos con riesgo desconocido en destino. Seleccionar perfiles, categorías, alcances, capacidades o cantidades exploratorias requeriría ampliar el contrato.

La respuesta base conserva ARCH-001. El objeto operativo `detalle_solver.milp` incluye las filas seleccionadas de Twin con su clave física y sus cambios por par, y el conteo de evaluaciones con reducción positiva. Los indicadores conjuntos de riesgo se calculan sobre los pares comparables del lote. Las cifras de cobertura seleccionada se deduplican en el motor. Las líneas pendientes corresponden al catálogo y quedan fuera del costo de la cartera.

La interfaz envía el POST mediante una acción explícita, impide dos solicitudes simultáneas desde el mismo formulario y distingue 401, 403, 422, 429, 503, desconexión y cancelación de espera. El servidor admite un solver a la vez por proceso y fija tres segundos para la resolución MILP. La preparación y las reevaluaciones también consumen tiempo. El navegador espera hasta 30 segundos y cancelar solo abandona esa espera.

## Evidencia histórica

`historical.json` extrae los cinco ensayos `multi-*` de [OPT-001.json](../../../../data/reports/OPT-001.json). La procedencia de la configuración está en el [informe](../../../../data/reports/OPT-001.md) y la [guía de OPT-001](../../../../intelligence/optimizer/README.md). Usa la referencia sintética DATA-002 con corte 2026-12-09, OPT-001 v1.0.0, perfil intermedio, objetivo `reducir_indice`, cantidades estrictas, todas las zonas, visita verificada y traslado hipotéticos. El informe versionado identifica el corte y la configuración. La huella del manifiesto de salida de esa corrida no forma parte del informe agregado versionado. La interfaz muestra solo presupuestos efectivamente ensayados y distingue la sensibilidad de cartera fija de la reoptimización experimental.

## Sesión compartida y BAQ Twin

El formulario de acceso usa una credencial de funcionario en memoria, con el mismo transporte Bearer de BAQ Twin. Al integrar `feat/prevention-ui`, sustituir la entrada local de `OptimizationPage` por la sesión compartida y conservar la invalidación del espacio de trabajo al cerrar o perder acceso. El servidor sigue verificando la autorización en cada operación.

`twinHandoff.ts` prepara el cuerpo de la previsualización dinámica. Incluye `snapshot`, `id_zona`, `amenazas`, `ids_plan`, `ids_intervencion` concretos, `perfil: "intermedio"` y `aceptar_validacion_condicionada: false`. El límite de Twin es 32 medidas. La integración debe entregar ese cuerpo en memoria al mecanismo compartido, previsualizarlo y pedir confirmación antes de evaluar. La acción «Evaluar cartera en BAQ Twin» queda deshabilitada hasta que exista ese punto de entrada.

## Desarrollo y comprobación

Sigue la [guía local del backend](../../../../backend/README.md) en Python 3.12.16. Con FastAPI en `127.0.0.1:8000` y Vite en `127.0.0.1:5173`, abre `/optimizacion` y usa la credencial temporal de funcionario. En ZI-05 confirma los supuestos, ejecuta COP 0 y repite con 100 y 1.000 millones. Cambia el objetivo a personas y revisa el estado obsoleto antes de ejecutar. Verifica montos, cobertura, sensibilidad y detalle de cada medida. Alterna 2D/3D, selecciona un inmueble con el control de teclado y resalta una medida desde el portafolio. Repite con tema oscuro, tablet y móvil. Detén la instancia de FastAPI que estás usando para comprobar el error de red y el botón de reintento.
