"""Serialize local pipelines and verify them before deserialization."""

from hashlib import sha256
from importlib.metadata import version
from io import BytesIO
import json
from pathlib import Path
import platform

import joblib
from sklearn.pipeline import Pipeline

from .models import FEATURES, MODEL_CLASSES

PACKAGES = tuple(
    line.split("==", 1)[0]
    for line in Path(__file__).with_name("requirements-ml001.txt").read_text().splitlines()
    if line and not line.startswith("#")
)


def versions() -> dict[str, str]:
    return {"python": platform.python_version(), **{name: version(name) for name in PACKAGES}}


def write_json(path: Path, data: dict) -> None:
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2, allow_nan=False) + "\n",
                    encoding="utf-8")


def save_pipeline(root: Path, name: str, model: Pipeline) -> dict:
    path = root / f"{name}.joblib"
    joblib.dump(model, path, compress=3)
    return {"file": path.name, "sha256": sha256(path.read_bytes()).hexdigest()}


def load_pipeline(root: Path, name: str, trusted_manifest_sha256: str) -> tuple[Pipeline, dict]:
    if name not in MODEL_CLASSES:
        raise ValueError("Familia de modelo no registrada.")
    raw_manifest = (root / "manifiesto.json").read_bytes()
    if sha256(raw_manifest).hexdigest() != trusted_manifest_sha256:
        raise ValueError("El manifiesto no coincide con la huella local de confianza.")
    manifest = json.loads(raw_manifest)
    if (manifest["schema"] != 1 or tuple(manifest["features"]) != FEATURES
            or manifest["operational_enabled"] is not False or manifest["synthetic"] is not True
            or manifest["dependencies"] != versions()):
        raise ValueError("Manifiesto o entorno incompatible.")
    entry = manifest["models"][name]
    if entry["file"] != f"{name}.joblib":
        raise ValueError("Ruta de artefacto inesperada.")
    path = root / entry["file"]
    if path.is_symlink():
        raise ValueError("El artefacto debe ser un archivo local propio.")
    raw = path.read_bytes()
    if sha256(raw).hexdigest() != entry["sha256"]:
        raise ValueError("Hash de modelo inválido.")
    model = joblib.load(BytesIO(raw))
    if (not isinstance(model, Pipeline) or tuple(model.feature_names_in_) != FEATURES
            or not isinstance(model.named_steps["model"], MODEL_CLASSES[name])):
        raise ValueError("Pipeline incompatible.")
    return model, manifest
