"""Pruebas de calidad, límites, reproducibilidad y privacidad de DATA-001."""

import hashlib
import json
from datetime import date
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from intelligence.data_processing.audit import BOOK, GEO, KEYS, audit, keyed, load_csv
from intelligence.data_processing.audit_report import render
from intelligence.data_processing.audit_spatial import coordinates

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / "data/raw"
CUTOFF = date(2026, 12, 9)
REQUIRED = {BOOK, GEO, *(f"{name}.csv" for name in KEYS)}


class AuditTests(unittest.TestCase):
    def test_conflicting_keys_are_not_resolved_arbitrarily(self):
        rows = [
            {"id": "A", "value": "one"}, {"id": "A", "value": "one"},
            {"id": "B", "value": "one"}, {"id": "B", "value": "two"},
            {"id": "", "value": "one"},
        ]
        values, info = keyed(rows, ("id",))
        self.assertEqual(set(values), {("A",)})
        self.assertEqual(info["claves_con_conflicto"], 1)
        self.assertEqual(info["filas_sin_clave"], 1)
        self.assertEqual(info["filas_excedentes_por_clave"], 2)

    def test_coordinates_distinguish_swaps_from_outside_points(self):
        bbox = (-75, 10, -74, 12)
        self.assertEqual(coordinates({"latitud": "-74.5", "longitud": "11"}, bbox), ("inversión_plausible", None))
        self.assertEqual(coordinates({"latitud": "200", "longitud": "11"}, bbox), ("inválida", None))
        self.assertEqual(coordinates({"latitud": "10", "longitud": "-75"}, bbox)[0], "normal")
        self.assertEqual(coordinates({"latitud": "13", "longitud": "-75"}, bbox)[0], "fuera_de_envolvente")

    def test_reports_missing_inputs_without_creating_reports(self):
        with TemporaryDirectory() as tmp:
            result = subprocess.run(
                [sys.executable, "-m", "intelligence.data_processing.audit", "--raw", tmp,
                 "--output", str(Path(tmp).with_name(Path(tmp).name + "-reports"))],
                cwd=ROOT, capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 2)
            self.assertIn("Insumos faltantes", result.stderr)
            for name in REQUIRED:
                self.assertIn(name, result.stderr)
            self.assertFalse(Path(tmp).with_name(Path(tmp).name + "-reports").exists())

    def test_rejects_output_under_raw(self):
        with TemporaryDirectory() as tmp:
            output = Path(tmp) / "nested"
            result = subprocess.run(
                [sys.executable, "-m", "intelligence.data_processing.audit", "--raw", tmp,
                 "--output", str(output)], cwd=ROOT, capture_output=True, text=True, check=False,
            )
            self.assertEqual(result.returncode, 2)
            self.assertIn("fuera del directorio", result.stderr)
            self.assertFalse(output.exists())


@unittest.skipUnless(all((RAW / name).is_file() for name in REQUIRED), "Sample ausente")
class SampleAuditTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.result = audit(RAW, CUTOFF)

    def test_reconciles_sample_keys_and_population(self):
        inv = self.result["inventario"]
        self.assertEqual(inv["inmuebles.csv"]["clave"]["claves_distintas"], 910)
        self.assertEqual(inv["inmuebles.csv"]["duplicados_exactos_excedentes"], 5)
        self.assertEqual(inv[BOOK]["hojas"]["inmuebles"]["celdas_codigo_predial_numéricas"], 535)
        pop = self.result["población"]
        self.assertEqual(pop["hogares_con_clave_utilizable"], 1220)
        self.assertEqual(pop["totales_hogares_vinculados"]["num_personas"], 4560)
        self.assertFalse(any(pop["inmuebles_con_discrepancia"].values()))
        self.assertFalse(any(self.result["relaciones"].values()))

    def test_spatial_and_temporal_checks(self):
        geo = self.result["geoespacial"]
        self.assertEqual(geo["coordenadas_inmuebles"]["inversión_plausible"], 3)
        self.assertEqual(geo["coordenadas_inmuebles"]["fuera_de_envolvente"], 1)
        self.assertEqual(geo["tipos_de_geometría"], {"LineString": 7, "Polygon": 28})
        self.assertEqual(geo["distancia_al_cauce_lineal_de_su_zona"]["n"], 477)
        self.assertEqual(self.result["histórico"]["filas_posteriores_al_corte"], 1)
        self.assertEqual(self.result["lluvia"]["horas_faltantes"], 0)

    def test_reports_are_deterministic_and_keep_originals_and_privacy(self):
        def snapshots():
            return {name: hashlib.sha256((RAW / name).read_bytes()).hexdigest() for name in REQUIRED}

        before = snapshots()
        with TemporaryDirectory() as tmp:
            output = Path(tmp)
            run = subprocess.run(
                [sys.executable, "-m", "intelligence.data_processing.audit", "--output", tmp,
                 "--cutoff", str(CUTOFF)], cwd=ROOT, capture_output=True, text=True, check=True,
            )
            json_content = (output / "DATA-001.json").read_text(encoding="utf-8")
            markdown = (output / "DATA-001.md").read_text(encoding="utf-8")
        self.assertEqual(before, snapshots())
        expected = json.dumps(self.result, ensure_ascii=False, indent=2, sort_keys=True) + "\n"
        self.assertEqual(json_content, expected)
        self.assertEqual(markdown, render(self.result))
        published = "\n".join((json_content, markdown, run.stdout, run.stderr))
        _, households = load_csv(RAW / "hogares.csv")
        _, houses = load_csv(RAW / "inmuebles.csv")
        for rows, fields in ((households, ("id_hogar", "telefono_enmascarado")),
                             (houses, ("id_inmueble", "codigo_predial", "direccion_aprox"))):
            for row in rows:
                for field in fields:
                    if row[field] and row[field] in published:
                        self.fail(f"El informe contiene un valor identificador del campo {field}.")


if __name__ == "__main__":
    unittest.main()
