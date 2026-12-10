# BUG-UI-001 · Carga intermitente del mapa 3D

Pendiente para el pulido final. En validación manual se observó que el mapa 3D a veces no carga con el tema inicial y aparece al activar el modo oscuro.

Para investigar, abrir un módulo con MapCanvas, comprobar la carga con el tema inicial y alternar el tema si la vista 3D queda vacía. Registrar navegador, estado de WebGL y errores de inicialización. Verificar que el mapa cargue al entrar con ambos temas.
