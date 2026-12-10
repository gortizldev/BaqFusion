# BAQ Monitor y BAQ TimeLens

Las rutas operativas son `/monitoreo` y `/analisis-historico`. Activa un lote verificado con las instrucciones de `backend/README.md` e ingresa el Bearer de desarrollo de FastAPI en cada módulo.

- **Monitor** pide `/monitoreo?incluir_fotogramas=true&limite=1`. La extensión optativa devuelve el intervalo completo RAIN-001 en `fotogramas`, independiente de la página del listado de observaciones. Usa las etiquetas de origen, presenta las ventanas del motor y conserva en memoria un solo lote de un mes por módulo montado. Los controles y filtros operan sobre esa carga. Las reglas, los estados territoriales y la apertura y cierre de episodios provienen del motor del servidor. Al habilitar la capa de inmuebles de una zona se consulta la ruta operativa de inmuebles de esa zona.
- **TimeLens** consulta `/historico` con filtros de fecha inclusivos y los parámetros territoriales de FastAPI. Pide páginas de hasta 100 eventos y conserva el orden contractual de fecha e identificador, con una opción de reversión en la presentación. Los gráficos usan todas las páginas del filtro. Los impactos suman los registros conocidos por evento y muestran cuántos valores faltan.
- Ambos módulos consultan `/zonas` e `/indicadores` con autorización operativa. Usan las geometrías oficiales del lote sintético y ubican los eventos por zona. Monitor usa las coordenadas de estación y las asociaciones declaradas. El borrador preventivo vive en memoria y requiere revisión humana.

## Sesión compartida

`ObservationWorkspace` es el límite temporal de credenciales. Al integrar `feat/prevention-ui`, sustituir el formulario y el estado local por el proveedor de sesión compartido. Conservar las props de acceso (`token`, `onUnauthorized`) o resolverlas desde el proveedor y enrutar 401/403 a su manejo común. Mantener la propagación de `AbortSignal` desde la vista hasta cada solicitud y descartar los datos operativos al cerrar la sesión. La API sigue aplicando la autorización.
