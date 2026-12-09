"""Regresiones del simulador y del lote reproducible SIM-001."""

import json
import unittest
from copy import deepcopy
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory

from intelligence.digital_twin.batch import build
from intelligence.digital_twin.effects import Effect
from intelligence.digital_twin.indicators import compare, relative
from intelligence.digital_twin.models import ScenarioContext
from intelligence.digital_twin.simulator import DigitalTwin
from intelligence.prevention_planner.batch import build as build_plan
from intelligence.prevention_planner.costing import estimate
from intelligence.risk_engine.batch import build as build_risk, publish_snapshot
from intelligence.risk_engine.configuration import load_configurations
from intelligence.risk_engine.engine import RiskEvaluator
from intelligence.risk_engine.registry import default_registry
from intelligence.tests.test_risk_engine import ATTEMPT, CONTEXT, synthetic

ID = "SINT-I1"
ZONE = "SINT-Z1"
PLAN = "SINT-P1"
FLOOD = "inundacion"
LANDSLIDE = "deslizamiento"


class Provider:
    snapshot = CONTEXT.snapshot
    cutoff = CONTEXT.cutoff

    def __init__(self):
        flood = synthetic()
        flood.property.update(nivel_amenaza="alta", estado_estructural="Malo", distancia_cauce_m=0,
                              material_predominante="Materiales recuperados", area_construida_m2=120)
        flood.population.update(num_personas=8, menores_5=8)
        self.features = {FLOOD: flood, LANDSLIDE: replace(flood, spatial_levels=("alta",))}
        self.properties = {ID: flood.property}
        self.people = {ID: flood.population}

    def obtener(self, identifier, threat, snapshot):
        return self.features[threat]


def candidate(key, code, threat=FLOOD, **values):
    row = dict(
        id_intervencion=key, id_medida=code, tipo_amenaza=threat, id_zona=ZONE, objetivo=ZONE,
        alcance="compartida", estado="requiere_revision_tecnica", inmuebles_objetivo=[ID],
        revision_profesional=True, restricciones=[], compatible_con=[], incompatible_con=[],
        informacion_para_ejecucion=[], dependencias=[], clave_costo=code,
        costo=estimate(None, None, "compartida"),
    )
    row.update(values)
    return row


