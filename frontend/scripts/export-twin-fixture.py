"""Export the reviewed, synthetic SIM-001 snapshot into the frontend fixture."""

import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DATA, SIM = map(Path, sys.argv[1:])
MANIFEST = json.loads((SIM / "manifiesto.json").read_bytes())


def verified(path, checksum):
    content = path.read_bytes()
    if hashlib.sha256(content).hexdigest() != checksum:
        raise ValueError(f"Huella incompatible: {path}")
    return json.loads(content)


def scenario(name):
    return verified(SIM / name, MANIFEST["archivos_sha256"][name])


assert MANIFEST["datos_sinteticos"] is True
data_manifest_path = DATA / "manifiesto.json"
data_hash = hashlib.sha256(data_manifest_path.read_bytes()).hexdigest()
assert MANIFEST["snapshot_data"].endswith(f":{data_hash}")
data_manifest = json.loads(data_manifest_path.read_bytes())
report = verified(ROOT / "data/reports/SIM-001.json", MANIFEST["informes_sha256"]["SIM-001.json"])
properties = verified(DATA / "inmuebles.json", data_manifest["archivos_sha256"]["inmuebles.json"])
raw_zones = verified(DATA / "zonas_amenaza.geojson", data_manifest["archivos_sha256"]["zonas_amenaza.geojson"])

def comparison(row):
    fields = (
        "id_inmueble", "tipo_amenaza", "id_zona", "puntaje_antes", "puntaje_despues",
        "nivel_antes", "nivel_despues", "motivo_evaluacion", "componentes_modificados", "intervenciones",
    )
    return {
        **{field: row[field] for field in fields},
        "supuestos_aplicados": [
            {key: effect[key] for key in ("id_intervencion", "componente")}
            for effect in row["supuestos_aplicados"]
        ],
    }


baseline = scenario("baseline-intermedio.json")["comparisons"]
baseline_by_pair = {(row["id_inmueble"], row["tipo_amenaza"]): row for row in baseline}
assert len(baseline_by_pair) == len(baseline)
scenarios = {}
for name, summary in report["escenarios"].items():
    profiles = {}
    for profile in summary["sensibilidad"]["resultados_por_perfil"]:
        entry = scenario(f"{name}-{profile}.json")
        metadata = entry["metadata"]
        assert metadata["snapshot"] == MANIFEST["snapshot_data"]
        rows = entry["comparisons"]
        assert len(rows) == len(baseline)
        assert {(row["id_inmueble"], row["tipo_amenaza"]) for row in rows} == baseline_by_pair.keys()
        if profile == "intermedio":
            assert entry["indicators"] == summary["indicadores"]
        indicators = entry["indicators"]
        scenarios_metadata = {k: metadata[k] for k in (
            "id_escenario", "nombre", "perfil", "zonas", "planes", "restricciones", "dependencias_hipoteticas",
            "supuestos", "version_efectos",
        )}
        measures = metadata["intervenciones"]
        for measure in measures:
            measure.pop("objetivo")
        profiles[profile] = {
            "metadata": {**scenarios_metadata, "intervenciones": measures},
            "indicators": {k: indicators[k] for k in (
                "antes", "despues", "indice", "matriz_pares", "inmuebles_bajan", "reduccion_criticas",
                "cobertura_potencial", "costos", "poblacion",
            )},
            "overrides": [
                comparison(row) for row in rows
                if row != baseline_by_pair[row["id_inmueble"], row["tipo_amenaza"]]
            ],
        }
        for phase in ("antes", "despues"):
            profiles[profile]["indicators"][phase] = {"pares": indicators[phase]["pares"]}
    scenarios[name] = {"profiles": profiles, "sensitivity": summary["sensibilidad"]["resultados_por_perfil"]}

coordinates = {}
for row in properties:
    identifier = row["id_inmueble"]
    assert identifier not in coordinates
    lon, lat = row["longitud"], row["latitud"]
    if lon is not None and lat is not None:
        assert -180 <= lon <= 180 and -90 <= lat <= 90
        coordinates[identifier] = [lon, lat]
assert {row["id_inmueble"] for row in baseline} == coordinates.keys()
zones = {
    "type": "FeatureCollection",
    "features": [{
        "type": "Feature",
        "id": f"{feature['properties']['id_zona']}:{feature['properties']['nivel_amenaza']}",
        "geometry": feature["geometry"],
        "properties": {k: feature["properties"][k] for k in (
            "id_zona", "tipo_amenaza", "nombre_zona", "localidad", "elemento", "nivel_amenaza",
        )},
    } for feature in raw_zones["features"] if feature["geometry"]["type"] == "Polygon"],
}
assert len({feature["id"] for feature in zones["features"]}) == len(zones["features"])
output = {
    "snapshot": MANIFEST["snapshot_data"], "cutoff": MANIFEST["fecha_corte"],
    "manifest": hashlib.sha256((SIM / "manifiesto.json").read_bytes()).hexdigest(),
    "baseline": [comparison(row) for row in baseline], "scenarios": scenarios, "coordinates": coordinates, "zones": zones,
}
destination = ROOT / "frontend/src/features/simulation/fixtures/sim001.json"
destination.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
