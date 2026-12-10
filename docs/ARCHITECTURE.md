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

Los endpoints operativos `/api/v1/visitas*` exigen sesión Bearer autenticada y verificación explícita de permisos (`field_visits:read`, `field_visits:write` y `field_visits:review` para aprobación técnica posterior), derivando el `actor_id` exclusivamente en el backend (ver [contrato BAQ Field](../contracts/FIELD_VISITS.md)).

Migrar a PostgreSQL/PostGIS cuando concurrencia, índices espaciales o datos institucionales lo requieran. Para múltiples municipios, incorporar identidad municipal a claves, configuración, catálogos, autorización y CRS métricos. Procesamiento distribuido y teselas vectoriales quedan para volúmenes que los justifiquen. Las CNN futuras se consumen como proveedores de características versionadas.

## BAQ Reports

`/api/v1/reports` reutiliza el snapshot activado por FastAPI y sus servicios de riesgo, prevención, Twin, optimización y evidencia ML. El adaptador de Reports valida sesión, permisos de origen, ámbito e identidad del snapshot. Los servicios seleccionan campos permitidos, construyen secciones y exportan en memoria. ReportLab dibuja tablas y gráficos vectoriales en PDF A4. El cliente consume adjuntos autorizados y transfiere parámetros de navegación entre módulos. Los cálculos de riesgo y los escenarios siguen a cargo de Intelligence.

`backend/app/services/reports/access.py` concentra el punto de integración con SEC-002. La credencial operativa de desarrollo conserva su alcance global actual. La política de Reports distingue la capacidad de generar, los permisos de origen y el ámbito territorial. El despliegue institucional requiere conectar el adaptador a los permisos y zonas de la sesión comprobada en servidor. [Documentación de Reports](REPORTS.md)

## Despliegue con Compose

Nginx sirve el build React y reenvía `/api/` a FastAPI en la red privada del proyecto Compose. Solo se publica el puerto HTTP de Nginx, en loopback por defecto. El backend conserva salida HTTPS para QVAC. El snapshot y la evidencia ML se montan en solo lectura y SQLite de BAQ Field reside en un volumen nombrado. La activación del snapshot determina el estado de disponibilidad inicial del backend.

El proxy admite streaming SSE sin buffering. La autenticación de streams y el almacenamiento de identidad, sesiones y alertas se validarán con SEC-002/003 y Citizen/Alerts una vez integrados. [Guía de despliegue](DEPLOYMENT.md)
