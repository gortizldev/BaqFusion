# Arquitectura propuesta para el MVP

Monolito modular. El cliente React/TypeScript consume DTO REST y GeoJSON. FastAPI autentica, autoriza y valida entradas. Los servicios de aplicación coordinan consultas y casos de uso. El motor Python recibe tipos de dominio y configuración, y entrega resultados de dominio independientes de HTTP. Los repositorios leen un snapshot validado. Datos internos, decisiones de dominio y proyecciones para cada rol tienen límites explícitos.

```mermaid
flowchart LR
    UI["React · mapa, ficha y ranking"] --> API["FastAPI · autorización y DTO por rol"]
    API --> APP["Servicios de aplicación"]
    APP --> CORE["Motor Python · riesgo, plan y simulación"]
    APP --> REPO["Repositorios y proveedor de datos"]
    REPO --> DATA["Lote DATA-002 validado"]
    CORE --> REPO
```

## Interfaces de dominio propuestas

| Interfaz | Firma conceptual | Responsabilidad |
| --- | --- | --- |
| `FeatureProvider` | `obtener(id_inmueble, amenaza, snapshot) → Caracteristicas` | Entregar valores, disponibilidad, fecha y fuente, con un agregado social por inmueble. |
| `HazardStrategy` | `componentes(caracteristicas, configuracion) → EvidenciaRiesgo` | Normalizar evidencias de una amenaza, identificar factores y señalar entradas insuficientes. |
| `RiskEvaluator` | `evaluar(id_inmueble, amenaza, contexto) → Evaluacion` | Seleccionar estrategia por código, calcular score y nivel, asociar calidad y trazabilidad. |
| `ImpactPredictor` | `estimar(evento, features_disponibles, instante) → EstimacionImpacto` | Estimar impactos agregados de forma experimental y declarar versión y alcance. |
| `InterventionSimulator` | `simular(plan, medidas, contexto) → Escenario` | Aplicar efectos hipotéticos, reevaluar con la misma configuración y deduplicar cobertura. |

El contexto fija lote, fecha de corte, versión de estrategia y configuración. Mantener un registro de estrategias por código y componer proveedores. El predictor es opcional. Cambiar algoritmos o añadir proveedores mantiene el DTO de evaluación y el renderizado de factores guiado por datos. Una nueva amenaza requiere ampliar el catálogo público y revisar consumidores de enums cerrados. La optimización usa escenarios precalculados o una función de beneficio consistente con el simulador, con presupuesto, compatibilidad y cobertura.

## Datos y evolución

Validar hashes del manifiesto, cardinalidad y claves antes de activar un lote completo. El MVP usa archivos procesados y repositorios locales. SQLite se utiliza de manera independiente para persistencia operativa en BAQ Field (`BAQ_FIELD_DB_PATH`, por defecto `data/runtime/field_visits.sqlite3`, con tablas `field_visits`, `field_observations` y `field_visit_events`), sin modificar nunca `data/raw/`, los archivos del snapshot oficial ni el puntaje calculado por RISK-001. Desplegar localmente con mapa GeoJSON y alternativa sin teselas externas.

Los endpoints operativos `/api/v1/visitas*` exigen la cookie de sesión y verifican `field_visits:read`, `field_visits:write` y `field_visits:review` según la operación. Las escrituras requieren CSRF y el backend deriva `actor_id` de la identidad autenticada. [Contrato BAQ Field](../contracts/FIELD_VISITS.md)

Migrar a PostgreSQL/PostGIS cuando concurrencia, índices espaciales o datos institucionales lo requieran. Para múltiples municipios, incorporar identidad municipal a claves, configuración, catálogos, autorización y CRS métricos. Procesamiento distribuido y teselas vectoriales quedan para volúmenes que los justifiquen. Las CNN futuras se consumen como proveedores de características versionadas.

## BAQ Reports

`/api/v1/reports` reutiliza el snapshot activado por FastAPI y sus servicios de riesgo, prevención, Twin, optimización y evidencia ML. El adaptador de Reports valida sesión, permisos de origen, ámbito e identidad del snapshot. Los servicios seleccionan campos permitidos, construyen secciones y exportan en memoria. ReportLab dibuja tablas y gráficos vectoriales en PDF A4. El cliente consume adjuntos autorizados y transfiere parámetros de navegación entre módulos. Los cálculos de riesgo y los escenarios siguen a cargo de Intelligence.

`backend/app/services/reports/access.py` verifica la sesión y los permisos de Reports y de cada origen. Los roles operativos integrados tienen alcance global dentro del snapshot sintético. El adaptador admite la restricción por ámbito para una sesión acotada. [Documentación de Reports](REPORTS.md)

## BAQ Copilot

FastAPI exige `copilot:use` y una identidad de funcionario. QVAC propone llamadas y el registro local valida sus argumentos y permisos antes de consultar los motores. La respuesta incluye evidencias deterministas con referencia, snapshot, fecha de corte y naturaleza. El resumen de indicadores distingue inmuebles únicos, evaluaciones por nivel y prioridades de inspección. [Guía de Copilot](../backend/COPILOT.md)

## Despliegue con Compose

Nginx sirve el build React y reenvía `/api/` a FastAPI en la red privada del proyecto Compose. Se publica el puerto HTTP de Nginx en loopback por defecto. Ambos procesos principales corren sin root. El backend conserva salida HTTPS para QVAC. El snapshot y la evidencia ML se montan en solo lectura. Las bases SQLite de identidad, visitas de campo y alertas comparten el volumen nombrado `runtime`. La activación del snapshot determina el estado de disponibilidad inicial del backend.

El proxy sirve SSE sin buffering y mantiene la API en el mismo origen que el navegador. Los streams usan la sesión ciudadana y recuperan del almacenamiento las entregas pendientes. Administración invalida la sesión y el stream lo detecta al recibir un evento o al llegar el siguiente heartbeat. [Validación integrada](RELEASE_VALIDATION.md)
