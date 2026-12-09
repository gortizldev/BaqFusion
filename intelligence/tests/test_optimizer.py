"""Casos verificables de formulación y de integración PLAN-001 / SIM-001."""

import json
import unittest
from dataclasses import replace
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

from jsonschema import Draft202012Validator

from intelligence.optimizer.batch import verify_sim
from intelligence.optimizer.portfolio import PortfolioEngine, Request
from intelligence.optimizer.projection import project_portfolio
from intelligence.optimizer.solver import Choice, Problem, greedy, solve
from intelligence.tests import test_digital_twin as fixtures


class SolverTests(unittest.TestCase):
    def test_zero_insufficient_exact_and_no_candidates(self):
        candidate = Choice("a", "a", 5, {"a": 2})
        for budget, selected in ((0, ()), (4, ()), (5, ("a",))):
            problem = Problem((candidate,), budget)
            for result in (solve(problem, 2), greedy(problem)):
                self.assertEqual(result.ids, selected)
                self.assertTrue(problem.feasible(set(result.ids)))
        self.assertEqual(solve(Problem((), 5), 2).status, "sin_candidatas_factibles")

    def test_dependency_conflict_and_capacity(self):
        choices = (Choice("a", "a", 2, {}), Choice("b", "b", 3, {"b": 8}, frozenset({"a"})),
                   Choice("c", "c", 1, {"c": 4}), Choice("d", "d", 1, {"d": 3}))
        problem = Problem(choices, 7, frozenset({("b", "c")}),
                          {"visitas": (frozenset({"a", "d"}), 1)})
        for result in (solve(problem, 2), greedy(problem)):
            self.assertTrue(problem.feasible(set(result.ids)))
        self.assertEqual(solve(problem, 2).ids, ("a", "b"))
        self.assertEqual(solve(problem, 2).score, 8)

    def test_shared_charge_deduplicates_benefit_and_cost(self):
        problem = Problem((Choice("a", "site", 5, {"x": 3}),
                           Choice("b", "site", 5, {"x": 3, "y": 2})), 5)
        for method in (lambda p: solve(p, 2), greedy):
            result = method(problem)
            self.assertEqual((result.cost, result.score), (5, 5))
            self.assertTrue(problem.feasible({"a", "b"}))

    def test_milp_vs_greedy_and_reproducibility(self):
        problem = Problem((Choice("a", "a", 4, {"a": 7}), Choice("b", "b", 5, {"b": 8}),
                           Choice("c", "c", 5, {"c": 8})), 10)
        first, repeated = (solve(problem, 2) for _ in range(2))
        self.assertEqual(first.ids, ("b", "c"))
        self.assertEqual(replace(first, seconds=0), replace(repeated, seconds=0))
        self.assertEqual(greedy(problem).score, 15)

    def test_solver_states_time_and_invalid_incumbent(self):
        problem = Problem((Choice("a", "a", 5, {"a": 1}),), 5)
        for code, x, status in (
            (1, [1, 1, 1], "limite_con_incumbente"),
            (1, None, "limite_sin_incumbente"),
            (2, None, "inviable"),
            (3, None, "no_acotada"),
            (4, None, "error_solver"),
            (0, [.5, .5, .5], "solucion_invalida"),
        ):
            with self.subTest(status=status), patch("intelligence.optimizer.solver.milp",
                                                    return_value=SimpleNamespace(status=code, x=x)) as milp:
                actual = solve(problem, .125)
                self.assertEqual(actual.status, status)
                self.assertEqual(milp.call_args.kwargs["options"]["time_limit"], .125)
        with self.assertRaises(ValueError):
            solve(problem, 0)
        with self.assertRaises(ValueError):
            Problem((Choice("a", "a", None, {}),), 5)


