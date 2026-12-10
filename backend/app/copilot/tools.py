"""Registry of read-only domain calls and the only projections supplied to QVAC."""
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date
from typing import Annotated, Literal

from pydantic import Field, ValidationError, model_validator

from intelligence.optimizer import VERSION as OPTIMIZER_VERSION

from ..core.config import Settings
from ..repositories.snapshot import Snapshot
from ..schemas.twin import LegacySimulation, OptimizeRequest, Threat
from ..services import ml_lab, optimization, replay, territory, twin
from .models import Id, Input, Nature

LIMIT = 5
Role = Literal["funcionario", "ciudadano"]


@dataclass(frozen=True)
class Principal:
    role: Role
    permissions: frozenset[str]


@dataclass(frozen=True)
class Sources:
    snapshot: Snapshot
    replay: replay.ReplayData | None
    settings: Settings


class ToolError(Exception):
    """An expected error with a safe, fixed message."""


class ZoneArgs(Input):
    id_zona: Id | None = None
    amenaza: Threat | None = None
    pagina: Annotated[int, Field(ge=1, le=100)] = 1

    def filters(self):
        return territory.Filters((self.amenaza,) if self.amenaza else (), self.id_zona)


class DateArgs(ZoneArgs):
    desde: date | None = None
    hasta: date | None = None

    @model_validator(mode="after")
    def dates_in_order(self):
        if self.desde and self.hasta and self.desde > self.hasta:
            raise ValueError("El inicio debe preceder al fin.")
        return self


class AlertArgs(DateArgs):
    id_zona: Id
    amenaza: None = None


class RiskArgs(Input):
    id_inmueble: Id
    amenaza: Threat | None = None


class SimulationArgs(Input):
    id_plan: Id
    ids_intervencion: Annotated[list[Id], Field(min_length=1, max_length=5)]


class OptimizationArgs(Input):
    id_plan: Id
    presupuesto_cop: Annotated[int, Field(ge=0, le=1_000_000_000_000)]
    objetivo: Literal["maximizar_personas_bajan_nivel", "maximizar_inmuebles_bajan_nivel"]


def select(row, *keys):
    return {key: row[key] for key in keys}


def paged(result, items=None):
    return dict(items=result["items"] if items is None else items, **result["paginacion"])


def indicators(source: Sources, args: ZoneArgs, public: bool):
    snapshot = source.snapshot
    filters = args.filters()
    if public:
        rows = territory.indicators(snapshot, filters, public=True)
        return paged(territory.page(rows, snapshot, args.pagina, LIMIT, public=True))

    ranked = territory.ranking(snapshot, filters)
    rows = territory.indicators(snapshot, filters, public=False, ranked=ranked)
    items = [select(row, "id_zona", "tipo_amenaza", "inmuebles", "personas",
                    "inmuebles_por_estado") for row in rows]
    result = paged(territory.page(items, snapshot, args.pagina, LIMIT))
    summary = territory.summary(snapshot, ranked)
    result["resumen"] = dict(
        **select(summary, "inmuebles_unicos", "evaluaciones", "evaluaciones_no_evaluables",
                 "evaluaciones_por_nivel"),
        inmuebles_unicos_por_prioridad_inspeccion=summary["prioridades_inspeccion"],
    )
    return result


def zones(source: Sources, args: ZoneArgs, public: bool):
    features = territory.zones(source.snapshot, args.filters(), public=True)["features"]
    rows = [item["properties"] for item in features]
    result = paged(territory.page(rows, source.snapshot, args.pagina, LIMIT, public=public))
    if args.id_zona and not public:
        ranked = territory.ranking(source.snapshot, args.filters(), state="evaluable")
        result["muestra_evaluaciones_mayor_puntaje"] = [
            select(item["evaluacion"], "tipo_amenaza", "puntaje", "nivel", "componentes")
            for item in ranked[:3]
        ]
    return result


