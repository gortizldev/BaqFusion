"""Generación local de un snapshot de BAQ Monitor."""
import argparse
import json
import platform
from collections import Counter
from datetime import date
from pathlib import Path
from statistics import median
from tempfile import TemporaryDirectory
from time import perf_counter

from .indicators import frame_indicators, summarize
from .projection import map_layers, monitoring_dto, serial
from .reporting import charts
from .stations import fingerprint, load


def encoded(value) -> bytes:
    return (json.dumps(value, ensure_ascii=False, sort_keys=True,
                       separators=(",", ":"), allow_nan=False) + "\n").encode()


def publish(path: Path, body: bytes) -> None:
    with TemporaryDirectory(dir=path.parent, prefix=".rain-") as temporary:
        staged = Path(temporary) / path.name
        staged.write_bytes(body)
        staged.replace(path)


def run(processed: Path, raw: Path, config: Path, output: Path, reports: Path) -> dict:
    if any(path.resolve().is_relative_to(raw.resolve()) for path in (output, reports)):
        raise ValueError("Las salidas deben quedar fuera del directorio de datos originales.")
    started = perf_counter()
    replay, provenance, geo = load(processed, config, raw)
    frames = tuple(replay.interval(replay.hours[0], replay.hours[-1]))
    cutoff = frames[-1].referencia
    history = replay.history(cutoff)
    summary = summarize(replay, frames, history, cutoff)
    hourly = [frame_indicators(frame) for frame in frames]
    totals = Counter()
    for item in hourly:
        totals.update(item["estados"])
    summary["estados_zona_hora"] = dict(totals)
    summary["umbrales_evaluables_zona_hora"] = totals["alcanzado"] + totals["sin_superacion"]
    summary["umbrales_no_evaluables_zona_hora"] = sum(totals.values()) - summary[
        "umbrales_evaluables_zona_hora"]
    summary["condiciones_activas_al_corte"] = hourly[-1]["condiciones_activas"]
    observations = [entry for frame in frames for entry in frame.observaciones]
    layers = map_layers(replay, geo)
    samples = []
    for when in replay.hours:
        query_started = perf_counter()
        replay.at(when)
        replay.history(when)
        samples.append((perf_counter() - query_started) * 1000)
    timings = {
        "acumulaciones_ms": replay.accumulation_seconds * 1000,
        "evaluacion_umbrales_ms": replay.evaluation_seconds * 1000,
        "consulta_frame_e_historial_p50_ms": median(samples),
        "consulta_frame_e_historial_p95_ms": sorted(samples)[(len(samples) * 95 - 1) // 100],
        "consultas": len(samples),
        "python": platform.python_version(),
    }
    output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=output, prefix=".rain-") as temporary:
        path = Path(temporary) / "snapshot"
        path.mkdir()
        files = {
            "series.json": observations,
            "acumulaciones.json": [entry for f in frames for entry in f.acumulaciones],
            "evaluaciones.json": [entry for f in frames for entry in f.evaluaciones],
            "alertas.json": {"episodios_al_corte": history,
                             "movimientos": [alert for f in frames for alert in f.movimientos]},
            "indicadores.json": {"resumen": summary, "horarios": hourly},
            "mapa.geojson.json": layers,
            "monitoreo_arch001.json": monitoring_dto(
                observations, date.fromisoformat(provenance["fecha_corte"])),
            "replay.json": {
                "meta": provenance, "estaciones": list(replay.stations.values()),
                "umbrales": list(replay.zones.values()), "cobertura": replay.coverage,
                "ventanas_horas": replay.windows,
                "fotogramas": [{
                    "referencia": f.referencia,
                    "lluvia_mm": {o.id_estacion: o.lluvia_mm for o in f.observaciones},
                    "calidad": {o.id_estacion: o.calidad for o in f.observaciones},
                    "acumulaciones_mm": {
                        str(width): {a.id_estacion: a.lluvia_mm for a in f.acumulaciones
                                     if a.ventana_horas == width} for width in replay.windows
                    },
                    "estados_zona": {e.umbral.id_zona: e.estado for e in f.evaluaciones},
                    "alertas_abiertas": [a.id_alerta for a in f.condiciones_abiertas],
                    "indicadores": indicator,
                } for f, indicator in zip(frames, hourly, strict=True)],
            },
        }
        for name, data in files.items():
            (path / name).write_bytes(encoded(serial(data)))
        charts(path, replay, frames, layers, summary)
        artifacts = {file.name: {"sha256": fingerprint(file.read_bytes()),
                                 "bytes": file.stat().st_size} for file in sorted(path.iterdir())}
        body = encoded({**provenance, "archivos": artifacts, "horas": len(frames),
                        "inicio": serial(frames[0].referencia), "fin": serial(cutoff),
                        "ventanas_horas": replay.windows})
        (path / "manifiesto.json").write_bytes(body)
        destination = output / fingerprint(body)
        try:
            path.rename(destination)
        except OSError:
            if (not destination.is_dir() or (destination / "manifiesto.json").read_bytes() != body
                    or any(fingerprint((destination / name).read_bytes()) != info["sha256"]
                           for name, info in artifacts.items())):
                raise
    timings["procesamiento_completo_ms"] = (perf_counter() - started) * 1000
    result = {
        "meta": provenance, "auditoria": replay.audit, "indicadores": summary,
        "cobertura": replay.coverage, "umbrales": serial(tuple(replay.zones.values())),
        "inicio": serial(replay.hours[0]), "fin": serial(cutoff), "ventanas_horas": replay.windows,
        "artefactos": artifacts, "lote": destination.name,
        "bytes_operativos": sum(info["bytes"] for info in artifacts.values()) + len(body),
        "rendimiento": timings,
    }
    reports.mkdir(parents=True, exist_ok=True)
    report_json = json.dumps(result, ensure_ascii=False, sort_keys=True, indent=2, allow_nan=False)
    publish(reports / "RAIN-001.json", (report_json + "\n").encode())
    publish(reports / "RAIN-001.md", markdown(result).encode())
    return result


