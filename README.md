# BAQ Fusion 2.0

> Inteligencia territorial para anticipar, priorizar y prevenir.

## Descripción

BAQ Fusion es una plataforma inteligente, modular y escalable de prevención del riesgo territorial que integra información geográfica, física, social e histórica para apoyar la toma de decisiones.

El sistema transforma datos dispersos en planes de prevención explicables, cuantificables y optimizados.

## Amenazas soportadas

- Inundación por desbordamiento.
- Deslizamiento o remoción en masa.
- Incendio de cobertura vegetal.

La arquitectura permite incorporar nuevas amenazas mediante estrategias independientes de evaluación.

## Problema

La información territorial suele encontrarse distribuida entre registros de inmuebles, hogares, mapas de amenazas, estaciones meteorológicas y eventos históricos.

Esta fragmentación dificulta identificar qué zonas intervenir, qué población priorizar y cómo distribuir los recursos disponibles.

## Solución

BAQ Fusion integra estos datos mediante un motor de inteligencia territorial que permite:

- Identificar inmuebles y población en riesgo.
- Calcular puntuaciones de riesgo explicables.
- Priorizar intervenciones.
- Generar planes de prevención.
- Simular escenarios antes de ejecutar medidas.
- Optimizar presupuestos.
- Monitorear condiciones ambientales disponibles.
- Identificar incertidumbre y necesidades de inspección.

## Módulos

| Módulo | Descripción |
|---|---|
| BAQ Data Engine | Auditoría, limpieza e integración de datos. |
| BAQ Intelligence | Motor de riesgo explicable y multiamenaza. |
| BAQ Risk | Visualización geográfica y priorización territorial. |
| BAQ Planner | Generación de planes de prevención. |
| BAQ Twin | Simulación de escenarios de intervención. |
| BAQ Optimizer | Optimización matemática de recursos. |
| BAQ TimeLens | Análisis de eventos históricos. |
| BAQ Monitor | Monitoreo ambiental y alertas simuladas. |
| BAQ Connect | Comunicación preventiva. Pendiente de definición. |

## Innovación

La plataforma combina cuatro componentes principales:

1. Inteligencia territorial multiamenaza.
2. Evaluación explicable del riesgo.
3. Simulación digital de intervenciones.
4. Optimización matemática de recursos.

El sistema no se limita a mostrar dónde existe riesgo: busca determinar qué acciones podrían generar el mayor beneficio preventivo bajo restricciones de recursos.

## Modelo de riesgo

El modelo combina:

- Amenaza.
- Vulnerabilidad física.
- Vulnerabilidad social.
- Exposición.

Cada amenaza utiliza una estrategia especializada y comparte una estructura común de evaluación.

Los resultados incluyen un puntaje entre 0 y 100, nivel de riesgo, factores explicativos e indicadores de incertidumbre.

Las ponderaciones, umbrales y efectos de las intervenciones serán configurables, versionados y documentados.

El puntaje no representa una probabilidad calibrada de desastre.

## Machine Learning

Se evaluará experimentalmente el uso de Random Forest para estimar impactos asociados a eventos históricos.

Los modelos deberán compararse con un baseline, evitar fugas de información y demostrar utilidad antes de integrarse al sistema principal.

El funcionamiento del motor de riesgo no dependerá de la disponibilidad de un modelo de Machine Learning.

## Arquitectura

BAQ Fusion utiliza una arquitectura de monolito modular con separación entre inteligencia territorial, servicios de aplicación e interfaz de usuario.

El motor de inteligencia funciona independientemente del framework web.

Principios:

- Separación de responsabilidades.
- Bajo acoplamiento.
- Alta cohesión.
- Contratos de datos versionados.
- Estrategias extensibles por amenaza.
- Procesamiento reproducible.
- Privacidad desde el diseño.
- Pruebas automatizadas.
- Escalabilidad progresiva.

## Stack tecnológico

