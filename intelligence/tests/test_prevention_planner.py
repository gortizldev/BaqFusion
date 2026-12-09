"""Reglas, integridad, privacidad y reproducibilidad de PLAN-001."""

import json
import unittest
from datetime import datetime
from pathlib import Path
from tempfile import TemporaryDirectory

from intelligence.data_processing.prepare import encoded
from intelligence.prevention_planner.batch import CONFIG, build
from intelligence.prevention_planner.catalog import load_catalog, load_priorities, references
from intelligence.prevention_planner.costing import estimate, summarize
from intelligence.prevention_planner.coverage import coverage
from intelligence.prevention_planner.eligibility import decide
from intelligence.prevention_planner.projection import plans_v1
from intelligence.risk_engine.batch import build as build_risk, publish_snapshot


class PlannerRulesTests(unittest.TestCase):
    def setUp(self):
        self.body = (CONFIG / "interventions_v1.json").read_text()
        self.costs = references(
            "intervencion,unidad,costo_referencia_cop\nVisita técnica de evaluación,visita,350000\n"
            "Reubicación de vivienda (VIP/VIS),vivienda,135000000\n"
            "Mejoramiento estructural de vivienda,vivienda,28000000\n"
            "Muro de contención en ladera,metro lineal,3200000\n"
            "Drenaje y manejo de aguas en ladera,metro lineal,650000\n"
            "Obra de control de inundaciones (canalización de cauce),metro lineal,18000000\n"
            "Limpieza y mantenimiento de cauce,metro lineal/año,120000\n"
            "Franja cortafuego y limpieza de vegetación,hectárea,4500000\n"
        )
        self.catalog = load_catalog(self.body, self.costs)

    def test_invalid_catalog_and_priority(self):
        invalid = json.loads(self.body)
        invalid["intervenciones"][0]["incompatible_con"] = ["inexistente"]
        with self.assertRaises(ValueError):
            load_catalog(json.dumps(invalid), self.costs)
        invalid = json.loads(self.body)
        invalid["intervenciones"][0]["amenazas"] = ["otra"]
        with self.assertRaises(ValueError):
            load_catalog(json.dumps(invalid), self.costs)
        body = (CONFIG / "prioritization_v1.json").read_text().replace('"urgente"', '"alta"')
        with self.assertRaises(ValueError):
            load_priorities(body)

    def test_threat_and_observed_absence(self):
        measure = self.catalog["muro"]
        evidence = dict(nivel_amenaza="alta", pendiente_terreno_pct=18)
        self.assertEqual(decide(measure, "inundacion", evidence, spatial_review=False).estado, "no_aplicable")
        pending = decide(measure, "deslizamiento", evidence, spatial_review=False)
        self.assertEqual(pending.faltantes, ("tiene_muro_contencion",))
        self.assertEqual(pending.estado, "pendiente_informacion")
        for value, expected in ((False, "requiere_revision_tecnica"), (True, "no_aplicable")):
            evidence["tiene_muro_contencion"] = value
            self.assertEqual(decide(measure, "deslizamiento", evidence, spatial_review=False).estado, expected)

    def test_units_pending_quantity_and_cost_deduplication(self):
        reference = self.catalog["vigilancia_cauce"].referencia
        pending = estimate(reference, None, "zonal")
        self.assertEqual(pending["unidad"], "metro lineal/año")
        self.assertIsNone(pending["costo_estimado_cop"])
        visit = estimate(self.costs["Visita técnica de evaluación"], 1, "individual")
        totals = summarize([dict(clave_costo="a", costo=visit)] * 2 + [dict(clave_costo="b", costo=pending)])
        self.assertEqual(totals["subtotal_conocido_cop"], 350000)
        self.assertEqual(totals["estado"], "parcialmente_conocido")
        self.assertIsNone(totals["costo_total_cop"])
        with self.assertRaises(ValueError):
            estimate(reference, -1, "zonal")

    def test_coverage_deduplicates_and_retains_unknown(self):
        people = {"A": {"num_personas": 4, "estado_población": "disponible"},
                  "B": {"num_personas": None, "estado_población": "desconocido"}}
        targets = [dict(id_inmueble="A", estado="aplicable"),
                   dict(id_inmueble="A", estado="requiere_revision_tecnica"),
                   dict(id_inmueble="B", estado="requiere_revision_tecnica")]
        result = coverage(targets, people)
        self.assertEqual((result["inmuebles"], result["personas_conocidas"]), (2, 4))
        self.assertEqual(result["inmuebles_con_poblacion_desconocida"], 1)
        self.assertIsNone(result["personas"])


class PlannerBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = Path("data/processed")
        cls.costs = Path("data/raw/costos_referencia.csv")
        if not (cls.data / "manifiesto.json").is_file() or not cls.costs.is_file():
            raise unittest.SkipTest("Preparar DATA-002 con el sample y su CSV de costos.")
        temp = TemporaryDirectory()
        cls.addClassCleanup(temp.cleanup)
        risk_files, _ = build_risk(cls.data, Path("intelligence/risk_engine/config/v1.json"),
                                   datetime.fromisoformat("2026-12-09T17:00:00Z"))
        cls.risk = publish_snapshot(Path(temp.name), risk_files)
        cls.files, cls.reports = build(cls.data, cls.risk, cls.costs)
        cls.bundle = {k.removesuffix(".json"): json.loads(v) for k, v in cls.files.items()}

    def test_full_sample_reconciliation(self):
        data = self.bundle["indicadores"]
        self.assertEqual((data["zonas_con_plan"], data["pares"], data["pares_secundarios"]), (14, 929, 19))
        self.assertEqual((data["cobertura"]["inmuebles"], data["cobertura"]["personas"]), (910, 4560))
        self.assertEqual(data["discrepancias"], 153)
        self.assertEqual(len(data["por_amenaza"]), 3)
        self.assertGreater(sum(d["cobertura"]["personas"] for d in data["por_amenaza"].values()), 4560)
        self.assertEqual(data["reduccion_porcentual_criticos"], dict(estado="no_aplicable", valor=None))
        self.assertEqual(data["riesgo"], dict(bajo=663, moderado=200, alto=28, critico=0, no_evaluable=38))

    def test_urgent_and_no_score_are_kept_in_separate_queue(self):
        queue = self.bundle["cola_inspecciones"]
        self.assertEqual(len({r["id_inmueble"] for r in queue}), 910)
        self.assertEqual([r["prioridad"] for r in queue[:39]], ["urgente"] * 39)
        self.assertTrue(all(r["requerida"] for r in queue[:39]))
        self.assertEqual(sum(len(r["evaluaciones_no_realizables"]) for r in queue if r["requerida"]), 38)
        self.assertEqual(sum(r["prioridad"] == "urgente" for r in queue), 39)

    def test_shared_measures_and_deterministic_ranking(self):
        queue = self.bundle["ranking_preventivo"]
        self.assertEqual(len({r["id_intervencion"] for r in queue}), len(queue))
        self.assertEqual([r["orden"] for r in queue], list(range(1, len(queue) + 1)))
        positions = [r["posicion_riesgo"] or 930 for r in queue]
        self.assertEqual(positions, sorted(positions))
        shared = [r for r in queue if r["alcance"] == "compartida"]
        self.assertTrue(any(len(r["inmuebles_objetivo"]) > 1 for r in shared))
        self.assertTrue(all(r["costo"]["cantidad"] is None and r["revision_profesional"] for r in shared))
        self.assertTrue(any(r["incompatible_con"] for r in queue))

    def test_arch001_projection_and_operational_filter(self):
        try:
            from jsonschema import Draft202012Validator
        except ImportError:
            self.skipTest("Instalar las dependencias de contracts/requirements-test.txt.")
        schema = json.loads(Path("contracts/schemas/v1/catalogo.schema.json").read_bytes())
        validator = Draft202012Validator({"$defs": schema["$defs"], "$ref": "#/$defs/Planes"})
        dto = self.bundle["planes_arch001"]
        validator.validate(dto)
        catalog = {row["id"]: row for row in self.bundle["catalogo"]}
        people = {row["id_inmueble"]: row for row in json.loads((self.data / "hogares_agregados.json").read_bytes())}
        filtered = plans_v1(self.bundle["planes"], people, catalog, dto["meta"], threats=("incendio_forestal",), limit=1)
        validator.validate(filtered)
        self.assertTrue(all(r["tipo_amenaza"] == "incendio_forestal" for p in filtered["items"]
                            for r in p["intervenciones"]))
        self.assertTrue(any(r["incompatible_con"] for p in dto["items"] for r in p["intervenciones"]))

    def test_report_privacy(self):
        for body in self.reports.values():
            for token in ("INM-", "HOG-", "id_inmueble", "telefono", "codigo_predial", "coordenadas"):
                self.assertNotIn(token, body)
        self.assertNotIn('"id_hogar"', encoded(self.bundle))

    def test_reproducibility(self):
        self.assertEqual(build(self.data, self.risk, self.costs), (self.files, self.reports))

    def test_tampered_risk_snapshot_rejected(self):
        with TemporaryDirectory() as directory:
            path = Path(directory)
            for source in self.risk.iterdir():
                (path / source.name).write_bytes(source.read_bytes())
            (path / "ranking.json").write_text("[]")
            with self.assertRaisesRegex(ValueError, "Huella RISK-001"):
                build(self.data, path, self.costs)


if __name__ == "__main__":
    unittest.main()
