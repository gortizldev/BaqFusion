# Privacidad

FastAPI verifica la sesión y los permisos en las operaciones restringidas. La identidad se deriva de la cookie HttpOnly y las escrituras autenticadas requieren CSRF. Los archivos procesados y de origen se mantienen fuera de rutas públicas y recursos estáticos. Los logs de solicitud conservan el identificador de correlación, el estado y la duración.

La consulta pública recibe geometrías de amenaza por zona y agregados autorizados por zona. Los DTO públicos tienen una lista cerrada de campos. Se excluyen coordenadas e identificadores de inmuebles, domicilios, nombres personales, teléfonos y datos individuales de hogares. La ficha operativa autorizada permite un agregado de población por inmueble y una ubicación minimizada. La trazabilidad fila a fila permanece interna.

Los indicadores públicos marcan los conteos por zona como `suprimido` y devuelven nulos en los campos correspondientes. Antes de publicar cifras reales, quedan por acordar los umbrales y los controles complementarios contra reidentificación por diferencias entre filtros y totales.

El consentimiento ciudadano empieza desactivado. Las alertas del piloto se etiquetan como simulacro y se entregan por SSE a las cuentas autorizadas de la localidad seleccionada. QVAC recibe preguntas de funcionarios y proyecciones minimizadas del snapshot sintético. La evidencia de los motores se conserva separada del texto generativo. Las medidas de intervención requieren revisión humana.