| Componente | Tecnología |
|---|---|
| Inteligencia territorial | Python |
| Procesamiento de datos | Pandas y NumPy |
| Procesamiento geográfico | GeoPandas y Shapely |
| Machine Learning | scikit-learn |
| Optimización | SciPy u OR-Tools |
| Backend | FastAPI y Pydantic |
| Frontend | React, TypeScript y Vite |
| Estilos | Tailwind CSS |
| Mapas | Leaflet y React Leaflet |
| Visualización | Recharts |
| Interoperabilidad | REST, JSON y GeoJSON |
| Control de versiones | Git y GitHub |
| Agentes de desarrollo | Codex CLI |

Las dependencias definitivas se seleccionarán durante la implementación.

## Estructura del repositorio

- `intelligence/`: procesamiento, riesgo, simulación y optimización.
- `ml/`: experimentación y evaluación de modelos.
- `backend/`: API y servicios de aplicación.
- `frontend/`: interfaz de usuario.
- `data/`: datos originales, procesados e informes.
- `contracts/`: contratos compartidos.
- `docs/`: documentación técnica y funcional.
- `.agents/`: perfiles y skills de los agentes.
- `tasks/`: gestión de tareas.
- `scripts/`: automatización.
- `tests/`: pruebas de integración.

## Datos

La versión inicial utiliza el sample sintético del reto Territorio Previene.

Según la especificación:

- 910 inmuebles.
- 1.220 hogares.
- 4.560 personas.
- 14 zonas de amenaza.

Los datos no representan mapas oficiales ni condiciones reales de riesgo.

Los archivos originales deben conservarse sin modificaciones dentro de `data/raw/`.

Cualquier fuente externa deberá documentarse.

## Privacidad

El sistema contempla dos roles principales:

- Funcionario: acceso autorizado a información operativa.
- Consulta pública: acceso exclusivamente a información agregada por zona o barrio.

No se utilizarán datos personales ni teléfonos reales.

Las notificaciones, si se incorporan, serán simuladas o utilizarán números de prueba y respetarán el consentimiento de los hogares.

## Equipo de desarrollo

### BAQ Intelligence

Responsable del procesamiento de datos, evaluación de riesgo, Machine Learning, simulación, optimización y monitoreo.

### BAQ Full Stack

Responsable de la API, interfaz, mapas, visualización, integración, autorización y despliegue.

Ambos equipos trabajan mediante contratos compartidos y revisión humana.

## Flujo de desarrollo

- `main`: versión integrada.
- `feat/intelligence`: desarrollo del motor de inteligencia.
- `feat/fullstack`: desarrollo de la aplicación.

Los agentes deben consultar `AGENTS.md`, su perfil y la tarea asignada antes de modificar código.

Los cambios se integrarán mediante revisión y pull requests.

## Roadmap

### Fase 1 — Núcleo funcional

- [ ] Auditoría y limpieza de datos.
- [ ] Motor de riesgo multiamenaza.
- [ ] API REST.
- [ ] Mapa interactivo.
- [ ] Priorización de inmuebles.
- [ ] Plan de prevención.
- [ ] Simulación de intervenciones.
- [ ] Roles y privacidad.

### Fase 2 — Inteligencia avanzada

- [ ] Optimización presupuestaria.
- [ ] Análisis histórico.
- [ ] Monitoreo de precipitaciones.
- [ ] Indicadores de incertidumbre.
- [ ] Evaluación experimental de Machine Learning.

### Fase 3 — Expansión

- [ ] Comunicación preventiva.
- [ ] Integración con sistemas institucionales.
- [ ] Persistencia geoespacial con PostgreSQL y PostGIS.
- [ ] Actualización automatizada de fuentes.
- [ ] Incorporación de nuevas amenazas.
- [ ] Integración futura de información satelital.

## Estado actual

En preparación de arquitectura, documentación, agentes y entorno de desarrollo.

Los módulos descritos representan funcionalidades planificadas y no necesariamente implementadas.

## Aviso

BAQ Fusion es un prototipo académico de apoyo a la toma de decisiones. Sus resultados requieren validación profesional antes de cualquier aplicación real.
