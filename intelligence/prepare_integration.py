"""Regenera y verifica un lote aislado de Intelligence para la muestra sintética."""

import argparse
from hashlib import file_digest
from importlib.metadata import version
import json
import os
from pathlib import Path
import platform
import re
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
from time import perf_counter

from .integration_checks import verify_results

ROOT = Path(__file__).resolve().parents[1]
CUTOFF = "2026-12-09"
ATTEMPT = "2026-12-09T17:00:00Z"


def read(path):
    return json.loads(path.read_bytes())


def digest(path):
    with path.open("rb") as stream:
        return file_digest(stream, "sha256").hexdigest()


def verify_files(directory, entries, *, exact=False):
    if exact and set(entries) != {p.name for p in directory.iterdir()} - {"manifiesto.json"}:
        raise ValueError(f"Inventario divergente en {directory.name}.")
    for name, expected in entries.items():
        path = directory / name
        if Path(name).name != name or path.is_symlink() or not path.is_file():
            raise ValueError(f"Artefacto inválido: {name}.")
        if isinstance(expected, dict):
            if path.stat().st_size != expected["bytes"]:
                raise ValueError(f"Tamaño divergente: {name}.")
            expected = expected["sha256"]
        if digest(path) != expected:
            raise ValueError(f"Huella divergente: {name}.")


def snapshot(directory, reports, *, addressed=True):
    if addressed:
        children = list(directory.iterdir())
        if len(children) != 1 or not children[0].is_dir():
            raise ValueError(f"Se esperaba un solo snapshot en {directory.name}.")
        directory = children[0]
    manifest_path = directory / "manifiesto.json"
    if directory.is_symlink() or manifest_path.is_symlink():
        raise ValueError("El directorio y el manifiesto del snapshot deben ser propios.")
    manifest = read(manifest_path)
    fingerprint = digest(manifest_path)
    if addressed and directory.name != fingerprint:
        raise ValueError("El nombre del snapshot difiere de la huella del manifiesto.")
    if "models" in manifest:
        if manifest["operational_enabled"] is not False:
            raise ValueError("ML-001 debe permanecer experimental.")
        files = {row["file"]: row["sha256"] for row in manifest["models"].values()}
        if read(reports / "ML-001.json")["manifest_sha256"] != fingerprint:
            raise ValueError("El informe ML-001 referencia otro manifiesto.")
    else:
        files = manifest.get("archivos_sha256", manifest.get("archivos"))
    verify_files(directory, files, exact=True)
    verify_files(reports, manifest.get("informes_sha256", {}))
    return directory, fingerprint, manifest


def inventory(directory):
    return {p.relative_to(directory).as_posix(): digest(p)
            for p in sorted(directory.rglob("*")) if p.is_file()}


def size(directory):
    return sum(p.stat().st_size for p in directory.rglob("*") if p.is_file())


def run_tests(raw, data, reports, execute, summary):
    # Las pruebas existentes resuelven fixtures tanto por cwd como por __file__.
    with TemporaryDirectory(prefix="baq-tests-") as temp:
        fixture = Path(temp)
        for name in ("intelligence", "contracts", "tests/integration"):
            shutil.copytree(ROOT / name, fixture / name, ignore=shutil.ignore_patterns("__pycache__"))
        (fixture / "data").mkdir()
        (fixture / "data" / "raw").symlink_to(raw, target_is_directory=True)
        (fixture / "data" / "processed").symlink_to(data, target_is_directory=True)
        (fixture / "data" / "reports").symlink_to(reports, target_is_directory=True)
        summary["pruebas"] = {}
        for label, directory in (("tests-intelligence", "intelligence/tests"),
                                 ("tests-arch001", "tests/integration")):
            code, log = execute(label, "unittest", ["discover", "-s", directory, "-v"], cwd=fixture)
            executed = re.search(r"^Ran (\d+) tests? in ", log, re.MULTILINE)
            total = int(executed[1]) if executed else 0
            counts = {key: len(re.findall(pattern, log, re.MULTILINE)) for key, pattern in (
                ("fallidas", r"^FAIL: "), ("errores", r"^ERROR: "),
                ("omitidas", r"^test.* \.\.\. skipped "),
                ("aprobadas", r"^test.* \.\.\. ok$"),
            )}
            summary["pruebas"][label] = dict(total=total, codigo=code, **counts)
        for counts in summary["pruebas"].values():
            if counts["codigo"] or not counts["total"] or counts["aprobadas"] != counts["total"]:
                raise ValueError("Suite incompleta o fallida. Consultar logs de pruebas.")


