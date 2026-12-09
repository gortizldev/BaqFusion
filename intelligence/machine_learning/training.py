"""Run the local experiment with frozen selection before final evaluation."""

from argparse import ArgumentParser
from datetime import datetime, timezone
from hashlib import sha256
import json
from pathlib import Path
import platform
from tempfile import TemporaryDirectory
from time import perf_counter
import warnings

import numpy as np
from sklearn.exceptions import ConvergenceWarning
from threadpoolctl import threadpool_limits

from .dataset import TARGET, audit, load_dataset
from .evaluation import metrics, timed_predict
from .explainability import explain
from .models import FEATURES, feature_frame, pipeline
from .registry import save_pipeline, versions, write_json
from .reporting import generate_report
from .validation import describe, temporal_split

CONFIG = Path(__file__).with_name("config") / "v1.json"


def fit(family, params, seed, x, y, indices):
    if family == "poisson" and not y[indices].any():
        raise ValueError("Poisson requiere al menos un conteo positivo en el bloque de ajuste.")
    model = pipeline(family, params, seed)
    start = perf_counter()
    with warnings.catch_warnings(record=True) as captured:
        warnings.simplefilter("always", ConvergenceWarning)
        model.fit(x.iloc[indices], y[indices])
    return model, {
        "fit_s": perf_counter() - start,
        "convergence_warnings": [str(w.message) for w in captured if issubclass(w.category, ConvergenceWarning)],
    }


def validate_candidate(family, params, seed, x, y, folds):
    fold_results = []
    outputs = []
    for train, validation in folds:
        model, timing = fit(family, params, seed, x, y, train)
        raw, latency = timed_predict(model, x.iloc[validation])
        outputs.extend(raw)
        fold_results.append({
            "train": metrics(y[train], model.predict(x.iloc[train])),
            "validation": metrics(y[validation], raw),
            "validation_batch_s": latency,
            **timing,
        })
    indices = [row for _, validation in folds for row in validation]
    return {
        "params": params, "seed": seed, "folds": fold_results,
        "validation": metrics(y[indices], np.asarray(outputs)),
    }


def choose(winners: dict, minimum_gain: float) -> str | None:
    baseline = winners["dummy"]
    eligible = []
    for name, candidate in winners.items():
        if name == "dummy":
            continue
        mae = candidate["validation"]["mae"]
        folds = candidate["folds"]
        wins = sum(c["validation"]["mae"] < b["validation"]["mae"]
                   for c, b in zip(folds, baseline["folds"]))
        if (mae < baseline["validation"]["mae"]
                and mae <= baseline["validation"]["mae"] * (1 - minimum_gain)
                and wins > len(folds) / 2 and not any(f["convergence_warnings"] for f in folds)):
            eligible.append(name)
    # Reduce ties using RMSE and explicit interpretability/complexity order.
    order = ("poisson", "forest", "mlp")
    return min(eligible, key=lambda n: (winners[n]["validation"]["mae"],
                                      winners[n]["validation"]["rmse"], order.index(n)), default=None)


def threat_metrics(events, test, actual, raw, minimum):
    result = {}
    for threat in sorted({e["amenaza"] for e in events}):
        mask = np.asarray([events[i]["amenaza"] == threat for i in test])
        n = int(mask.sum())
        result[threat] = metrics(actual[mask], raw[mask]) if n >= minimum else {"n": n}
    return result


def unseen_zones(family, candidate, x, y, development, test, minimum):
    observed, predicted, supported = [], [], 0
    for zone in sorted(set(x.iloc[test]["id_zona"])):
        holdout = [i for i in test if x.iloc[i]["id_zona"] == zone]
        if len(holdout) < 2:
            continue
        remaining = [i for i in development if x.iloc[i]["id_zona"] != zone]
        if not remaining:
            continue
        model, _ = fit(family, candidate["params"], candidate["seed"], x, y, remaining)
        observed.extend(y[holdout])
        predicted.extend(model.predict(x.iloc[holdout]))
        supported += 1
    result = {"n": len(observed), "zones": supported, "min_test_per_zone": 2}
    if len(observed) >= minimum and supported >= 2:
        result.update(metrics(np.asarray(observed), np.asarray(predicted)))
    return result


def learning_points(family, candidate, x, y, events, split):
    """Vary the number of earlier training days against a fixed late validation fold."""
    train, validation = split.folds[-1]
    days = sorted({events[i]["fecha"] for i in train})
    points = []
    for fraction in (0.4, 0.6, 0.8, 1.0):
        end = days[max(1, int(len(days) * fraction)) - 1]
        earlier = [i for i in train if events[i]["fecha"] <= end]
        model, _ = fit(family, candidate["params"], candidate["seed"], x, y, earlier)
        points.append({
            "n": len(earlier), "hasta": end,
            "train_mae": metrics(y[earlier], model.predict(x.iloc[earlier]))["mae"],
            "validation_mae": metrics(y[validation], model.predict(x.iloc[validation]))["mae"],
        })
    return points


