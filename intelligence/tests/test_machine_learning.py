import copy
from dataclasses import asdict
from datetime import date, datetime, timezone
from hashlib import sha256
import json
from importlib.util import find_spec
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch

if any(find_spec(name) is None for name in ("sklearn", "matplotlib", "joblib")):
    raise unittest.SkipTest("Instalar requirements-ml001.txt para ejecutar las pruebas de ML-001.")

import numpy as np
from threadpoolctl import threadpool_limits

from intelligence.machine_learning.dataset import TARGET, audit, load_dataset, validate_events
from intelligence.machine_learning.evaluation import metrics
from intelligence.machine_learning.inference import (
    Evento, ExperimentalImpactPredictor, FeaturesDisponibles, ImpactPredictor,
)
from intelligence.machine_learning.models import FEATURES, feature_frame, pipeline
from intelligence.machine_learning.registry import load_pipeline, save_pipeline, versions, write_json
from intelligence.machine_learning.training import choose, validate_candidate
from intelligence.machine_learning.validation import temporal_split

DATA = Path(__file__).resolve().parents[2] / "data" / "processed"


class MachineLearningTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.events, cls.provenance = load_dataset(DATA)
        cls.x = feature_frame(cls.events)
        cls.y = np.array([row[TARGET] for row in cls.events])
        cls.split = temporal_split([r["fecha"] for r in cls.events], 0.6, 0.8, 3)

    def test_dataset_provenance_and_audit(self):
        self.assertEqual(len(self.events), 139)
        self.assertEqual(audit(self.events)["duplicados_exactos_sin_id"], 0)
        self.assertEqual(sum(audit(self.events)["por_amenaza"].values()), 139)
        expected = sha256((DATA / "eventos_ml.json").read_bytes()).hexdigest()
        self.assertEqual(self.provenance["archivos_sha256"]["eventos_ml.json"], expected)

    def test_dataset_rejects_invalid_keys_and_labels(self):
        names = ("eventos_ml", "eventos_historicos", "zonas")
        projected, historical, catalog = [json.loads((DATA / f"{n}.json").read_bytes()) for n in names]
        cutoff = date(2026, 12, 9)
        with self.assertRaises(ValueError):
            validate_events(projected + projected[:1], historical, catalog, cutoff)
        for patch_fields in (
            {"id_zona": "invalid"}, {"fecha": "2027-01-01"}, {"predictoras_calendario": {"mes": 13}},
            {"etiquetas": dict(projected[0]["etiquetas"], viviendas_afectadas=-1)},
            {"etiquetas": dict(projected[0]["etiquetas"], viviendas_afectadas=True)},
        ):
            invalid = copy.deepcopy(projected)
            invalid[0].update(patch_fields)
            with self.subTest(patch_fields=patch_fields), self.assertRaises(ValueError):
                validate_events(invalid, historical, catalog, cutoff)

    def test_temporal_split_keeps_days_together_and_test_held_out(self):
        parts = (self.split.train, self.split.validation, self.split.test)
        self.assertEqual(sorted(sum(parts, [])), list(range(139)))
        days = lambda indices: {self.events[i]["fecha"] for i in indices}
        for left, right in zip(parts, parts[1:]):
            self.assertLess(max(days(left)), min(days(right)))
        for train, val in self.split.folds:
            self.assertLess(max(days(train)), min(days(val)))
            self.assertFalse(days(train + val) & days(self.split.test))

    def test_feature_allowlist_and_train_only_encoding(self):
        row = dict(self.events[0], id_zona="NEW", personas_afectadas=999, lluvia_mm_24h=999)
        self.assertEqual(tuple(self.x.columns), FEATURES)
        self.assertEqual(list(feature_frame([row]).columns), list(FEATURES))
        model = pipeline("dummy", {"strategy": "median"}, 42)
        train = self.split.train
        model.fit(self.x.iloc[train], self.y[train])
        encoder = model.named_steps["features"].named_transformers_["categorical"]["one_hot"]
        self.assertNotIn("NEW", encoder.categories_[1])
        for zone in ("NEW", None):
            scenario = feature_frame([dict(row, id_zona=zone)])
            encoded = model.named_steps["features"].transform(scenario)
            start = len(encoder.categories_[0])
            self.assertFalse(encoded[0, start:start + len(encoder.categories_[1])].any())
            self.assertTrue(np.isfinite(model.predict(scenario)).all())

    def test_reproducible_candidate(self):
        params = dict(n_estimators=8, max_depth=3, min_samples_leaf=3, max_features=0.7)
        with threadpool_limits(limits=1):
            a = validate_candidate("forest", params, 42, self.x, self.y, self.split.folds)
            b = validate_candidate("forest", params, 42, self.x, self.y, self.split.folds)
        self.assertEqual(a["validation"], b["validation"])
        self.assertEqual([f["validation"] for f in a["folds"]], [f["validation"] for f in b["folds"]])

    def test_metrics_and_clipping(self):
        result = metrics(np.array([1, 3]), np.array([-2, 5]))
        self.assertEqual(result["mae"], 1.5)
        self.assertAlmostEqual(result["rmse"], np.sqrt(2.5))
        self.assertEqual(result["r2"], -1.5)
        self.assertEqual(result["mean_error"], 0.5)
        self.assertEqual(result["negative_predictions"], 1)
        self.assertEqual(result["mae_before_clipping"], 2.5)
        self.assertIsNone(metrics(np.array([1]), np.array([2]))["r2"])

    def test_selection_requires_gain_and_consistency(self):
        def result(pooled, values):
            return {"validation": {"mae": pooled, "rmse": pooled},
                    "folds": [{"validation": {"mae": v}, "convergence_warnings": []} for v in values]}
        baseline = result(10, [10, 10, 10])
        self.assertIsNone(choose({"dummy": baseline, "forest": result(9, [2, 11, 11])}, 0.05))
        self.assertEqual(choose({"dummy": baseline, "forest": result(9, [8, 8, 11])}, 0.05), "forest")

    def test_registry_inference_and_privacy(self):
        train = self.split.train
        model = pipeline("dummy", {"strategy": "median"}, 42).fit(self.x.iloc[train], self.y[train])
        with TemporaryDirectory() as directory:
            root = Path(directory)
            entry = save_pipeline(root, "dummy", model)
            manifest = {
                "schema": 1, "features": list(FEATURES), "dependencies": versions(),
                "version": "1.0.0", "synthetic": True, "operational_enabled": False,
                "models": {"dummy": entry}, "zone_threats": {"ZI-01": "inundacion"},
            }
            manifest_file = root / "manifiesto.json"
            write_json(manifest_file, manifest)
            digest = sha256(manifest_file.read_bytes()).hexdigest()
            loaded, _ = load_pipeline(root, "dummy", digest)
            np.testing.assert_array_equal(model.predict(self.x), loaded.predict(self.x))
            predictor = ExperimentalImpactPredictor(root, "dummy", digest)
            self.assertIsInstance(predictor, ImpactPredictor)
            instant = datetime(2026, 12, 1, tzinfo=timezone.utc)
            estimate = predictor.estimar(Evento(date(2026, 12, 2), "inundacion", "NEW"),
                                         FeaturesDisponibles(), instant)
            self.assertEqual(estimate.estimacion, np.median(self.y[train]))
            self.assertTrue(any("id_zona" in w for w in estimate.advertencias))
            self.assertEqual(set(asdict(estimate)), {"estimacion", "modelo", "version", "unidad",
                                                    "supuestos", "advertencias", "limitaciones"})
            for event, features, when in (
                (Evento(instant.date(), "deslizamiento", "ZI-01"), FeaturesDisponibles(), instant),
                (Evento(instant.date(), "unknown", None), FeaturesDisponibles(), instant),
                (Evento(instant.date(), "inundacion", "../foo"), FeaturesDisponibles(), instant),
                (Evento(instant.date(), "inundacion", None), {"personas_afectadas": 18}, instant),
                (Evento(instant.date(), "inundacion", None), FeaturesDisponibles(), instant.replace(tzinfo=None)),
            ):
                with self.subTest(event=event), self.assertRaises(ValueError):
                    predictor.estimar(event, features, when)
            with patch("intelligence.machine_learning.registry.joblib.load") as deserialize:
                with self.assertRaises(ValueError):
                    load_pipeline(root, "dummy", "0" * 64)
                (root / entry["file"]).write_bytes(b"tampered")
                with self.assertRaises(ValueError):
                    load_pipeline(root, "dummy", digest)
                deserialize.assert_not_called()
