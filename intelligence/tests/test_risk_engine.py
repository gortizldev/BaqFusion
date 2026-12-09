"""Pruebas unitarias y de lote del baseline RISK-001."""

import json
import unittest
from copy import deepcopy
from dataclasses import replace
from datetime import date, datetime, timezone
from pathlib import Path
from tempfile import TemporaryDirectory

from intelligence.risk_engine.batch import build, digest, publish_snapshot
from intelligence.risk_engine.components import ramp
from intelligence.risk_engine.configuration import load_configurations
from intelligence.risk_engine.engine import RiskEvaluator
from intelligence.risk_engine.feature_provider import Data002Provider
from intelligence.risk_engine.models import Context, Features
from intelligence.risk_engine.ranking import rank
from intelligence.risk_engine.registry import default_registry


ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / "data/processed"
CONFIG = ROOT / "intelligence/risk_engine/config/v1.json"
ATTEMPT = datetime(2026, 12, 9, 17, tzinfo=timezone.utc)
CONTEXT = Context("fixture-sintetico", date(2026, 12, 9), ATTEMPT)


def synthetic(threat="inundacion"):
    row = dict(
        id_inmueble="SINT-I1", tipo_amenaza=threat, id_zona="SINT-Z1", nivel_amenaza="media",
        estado_estructural="Regular", material_predominante="Madera", uso="Residencial",
        tiene_alcantarillado=False, tiene_muro_contencion=True, distancia_cauce_m=75,
        pendiente_terreno_pct=25, distancia_vegetacion_m=75, area_construida_m2=60,
    )
    row["estados_campos"] = dict.fromkeys(row, "disponible")
    people = dict(estado_población="disponible", num_personas=4, num_hogares=1,
                  menores_5=2, adultos_mayores=2, personas_discapacidad=1)
    quality = dict(
        construcción_reciente=False, reciente_pendiente_inspección=False, estado_inspección="vigente",
        estado_geoespacial="sin_coincidencia", estado_coordenadas="normal",
        estado_estructural_datos="completa", estado_temporal="sin_inconsistencia_detectada",
        estado_social="disponible", motivos=["cruce_sin_coincidencia"],
    )
    return Features(row, people, {}, quality)


class FixtureProvider:
    def obtener(self, id_inmueble, amenaza, snapshot):
        return synthetic(amenaza)


