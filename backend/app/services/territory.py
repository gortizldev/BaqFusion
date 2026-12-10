from collections import Counter, defaultdict
from dataclasses import dataclass

from intelligence.prevention_planner.projection import plans_v1
from intelligence.risk_engine.configuration import LEVELS
from intelligence.risk_engine.inspection import quality_dto
from intelligence.risk_engine.ranking import rank

from ..repositories.snapshot import Snapshot

PHYSICAL = (
    "id_inmueble", "tipo_amenaza", "localidad", "barrio", "nivel_amenaza", "uso",
    "material_predominante", "estado_estructural", "num_pisos", "area_construida_m2",
    "anio_construccion_aprox", "fecha_ultima_visita", "tiene_alcantarillado",
    "tiene_muro_contencion", "pendiente_terreno_pct", "distancia_cauce_m", "distancia_vegetacion_m",
)
POPULATION = ("num_hogares", "num_personas", "menores_5", "adultos_mayores", "personas_discapacidad")
ZONE = ("id_zona", "tipo_amenaza", "nombre_zona", "localidad")


@dataclass(frozen=True)
class Filters:
    threats: tuple[str, ...] = ()
    zone: str | None = None
    locality: str | None = None
    neighborhood: str | None = None

    def matches(self, row: dict) -> bool:
        return (self.zone in (None, row["id_zona"])
                and self.locality in (None, row["localidad"])
                and self.neighborhood in (None, row.get("barrio"))
                and (not self.threats or row["tipo_amenaza"] in self.threats))


def metadata(snapshot: Snapshot, public: bool) -> dict:
    meta = snapshot.meta
    if public:
        del meta["fuentes"]
    return meta


def page(items: list, snapshot: Snapshot, number: int, limit: int, *, public=False) -> dict:
    start = (number - 1) * limit
    return dict(items=items[start:start + limit], meta=metadata(snapshot, public),
                paginacion=dict(pagina=number, limite=limit, total=len(items)))


def zones(snapshot: Snapshot, filters: Filters, *, public: bool) -> dict:
    features = []
    for feature in snapshot.features:
        props = feature["properties"]
        zone = snapshot.provider.zones[props["id_zona"]]
        if not filters.matches(dict(props, barrio=filters.neighborhood)) or (
            filters.neighborhood and filters.neighborhood not in zone["barrios"]
        ):
            continue
        if public and props["elemento"] != "zona":
            continue
        allowed = {key: props[key] for key in (*ZONE, "elemento", "nivel_amenaza")}
        if not public:
            allowed.update({key: zone[key] for key in (
                "barrios", "fuente", "umbral_lluvia_mm_h", "estado_umbral_lluvia")})
        geometry = feature["geometry"]
        features.append(dict(type="Feature", geometry={key: geometry[key] for key in ("type", "coordinates")},
                             properties=allowed))
    return dict(type="FeatureCollection", features=features, meta=metadata(snapshot, public))


def ranking(snapshot: Snapshot, filters: Filters, level=None, state=None):
    rows = []
    for item in snapshot.ranking:
        row = item["evaluacion"]
        prop = snapshot.provider.properties[row["id_inmueble"]]
        if (filters.matches(dict(prop, tipo_amenaza=row["tipo_amenaza"]))
                and level in (None, row["nivel"]) and state in (None, row["estado_evaluacion"])):
            rows.append(row)
    return rank(rows)


def property_dto(snapshot: Snapshot, identifier: str) -> dict:
    provider = snapshot.provider
    row = provider.properties[identifier]
    population = provider.people[identifier]
    cross = provider.territory[identifier]["cruce"]
    coord = (row["longitud"], row["latitud"])
    return dict(
        {key: row[key] for key in PHYSICAL}, id_zona_declarada=row["id_zona"],
        ubicacion=dict(type="Point", coordinates=coord) if None not in coord else None,
        poblacion=dict({key: population[key] for key in POPULATION},
                       estado_poblacion=population["estado_población"]),
        cruce=dict(
            estado_cruce=cross["estado_cruce"], multiples_poligonos=cross["múltiples_polígonos"],
            multiples_zonas=cross["múltiples_zonas"], nivel_declarado_coincide=cross["nivel_declarado_coincide"],
            distancia_cauce_calculada_m=cross["distancia_cauce_calculada_m"],
            estado_distancia_cauce_calculada=cross["estado_distancia_cauce_calculada"],
            poligonos_coincidentes=[{key: match[key] for key in ("id_zona", "nivel_amenaza")}
                                     for match in cross["polígonos_coincidentes"]],
        ),
        calidad=quality_dto(provider.quality[identifier]),
    )


