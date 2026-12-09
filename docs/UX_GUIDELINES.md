# UX/UI
Español claro, interfaz institucional azul petróleo/verde azulado; colores de riesgo con etiquetas e iconos, no solo color. Responsive, teclado, contraste, estados carga/error/vacío, objetivo WCAG 2.2 AA. Inicio con acciones prioritarias; mapa y ranking sincronizados; ficha explica por qué y qué hacer; plan y simulador antes/después; presupuesto y alertas si disponibles. Vista pública agregada. Mostrar siempre modo sintético/simulado y supuestos. Metas a probar: zona en 30 s, explicación en 60 s, escenario en 120 s. No inventar cifras para rellenar UI; fixtures etiquetados solo desarrollo.

## Integración propuesta

Mostrar “Todas las amenazas” como selección de consulta. Las etiquetas en español se resuelven desde los códigos de [integración](../contracts/README.md). La simbología de nivel de amenaza se distingue de la de nivel de riesgo. Mostrar pendiente o no evaluable con texto y motivo, sin asignar color de riesgo bajo. Presentar prioridad de inspección y prioridad de intervención como acciones distintas.

Una celda suprimida en consulta pública muestra “Dato protegido”. Un nulo por disponibilidad muestra “Sin información”. En monitoreo, identificar “Replay sintético” y mostrar la etiqueta de hora de origen. Mantener los flujos de UI-001 y verificar los nombres de tipos y servicios en su referencia cuando esté disponible.