def markdown(result: dict) -> str:
    i, a, t = result["indicadores"], result["auditoria"], result["rendimiento"]
    coverage = "\n".join(f"| {zone} | {', '.join(stations) or 'Sin cobertura'} | "
                         f"{threshold['valor'] if threshold['valor'] is not None else 'No aplica'} |"
                         for threshold in result["umbrales"] for zone in [threshold["id_zona"]]
                         for stations in [result["cobertura"][zone]])
    maxima = "\n".join(f"| {station} | {i['precipitacion_total_observada_mm'][station]:g} | "
                       + " | ".join(f"{value:g}" if value is not None else "Sin datos"
                                    for value in widths.values()) + " |"
                       for station, widths in i["maximos_mm_por_estacion_y_ventana"].items()
                       if i["precipitacion_total_observada_mm"][station] is not None)
    charts_list = "\n".join(f"- [{name}](../processed/rain-001/{result['lote']}/{name})"
                            for name in result["artefactos"] if name.endswith(".png"))
    return f"""# RAIN-001 · BAQ Monitor

Reproducción histórica de datos sintéticos entre `{result['inicio']}` y `{result['fin']}`, con zona horaria desconocida. El manifiesto y los artefactos operativos se generan localmente en `data/processed/rain-001/{result['lote']}/`.

## Auditoría

- {a['registros_origen']} registros de origen y {a['registros_esperados']} esperados. {a['disponible']} válidos, incluidos {a['ceros']} ceros.
- {a['faltante']} horas faltantes, {a['desconocido']} registros desconocidos, {a['inválido']} inválidos, {a['duplicados']} duplicados y {a['inversiones_cronologicas']} inversiones cronológicas.
- {i['estaciones_con_mediciones_validas']} de {i['estaciones_disponibles']} estaciones con registros válidos. {len(i['zonas_cubiertas'])} zonas cubiertas y {len(i['zonas_sin_cobertura'])} sin cobertura.

| Zona | Estación declarada | Umbral original (mm en 1 h) |
| --- | --- | ---: |
{coverage}

## Resultados

Las ventanas de 1, 3, 6, 12 y 24 horas usan etiquetas en `(t − ventana, t]`. Las primeras horas de las ventanas largas tienen cobertura parcial. Los umbrales de la muestra corresponden a una hora. Los valores diarios de eventos históricos se conservan como contexto de otra escala temporal.

| Estación | Total observado (mm) | Máx. 1 h | Máx. 3 h | Máx. 6 h | Máx. 12 h | Máx. 24 h |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
{maxima}

- {i['umbrales_originales']} umbrales originales. {i['umbrales_evaluables_zona_hora']} evaluaciones zona-hora comparables y {i['umbrales_no_evaluables_zona_hora']} sin comparación.
- {i['estados_zona_hora'].get('alcanzado', 0)} horas-zona con umbral alcanzado. {i['alertas_iniciadas']} episodios iniciados, {i['alertas_finalizadas']} finalizados y {i['condiciones_activas_al_corte']} condiciones activas al corte.
- El [informe JSON](RAIN-001.json) conserva las duraciones y la distribución territorial y diaria. Una condición continua cuenta como un episodio.

## Gráficas

{charts_list}

## Rendimiento local

Python {t['python']}. Lote completo {t['procesamiento_completo_ms']:.1f} ms, acumulaciones {t['acumulaciones_ms']:.1f} ms y evaluación de umbrales {t['evaluacion_umbrales_ms']:.1f} ms. Consulta de fotograma e historial en memoria, p50 {t['consulta_frame_e_historial_p50_ms']:.3f} ms y p95 {t['consulta_frame_e_historial_p95_ms']:.3f} ms en {t['consultas']} consultas. Artefactos operativos {result['bytes_operativos']:,} bytes.

Consulta la [guía del motor](../../intelligence/rainfall_monitor/README.md) para reproducir el lote y revisar la integración pendiente.
"""


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--processed", type=Path, default=Path("data/processed"))
    parser.add_argument("--raw", type=Path, default=Path("data/raw"))
    parser.add_argument("--config", type=Path, default=Path(__file__).parent / "config/v1.json")
    parser.add_argument("--output", type=Path, default=Path("data/processed/rain-001"))
    parser.add_argument("--reports", type=Path, default=Path("data/reports"))
    args = parser.parse_args()
    result = run(args.processed, args.raw, args.config, args.output, args.reports)
    print(args.output / result["lote"])


if __name__ == "__main__":
    main()
