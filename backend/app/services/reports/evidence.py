"""Evidencia experimental ML-001 vinculada al manifiesto territorial."""

from .. import ml_lab
from . import source
from .sections import Section

MODEL_NAMES = {"dummy": "Mediana histórica (baseline)", "poisson": "Regresión Poisson",
               "forest": "Random Forest", "mlp": "Perceptrón multicapa (MLP)"}
SPLIT_NAMES = {"train": "Ajuste", "validation": "Validación", "test": "Prueba", "refit": "Reajuste"}


def evidence(data, settings):
    report = ml_lab.load(settings)
    provenance = report["procedencia"]
    digest = provenance["dataset_manifest_sha256"]
    if not digest or data.provider.snapshot != f"DATA-002-v1:{digest}":
        raise source.InvalidReport("La evidencia ML-001 pertenece a otro snapshot territorial.")
    return [
        Section("Alcance experimental", (
            report["objetivo"],
            f"ML-001 · versión {report['version']} · ejecución {provenance['trained_at']}.",
            "El corte DATA-002 identifica el lote. La tabla de validación identifica las ventanas del experimento.",
        )),
        Section("Comparación contra la mediana histórica", (
            "MAE y RMSE se expresan en viviendas afectadas. Las métricas proceden de las particiones reportadas.",
        ), ("Modelo", "MAE validación", "RMSE validación", "MAE prueba", "RMSE prueba"),
            [(MODEL_NAMES.get(name, name), metrics["validation"]["mae"], metrics["validation"]["rmse"],
              metrics["test"]["mae"], metrics["test"]["rmse"])
             for name, metrics in report["modelos"].items()], (0.31, 0.17, 0.18, 0.17, 0.17)),
        Section("Validación temporal", (
            f"El experimento reporta {len(report['cortes']['folds'])} bloques temporales de validación.",
        ), ("Partición", "Desde", "Hasta", "Eventos"),
            [(label, report["cortes"][key]["desde"], report["cortes"][key]["hasta"], report["cortes"][key]["n"])
             for key, label in SPLIT_NAMES.items()], (0.34, 0.23, 0.23, 0.20)),
        Section("Uso operativo y limitaciones", tuple(report["limitaciones"])),
    ]
