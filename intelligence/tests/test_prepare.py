"""Pruebas reproducibles de DATA-002 con casos límite y el sample verificado."""

from datetime import date
import hashlib
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest

from intelligence.data_processing.audit import GEO, load_csv
from intelligence.data_processing.prepare import (
    CUTOFF, INSPECTION_DAYS, POPULATION_FIELDS, SOURCES, clean_value, prepare, social_data,
)
from intelligence.data_processing.prepare_spatial import SpatialCatalog
from intelligence.tests.test_audit import RAW, ROOT


class PreparationTests(unittest.TestCase):
    def test_preserves_zero_false_and_text_code(self):
        self.assertEqual(clean_value("num_personas", "0", CUTOFF), (0, "disponible"))
        self.assertEqual(clean_value("tiene_muro_contencion", "False", CUTOFF), (False, "disponible"))
        self.assertEqual(clean_value("codigo_predial", "09999000000000001", CUTOFF),
                         ("09999000000000001", "disponible"))
        self.assertEqual(clean_value("material_predominante", "", CUTOFF), (None, "desconocido"))
        self.assertEqual(clean_value("estrato", "9", CUTOFF), (None, "inválido"))
        self.assertEqual(clean_value("lluvia_mm", "-1", CUTOFF), (None, "inválido"))

    def test_commercial_zero_and_missing_households_are_distinct(self):
        counts = {key: "0" for key in POPULATION_FIELDS}
        properties = {
            ("A",): dict(counts, uso="Comercial"),
            ("B",): dict(counts, uso="Residencial"),
            ("C",): dict(counts, uso="Comercial", num_hogares=""),
        }
        aggregates, _ = social_data(properties, {})
        self.assertEqual(aggregates[("A",)]["num_personas"], 0)
        self.assertEqual(aggregates[("A",)]["estado_población"], "no_aplica")
        for key in ("B", "C"):
            self.assertIsNone(aggregates[(key,)]["num_personas"])
            self.assertEqual(aggregates[(key,)]["estado_población"], "desconocido")

    def test_orphans_fail_validation(self):
        household = dict.fromkeys(POPULATION_FIELDS, "0") | {"id_inmueble": "missing"}
        with self.assertRaises(ValueError):
            social_data({}, {("A",): household})

    def test_refuses_to_write_under_raw(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            proc = subprocess.run(
                [sys.executable, "-m", "intelligence.data_processing.prepare", "--raw", tmp,
                 "--output", str(folder / "prepared"), "--reports", str(folder / "reports")],
                cwd=ROOT, capture_output=True, text=True, check=False,
            )
            self.assertEqual(proc.returncode, 2)
            self.assertEqual(list(folder.iterdir()), [])


@unittest.skipUnless(all((RAW / name).is_file() for name in
                         {GEO, *(f"{name}.csv" for name in SOURCES)}), "Sample ausente")
class SamplePreparationTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data, cls.stats = prepare(RAW, CUTOFF, INSPECTION_DAYS)
        cls.source = json.loads((ROOT / "data/reports/DATA-001.json").read_text(encoding="utf-8"))

    def test_primary_and_foreign_keys(self):
        data = self.data
        for file, fields in {
            "inmuebles.json": ("id_inmueble",), "zonas.json": ("id_zona",),
            "hogares_agregados.json": ("id_inmueble",), "eventos_historicos.json": ("id_evento",),
            "eventos_ml.json": ("id_evento",), "estaciones_lluvia.json": ("id_estacion",),
            "estaciones_zonas.json": ("id_estacion", "id_zona"),
            "precipitaciones.json": ("id_estacion", "fecha_hora"),
            "integración_territorial.json": ("id_inmueble",), "calidad_información.json": ("id_inmueble",),
        }.items():
            self.assertEqual(len(data[file]), len({tuple(r[f] for f in fields) for r in data[file]}))
        zones = {r["id_zona"] for r in data["zonas.json"]}
        stations = {r["id_estacion"] for r in data["estaciones_lluvia.json"]}
        for file in ("inmuebles.json", "eventos_historicos.json", "estaciones_zonas.json", "eventos_ml.json"):
            self.assertLessEqual({r["id_zona"] for r in data[file]}, zones)
        for file in ("estaciones_zonas.json", "precipitaciones.json"):
            self.assertLessEqual({r["id_estacion"] for r in data[file]}, stations)
        ids = {r["id_inmueble"] for r in data["inmuebles.json"]}
        for file in ("hogares_agregados.json", "integración_territorial.json", "calidad_información.json"):
            self.assertEqual({r["id_inmueble"] for r in data[file]}, ids)

    def test_totals_match_data_001(self):
        expected_pop = self.source["población"]["totales_hogares_vinculados"]
        expected_pop["num_hogares"] = self.source["población"]["hogares_con_clave_utilizable"]
        self.assertEqual(self.stats["población"]["totales"], expected_pop)
        for field, expected in expected_pop.items():
            for rows in (self.data["hogares_agregados.json"],
                         [r["población"] for r in self.data["integración_territorial.json"]]):
                self.assertEqual(sum(r[field] for r in rows), expected)
        inv = self.source["inventario"]
        self.assertEqual(len(self.data["inmuebles.json"]), inv["inmuebles.csv"]["clave"]["claves_distintas"])
        self.assertEqual(len(self.data["precipitaciones.json"]), inv["lluvia_horaria_sep2026.csv"]["filas"])
        self.assertEqual(len(self.data["zonas.json"]), self.source["distribución"]["zonas_distintas"])
        self.assertEqual(len(self.data["eventos_historicos.json"]),
                         inv["eventos_historicos.csv"]["filas"] - self.source["histórico"]["filas_posteriores_al_corte"])

    def test_evidence_for_each_correction_and_preserved_assignments(self):
        _, raw_rows = load_csv(RAW / "inmuebles.csv")
        props = {r["id_inmueble"]: r for r in self.data["inmuebles.json"]}
        cross = {r["id_inmueble"]: r["cruce"] for r in self.data["integración_territorial.json"]}
        counts = self.stats["transformaciones"]
        self.assertEqual(counts["eliminar_duplicado_exacto"], 5)
        self.assertEqual(counts["normalizar_barrio"], 6)
        self.assertEqual(counts["invertir_coordenadas_verificadas"], 3)
        catalog = SpatialCatalog(json.loads((RAW / GEO).read_text()))
        for row in raw_rows:
            item = props[row["id_inmueble"]]
            self.assertEqual(item["id_zona"], row["id_zona"])
            self.assertEqual(item["codigo_predial"], row["codigo_predial"] or None)
        for trace in self.data["trazabilidad.json"]:
            row = raw_rows[trace["registro_origen"] - 1]
            if trace["operación"] == "eliminar_duplicado_exacto":
                self.assertEqual(row, raw_rows[trace["registro_conservado"] - 1])
            elif trace["operación"] == "normalizar_barrio":
                self.assertEqual(trace["antes"], row["barrio"])
                self.assertIn(trace["después"], catalog.zones[row["id_zona"]]["barrios"])
            elif trace["operación"] == "invertir_coordenadas_verificadas":
                corrected = props[trace["id_inmueble"]]
                self.assertEqual(corrected["latitud"], float(row["longitud"]))
                self.assertEqual(corrected["longitud"], float(row["latitud"]))
                self.assertEqual(trace["antes"], {k: row[k] for k in ("latitud", "longitud")})
                self.assertTrue(cross[trace["id_inmueble"]]["nivel_declarado_coincide"])
        outside = next(r for r in self.data["calidad_información.json"]
                       if r["estado_coordenadas"] == "fuera_de_envolvente")
        original = props[outside["id_inmueble"]]
        row = raw_rows[original["registro_origen"] - 1]
        self.assertEqual(original["latitud"], float(row["latitud"]))
        self.assertEqual(original["longitud"], float(row["longitud"]))
        self.assertEqual(self.stats["cruce"]["fuera_de_zona_declarada"], 153)

    def test_temporal_cutoff_inclusion_quality_and_ml_separation(self):
        history = self.data["eventos_historicos.json"]
        excluded = self.data["eventos_excluidos.json"]
        self.assertTrue(all(r["fecha"] <= str(CUTOFF) for r in history))
        self.assertEqual(len(excluded), 1)
        later, _ = prepare(RAW, date.fromisoformat(excluded[0]["fecha"]), INSPECTION_DAYS)
        self.assertEqual(len(later["eventos_historicos.json"]), len(history) + 1)
        self.assertEqual(later["eventos_excluidos.json"], [])
        self.assertEqual(self.stats["recientes_pendientes_inspección"], 39)
        self.assertEqual(self.stats["motivos_calidad"]["visita_anterior_a_construcción"], 27)
        self.assertEqual(self.stats["motivos_calidad"]["evento_anterior_a_construcción"], 85)
        for row in self.data["eventos_ml.json"]:
            self.assertEqual(set(row["predictoras_calendario"]), {"mes"})
            self.assertNotIn("lluvia_mm_24h", row["etiquetas"])
            self.assertIn("lluvia_mm_24h", row["variables_restringidas"])
        self.assertEqual({r["id_evento"] for r in self.data["eventos_ml.json"]},
                         {r["id_evento"] for r in history})

    def test_publication_is_repeatable_private_and_preserves_sources(self):
        def fingerprints():
            return {p.name: hashlib.sha256(p.read_bytes()).hexdigest() for p in RAW.iterdir() if p.is_file()}

        def snapshots(directory):
            return {p.name: p.read_bytes() for p in directory.iterdir() if p.is_file()}

        before = fingerprints()
        with TemporaryDirectory() as tmp:
            output, reports = Path(tmp) / "processed", Path(tmp) / "reports"
            args = [sys.executable, "-m", "intelligence.data_processing.prepare",
                    "--output", str(output), "--reports", str(reports)]
            first = subprocess.run(args, cwd=ROOT, check=True, capture_output=True)
            published, reported = snapshots(output), snapshots(reports)
            subprocess.run(args, cwd=ROOT, check=True, capture_output=True)
            self.assertEqual(published, snapshots(output))
            self.assertEqual(reported, snapshots(reports))
        self.assertEqual(before, fingerprints())
        manifest = json.loads(published["manifiesto.json"])
        self.assertEqual(manifest["archivos_sha256"], {
            name: hashlib.sha256(body).hexdigest() for name, body in published.items() if name != "manifiesto.json"
        })
        all_text = b"\n".join((*published.values(), *reported.values(), first.stdout, first.stderr)).decode()
        reports_text = b"\n".join((*reported.values(), first.stdout, first.stderr)).decode()
        _, homes = load_csv(RAW / "hogares.csv")
        for row in homes:
            for field in ("id_hogar", "telefono_enmascarado"):
                self.assertTrue(not row[field] or row[field] not in all_text, f"Campo filtrado: {field}")
        _, props = load_csv(RAW / "inmuebles.csv")
        for row in props:
            self.assertNotIn(row["id_inmueble"], reports_text)
            self.assertTrue(not row["codigo_predial"] or row["codigo_predial"] not in reports_text)
            self.assertTrue(not row["direccion_aprox"] or row["direccion_aprox"] not in all_text)


if __name__ == "__main__":
    unittest.main()