class RiskTests(unittest.TestCase):
    def setUp(self):
        self.configs = load_configurations()
        self.engine = RiskEvaluator(FixtureProvider(), default_registry(), self.configs)

    def evaluation(self, feature):
        return self.engine.evaluate_features(feature, feature.property["tipo_amenaza"], CONTEXT)

    def test_strategies_and_explanations(self):
        for threat, code, expected in (
            ("inundacion", "distancia_cauce_m", .75),
            ("deslizamiento", "pendiente_terreno_pct", .5),
            ("incendio_forestal", "distancia_vegetacion_m", .7),
        ):
            with self.subTest(threat=threat):
                result = self.engine.evaluar("SINT-I1", threat, CONTEXT)
                modifier = next(f for f in result.factors if f.code == code)
                self.assertAlmostEqual(modifier.normalized, expected)
                self.assertAlmostEqual(result.dto["componentes"]["amenaza"], .48 + .2 * expected)
                self.assertEqual(result.dto["componentes"]["vulnerabilidad_social"], .5)
                self.assertIn(threat, result.explanation)
                self.assertIn(result.dto["nivel"], result.explanation)
                self.assertIn("Contribución matemática", modifier.dto(CONTEXT)["descripcion"])

    def test_normalization(self):
        self.assertEqual(ramp(0, 10), 0)
        self.assertEqual(ramp(10, 10, inverse=True), 0)
        self.assertEqual(ramp(11, 10), 1)
        self.assertIsNone(ramp(-1, 10))
        self.assertIsNone(ramp(float("nan"), 10))
        self.assertIsNone(ramp(True, 10))

    def test_invalid_configuration(self):
        config = self.configs["inundacion"]
        for change in (dict(vulnerability=(.4, .4)), dict(vulnerability=(1.1, -.1)),
                       dict(thresholds=(25, 25, 75)), dict(scales={"distancia_cauce_m": 0}),
                       dict(version="fixture"), dict(weights={"amenaza": {"nivel_amenaza": .2}})):
            with self.subTest(change=change), self.assertRaises(ValueError):
                replace(config, **change)
        for required in ({"estado_estructural"}, config.required | {"campo_inexistente"}):
            configs = dict(self.configs, inundacion=replace(config, required=required))
            with self.assertRaises(ValueError):
                RiskEvaluator(FixtureProvider(), default_registry(), configs)

    def test_cutoffs_before_rounding(self):
        config = self.configs["inundacion"]
        for score, level in [(0, "bajo"), (24.999, "bajo"), (25, "moderado"), (49.999, "moderado"),
                             (50, "alto"), (74.999, "alto"), (75, "critico"), (100, "critico")]:
            self.assertEqual(config.classify(score), level)

    def test_required_optional_and_pending(self):
        base = synthetic()
        for value, state in ((None, "desconocido"), ("Otro", "inválido")):
            with self.subTest(value=value):
                evaluation = self.evaluation(base.hypothetical(physical={"material_predominante": value}))
                self.assertIsNone(evaluation.dto["puntaje"])
                self.assertIn(f"material_predominante ({state})", evaluation.issues)
        missing = base.hypothetical(physical={"distancia_cauce_m": None})
        self.assertEqual(self.evaluation(missing).dto["componentes"]["amenaza"], .6)
        configs = dict(self.configs, inundacion=replace(self.configs["inundacion"], optional_policy="exigir"))
        strict = RiskEvaluator(FixtureProvider(), default_registry(), configs)
        self.assertIsNone(strict.evaluate_features(missing, "inundacion", CONTEXT).dto["puntaje"])
        pending = self.engine.pendiente("SINT-I1", "inundacion", CONTEXT)
        self.assertIsNone(pending["fecha_evaluacion"])
        self.assertIsNone(rank([pending])[0]["posicion"])

    def test_commercial_and_exposure(self):
        base = synthetic()
        empty = dict.fromkeys(base.population, 0)
        commercial = base.hypothetical(physical={"uso": "Comercial"},
                                       population=dict(empty, estado_población="no_aplica"))
        result = self.evaluation(commercial)
        self.assertEqual(result.vulnerability_weights, (1, 0))
        self.assertEqual(result.dto["componentes"]["exposicion"], .5)
        self.assertGreater(result.dto["puntaje"], 0)
        missing = commercial.hypothetical(physical={"area_construida_m2": None})
        self.assertIsNone(self.evaluation(missing).dto["componentes"]["exposicion"])
        unknown = base.hypothetical(population={"estado_población": "desconocido", "num_personas": None})
        self.assertIsNone(self.evaluation(unknown).dto["componentes"]["exposicion"])
        zero = base.hypothetical(population=dict(empty, estado_población="disponible"))
        self.assertEqual(self.evaluation(zero).dto["puntaje"], 0)

    def test_spatial_and_inspection(self):
        base = synthetic()
        baseline = self.evaluation(base)
        self.assertEqual(baseline.dto["calidad"]["prioridad_inspeccion"], "alta")
        self.assertGreater(baseline.dto["componentes"]["amenaza"], 0)
        nested = self.evaluation(replace(base, spatial_levels=("media", "alta")))
        self.assertGreater(nested.dto["puntaje"], baseline.dto["puntaje"])
        urgent = replace(base, quality=dict(base.quality, reciente_pendiente_inspección=True))
        self.assertEqual(self.evaluation(urgent).dto["puntaje"], baseline.dto["puntaje"])
        failed = self.evaluation(urgent.hypothetical(physical={"estado_estructural": None}))
        self.assertEqual(failed.dto["calidad"]["prioridad_inspeccion"], "urgente")
        self.assertIsNone(failed.dto["prioridad_intervencion"])
        with self.assertRaises(ValueError):
            self.engine.evaluate_features(base, "deslizamiento", CONTEXT)

    def test_ranking(self):
        rows = [dict(id_inmueble=identifier, tipo_amenaza=threat, puntaje=score)
                for identifier, threat, score in
                (("Z", "a", 50), ("A", "b", 50), ("A", "a", 50), ("A", "c", None), ("A", "d", 0))]
        ordered = rank(rows)
        self.assertEqual(ordered, rank(reversed(rows)))
        self.assertEqual([r["evaluacion"]["tipo_amenaza"] for r in ordered], ["a", "b", "a", "d", "c"])
        self.assertEqual([r["posicion"] for r in ordered], [1, 2, 3, 4, None])

    def test_critical_frontier_and_transition_for_each_strategy(self):
        conditions = {
            "inundacion": dict(distancia_cauce_m=0),
            "deslizamiento": dict(pendiente_terreno_pct=50, tiene_muro_contencion=False),
            "incendio_forestal": dict(distancia_vegetacion_m=0, material_predominante="Madera"),
        }
        for threat, condition in conditions.items():
            with self.subTest(threat=threat):
                base = replace(synthetic(threat), spatial_levels=("alta",))
                changes = dict(estado_estructural="Malo", material_predominante="Materiales recuperados")
                changes.update(condition)
                extreme = base.hypothetical(physical=changes, population={
                    "num_personas": 8, "menores_5": 8, "adultos_mayores": 0, "personas_discapacidad": 0,
                })
                observed = deepcopy(extreme)
                critical = self.evaluation(extreme)
                self.assertGreaterEqual(critical.dto["puntaje"], 75)
                self.assertEqual(critical.dto["nivel"], "critico")
                near = extreme.hypothetical(population={"num_personas": 6, "menores_5": 6})
                self.assertEqual(self.evaluation(near).dto["nivel"], "alto")
                unexposed = extreme.hypothetical(population={"num_personas": 0, "menores_5": 0})
                self.assertEqual(self.evaluation(unexposed).dto["componentes"]["exposicion"], 0)
                self.assertEqual(self.evaluation(unexposed).dto["nivel"], "bajo")
                self.assertEqual(extreme, observed)

    def test_deterministic_hypothetical(self):
        base = synthetic()
        original = deepcopy(base)
        result = self.evaluation(base)
        changed = base.hypothetical(physical={"tiene_alcantarillado": True})
        self.assertLess(self.evaluation(changed).dto["puntaje"], result.dto["puntaje"])
        self.assertEqual(base, original)
        self.assertEqual(self.evaluation(base), result)