class TwinTests(unittest.TestCase):
    def setUp(self):
        self.provider = Provider()
        self.engine = RiskEvaluator(self.provider, default_registry(), load_configurations())
        self.context = ScenarioContext("fixture", "Ensayo", "Fixture sintético", CONTEXT.snapshot,
                                       ATTEMPT, aceptar_revision_condicionada=True)
        self.control = candidate("control", "control")
        self.secondary = candidate("control-sec", "control", LANDSLIDE)
        self.communication = candidate("comunicar", "comunicar")
        self.relocation = candidate("reubicar", "reubicacion", incompatible_con=["reforzar"],
                                    dependencias=["visita_verificada"])
        self.reinforce = candidate("reforzar", "reforzar")
        self.overlap = candidate("otra", "otra")

    def twin(self):
        rows = [self.control, self.secondary, self.communication, self.relocation, self.reinforce, self.overlap]
        candidates = {row["id_intervencion"]: row for row in rows}
        rules = dict(control=Effect("amenaza", "relativo", "fraccion", -.4, "Ensayo"),
                     otra=Effect("amenaza", "absoluto", "puntos_normalizados", -.1, "Ensayo"),
                     reforzar=Effect("vulnerabilidad_fisica", "absoluto", "puntos_normalizados", -.1, "Ensayo"))
        verified = dict(
            candidates=candidates,
            membership={key: {"id_plan": PLAN} for key in candidates},
            plans={PLAN: {}},
            catalog={row["id_medida"]: dict(componente=rules[row["id_medida"]].componente
                                           if row["id_medida"] in rules else None) for row in rows},
        )
        baseline = {(ID, threat): self.engine.evaluar(ID, threat, CONTEXT).dto
                    for threat in self.provider.features}
        return DigitalTwin(self.engine, baseline, verified, "fixture", {"intermedio": rules})

    def test_effects_units_and_bounds(self):
        self.assertAlmostEqual(Effect("amenaza", "relativo", "fraccion", -.2, "Ensayo").apply(.5), .4)
        self.assertEqual(Effect("vulnerabilidad_social", "absoluto", "puntos_normalizados", -.5, "Ensayo").apply(.2), 0)
        self.assertEqual(Effect("exposicion", "relativo", "fraccion", 1, "Ensayo").apply(.8), 1)
        for amount, unit in ((float("nan"), "fraccion"), (2, "fraccion"), (.2, "COP"), (True, "fraccion")):
            with self.assertRaises(ValueError):
                Effect("amenaza", "relativo", unit, amount, "Ensayo")
        self.assertIsNone(relative(0, 0))

    def test_baseline_immutability_and_duplicate(self):
        twin = self.twin()
        original = deepcopy((twin.baseline, self.provider.features))
        control = twin.simular((), (), self.context)
        self.assertEqual(control.indicators["indice"]["reduccion_absoluta"], 0)
        self.assertTrue(all(row["puntaje_antes"] == row["puntaje_despues"] for row in control.comparisons))
        once = twin.simular(PLAN, ("control",), self.context)
        duplicate = twin.simular(PLAN, ("control", "control"), self.context)
        self.assertEqual(once, duplicate)
        self.assertEqual(original, (twin.baseline, self.provider.features))
        self.assertEqual(once.indicators["por_amenaza"][FLOOD]["matriz_pares"]["critico"]["alto"], 1)
        self.assertEqual(once.indicators["por_amenaza"][LANDSLIDE]["indice"]["reduccion_absoluta"], 0)

    def test_shared_scope_cost_and_coverage_deduplicated(self):
        twin = self.twin()
        result = twin.simular(PLAN, ("control-sec", "control"), self.context)
        self.assertEqual(result, twin.simular(PLAN, ("control", "control-sec"), self.context))
        self.assertEqual(result.indicators["cobertura_potencial"]["personas"], 8)
        self.assertEqual(result.indicators["costos"]["lineas_pendientes"], 1)
        self.assertIsNone(result.indicators["costos"]["costo_total_cop"])
        self.assertTrue(all(row["reduccion_absoluta"] > 0 for row in result.comparisons))

    def test_compatibility_review_dependencies_and_budget(self):
        twin = self.twin()
        for ids, context in (
            (("control", "otra"), self.context),
            (("reubicar", "reforzar"), replace(self.context, dependencias_hipoteticas=frozenset({"visita_verificada"}))),
            (("control",), replace(self.context, aceptar_revision_condicionada=False)),
            (("reubicar",), self.context),
            (("control",), replace(self.context, presupuesto_cop=100)),
        ):
            with self.subTest(ids=ids, context=context), self.assertRaises(ValueError):
                twin.simular(PLAN, ids, context)
        self.control["estado"] = "pendiente_informacion"
        with self.assertRaises(ValueError):
            twin.simular(PLAN, ("control",), self.context)

    def test_communication_and_missing_data(self):
        self.provider.features[FLOOD].property["estados_campos"]["estado_estructural"] = "desconocido"
        twin = self.twin()
        result = twin.simular(PLAN, ("control", "comunicar"), self.context)
        self.assertTrue(all(row["componentes_modificados"] == {} for row in result.comparisons))
        flood = next(row for row in result.comparisons if row["tipo_amenaza"] == FLOOD)
        self.assertIsNone(flood["puntaje_despues"])
        self.assertEqual(flood["estado_despues"], "no_evaluable")

    def test_relocation_conserves_people_and_affects_origin_only(self):
        twin = self.twin()
        context = replace(self.context, dependencias_hipoteticas=frozenset({"visita_verificada"}))
        with self.assertRaises(ValueError):
            twin.simular(PLAN, ("reubicar",), context)
        result = twin.simular(PLAN, ("reubicar", "reubicar"),
                              replace(context, reubicacion_realizada_hipoteticamente=True))
        self.assertEqual(result.indicators["poblacion"], dict(antes=8, trasladada=8, restante_en_origen=0,
                                                             trasladada_con_destino_desconocido=8))
        self.assertIsNone(result.movements[0]["riesgo_destino"])
        self.assertEqual(result.indicators["personas_bajan"], 0)
        self.assertTrue(all(row["puntaje_despues"] == 0 for row in result.comparisons))
        self.assertTrue(all(row["componentes_modificados"].keys() == {"exposicion"} for row in result.comparisons))

    def test_increase_and_zero_critical_denominator(self):
        result = compare([dict(id_inmueble=ID, nivel_antes="moderado", nivel_despues="alto",
                               puntaje_antes=40, puntaje_despues=55)], self.provider.people, {})
        self.assertEqual(result["inmuebles_suben"], 1)
        self.assertIsNone(result["reduccion_criticas"]["relativa_pct"])


class TwinBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = Path("data/processed")
        costs = Path("data/raw/costos_referencia.csv")
        if not ((cls.data / "manifiesto.json").is_file() and costs.is_file()):
            raise unittest.SkipTest("Se requieren el sample y el lote preparado DATA-002.")
        temp = TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        work = Path(temp.name)
        risk, _ = build_risk(cls.data, Path("intelligence/risk_engine/config/v1.json"), ATTEMPT)
        cls.risk = publish_snapshot(work / "risk", risk)
        plan, _ = build_plan(cls.data, cls.risk, costs)
        cls.plan = publish_snapshot(work / "plan", plan)
        cls.files, cls.reports = build(cls.data, cls.risk, cls.plan)

    def test_reproducibility_and_baseline(self):
        self.assertEqual((self.files, self.reports), build(self.data, self.risk, self.plan))
        data = json.loads(self.reports["SIM-001.json"])["escenarios"]
        self.assertEqual(set(data), {"baseline", "inundacion", "deslizamiento", "incendio", "multiamenaza", "reubicacion"})
        baseline = data["baseline"]["indicadores"]["antes"]["pares"]
        self.assertEqual(baseline, dict(bajo=663, moderado=200, alto=28, critico=0, no_evaluable=38))
        for entry in data.values():
            value = entry["indicadores"]
            self.assertEqual(value["antes"]["pares"], baseline)
            self.assertEqual(value["despues"]["pares"]["critico"], 0)
            self.assertEqual(value["despues"]["pares"]["no_evaluable"], 38)
            self.assertIsNone(value["reduccion_criticas"]["relativa_pct"])

    def test_manifest_tampering(self):
        with TemporaryDirectory() as temp:
            path = Path(temp)
            for artifact in self.plan.iterdir():
                path.joinpath(artifact.name).write_bytes(artifact.read_bytes())
            path.joinpath("decisiones.json").write_text("[]")
            with self.assertRaisesRegex(ValueError, "Huella PLAN-001 inválida"):
                build(self.data, self.risk, path)

    def test_arch001_and_privacy(self):
        try:
            from jsonschema import Draft202012Validator
        except ImportError:
            self.skipTest("Instalar las dependencias de validación de ARCH-001.")
        schema = json.loads(Path("contracts/schemas/v1/catalogo.schema.json").read_text())
        validator = Draft202012Validator(dict(schema, **{"$ref": "#/$defs/Simulacion"}))
        count = 0
        for name, body in self.files.items():
            if not name.endswith("-mapa.json"):
                continue
            bundle = json.loads(body)
            if bundle["arch001"] is not None:
                validator.validate(bundle["arch001"])
                count += 1
            else:
                self.assertTrue(name.startswith(("baseline-", "multiamenaza-")))
            for field in ("codigo_predial", "hogares", "num_personas", "latitud", "longitud", "identificacion"):
                self.assertNotIn(field, body)
        self.assertEqual(count, 12)
        self.assertNotIn("id_inmueble", self.reports["SIM-001.json"])