class PortfolioTests(unittest.TestCase):
    def setUp(self):
        fixture = fixtures.TwinTests()
        fixture.setUp()
        twin = fixture.twin()
        self.id, self.zone = fixtures.ID, fixtures.ZONE
        twin.provider.zones = {self.zone: {}}
        twin.provider.territory = {self.id: {"cruce": {"estado_cruce": "sintetico"}}}
        twin.provider.properties[self.id]["tipo_amenaza"] = fixtures.FLOOD
        twin.verified_plan["plans"][fixtures.PLAN]["id_zona"] = self.zone
        self.context = fixture.context
        self.twin = twin
        for key in ("control", "control-sec", "reforzar", "otra"):
            twin.verified_plan["candidates"][key]["costo"] = dict(
                estado="conocido", costo_estimado_cop=5, estado_validacion="referencia",
                costo_unitario_cop=5, cantidad=1, unidad="metro", moneda="COP")
        twin.verified_plan["candidates"]["comunicar"]["costo"].update(costo_unitario_cop=3, unidad="metro")
        inspection = dict(clave_costo="visita", id_zona=self.zone, id_inmueble=self.id, prioridad="urgente",
                          tipo_amenaza=fixtures.FLOOD, revision_profesional=True, requerida=True,
                          costo=dict(estado="conocido", costo_estimado_cop=1),
                          tareas=[dict(tipo_amenaza=fixtures.FLOOD), dict(tipo_amenaza=fixtures.LANDSLIDE)])
        self.inspections = [inspection]
        self.engine = PortfolioEngine(twin, self.context, self.inspections)

    def test_unknown_and_hypothetical_quantities_with_review(self):
        self.assertIn("costo_pendiente", self.engine.exclusions["comunicar"])
        self.assertIn("precondicion_sin_evidencia_ni_supuesto", self.engine.exclusions["reubicar"])
        with self.assertRaises(ValueError):
            PortfolioEngine(self.twin, self.context, [], {"reubicacion": 1})
        hypothetical = PortfolioEngine(self.twin, self.context, [], {"comunicar": 2})
        self.assertEqual(hypothetical.rows["comunicar"]["costo"]["costo_estimado_cop"], 6)
        self.assertEqual(hypothetical.rows["comunicar"]["costo"]["origen_cantidad"], "hipotetica")
        self.assertIsNone(self.twin.verified_plan["candidates"]["comunicar"]["costo"]["cantidad"])
        strict = PortfolioEngine(self.twin, replace(self.context, aceptar_revision_condicionada=False), [])
        self.assertIn("revision_tecnica_pendiente", strict.exclusions["control"])

    def test_joint_effect_overlap_and_baseline(self):
        prepared = self.engine.prepare(Request(10), "intermedio")
        self.assertIn(("control", "otra"), prepared.problem.conflicts)
        result = solve(prepared.problem, 2)
        metrics, scenario = self.engine.evaluate(result, Request(10), prepared, "intermedio")
        self.assertEqual(result.ids, ("control", "control-sec", "reforzar"))
        self.assertEqual(metrics["utilizado_cop"], 10)
        self.assertEqual(metrics["cobertura_seleccionada"]["personas"], 8)
        self.assertGreater(metrics["diferencia_por_interaccion"], 0)
        self.assertEqual(scenario, self.engine.simulate(result.ids, "intermedio", 10))
        self.assertEqual(scenario.indicators["antes"], self.engine.simulate((), "intermedio").indicators["antes"])

    def test_inspection_is_informational_and_filters_include_secondary_tasks(self):
        request = Request(1, "inspecciones", threats=frozenset({fixtures.LANDSLIDE}))
        prepared = self.engine.prepare(request, "intermedio")
        result = solve(prepared.problem, 2)
        metrics, _ = self.engine.evaluate(result, request, prepared, "intermedio")
        self.assertEqual(result.ids, ("visita",))
        self.assertEqual(metrics["inspecciones"], 1)
        self.assertEqual(metrics["reduccion_media_reevaluada"], 0)
        self.assertEqual(metrics["cobertura_seleccionada"]["personas"], 8)

    def test_arch_projection_and_privacy(self):
        request = Request(5, "maximizar_inmuebles_bajan_nivel", zones=frozenset({self.zone}))
        prepared = self.engine.prepare(request, "intermedio")
        result = solve(prepared.problem, 2)
        metrics, scenario = self.engine.evaluate(result, request, prepared, "intermedio")
        cutoff = self.twin.provider.cutoff.isoformat()
        meta = dict(version_contrato="1.0.0", datos_sinteticos=True, fecha_corte=cutoff,
                    fuentes=[dict(conjunto="fixture", version="1", fecha_corte=cutoff)])
        bundle = project_portfolio(self.engine, request, result, scenario, metrics, meta, "intermedio")
        schema = json.loads(Path("contracts/schemas/v1/catalogo.schema.json").read_text())
        Draft202012Validator(dict(schema, **{"$ref": "#/$defs/Optimizacion"})).validate(bundle["arch001"])
        self.assertFalse(bundle["autorizacion_ejecucion"])
        self.assertTrue(any(row["amenaza_secundaria"] for row in bundle["mapa_operativo"]["pares"]))
        encoded = json.dumps(bundle)
        for field in ("codigo_predial", "hogares", "num_personas", "latitud", "longitud", "identificacion"):
            self.assertNotIn(field, encoded)

    def test_sim_snapshot_rejects_modified_hash(self):
        with TemporaryDirectory() as directory:
            path = Path(directory)
            names = ["configuracion_efectos.json", "baseline-intermedio.json",
                     "baseline-optimista.json", "baseline-conservador.json"]
            for name in names:
                (path / name).write_text("{}")
            (path / "manifiesto.json").write_text(json.dumps(dict(
                version_esquema=1, version_simulador="1.0.0", datos_sinteticos=True,
                archivos_sha256=dict.fromkeys(names, "huella-incorrecta"))))
            with self.assertRaisesRegex(ValueError, "Huella SIM-001"):
                verify_sim(path)
