# Aprendizaje automático experimental

DATA-002 conserva 139 eventos sintéticos tras excluir uno posterior al corte. La unidad experimental es el evento por zona. Un primer objetivo es estimar viviendas afectadas dado un evento. El lote permite ensayar validación y comparar métodos. Para validar predicciones de desastres reales hacen falta impactos observados y exposición contemporánea. El motor explicable funciona de forma independiente.

Comparar mediana histórica y regresión de conteo Poisson regularizada con Random Forest y un MLP pequeño regularizado. Usar cortes cronológicos, agrupar eventos relacionados por zona y día y evaluar zonas retenidas donde haya soporte. Ajustar preprocesamiento y parámetros solo con entrenamiento y registrar semilla, versión de lote y particiones. Reportar MAE y RMSE, tamaños de prueba y error por amenaza cuando haya soporte.

Usar variables disponibles al instante de inferencia. Excluir entidad de respuesta, impactos simultáneos, agregados del snapshot 2026 para eventos antiguos y lluvia de ventanas aún incompletas. Justificar la disponibilidad de cada variable restringida del dataset experimental. La salida de la fórmula de riesgo carece de validez como etiqueta independiente de impactos. Los recursos de entrenamiento y la inclusión de un predictor en el producto se decidirán en ML-001.
