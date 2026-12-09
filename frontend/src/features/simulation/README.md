# BAQ Twin

La ruta de funcionario `/simulador` permite explorar las 14 zonas del snapshot mediante el estado inicial. La zona y las amenazas filtran las evaluaciones, los inmuebles visibles y el catálogo de medidas. Al cambiar de zona se preselecciona la amenaza declarada y quedan disponibles las amenazas secundarias con datos. Si una amenaza secundaria carece de un polígono propio en la zona, el mapa conserva el contorno de referencia.

La reproducción local admite estas seis combinaciones exactas, cada una con perfil conservador, intermedio u optimista.

| Caso | Zona seleccionada | Amenaza | Medida |
| --- | --- | --- | --- |
| Control sin intervenciones | Todas | Las tres | Selección vacía |
| Control de inundación | ZI-05 | Inundación | Control de inundación |
| Estabilidad de ladera | ZD-01 | Deslizamiento | Estabilidad |
| Gestión de vegetación | ZF-01 | Incendio forestal | Gestión de vegetación |
| Reubicación hipotética | ZI-05 | Inundación | Reubicación de INM-00351 |
| Mitigación multiamenaza | Todas | Las tres | Control de inundación en ZI-05, estabilidad en ZD-01 y gestión de vegetación en ZF-01 |

El mapa y los indicadores iniciales corresponden al filtro territorial activo. Los indicadores de simulación, las matrices y la cobertura conservan el universo y la deduplicación calculados por SIM-001. Un cambio de configuración retira las cifras y los puntos simulados anteriores hasta ejecutar el nuevo caso. Las combinaciones fuera del catálogo precalculado requieren ejecución en servidor. La exploración del estado inicial sigue disponible.

## Ejecutar

```sh
cd frontend
npm ci
npm run dev
npm run typecheck
npm run test
npm run build
```

## Procedencia

`fixtures/sim001.json` es una proyección del manifiesto SIM-001 `e63dc7525909e1b1d4581d6571a5e37d6d349945a2a88b0b26d8d5c8706e2f02`. Los indicadores del perfil intermedio se cotejan con `data/reports/SIM-001.json`. Los otros perfiles, los pares y los componentes afectados provienen de los archivos internos verificados. Cada escenario guarda las filas que difieren del control. El adaptador repone el resto por la clave inmueble y amenaza. Del DATA-002 con el mismo corte se exportan los polígonos de amenaza y las coordenadas sintéticas. El artefacto excluye hogares, códigos catastrales y atributos estructurales.

Para regenerarlo desde la raíz, ejecuta lo siguiente con las rutas de salida del lote documentado en [SIM-001](../../../../intelligence/digital_twin/README.md).

```sh
python3 frontend/scripts/export-twin-fixture.py "$DATA002_SNAPSHOT" "$SIM001_SNAPSHOT"
```

## Integración

`types.ts` define el dominio local y los DTO v1. `configuration.ts` resuelve el catálogo y valida el alcance. `service.ts` selecciona el origen, `adapters.ts` proyecta los resultados y `useSimulation.ts` conserva la configuración y las ejecuciones por separado.

`postSimulationV1` usa el cliente HTTP compartido con un token entregado por el futuro flujo de sesión. ARCH-001 v1 admite un plan y una selección de al menos una intervención. El contrato necesita una extensión acordada con Intelligence para transportar el perfil, selección vacía, varios planes, indicadores detallados y el mapa operativo. FastAPI debe fijar un snapshot validado y autorizar cada solicitud. La ruta local usa solo las proyecciones sintéticas.

BAQ Twin instancia el `MapCanvas` existente con una cámara compartida en escritorio y una única instancia al alternar escenarios en pantallas compactas. `territory.ts` suministra los pares filtrados, los polígonos y la extensión. MapLibre calcula el encuadre en el mapa principal y ambos mapas reciben la misma cámara. Los filtros y los cambios 2D/3D actualizan los datos de las fuentes de puntos existentes. El estilo local evita depender de teselas. El respaldo 2D usa la extensión territorial y conserva colores y anillos de cambio.
