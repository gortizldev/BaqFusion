# BAQ Reports · REPORT-001

BAQ Reports genera documentos A4 con ReportLab y CSV desde el snapshot activo. La aplicación sirve el archivo como adjunto y usa el PDF generado también para la vista previa. La ruta es `/informes`. La URL anterior `/reportes` redirige al catálogo.

| Informe | Fuente y alcance | Exportación |
| --- | --- | --- |
| Diagnóstico territorial | DATA-002 y RISK-001. Zona, amenaza, localidad y barrio opcionales. Los totales sociales deduplican por inmueble y conservan los datos desconocidos. | Ranking de pares inmueble–amenaza, con filtros adicionales de nivel y estado en la API. |
| Plan de prevención | PLAN-001 por zona y amenaza. La prioridad es la de Intelligence y la cobertura representa alternativas potenciales. Las cifras conocidas son referencias, sujetas a validación, compatibilidad y aprobación. | Una fila por medida candidata. |
| Ficha técnica de inmueble | DATA-002, RISK-001 y PLAN-001. Identificador operativo y amenaza opcional. Expone puntajes, componentes, factores normalizados, calidad y recomendaciones. | PDF operativo. |
| Simulación | SIM-001 vuelve a ejecutar el escenario sobre el snapshot. El documento presenta comparaciones dentro de las zonas y amenazas solicitadas, con cobertura y costos de las medidas. | Una fila por par del alcance, también en el escenario de control. |
| Optimización | OPT-001 vuelve a resolver el problema. Compara MILP con la selección voraz dentro de la zona del plan. El presupuesto usa costos conocidos y deduplica referencias físicas. | Una fila por medida seleccionada, con clave estable de costo. |
| Evidencia de Intelligence | ML-001 de solo lectura. Publica MAE y RMSE frente a la mediana, cortes temporales y limitaciones cuando el hash del lote de ML coincide con DATA-002. | PDF experimental. |

Todos los PDF indican el identificador, la fecha UTC de generación, el corte y el snapshot. Los escenarios y las carteras son hipotéticos. ML-001 permanece fuera de la inferencia operativa. El seguimiento sugerido en el plan describe indicadores para revisión futura.

Cada CSV empieza con BOM UTF-8 y usa punto y coma como delimitador. Incluye snapshot, corte y aviso en sus filas. Los campos sin valor quedan vacíos. Se neutralizan prefijos interpretables como fórmulas en campos de texto. Si el filtro produce cero coincidencias, se entrega el encabezado sin filas.

## API operativa

| Método | Ruta | Cuerpo o resultado |
| --- | --- | --- |
| GET | `/api/v1/reports/catalogo` | Snapshot, fecha de corte, tipos habilitados, zonas, amenazas y planes accesibles. |
| POST | `/api/v1/reports/generar` | Solicitud discriminada por `tipo`. Responde `application/pdf`. |
| POST | `/api/v1/reports/exportar` | `ranking`, `prevencion`, `simulacion` u `optimizacion`. Responde `text/csv`. |

El formato se elige por ruta. Se rechazan los campos extra, los identificadores fuera del ámbito y los snapshots incompatibles. Simulación y optimización reciben las entradas de `/simular` y `/optimizar` bajo `escenario` y `parametros`, respectivamente. Optimización vuelve a resolver y puede obtener otra cartera factible cuando el solver alcanza el límite. La simulación exige la confirmación explícita de medidas condicionadas. El navegador transfiere contexto con el estado de navegación y solicita al servidor que ejecute las entradas recibidas. Dashboard e Inmuebles transfieren filtros e identificadores y la API los verifica con el lote activo.

El servidor limita el cuerpo a 16 KiB, las proyecciones de filas a 10 000 y el archivo a 12 MiB. Twin y Optimizer comparten los límites de concurrencia de sus endpoints existentes. Los adjuntos se generan en memoria y se entregan con `Content-Disposition`, `Cache-Control: no-store` y `X-Content-Type-Options: nosniff`. Se liberan las URL de objeto tras la descarga o al descartar la vista previa.

### Permisos

El catálogo requiere `reports:read`. Los archivos también requieren `reports:generate` y los permisos de origen siguientes.

| Origen | Permisos de la política de Reports |
| --- | --- |
| Diagnóstico | `risk:read` |
| Ranking | `risk:read`, `properties:read` |
| Prevención | `plans:read` |
| Ficha | `properties:read`, `risk:read`, `plans:read` |
| Simulación | `simulation:execute`, `risk:read`, `plans:read`, `properties:read` |
| Optimización | `optimization:execute`, `risk:read`, `plans:read` |
| Evidencia experimental global | `ml_lab:read` y ámbito global |

El adaptador reutiliza la sesión del servidor y verifica los permisos del informe y de sus módulos de origen. Los roles operativos integrados tienen ámbito global dentro del snapshot sintético. Si la sesión está acotada, las solicitudes territoriales requieren una zona autorizada y el catálogo solo incluye sus zonas. Las fichas fuera de ámbito y las inexistentes devuelven 404. La ficha omite coordenadas, códigos prediales y datos de hogares.

## Arranque y verificación local

Sigue la [guía Compose](DEPLOYMENT.md) o el [arranque local](../backend/README.md) con el snapshot persistente. Inicia sesión como analista o administrador en `/acceso` y abre `/informes`. Identidad y CSRF se gestionan desde la sesión.

Con las variables de lote activas, ejecuta las pruebas y guarda los ejemplos en un directorio privado fuera del repositorio. Si la preparación local produce un hash distinto al experimento ML-001 configurado, esa solicitud se rechaza. Para verificar todos los informes se necesita el lote que corresponde a dicho experimento.

```bash
mkdir -m 700 /tmp/baq-reports-ejemplos
BAQ_REPORT_EXAMPLES_DIR=/tmp/baq-reports-ejemplos python -m unittest discover -s backend/tests -p test_reports.py -v
python -m unittest discover -s tests/integration -p test_contracts.py -v
npm --prefix frontend test -- --maxWorkers=2
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

En la comprobación de navegador, selecciona ZI-01 e Inundación, abre la vista previa y descarga el PDF y el ranking CSV. Verifica la ficha con un identificador inexistente, los temas claro y oscuro, y la configuración del plan en un viewport móvil. En navegadores sin visor PDF embebido, la vista previa ofrece una descarga del mismo archivo generado.