def experiment(events, config, provenance, model_root):
    started = perf_counter()
    wall_time = datetime.now(timezone.utc).isoformat()
    x = feature_frame(events)
    y = np.asarray([e[TARGET] for e in events])
    split = temporal_split([e["fecha"] for e in events], config["train_fraction"],
                           config["development_fraction"], config["validation_folds"])
    seed = config["seed"]
    candidates = {
        family: [validate_candidate(family, params, seed, x, y, split.folds) for params in grid]
        for family, grid in config["candidates"].items()
    }
    winners = {
        family: min(results, key=lambda result: (result["validation"]["mae"], result["validation"]["rmse"]))
        for family, results in candidates.items()
    }
    choice = choose(winners, config["minimum_mae_gain_fraction"])
    mlp_sensitivity = [
        validate_candidate("mlp", winners["mlp"]["params"], other_seed, x, y, split.folds)
        for other_seed in config["mlp_sensitivity_seeds"]
    ]
    # Selection ends here. Test predictions below are diagnostic only.
    test = split.test
    development = sorted(split.train + split.validation)
    predictions = {}
    results = {}
    manifest = {
        "schema": 1, "version": config["version"], "features": list(FEATURES), "seed": seed,
        "trained_at": wall_time, "dependencies": versions(), "synthetic": True,
        "operational_enabled": False, "candidate_selected_on_validation": choice,
        "dataset": provenance, "config": config,
        "zone_threats": dict(sorted({e["id_zona"]: e["amenaza"] for e in events}.items())),
        "models": {},
    }
    for family, candidate in winners.items():
        model, timing = fit(family, candidate["params"], seed, x, y, development)
        raw, latency = timed_predict(model, x.iloc[test])
        sample = x.iloc[test[:1]]
        single_latencies = [timed_predict(model, sample)[1] for _ in range(30)]
        predictions[family] = np.maximum(raw, 0)
        result = {
            "params": candidate["params"],
            "train": metrics(y[development], model.predict(x.iloc[development])),
            "validation": candidate["validation"], "test": metrics(y[test], raw),
            "test_batch_s": latency, "single_median_s": float(np.median(single_latencies)),
            "test_by_threat": threat_metrics(events, test, y[test], raw, config["minimum_group_size"]),
            "unseen_zones": unseen_zones(family, candidate, x, y, development, test, config["minimum_group_size"]),
            "learning_curve": learning_points(family, candidate, x, y, events, split),
            **timing,
        }
        if family != "dummy":
            result["explanation"] = explain(family, model, x.iloc[test], y[test], seed, config["permutation_repeats"])
        results[family] = result
        manifest["models"][family] = {**save_pipeline(model_root, family, model), **{
            key: result[key] for key in ("params", "train", "validation", "test")
        }}
    write_json(model_root / "manifiesto.json", manifest)
    manifest_digest = sha256((model_root / "manifiesto.json").read_bytes()).hexdigest()
    report = {
        "audit": audit(events), "dataset": provenance,
        "availability": {
            "amenaza": "Supuesto del escenario, asociado a la zona del catálogo sintético.",
            "mes": "Calendario de la fecha supuesta del evento.",
            "id_zona": "Zona elegida para el escenario. Identidad histórica asumida en el lote sintético.",
            "fecha": "Cortes por día y derivación de mes. Excluida como variable directa.",
            "id_evento": "Validación de clave. Excluida del ajuste.",
            "lluvia_mm_24h": "Excluida. Sin confirmación del cierre de ventana en el instante de inferencia.",
            "tipo_evento": "Excluida. El reporte puede codificar el daño contemporáneo.",
            "barrio_latitud_longitud": "Excluidas. Ubicación del reporte sin evidencia previa y mayor granularidad.",
            "atendido_por": "Excluida. Respuesta posterior.",
            "otros_impactos": "Excluidos. Medidos junto con el objetivo.",
            "snapshot_2026_y_risk001": "Excluidos. Sin exposición contemporánea ni etiquetas de impacto independientes.",
        },
        "splits": {
            "train": describe(events, split.train), "validation": describe(events, split.validation),
            "test": describe(events, test), "refit": describe(events, development),
            "folds": [{"train": describe(events, a), "validation": describe(events, b)} for a, b in split.folds],
        },
        "config": config, "candidates": candidates, "mlp_sensitivity": mlp_sensitivity,
        "selected_on_validation": choice, "operational_enabled": False,
        "models": results, "run_s": perf_counter() - started, "dependencies": manifest["dependencies"],
        "trained_at": wall_time, "manifest_sha256": manifest_digest,
    }
    return report, y[test], predictions


def main() -> None:
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, default=Path("data/processed"))
    parser.add_argument("--models", type=Path, default=Path("ml/models"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    parser.add_argument("--plots", type=Path, default=Path("ml/evaluation/ML-001"))
    parser.add_argument("--allow-alternate-python", action="store_true",
                        help="Permite un ensayo local con otro Python, registrado en los artefactos.")
    args = parser.parse_args()
    if platform.python_version() != "3.12.16" and not args.allow_alternate_python:
        parser.error("El entorno de referencia requiere Python 3.12.16.")
    config = json.loads(CONFIG.read_text(encoding="utf-8"))
    events, provenance = load_dataset(args.data)
    args.models.mkdir(parents=True, exist_ok=True)
    args.reports.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=args.models) as directory, threadpool_limits(limits=1):
        staging = Path(directory)
        report, actual, predictions = experiment(events, config, provenance, staging)
        # An isolated run directory prevents concurrent runs from mixing pipelines.
        run = args.models / report["manifest_sha256"]
        staging.rename(run)
        report["model_directory"] = str(run)
    generate_report(args.reports, args.plots, report, actual, predictions)
    print(f"ML-001 | candidato: {report['selected_on_validation']} | modelos: {run}")


if __name__ == "__main__":
    main()