def prepare(raw, output, *, include_ml, without_rain):
    started = perf_counter()
    data, reports, logs = (output / name for name in ("processed", "reports", "logs"))
    for path in (data, reports, logs):
        path.mkdir()
    env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", PYTHONHASHSEED="0",
               MPLBACKEND="Agg", MPLCONFIGDIR=str(output / "matplotlib-cache"))
    # Importar siempre desde el árbol explícito de cada subprocess.
    env.pop("PYTHONPATH", None)
    steps = {}
    summary = dict(python=platform.python_version(), plataforma=platform.platform(),
                   corte=CUTOFF, fecha_evaluacion=ATTEMPT, pasos=steps, estado="fallido")

    def execute(label, module, args, *, cwd=ROOT):
        print(f"{label}…", flush=True)
        start = perf_counter()
        log_path = logs / f"{label}.log"
        with log_path.open("xb") as log:
            result = subprocess.run([sys.executable, "-s", "-m", module, *map(str, args)],
                                    cwd=cwd, env=env, stdout=log, stderr=subprocess.STDOUT, check=False)
        steps[label] = dict(segundos=round(perf_counter() - start, 3), codigo=result.returncode,
                            log=log_path.relative_to(output).as_posix())
        return result.returncode, log_path.read_text(encoding="utf-8", errors="replace")

    def batch(label, module, *args):
        code, _ = execute(label, "intelligence." + module, args)
        if code:
            raise ValueError(f"Falló {label}. Consultar logs/{label}.log.")

    def record(label, directory, *, addressed=True):
        path, fingerprint, manifest = snapshot(directory, reports, addressed=addressed)
        steps[label].update(snapshot=path.relative_to(output).as_posix(), sha256=fingerprint,
                            bytes=size(path))
        for report in reports.glob(f"{label}*"):
            report_hashes[report.name] = digest(report)
        manifests[label] = manifest
        paths[label] = path
        return path

    paths, manifests, report_hashes = {}, {}, {}
    raw_before = None
    try:
        pins = {}
        for kind in ("operational", "qa"):
            lines = (ROOT / "intelligence" / f"requirements-{kind}.txt").read_text().splitlines()
            pins.update(line.split("==", 1) for line in lines if "==" in line)
        summary["dependencias"] = {name: version(name) for name in pins}
        if summary["dependencias"] != pins:
            raise ValueError("El entorno difiere de las versiones fijadas para QA.")
        raw_before = inventory(raw)
        summary["origen_sha256"] = raw_before
        batch("DATA-001", "data_processing.audit", "--raw", raw, "--output", reports, "--cutoff", CUTOFF)
        audit_reports = [reports / f"DATA-001.{ext}" for ext in ("json", "md")]
        steps["DATA-001"]["bytes"] = sum(path.stat().st_size for path in audit_reports)
        report_hashes.update({path.name: digest(path) for path in audit_reports})
        batch("DATA-002", "data_processing.prepare", "--raw", raw, "--output", data,
              "--reports", reports, "--cutoff", CUTOFF, "--inspection-days", 365)
        record("DATA-002", data, addressed=False)
        data_before = inventory(data)
        if without_rain:
            steps["RAIN-001"] = {"estado": "omitido"}
        else:
            rain = output / "rain-001"
            batch("RAIN-001", "rainfall_monitor.batch", "--processed", data, "--raw", raw,
                  "--output", rain, "--reports", reports)
            record("RAIN-001", rain)
        risk = output / "risk-001"
        batch("RISK-001", "risk_engine.batch", "--input", data, "--output", risk,
              "--reports", reports, "--attempted-at", ATTEMPT)
        risk = record("RISK-001", risk)
        plan = output / "plan-001"
        batch("PLAN-001", "prevention_planner.batch", "--data", data, "--risk", risk,
              "--costs", raw / "costos_referencia.csv", "--output", plan, "--reports", reports)
        plan = record("PLAN-001", plan)
        sim = output / "sim-001"
        batch("SIM-001", "digital_twin.batch", "--data", data, "--risk", risk,
              "--plan", plan, "--output", sim, "--reports", reports)
        sim = record("SIM-001", sim)
        opt = output / "opt-001"
        batch("OPT-001", "optimizer.batch", "--data", data, "--risk", risk, "--plan", plan,
              "--sim", sim, "--output", opt, "--reports", reports)
        record("OPT-001", opt)
        if include_ml:
            batch("ML-001", "machine_learning.training", "--data", data, "--models", output / "models",
                  "--reports", reports, "--plots", output / "ml-plots")
            record("ML-001", output / "models")
        else:
            steps["ML-001"] = {"estado": "omitido"}
        run_tests(raw, data, reports, execute, summary)
        checking = perf_counter()
        summary["verificacion"] = verify_results(paths, manifests, reports, raw_before, ROOT)
        if inventory(data) != data_before:
            raise ValueError("Un consumidor modificó el lote DATA-002.")
        for label, path in paths.items():
            _, fingerprint, _ = snapshot(path if label == "DATA-002" else path.parent, reports,
                                         addressed=label != "DATA-002")
            if fingerprint != steps[label]["sha256"]:
                raise ValueError(f"Un consumidor modificó el manifiesto de {label}.")
        verify_files(reports, report_hashes)
        require_reports = {path.name for path in reports.iterdir()}
        if require_reports != report_hashes.keys():
            raise ValueError("El inventario de informes cambió tras su generación.")
        steps["integridad"] = {"segundos": round(perf_counter() - checking, 3), "codigo": 0}
        if summary["verificacion"]["diferencias"]:
            raise ValueError("Hay diferencias frente al informe de referencia. Consultar resumen.json.")
        summary["estado"] = "parcial" if without_rain else "verificado"
    except Exception as error:
        summary["error"] = str(error)
        raise
    finally:
        unchanged = raw_before is not None and inventory(raw) == raw_before
        summary["origen_intacto"] = unchanged
        if not unchanged and raw_before is not None:
            summary.update(estado="fallido", error="Los datos de origen cambiaron durante la ejecución.")
        summary["segundos_totales"] = round(perf_counter() - started, 3)
        summary["bytes_totales"] = size(output)
        (output / "resumen.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n",
                                            encoding="utf-8")
        if not unchanged and raw_before is not None:
            raise ValueError(summary["error"])
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--raw", type=Path, default=ROOT / "data/raw")
    parser.add_argument("--output", type=Path, required=True, help="Directorio nuevo, con padre existente.")
    parser.add_argument("--with-ml", action="store_true")
    parser.add_argument("--without-rain", action="store_true", help="Ejecuta y marca la validación parcial.")
    args = parser.parse_args()
    raw, output = args.raw.resolve(), args.output.resolve()
    if platform.python_version() != "3.12.16":
        parser.error("Se requiere Python 3.12.16.")
    if not args.without_rain and not (ROOT / "intelligence/rainfall_monitor/batch.py").is_file():
        parser.error("Falta el código RAIN-001. Integre la revisión correspondiente o use --without-rain para QA parcial.")
    if not raw.is_dir():
        parser.error("El directorio de insumos originales no existe.")
    if any(output.is_relative_to(protected) for protected in (raw, (ROOT / "data/raw").resolve())):
        parser.error("La salida debe quedar fuera de los directorios originales.")
    try:
        # Usar la ruta original para rechazar también enlaces simbólicos sin destino.
        args.output.mkdir(mode=0o700, exist_ok=False)
        result = prepare(raw, output, include_ml=args.with_ml, without_rain=args.without_rain)
    except (OSError, ValueError, KeyError) as error:
        parser.exit(1, f"{error}\n")
    print(f"QA {result['estado']} · {output / 'resumen.json'}")


if __name__ == "__main__":
    main()
