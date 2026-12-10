"""Laboratorio ML-001 de solo lectura sobre el informe experimental existente."""

import json
from pathlib import Path
from typing import Any

from ..core.config import Settings

SUPPORTED_MAJOR = 1
PLOTS: dict[str, tuple[str, str, str]] = {
    "objetivo": (
        "objetivo.png",
        "Distribución del objetivo sintético",
        "Histograma de viviendas afectadas por evento en el lote sintético.",
    ),
    "eventos-por-anio": (
        "eventos-por-anio.png",
        "Eventos sintéticos por año",
        "Barras de eventos por año con las fronteras de validación y prueba.",
    ),
    "observado-estimado": (
        "observado-estimado.png",
        "Observado frente a estimado",
        "Densidad de viviendas observadas frente a estimadas para cada modelo.",
    ),
    "residuos": (
        "residuos.png",
        "Residuos de las estimaciones",
        "Histogramas de estimación menos observación para cada modelo.",
    ),
    "comparacion-errores": (
        "comparacion-errores.png",
        "Comparación de MAE y RMSE",
        "Barras de MAE y RMSE por modelo en ajuste, validación y prueba.",
    ),
    "error-por-amenaza": (
        "error-por-amenaza.png",
        "MAE de prueba por amenaza",
        "MAE de prueba agrupado por amenaza con tamaño muestral suficiente.",
    ),
    "aprendizaje-temporal": (
        "aprendizaje-temporal.png",
        "Curvas de aprendizaje temporal",
        "MAE de ajuste y validación tardía según el prefijo cronológico acumulado.",
    ),
    "importancia-permutacion": (
        "importancia-permutacion.png",
        "Importancia por permutación",
        "Cambio de MAE en prueba al permutar variables para Random Forest y MLP.",
    ),
}

LIMITATIONS = [
    "La muestra y todos sus impactos son sintéticos; no representan desastres reales.",
    "Ningún candidato superó el criterio de selección: reducción relativa de MAE de al menos "
    "5 % frente a la mediana, victoria en la mayoría de bloques y convergencia.",
    "La mediana histórica obtuvo mejor MAE que Random Forest y MLP en validación y prueba.",
    "El uso operativo y la inferencia están deshabilitados; este laboratorio solo presenta resultados.",
    "La sobredispersión marginal y la ausencia de ceros limitan la interpretación del modelo Poisson.",
    "La retención de zonas mide zonas ausentes del ajuste, con posible exposición en la selección.",
    "La importancia por permutación no establece causalidad ni incertidumbre de muestreo.",
    "Poisson usa regularización; el solapamiento entre zona y amenaza condiciona sus coeficientes.",
    "La estimación experimental de viviendas afectadas no es el índice territorial de riesgo ni una "
    "probabilidad de ocurrencia de un desastre.",
    "La compatibilidad con QVAC no está confirmada y no se declara en este módulo.",
]


class Unavailable(Exception):
    """El informe o las gráficas no están disponibles o no son válidos."""


def _metric(source: dict[str, Any]) -> dict[str, Any]:
    return {
        "n": source["n"],
        "mae": source["mae"],
        "rmse": source["rmse"],
        "r2": source.get("r2"),
        "mean_error": source["mean_error"],
        "negative_predictions": source["negative_predictions"],
        "mae_before_clipping": source.get("mae_before_clipping"),
        "rmse_before_clipping": source.get("rmse_before_clipping"),
    }


def _zone_metric(source: dict[str, Any]) -> dict[str, Any]:
    return {**_metric(source), "zones": source["zones"], "min_test_per_zone": source["min_test_per_zone"]}


def _threat_metric(source: dict[str, Any]) -> dict[str, Any]:
    if "mae" not in source:
        return {"n": source["n"]}
    return _metric(source)


def _split(source: dict[str, Any]) -> dict[str, Any]:
    return {
        "n": source["n"],
        "desde": source.get("desde"),
        "hasta": source.get("hasta"),
        "dias": source.get("dias"),
        "por_amenaza": source.get("por_amenaza", {}),
    }


def _candidate(source: dict[str, Any]) -> dict[str, Any]:
    return {
        "params": source.get("params", {}),
        "seed": source.get("seed"),
        "validation": _metric(source["validation"]) if "validation" in source else None,
        "folds": [
            {"metrics": _metric(fold["validation"]), "fit_s": fold.get("fit_s")}
            for fold in source.get("folds", [])
            if "validation" in fold
        ],
    }


