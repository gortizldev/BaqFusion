#!/usr/bin/env bash
set -euo pipefail
if ! git rev-parse --show-toplevel >/dev/null 2>&1; then echo 'Ejecuta desde el repositorio Git de BAQ Fusion'; exit 1; fi
cd "$(git rev-parse --show-toplevel)"
python3 - <<'PY'
from pathlib import Path
files={
'AGENTS.md':'''# BAQ Fusion 3.0
Lee docs/PROJECT.md, REQUIREMENTS.md, ARCHITECTURE.md, PRIVACY.md y tu perfil en .agents/profiles antes de modificar código. Consulta tasks/BACKLOG.md. Trabaja únicamente en tu rama y área asignada. No hagas merge ni push sin autorización. No sobrescribas trabajo ajeno. Coordina contratos antes de cambiarlos. Datos originales de solo lectura; no inventes columnas, etiquetas, métricas ni resultados. Distingue datos sintéticos, fixtures y resultados calculados. No uses teléfonos reales ni envíes mensajes externos. Prioriza P0. Ejecuta pruebas y registra archivos modificados, resultados y bloqueos al finalizar cada tarea. No delegues a subagentes sin permiso.
''',
'docs/PROJECT.md':'''# BAQ Fusion 3.0
Plataforma local de prevención territorial multiamenaza: inundación por desbordamiento, deslizamiento e incendio vegetal. Integra datos físicos, sociales, geográficos e históricos; explica riesgo, prioriza, propone medidas, simula efectos y optimiza recursos. Usuarios: funcionario, equipo de campo y ciudadanía. Innovación: ciclo completo de decisión, incertidumbre visible, ML experimental y extensión futura CNN. Sample sintético: 910 inmuebles únicos esperados, 1220 hogares, 4560 personas, 14 zonas, 140 eventos. Verificar conteos con archivos reales. No representa amenazas oficiales.
''',
'docs/REQUIREMENTS.md':'''# Requisitos del reto Territorio Previene
P0: cargar y limpiar sample; mapa de polígonos, cauces e inmuebles por riesgo; puntaje 0–100 y nivel; ranking con filtros localidad, barrio, zona y amenaza; explicación individual; plan por zona con medida (mitigar, reubicar, vigilar/controlar ocupación, comunicar), cobertura de inmuebles/personas, orden y justificación; indicadores por nivel y menores de 5, mayores y discapacidad en crítico; metas de inmuebles críticos y personas que bajan de nivel; roles funcionario y consulta pública.
P1: costeo y comparación de medidas, optimización, alerta de lluvia, construcciones nuevas, ficha imprimible, notificaciones simuladas y visitas móviles según tiempo.
P2: RF/MLP experimental si datos permiten. CNN y conexión institucional real fuera del alcance evaluado; documentar futuro.
Entregables: prototipo local con instrucciones o URL; modelo documentado y CSV id_inmueble,puntaje,nivel,posicion; plan por zona y metas; integración máximo 3 páginas; pitch 5 min + preguntas 5 min. Evaluación: impacto 25%, datos 25%, plan 15%, viabilidad 15%, interoperabilidad 10%, privacidad 10%, bonus hasta 5 puntos. Desempate impacto y calidad técnica.
''',
'docs/ARCHITECTURE.md':'''# Arquitectura propuesta
Monolito modular local: React TypeScript Vite Tailwind Leaflet Recharts → FastAPI Pydantic → motor Python, SQLite y archivos procesados. Pandas/GeoPandas, scikit-learn, SciPy. uv y npm. API REST versionada; Swagger. Frontend 5173, backend 8000. Sin servicios externos necesarios en demo; mapa alternativo sin teselas externas. Interfaces HazardStrategy, ImpactPredictor, FeatureProvider, InterventionSimulator. Futuro PostGIS, workers, teselas vectoriales y fuentes institucionales. Intelligence posee intelligence, ml y data procesada; Fullstack posee resto backend, frontend y scripts de arranque. Contratos compartidos requieren acuerdo.
''',
'docs/DATA_DICTIONARY.md':'''# Inventario inicial (pendiente inspección)
inmuebles.csv: 915 filas esperadas, 5 duplicados, 3 coordenadas invertidas, 6 barrios inconsistentes, 37 vacíos material/estado, 41 construcciones 2026. hogares.csv: 1220 filas; unir agregando por id_inmueble. zonas_amenaza.geojson: 35 elementos, 14 zonas, EPSG:4326. eventos_historicos.csv: 140 eventos por id_zona. estaciones_lluvia.csv: 4 estaciones. lluvia_horaria_sep2026.csv: 2880 registros. costos_referencia.csv: 8 referencias ficticias. Leer diccionario_de_datos.csv y README originales antes de definir columnas y unidades. Auditar claves, población, geometrías, faltantes y correcciones. No asumir ausencia de riesgo por faltantes.
''',
'docs/RISK_MODEL.md':'''# Riesgo explicable
Baseline propuesto R=100*A*(wf*Vf+ws*Vs)*E, componentes 0–1, pesos suman 1. Pesos y umbrales son hipótesis configurables, no calibración. Revisar sensibilidad y distribución; evitar doble conteo de exposición. Separar estrategias por amenaza. Explicar contribuciones y datos faltantes. Índice no es probabilidad. Simulación recalcula por inmueble con efectos hipotéticos documentados; vigilancia/comunicación no reducen automáticamente riesgo físico; reubicación segura elimina exposición original. Contar beneficiarios únicos. Catálogo de intervenciones configurable con compatibilidad, costo, efecto, cobertura y validación humana. Optimización con restricciones de presupuesto y no duplicación.
''',
'docs/ML_STRATEGY.md':'''# ML experimental
Auditar 140 eventos sintéticos. Estimar viviendas afectadas condicionado a evento, no probabilidad de desastre. Usar solo features disponibles antes del evento, evitar leakage temporal y de objetivos. Comparar DummyRegressor, regresión lineal, RandomForestRegressor y MLP pequeño regularizado. Split temporal, ajuste solo en train, MAE/RMSE/R2 y errores por amenaza cuando haya soporte. Documentar tamaño y limitaciones. No fabricar etiquetas individuales ni entrenar sobre score propio para alegar predicción real. Integrar solo si aporta valor; SHAP opcional. No instalar TensorFlow hasta necesitarlo.
''',
'docs/CNN_ROADMAP.md':'''# Futuro BAQ Vision
CNN/U-Net o modelos preentrenados para segmentación de agua, vegetación, suelo y cambios; Sentinel-1/2, Dynamic World, DEM, Rasterio y Colab GPU opcional. FeatureProvider entrega variables georreferenciadas con fecha, resolución, procedencia e incertidumbre. Validar espacial y temporalmente con etiquetas reales. No fusionar puntos sintéticos con imágenes reales como si fueran predios verdaderos. Procesamiento satelital fuera del alcance evaluado.
''',
'docs/UX_GUIDELINES.md':'''# UX/UI
Español claro, interfaz institucional azul petróleo/verde azulado; colores de riesgo con etiquetas e iconos, no solo color. Responsive, teclado, contraste, estados carga/error/vacío, objetivo WCAG 2.2 AA. Inicio con acciones prioritarias; mapa y ranking sincronizados; ficha explica por qué y qué hacer; plan y simulador antes/después; presupuesto y alertas si disponibles. Vista pública agregada. Mostrar siempre modo sintético/simulado y supuestos. Metas a probar: zona en 30 s, explicación en 60 s, escenario en 120 s. No inventar cifras para rellenar UI; fixtures etiquetados solo desarrollo.
''',
'docs/PRIVACY.md':'''# Privacidad
Solo sample sintético o datos abiertos citados. Roles funcionario y consulta pública, autorización en servidor. Público solo agregados por zona/barrio; nunca hogares, teléfonos ni puntos individuales. Minimizar campos y logs. No datos personales reales. Mensajes exclusivamente simulados, dirigidos a hogares solo con acepta_notificaciones=True; alertas generales por zona separadas. Revisión humana de medidas. No secretos en Git.
''',
'docs/ACCEPTANCE_CRITERIA.md':'''# Definition of Done
P0: auditoría reproducible, integridad de claves/población, puntajes válidos y explicables, tres amenazas, mapa y filtros, ranking, plan 14 zonas verificadas, metas calculadas antes/después, indicadores vulnerables, roles probados en API, exportaciones, arranque local documentado. Pruebas de faltantes, límites, deduplicación, privacidad y simulación. P1: probar presupuesto, compatibilidad, umbrales de lluvia y consentimiento si implementados. UX: probar tareas con usuarios, teclado y móvil. Entregar integración <=3 páginas y pitch. Ninguna métrica inventada.
''',
'docs/DECISIONS.md':'# Decisiones\nRegistrar fecha, decisión, alternativas, motivo y responsable. Pendientes: columnas reales, pesos, umbrales, efectos, contratos y persistencia.\n',
'docs/PROGRESS.md':'# Progreso\nRegistrar tarea, rama, archivos, pruebas, resultado y bloqueos.\n',
'.agents/profiles/intelligence.md':'''# BAQ Intelligence
Propietario: intelligence/, ml/, data/processed/, data/reports/. Audita primero; implementa riesgo, explicación, plan y simulación antes de ML experimental, optimización y lluvia. Entrega funciones puras tipadas, tests y ejemplos de salida. Coordina contratos con Fullstack. No modificar frontend ni rutas API sin acuerdo.
''',
'.agents/profiles/fullstack.md':'''# BAQ Fullstack
Propietario: frontend/, backend/app/api/, backend/app/core/, scripts de arranque. Implementa UX, API, roles, mapa, ranking, plan, simulación, reportes. Usa fixtures etiquetados hasta integrar motor real. No duplicar lógica de riesgo en frontend. Prueba privacidad en servidor y navegación accesible. Coordina contratos con Intelligence.
''',
'contracts/README.md':'# Contratos compartidos\nAcordar schemas Pydantic/OpenAPI y ejemplos antes de implementar. Rutas propuestas: /api/v1/inmuebles, /zonas, /indicadores, /plan, /simular, /optimizar, /historico, /alertas; rutas públicas agregadas separadas. Definir errores, unidades, nulos y versionado. No congelar campos sin auditar sample.\n',
 'tasks/TEMPLATE.md':'# Tarea\nID / prioridad / propietario / dependencias\n## Objetivo\n## Archivos permitidos\n## Criterios de aceptación\n## Pruebas\n## Resultado y bloqueos\n',
 'tasks/BACKLOG.md':'# Backlog\n| ID | Prioridad | Agente | Tarea | Dependencias |\n|---|---|---|---|---|\n',
}
tasks=[('DATA-001','P0','Intelligence','Auditar sample y diccionario','Ninguna'),('ARCH-001','P0','Ambos','Acordar contratos API y schemas','DATA-001'),('DATA-002','P0','Intelligence','Limpiar e integrar datos','DATA-001'),('UI-001','P0','Fullstack','Shell responsive y diseño UX','Ninguna'),('API-001','P0','Fullstack','API y autorización por rol','ARCH-001'),('RISK-001','P0','Intelligence','Riesgo explicable y ranking','DATA-002, ARCH-001'),('UI-002','P0','Fullstack','Mapa, filtros, ranking y ficha','API-001, RISK-001'),('PLAN-001','P0','Intelligence','Plan por zona y cobertura','RISK-001'),('SIM-001','P0','Intelligence','Simulación y metas','PLAN-001'),('UI-003','P0','Fullstack','Plan, indicadores y simulador','SIM-001'),('QA-001','P0','Ambos','Integración, privacidad y exportaciones','UI-003'),('OPT-001','P1','Intelligence','Optimización presupuestaria','SIM-001'),('RAIN-001','P1','Intelligence','Replay lluvia y alertas','DATA-002'),('UI-004','P1','Fullstack','Interfaces bonus y fichas','OPT-001, RAIN-001'),('ML-001','P2','Intelligence','Comparar RF y MLP','DATA-002'),('DOC-001','P0','Ambos','Entrega local, integración y pitch','QA-001')]
for id,p,a,t,d in tasks:
 files['tasks/BACKLOG.md']+=f'| {id} | {p} | {a} | {t} | {d} |\n'
 files[f'tasks/pending/{id}.md']=f'# {id}: {t}\nPrioridad: {p}\nResponsable: {a}\nDependencias: {d}\nEstado: pendiente\nConsultar requisitos y criterios de aceptación; delimitar archivos y pruebas antes de implementar.\n'