@unittest.skipUnless((PROCESSED / "manifiesto.json").exists(), "Falta el lote DATA-002")
class FullBatchTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.files, cls.reports = build(PROCESSED, CONFIG, ATTEMPT)
        cls.provider = Data002Provider(PROCESSED)

    def test_full_batch_reproducibility_and_privacy(self):
        self.assertEqual((self.files, self.reports), build(PROCESSED, CONFIG, ATTEMPT))
        manifest = json.loads(self.files["manifiesto.json"])
        self.assertEqual(manifest["inmuebles"], 910)
        self.assertEqual(manifest["pares"], 929)
        for name, expected in manifest["archivos_sha256"].items():
            self.assertEqual(digest(self.files[name]), expected)
        with TemporaryDirectory() as tmp:
            destination = Path(tmp)
            self.assertEqual(publish_snapshot(destination, self.files),
                             publish_snapshot(destination, self.files))
        for name, body in self.reports.items():
            self.assertEqual(digest(body), manifest["informes_sha256"][name])
            for prohibited in ("id_inmueble", "coordenadas", "latitud", "longitud", "codigo_predial"):
                self.assertNotIn(prohibited, body)
            for identifier in self.provider.properties:
                self.assertNotIn(identifier, body)

    def test_discrepancies_preserved_and_population_unique(self):
        self.assertEqual(sum(r["cruce"]["estado_cruce"] in {"sin_coincidencia", "solo_otras_zonas"}
                             for r in self.provider.territory.values()), 153)
        self.assertEqual(sum(r["cruce"]["múltiples_zonas"] for r in self.provider.territory.values()), 13)
        indicators = json.loads(self.files["indicadores.json"])
        self.assertEqual(indicators["consolidado"]["inmuebles"], 910)
        self.assertEqual(sum(z["inmuebles"] for z in indicators["zonas_declaradas"].values()), 910)
        from intelligence.risk_engine.reporting import indicators as summarize_indicators
        from types import SimpleNamespace

        identifier = next(key for key, people in self.provider.people.items() if people["num_personas"])
        row = SimpleNamespace(dto={"id_inmueble": identifier, "nivel": "critico"})
        result = summarize_indicators([row, row], self.provider)["consolidado"]
        self.assertEqual(result["inmuebles_criticos"], 1)
        self.assertEqual(result["poblacion_critica"]["num_personas"],
                         self.provider.people[identifier]["num_personas"])

    def test_review_metrics_reconcile_with_evaluations(self):
        report = json.loads(self.reports["RISK-001.json"])
        groups = report["diagnostico"]["distribucion"]["Todas"]
        self.assertEqual(groups["Todos"]["puntaje"]["n"], 891)
        self.assertEqual(sum(group["puntaje"]["n"] for use, group in groups.items()
                             if use != "Todos"), 891)
        for comparison in report["sensibilidad"].values():
            matrix = comparison["matriz_transicion_nivel"]
            self.assertEqual(sum(sum(row.values()) for row in matrix.values()), 891)
            self.assertEqual(sum(matrix[level][level] for level in matrix),
                             891 - comparison["cambios_de_nivel"])
            self.assertAlmostEqual(sum(
                group["cambio_absoluto_medio_puntaje"] * group["pares_comparables"]
                for group in comparison["por_amenaza"].values()
            ) / 891, comparison["cambio_absoluto_medio_puntaje"])
        thresholds = report["sensibilidad"]["umbrales_20_45_70"]
        self.assertEqual(thresholds["spearman"], 1)
        self.assertEqual(thresholds["cambio_absoluto_medio_puntaje"], 0)

    def test_contracts_for_all_outputs(self):
        from jsonschema import Draft202012Validator, FormatChecker

        schema = json.loads((ROOT / "contracts/schemas/v1/catalogo.schema.json").read_text())

        def validate(name, instances):
            validator = Draft202012Validator(
                dict(schema, **{"$ref": f"#/$defs/{name}"}), format_checker=FormatChecker()
            )
            for instance in instances:
                validator.validate(instance)

        rows = json.loads(self.files["ranking.json"])
        validate("EntradaRanking", rows)
        validate("EvaluacionRiesgo", [RiskEvaluator(
            FixtureProvider(), default_registry(), load_configurations()
        ).pendiente("SINT-I1", "inundacion", CONTEXT)])
        for offset in range(0, len(rows), 100):
            validate("Ranking", [{
                "items": rows[offset:offset + 100],
                "paginacion": {"pagina": offset // 100 + 1, "limite": 100, "total": len(rows)},
                "meta": {"version_contrato": "1.0.0", "datos_sinteticos": True,
                         "fecha_corte": CONTEXT.cutoff.isoformat(), "fuentes": [CONTEXT.source("DATA-002")]},
            }])