def _model(source: dict[str, Any]) -> dict[str, Any]:
    explanation = source.get("explanation") or {}
    poisson = None
    permutation = None
    if "coefficients" in explanation:
        poisson = {
            "intercept_log": explanation.get("intercept_log"),
            "coefficients": {
                name: {"log": value["log"], "multiplicador": value["multiplicador"]}
                for name, value in explanation["coefficients"].items()
            },
        }
    if "permutation_delta_mae" in explanation:
        permutation = {
            name: {"mean": value["mean"], "std": value["std"]}
            for name, value in explanation["permutation_delta_mae"].items()
        }
    return {
        "params": source.get("params", {}),
        "train": _metric(source["train"]),
        "validation": _metric(source["validation"]),
        "test": _metric(source["test"]),
        "test_batch_s": source["test_batch_s"],
        "single_median_s": source["single_median_s"],
        "fit_s": source["fit_s"],
        "test_by_threat": {
            key: _threat_metric(value) for key, value in source.get("test_by_threat", {}).items()
        },
        "unseen_zones": _zone_metric(source["unseen_zones"]),
        "learning_curve": [
            {
                "n": point.get("n"),
                "hasta": point.get("hasta"),
                "train_mae": point.get("train_mae"),
                "validation_mae": point.get("validation_mae"),
            }
            for point in source.get("learning_curve", [])
        ],
        "convergence_warnings": list(source.get("convergence_warnings", [])),
        "poisson": poisson,
        "permutation": permutation,
    }


def _plots(root: Path) -> list[dict[str, Any]]:
    resolved = root.resolve()
    result = []
    for plot_id, (filename, title, alt) in PLOTS.items():
        path = (resolved / filename).resolve()
        available = path.parent == resolved and path.suffix == ".png" and path.is_file()
        result.append({"id": plot_id, "titulo": title, "alt": alt, "disponible": available})
    return result


def _sanitize(report: dict[str, Any], settings: Settings) -> dict[str, Any]:
    config = report.get("config")
    if not isinstance(config, dict) or not isinstance(config.get("version"), str):
        raise ValueError("Configuración experimental incompleta.")
    try:
        major = int(config["version"].split(".", 1)[0])
    except (ValueError, IndexError) as error:
        raise ValueError("Versión experimental inválida.") from error
    if major != SUPPORTED_MAJOR:
        raise ValueError("Versión experimental no soportada.")

    audit = report["audit"]
    dataset = report.get("dataset", {})
    models = report["models"]
    labels = audit["etiquetas"]
    objective = "viviendas_afectadas"
    return {
        "version": config["version"],
        "operational_enabled": False,
        "objetivo": "Estimación experimental de viviendas afectadas por evento y zona.",
        "variable_objetivo": objective,
        "auditoria": {
            "n": audit["n"],
            "desde": audit["desde"],
            "hasta": audit["hasta"],
            "dias": audit["dias"],
            "dias_con_multiples_eventos": audit["dias_con_multiples_eventos"],
            "pares_zona_dia_repetidos": audit["pares_zona_dia_repetidos"],
            "duplicados_exactos_sin_id": audit["duplicados_exactos_sin_id"],
            "por_amenaza": audit["por_amenaza"],
            "por_zona": audit["por_zona"],
            "por_anio": audit["por_anio"],
            "faltantes": audit["faltantes"],
            "etiquetas": {
                name: {
                    "min": value["min"],
                    "median": value["median"],
                    "max": value["max"],
                    "mean": value["mean"],
                    "sample_variance": value["sample_variance"],
                    "histogram": value["histogram"],
                }
                for name, value in labels.items()
            },
        },
        "configuracion": {
            "version": config["version"],
            "seed": config["seed"],
            "mlp_sensitivity_seeds": config["mlp_sensitivity_seeds"],
            "train_fraction": config["train_fraction"],
            "development_fraction": config["development_fraction"],
            "validation_folds": config["validation_folds"],
            "minimum_group_size": config["minimum_group_size"],
            "minimum_mae_gain_fraction": config["minimum_mae_gain_fraction"],
            "permutation_repeats": config["permutation_repeats"],
        },
        "cortes": {
            **{name: _split(report["splits"][name]) for name in ("train", "validation", "test", "refit")},
            "folds": [
                {"train": _split(fold["train"]), "validation": _split(fold["validation"])}
                for fold in report["splits"].get("folds", [])
            ],
        },
        "modelos": {name: _model(value) for name, value in models.items()},
        "candidatos": {
            name: [_candidate(item) for item in values]
            for name, values in report.get("candidates", {}).items()
        },
        "procedencia": {
            "dataset_sha256": dataset.get("archivos_sha256", {}),
            "dataset_manifest_sha256": dataset.get("manifiesto_sha256"),
            "fecha_corte": dataset.get("fecha_corte"),
            "manifest_sha256": report["manifest_sha256"],
            "trained_at": report["trained_at"],
            "dependencies": report.get("dependencies", {}),
            "run_s": report["run_s"],
        },
        "graficas": _plots(settings.ml_plots),
        "limitaciones": LIMITATIONS,
    }


def load(settings: Settings) -> dict[str, Any]:
    try:
        report = json.loads(settings.ml_report.read_text(encoding="utf-8"))
        if not isinstance(report, dict):
            raise ValueError("El informe no es un objeto JSON.")
        return _sanitize(report, settings)
    except (OSError, ValueError, KeyError, TypeError, IndexError) as error:
        raise Unavailable from error


def plot_path(settings: Settings, plot_id: str) -> Path:
    if plot_id not in PLOTS:
        raise Unavailable
    root = settings.ml_plots.resolve()
    path = (root / PLOTS[plot_id][0]).resolve()
    if path.parent != root or path.suffix != ".png" or not path.is_file():
        raise Unavailable
    return path