def indicators(snapshot: Snapshot, filters: Filters, *, public: bool, ranked: list[dict] | None = None) -> list[dict]:
    provider = snapshot.provider
    groups = defaultdict(list)
    if not public:
        for item in ranked if ranked is not None else ranking(snapshot, filters):
            row = item["evaluacion"]
            zone = provider.properties[row["id_inmueble"]]["id_zona"]
            groups[zone, row["tipo_amenaza"]].append(row)
    else:
        for zone in provider.zones.values():
            if filters.matches(zone):
                groups[zone["id_zona"], zone["tipo_amenaza"]]

    def total(ids, field):
        values = [provider.people[key][field] for key in ids]
        return None if None in values else sum(values)

    result = []
    for (zone, threat), rows in sorted(groups.items()):
        if public:
            result.append(dict(
                {key: provider.zones[zone][key] for key in ZONE},
                estado="suprimido", inmuebles=None, personas=None,
                inmuebles_por_estado=dict.fromkeys((*LEVELS, "pendiente", "no_evaluable")),
            ))
            continue
        ids = {row["id_inmueble"] for row in rows}
        states = Counter(row["nivel"] or row["estado_evaluacion"] for row in rows)
        critical = {row["id_inmueble"] for row in rows if row["nivel"] == "critico"}
        result.append(dict(
            id_zona=zone, tipo_amenaza=threat, inmuebles=len(ids), personas=total(ids, "num_personas"),
            inmuebles_por_estado={key: states[key] for key in (*LEVELS, "pendiente", "no_evaluable")},
            menores_5_en_critico=total(critical, "menores_5"),
            adultos_mayores_en_critico=total(critical, "adultos_mayores"),
            personas_discapacidad_en_critico=total(critical, "personas_discapacidad"),
        ))
    return result


def summary(snapshot: Snapshot, rows: list[dict]) -> dict:
    evaluations = [item["evaluacion"] for item in rows]
    identifiers = {row["id_inmueble"] for row in evaluations}
    population = [snapshot.provider.people[key]["num_personas"] for key in identifiers]
    states = Counter(row["nivel"] or row["estado_evaluacion"] for row in evaluations)
    inspections = Counter(quality_dto(snapshot.provider.quality[key])["prioridad_inspeccion"]
                          for key in identifiers)
    return dict(
        inmuebles_unicos=len(identifiers), personas=None if None in population else sum(population),
        personas_conocidas=sum(value for value in population if value is not None),
        inmuebles_poblacion_desconocida=population.count(None),
        evaluaciones=len(evaluations), evaluaciones_calculadas=sum(states[level] for level in LEVELS),
        evaluaciones_no_evaluables=states["no_evaluable"],
        evaluaciones_por_nivel={level: states[level] for level in LEVELS},
        prioridades_inspeccion={key: inspections[key] for key in ("urgente", "alta", "media", "baja")},
    )


def plans(snapshot: Snapshot, filters: Filters, number: int, limit: int, *, details: bool = False):
    plan_data = snapshot.twin.verified_plan
    entries = [row for row in plan_data["plans"].values()
               if filters.locality in (None, snapshot.provider.zones[row["id_zona"]]["localidad"])]
    result = plans_v1(entries, snapshot.provider.people, plan_data["catalog"], snapshot.meta,
                      zone=filters.zone, threats=filters.threats, page=number, limit=limit)
    if details:
        for plan in result["items"]:
            for measure in plan["intervenciones"]:
                row = plan_data["candidates"][measure["id_intervencion"]]
                measure["detalle_candidata"] = dict(
                    {key: row[key] for key in (
                        "estado", "restricciones", "dependencias", "informacion_para_ejecucion",
                        "revision_profesional", "posicion_riesgo",
                    )},
                    estado_seleccion="candidata", estado_costo=row["costo"]["estado"],
                    costo_unitario_cop=row["costo"]["costo_unitario_cop"],
                )
    return result