skills={'data-quality':'Audita antes de limpiar; conserva originales; reporta cambios y faltantes.','geospatial':'Valida CRS, geometrías y coordenadas; usa CRS métrico apropiado para distancias.','risk-modeling':'Normaliza componentes, documenta pesos y sensibilidad, explica score sin confundirlo con probabilidad.','machine-learning':'Evita leakage, compara baseline y split temporal; reporta métricas reales.','explainable-ai':'Explica contribuciones verificables; no atribuyas causalidad a SHAP.','simulation':'Recalcula por inmueble, documenta efectos hipotéticos y beneficiarios únicos.','optimization':'Respeta presupuesto, compatibilidad y cobertura; prueba soluciones factibles.','fastapi':'Schemas tipados, errores claros, autorización en servidor y OpenAPI.','react':'TypeScript, componentes reutilizables, estados de carga y error.','ux-ui':'Prioriza tareas de usuarios no técnicos, lenguaje claro y diseño responsive.','leaflet':'Capas, leyenda, filtros y alternativa offline; protege puntos privados.','accessibility':'Teclado, contraste, etiquetas y alternativas al color.','testing':'Pruebas reproducibles de límites, integridad, privacidad e integración.'}
for name,desc in skills.items(): files[f'.agents/skills/{name}/SKILL.md']=f'---\nname: {name}\ndescription: {desc}\n---\n# {name}\n{desc}\nConsulta AGENTS.md y documentación del proyecto. Verifica resultados y registra limitaciones.\n'
for d in ['intelligence','backend/app/api','backend/app/core','backend/tests','frontend','data/raw','data/processed','data/reports','ml/notebooks','ml/pipelines','ml/models','ml/evaluation','contracts/examples','tasks/in-progress','tasks/review','tasks/completed','scripts']:
 Path(d).mkdir(parents=True,exist_ok=True)
 if not any(Path(d).iterdir()): files[d+'/.gitkeep']=''
files['.env.example']='API_PORT=8000\nFRONTEND_PORT=5173\n'
files['README.md']='# BAQ Fusion\nConsulta docs/PROJECT.md y AGENTS.md. Instalación y arranque pendientes de implementación.\n'
files['.gitignore']='.env\n.venv/\n__pycache__/\nnode_modules/\ndist/\n*.sqlite3\ndata/raw/*\n!data/raw/.gitkeep\n'
for name,content in files.items():
 p=Path(name); p.parent.mkdir(parents=True,exist_ok=True)
 try:
  with p.open('x',encoding='utf-8') as f:f.write(content)
  print('CREADO',name)
 except FileExistsError: print('CONSERVADO',name)
PY
printf '\nRevisa git status y los archivos CONSERVADOS antes de hacer commit.\n'
git status --short
