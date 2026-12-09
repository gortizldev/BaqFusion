"""Validate the historical projection and audit aggregate data quality."""

from collections import Counter
from datetime import date
from hashlib import sha256
import json
from pathlib import Path
from statistics import mean, median, variance

TARGET = "viviendas_afectadas"
LABELS = (TARGET, "viviendas_destruidas", "personas_afectadas", "personas_heridas")
RESTRICTED = ("lluvia_mm_24h", "tipo_evento", "atendido_por", "barrio", "latitud", "longitud")
THREATS = frozenset(("inundacion", "deslizamiento", "incendio_forestal"))


def load_dataset(root: Path) -> tuple[list[dict], dict]:
    manifest_bytes = (root / "manifiesto.json").read_bytes()
    manifest = json.loads(manifest_bytes)
    if manifest["versión"] != 1 or manifest["datos_sintéticos"] is not True:
        raise ValueError("Se requiere el lote sintético DATA-002 v1.")
    payloads = {}
    hashes = {}
    for name in ("eventos_ml", "eventos_historicos", "eventos_excluidos", "zonas"):
        filename = f"{name}.json"
        raw = (root / filename).read_bytes()
        hashes[filename] = sha256(raw).hexdigest()
        rows = json.loads(raw)
        if hashes[filename] != manifest["archivos_sha256"][filename]:
            raise ValueError(f"Hash DATA-002 inválido para {filename}.")
        if not isinstance(rows, list) or len(rows) != manifest["filas_salida"][filename]:
            raise ValueError(f"Cardinalidad DATA-002 inválida para {filename}.")
        payloads[name] = rows

    events = validate_events(
        payloads["eventos_ml"], payloads["eventos_historicos"],
        payloads["zonas"], date.fromisoformat(manifest["fecha_corte"]),
    )
    provenance = {
        "archivos_sha256": hashes,
        "manifiesto_sha256": sha256(manifest_bytes).hexdigest(),
        "fecha_corte": manifest["fecha_corte"],
        "exclusiones": dict(Counter(row["motivo"] for row in payloads["eventos_excluidos"])),
    }
    return events, provenance


def _index(rows: list[dict], key: str) -> dict:
    result = {}
    for row in rows:
        value = row.get(key)
        if not isinstance(value, str) or not value.strip() or value in result:
            raise ValueError(f"Clave vacía, inválida o repetida: {key}.")
        result[value] = row
    return result


def validate_events(
    projected: list[dict], historical: list[dict], catalog: list[dict], cutoff: date,
) -> list[dict]:
    history = _index(historical, "id_evento")
    zones = _index(catalog, "id_zona")
    events = _index(projected, "id_evento")
    if not events or events.keys() != history.keys():
        raise ValueError("La proyección debe corresponder al histórico elegible.")
    validated = []
    fingerprints = set()
    for key, row in events.items():
        day = date.fromisoformat(row["fecha"])
        zone = row["id_zona"]
        threat = zones.get(zone, {}).get("tipo_amenaza")
        month = row["predictoras_calendario"]["mes"]
        labels = row["etiquetas"]
        restricted = row["variables_restringidas"]
        if threat not in THREATS or day > cutoff or type(month) is not int or month != day.month:
            raise ValueError("Zona, amenaza, fecha o mes inválido.")
        if set(labels) != set(LABELS) or any(type(v) is not int or v < 0 for v in labels.values()):
            raise ValueError("Las etiquetas deben ser conteos enteros no negativos.")
        if labels["viviendas_destruidas"] > labels[TARGET] or labels["personas_heridas"] > labels["personas_afectadas"]:
            raise ValueError("Conteos de impacto inconsistentes.")
        if set(restricted) != set(RESTRICTED):
            raise ValueError("Esquema de variables restringidas inválido.")
        source = {"fecha": row["fecha"], "id_zona": zone, **labels, **restricted}
        if any(k not in history[key] or history[key][k] != v for k, v in source.items()):
            raise ValueError("La proyección difiere del histórico.")
        fingerprint = json.dumps(source, sort_keys=True)
        if fingerprint in fingerprints:
            raise ValueError("Evento duplicado bajo identificadores distintos.")
        fingerprints.add(fingerprint)
        validated.append(dict(source, mes=month, amenaza=threat))
    return sorted(validated, key=lambda event: event["fecha"])


def audit(events: list[dict]) -> dict:
    outcomes = {}
    for label in LABELS:
        values = [event[label] for event in events]
        outcomes[label] = {
            "min": min(values), "median": median(values), "max": max(values),
            "mean": mean(values), "sample_variance": variance(values) if len(values) > 1 else None,
            "histogram": dict(sorted(Counter(values).items())),
        }
    return {
        "n": len(events), "desde": events[0]["fecha"], "hasta": events[-1]["fecha"],
        "dias": len({event["fecha"] for event in events}),
        "dias_con_multiples_eventos": sum(n > 1 for n in Counter(e["fecha"] for e in events).values()),
        "pares_zona_dia_repetidos": sum(
            n > 1 for n in Counter((e["id_zona"], e["fecha"]) for e in events).values()
        ),
        "duplicados_exactos_sin_id": 0,
        "por_amenaza": dict(Counter(e["amenaza"] for e in events)),
        "por_zona": dict(Counter(e["id_zona"] for e in events)),
        "por_anio": dict(sorted(Counter(e["fecha"][:4] for e in events).items())),
        "faltantes": {k: sum(e[k] is None for e in events) for k in events[0]},
        "etiquetas": outcomes,
    }
