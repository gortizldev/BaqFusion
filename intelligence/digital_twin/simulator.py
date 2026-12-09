"""Orquestación de efectos normalizados y reevaluación por RISK-001."""

from collections import defaultdict
from dataclasses import asdict

from intelligence.prevention_planner.costing import summarize
from intelligence.prevention_planner.coverage import population
from intelligence.risk_engine.engine import RiskEvaluator, VERSION as RISK_VERSION
from intelligence.risk_engine.models import Context

from . import VERSION
from .compatibility import select
from .effects import Effect
from .indicators import compare, relative
from .models import Scenario, ScenarioContext

RELOCATION = Effect("exposicion", "relativo", "fraccion", -1,
                    "Traslado completo supuesto y retiro de toda exposición de origen. "
                    "El destino y su riesgo se desconocen.")


class DigitalTwin:
    def __init__(self, evaluator: RiskEvaluator, baseline: dict, verified_plan: dict,
                 effect_version: str, profiles: dict[str, dict[str, Effect]]):
        self.evaluator = evaluator
        self.provider = evaluator.provider
        self.baseline = baseline
        self.verified_plan = verified_plan
        self.effect_version = effect_version
        self.profiles = profiles
        self.threats_by_property = defaultdict(list)
        for identifier, threat in sorted(baseline):
            self.threats_by_property[identifier].append(threat)
        for rules in profiles.values():
            for code, effect in rules.items():
                measure = verified_plan["catalog"].get(code)
                if (measure is None or code == "reubicacion"
                        or measure["componente"] != effect.componente):
                    raise ValueError(f"Efecto fuera del componente autorizado por PLAN-001: {code}.")

    def effect_for(self, code: str, profile: str) -> Effect | None:
        return RELOCATION if code == "reubicacion" else self.profiles[profile].get(code)

    def target_threats(self, code: str, identifier: str, threat: str) -> tuple[str, ...]:
        return tuple(self.threats_by_property[identifier]) if code == "reubicacion" else (threat,)

    def simular(self, plan: str | tuple[str, ...], medidas: tuple[str, ...],
                contexto: ScenarioContext) -> Scenario:
        if (contexto.snapshot != self.provider.snapshot or contexto.perfil not in self.profiles
                or not all(s.strip() for s in (contexto.identificador, contexto.nombre, contexto.descripcion))):
            raise ValueError("Identidad, snapshot o perfil de escenario inválido.")
        context = Context(contexto.snapshot, self.provider.cutoff, contexto.fecha_evaluacion)
        plans, selected = select(plan, medidas, contexto, self.verified_plan)
        costs = summarize(selected)
        budget = contexto.presupuesto_cop
        if budget is not None and (type(budget) is not int or budget < 0
                                   or costs["subtotal_conocido_cop"] > budget or costs["lineas_pendientes"]):
            raise ValueError("El escenario no acredita el cumplimiento del presupuesto.")

        actions = defaultdict(dict)
        targeted = defaultdict(set)
        covered = set()
        movements = {}
        for row in selected:
            code, key, threat = (row[field] for field in ("id_medida", "id_intervencion", "tipo_amenaza"))
            effect = self.effect_for(code, contexto.perfil)
            for identifier in row["inmuebles_objetivo"]:
                covered.add(identifier)
                if code == "reubicacion":
                    if not contexto.reubicacion_realizada_hipoteticamente:
                        raise ValueError("La reubicación requiere un supuesto explícito de traslado y retiro de exposición.")
                    count = population([identifier], self.provider.people)["personas"]
                    if count is None or count <= 0:
                        raise ValueError("Población de origen insuficiente para representar el traslado.")
                    if identifier not in movements:
                        movements[identifier] = dict(id_inmueble_origen=identifier,
                                                     personas_iniciales=count, personas_trasladadas=count,
                                                     personas_restantes=0, destino=None,
                                                     estado_destino="desconocido", riesgo_destino=None,
                                                     intervenciones=[])
                    movements[identifier]["intervenciones"].append(key)
                for affected_threat in self.target_threats(code, identifier, threat):
                    pair = identifier, affected_threat
                    targeted[pair].add(key)
                    if effect is None:
                        continue
                    physical_key = row["clave_costo"]
                    previous = actions[pair].get(effect.componente)
                    if previous is not None and previous[0] != physical_key:
                        raise ValueError("Efectos solapados sobre un componente sin hipótesis conjunta.")
                    if previous is None:
                        actions[pair][effect.componente] = (physical_key, key, effect)

        rows = []
        for pair, before in sorted(self.baseline.items()):
            effects = actions.get(pair, {})
            after = before
            if effects and before["estado_evaluacion"] == "evaluable":
                def transform(values):
                    for component, (_, _, effect) in sorted(effects.items()):
                        values[component] = effect.apply(values[component])
                    return values

                features = self.provider.obtener(*pair, context.snapshot).hypothetical()
                after = self.evaluator.evaluate_features(features, pair[1], context, hypothetical=transform).dto
            initial, final = before["puntaje"], after["puntaje"]
            reduction = initial - final if initial is not None and final is not None else None
            changed = {key: dict(antes=value, despues=after["componentes"][key])
                       for key, value in before["componentes"].items()
                       if value != after["componentes"][key]}
            rows.append(dict(
                id_inmueble=pair[0], tipo_amenaza=pair[1], id_zona=self.provider.properties[pair[0]]["id_zona"],
                puntaje_antes=initial, puntaje_despues=final, nivel_antes=before["nivel"], nivel_despues=after["nivel"],
                reduccion_absoluta=reduction, reduccion_relativa_pct=relative(reduction, initial)
                if reduction is not None else None,
                estado_antes=before["estado_evaluacion"], estado_despues=after["estado_evaluacion"],
                motivo_evaluacion=after["motivo_evaluacion"], componentes_modificados=changed,
                intervenciones=sorted(targeted.get(pair, ())),
                supuestos_aplicados=[dict(id_intervencion=key, **asdict(effect))
                                     for component, (_, key, effect) in sorted(effects.items())
                                     if component in changed],
            ))

        remaining = {identifier: row["personas_restantes"] for identifier, row in movements.items()}
        indicators = compare(rows, self.provider.people, remaining)
        indicators["por_amenaza"] = {
            threat: compare([r for r in rows if r["tipo_amenaza"] == threat], self.provider.people, remaining)
            for threat in sorted(self.evaluator.configurations)
        }
        indicators["cobertura_potencial"] = population(covered, self.provider.people)
        indicators["cobertura_con_cambio_componentes"] = population(
            (row["id_inmueble"] for row in rows if row["componentes_modificados"]), self.provider.people,
        )
        indicators["costos"] = costs
        total = population(self.provider.properties, self.provider.people)
        moved = sum(row["personas_trasladadas"] for row in movements.values())
        indicators["poblacion"] = dict(antes=total["personas"], trasladada=moved,
                                     restante_en_origen=None if total["personas"] is None else total["personas"] - moved,
                                     trasladada_con_destino_desconocido=moved)
        conditioned = any(row["revision_profesional"] or row["estado"] == "requiere_revision_tecnica"
                          or row["dependencias"] or row["informacion_para_ejecucion"] for row in selected)
        restrictions = {restriction for row in selected for restriction in row["restricciones"]}
        metadata = dict(
            id_escenario=contexto.identificador, nombre=contexto.nombre, descripcion=contexto.descripcion,
            snapshot=context.snapshot, fecha_evaluacion=context.attempted_at.isoformat(), datos_sinteticos=True,
            version_simulador=VERSION, version_motor=RISK_VERSION, version_efectos=self.effect_version,
            versiones_risk={key: config.version for key, config in self.evaluator.configurations.items()},
            perfil=contexto.perfil, planes=list(plans), estado_validacion="hipotesis_condicionada"
            if conditioned else "hipotesis_no_validada",
            restricciones=sorted(restrictions | set(contexto.restricciones)),
            dependencias_hipoteticas=sorted(contexto.dependencias_hipoteticas),
            presupuesto_cop=budget, costos=costs, zonas=sorted({row["id_zona"] for row in selected}),
            intervenciones=[{field: row[field] for field in (
                "id_intervencion", "id_medida", "alcance", "objetivo", "tipo_amenaza", "id_zona", "clave_costo",
                "estado", "costo", "dependencias", "compatible_con", "incompatible_con", "restricciones",
                "revision_profesional", "informacion_para_ejecucion", "inmuebles_objetivo",
            )} for row in selected],
            supuestos={row["id_medida"]: asdict(effect)
                       for row in selected if (effect := self.effect_for(row["id_medida"], contexto.perfil)) is not None},
        )
        return Scenario(metadata, rows, indicators, list(movements.values()))