def property_risk(source: Sources, args: RiskArgs, _public: bool):
    data = source.snapshot
    if args.id_inmueble not in data.provider.properties:
        raise ToolError("El inmueble solicitado no existe en el snapshot.")
    evaluations = []
    for threat in data.twin.threats_by_property.get(args.id_inmueble, ()):
        if args.amenaza and args.amenaza != threat:
            continue
        row = data.twin.baseline[args.id_inmueble, threat]
        evaluations.append(dict(
            **select(row, "tipo_amenaza", "puntaje", "nivel", "estado_evaluacion", "componentes",
                     "motivo_evaluacion", "version_modelo", "version_configuracion"),
            calidad=select(row["calidad"], "estado_estructural_datos", "estado_social",
                           "estado_inspeccion", "estado_geoespacial", "prioridad_inspeccion"),
            factores=[select(factor, "codigo", "componente", "estado", "valor_normalizado", "peso")
                      for factor in row["factores"]],
        ))
    return dict(id_inmueble=args.id_inmueble, evaluaciones=evaluations)


def plans(source: Sources, args: ZoneArgs, _public: bool):
    result = territory.plans(source.snapshot, args.filters(), args.pagina, 2)
    return paged(result, [
        dict(**select(row, "id_plan", "id_zona", "tipo_amenaza", "estado", "inmuebles_cubiertos",
                      "personas_cubiertas"),
             intervenciones_total=len(row["intervenciones"]),
             intervenciones=[
                 select(measure, "id_intervencion", "tipo", "descripcion", "costo_estimado_cop")
                 for measure in row["intervenciones"][:LIMIT]
             ])
        for row in result["items"]
    ])


def simulate(source: Sources, args: SimulationArgs, _public: bool):
    request = LegacySimulation(**args.model_dump(), version_configuracion=source.snapshot.twin.effect_version)
    if not twin.simulation_slots.acquire(blocking=False):
        raise ToolError("Hay simulaciones en curso. Vuelve a intentarlo.")
    try:
        result = twin.simulate(source.snapshot, request)
    finally:
        twin.simulation_slots.release()
    return dict(**args.model_dump(), version_configuracion=request.version_configuracion, **select(
        result, "supuestos", "inmuebles_bajan_nivel", "personas_bajan_nivel",
        "inmuebles_criticos_antes", "inmuebles_criticos_despues",
    ))


def optimize(source: Sources, args: OptimizationArgs, _public: bool):
    request = OptimizeRequest(**args.model_dump(), version_configuracion=OPTIMIZER_VERSION)
    if not optimization.optimizer_slot.acquire(blocking=False):
        raise ToolError("Hay una optimización en curso. Vuelve a intentarlo.")
    try:
        result = optimization.optimize(source.snapshot, request, details=False)
    finally:
        optimization.optimizer_slot.release()
    return dict(**args.model_dump(), version_configuracion=OPTIMIZER_VERSION, **select(
        result, "estado", "costo_total_cop", "valor_objetivo", "supuestos",
    ), intervenciones_total=len(result["ids_intervencion"]), ids_intervencion=result["ids_intervencion"][:LIMIT])


def history(source: Sources, args: DateArgs, _public: bool):
    if source.replay is None:
        raise ToolError("El histórico sintético no está disponible en este snapshot.")
    result = replay.history(source.snapshot, source.replay, args.filters(), args.desde, args.hasta, args.pagina, LIMIT)
    return paged(result, [select(item, "id_evento", "id_zona", "tipo_evento", "tipo_amenaza", "fecha",
                                 "lluvia_mm_24h", "viviendas_afectadas", "personas_afectadas")
                          for item in result["items"]])


def alerts(source: Sources, args: AlertArgs, _public: bool):
    if source.replay is None:
        raise ToolError("El replay de lluvia no está disponible en este snapshot.")
    result = replay.monitoring(source.snapshot, source.replay, None, args.id_zona, args.desde, args.hasta, 1, 1, True)
    episodes = result["replay"]["episodios"]
    start = (args.pagina - 1) * LIMIT
    items = []
    for episode in episodes[start:start + LIMIT]:
        evaluation = episode["evaluacion"]
        items.append(dict(
            **select(episode, "id_alerta", "inicio", "fin", "estado", "transicion"),
            medicion_en=evaluation["referencia"], lluvia_mm=evaluation["lluvia_mm"],
            calidad=evaluation["calidad"], umbral=select(evaluation["umbral"], "valor", "unidad", "version"),
            explicacion=evaluation["explicacion"],
        ))
    return dict(items=items, total=len(episodes), pagina=args.pagina, limite=LIMIT, id_zona=args.id_zona,
                inicio_replay=result["replay"]["inicio"], fin_replay=result["replay"]["fin"], zona_horaria=None)


