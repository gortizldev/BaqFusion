# Privacidad

La API verificará identidad y rol Funcionario en cada operación restringida. El selector visual de roles solo afecta navegación. Los archivos procesados y de origen se mantienen fuera de rutas públicas y recursos estáticos. Limitar logs a correlación y diagnóstico sin cargas útiles sensibles.

La consulta pública recibe geometrías de amenaza por zona y agregados autorizados por zona. Los DTO públicos tienen una lista cerrada de campos. Se excluyen coordenadas e identificadores de inmuebles, domicilios, nombres personales, teléfonos y datos individuales de hogares. La ficha operativa autorizada permite un agregado de población por inmueble y una ubicación minimizada. La trazabilidad fila a fila permanece interna.

Antes de publicar cifras, acordar el umbral de celda y controles contra reidentificación por diferencias entre filtros y totales. Propuesta provisional: supresión con nulos de todos los conteos de una zona si una celda sensible no puede publicarse sin inferencia, junto con supresión complementaria si hay otras vistas públicas. Exponer `estado: suprimido` y evitar totales alternativos que reconstruyan la celda. Mientras la política esté pendiente, usar solo fixtures sintéticos etiquetados. Probar manipulación de filtros y acceso directo en QA-001.

Las notificaciones externas quedan pendientes de decisión. Cualquier demostración de mensajería requiere modo simulado, datos de prueba y una regla de consentimiento acordada. Las medidas de intervención requieren revisión humana.