def ml_results(source: Sources, _args: Input, _public: bool):
    result = ml_lab.load(source.settings)
    digest = result["procedencia"]["dataset_manifest_sha256"]
    if not digest or source.snapshot.provider.snapshot != f"DATA-002-v1:{digest}":
        raise ToolError("El informe ML-001 no corresponde al snapshot activo.")
    return dict(**select(result, "version", "objetivo", "operational_enabled", "limitaciones"),
                modelos={name: {split: select(result["modelos"][name][split], "n", "mae", "rmse")
                                for split in ("validation", "test")}
                         for name in ("dummy", "poisson", "forest", "mlp") if name in result["modelos"]})


@dataclass(frozen=True)
class Tool:
    module: str
    description: str
    arguments: type[Input]
    run: Callable
    permission: str
    nature: Nature = "resultado_sintetico"
    public: bool = False

    def allows(self, principal: Principal, name: str) -> bool:
        return self.permission in principal.permissions and (principal.role == "funcionario"
                                                             or (principal.role == "ciudadano" and self.public))


REGISTRY = {
    "consultar_indicadores": Tool("Riesgo", "Filas de riesgo por zona y amenaza. Para funcionarios, el resumen del "
                                  "alcance filtrado distingue evaluaciones de inmuebles únicos y prioridad de inspección.",
                                  ZoneArgs,
                                  indicators, "territory:read", public=True),
    "consultar_zonas": Tool("Mapa de riesgos", "Zonas y niveles de amenaza. Una zona específica incluye una muestra de las evaluaciones de mayor puntaje.", ZoneArgs,
                            zones, "territory:read", public=True),
    "consultar_riesgo_inmueble": Tool("Riesgo", "Evaluación y factores normalizados de un inmueble por ID.",
                                     RiskArgs, property_risk, "risk:read"),
    "consultar_plan_prevencion": Tool("BAQ Planner", "Planes propuestos y primeras cinco candidatas por plan.",
                                      ZoneArgs, plans, "plans:read"),
    "consultar_simulacion": Tool("BAQ Twin", "Ensaya medidas concretas de un plan. Usa identificadores consultados "
                                "y una selección explícita del usuario.", SimulationArgs, simulate, "simulation:execute",
                                "simulacion_hipotetica"),
    "consultar_optimizacion": Tool("BAQ Optimizer", "Ensaya una cartera con un plan consultado y el presupuesto "
                                  "y objetivo indicados por el usuario.", OptimizationArgs, optimize, "optimization:execute",
                                  "simulacion_hipotetica"),
    "consultar_alertas": Tool("BAQ Monitor", "Consulta episodios de lluvia sintética por zona y fechas de septiembre "
                              "de 2026.", AlertArgs, alerts, "monitoring:read", "replay_sintetico"),
    "consultar_eventos_historicos": Tool("BAQ TimeLens", "Consulta eventos e impactos de la muestra histórica.",
                                        DateArgs, history, "history:read"),
    "consultar_resultados_ml": Tool("BAQ Intelligence Lab", "Consulta métricas de validación, prueba y limitaciones "
                                    "del experimento ML-001.", Input, ml_results, "ml_lab:read", "experimento_ml"),
}
OFFICIAL_PERMISSIONS = frozenset(tool.permission for tool in REGISTRY.values())
CITIZEN_PERMISSIONS = frozenset(tool.permission for tool in REGISTRY.values() if tool.public)


def definitions(principal: Principal) -> list[dict]:
    return [
        dict(type="function", function=dict(name=name, description=tool.description,
                                           parameters=tool.arguments.model_json_schema()))
        for name, tool in REGISTRY.items() if tool.allows(principal, name)
    ]


def execute(name: str, payload: str, principal: Principal, sources: Sources) -> dict:
    tool = REGISTRY.get(name)
    if tool is None or not tool.allows(principal, name):
        raise ToolError("Herramienta no autorizada.")
    try:
        args = tool.arguments.model_validate_json(payload)
    except (ValidationError, RecursionError):
        raise ToolError("Argumentos inválidos para la herramienta.") from None
    try:
        return tool.run(sources, args, principal.role == "ciudadano")
    except (ml_lab.Unavailable, optimization.SolverUnavailable):
        raise ToolError("El motor no entregó resultados para esta consulta.") from None
    except (ValueError, LookupError):
        raise ToolError("El motor rechazó el ámbito, la selección o la configuración.") from None
