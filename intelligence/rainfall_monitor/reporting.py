from pathlib import Path

from .replay import Frame, Replay


def charts(path: Path, replay: Replay, frames: tuple[Frame, ...], layers: dict,
           summary: dict) -> None:
    import matplotlib
    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    def finish(fig, name, title):
        fig.suptitle(f"{title} · muestra sintética")
        fig.savefig(path / f"{name}.png", dpi=130)
        plt.close(fig)

    hours = replay.hours
    ticks = hours[::max(24, len(hours) // 6)]

    def set_time_axis(ax):
        ax.set_xticks(ticks, [when.strftime("%d/%m") for when in ticks])
        ax.set_xlabel("Septiembre de 2026 · zona horaria desconocida")

    stations = sorted(replay.stations)
    colors = dict(zip(stations, plt.get_cmap("tab10").colors, strict=False))
    hourly = {station: [] for station in stations}
    daily = {station: [] for station in stations}
    for frame in frames:
        for obs in frame.observaciones:
            hourly[obs.id_estacion].append(obs.lluvia_mm)
        for item in frame.acumulaciones:
            if item.ventana_horas == 24:
                daily[item.id_estacion].append(item.lluvia_mm)

    for name, title, series in (
        ("01-lluvia-horaria", "Precipitación horaria por estación", hourly),
        ("02-acumulacion-24h", "Acumulación móvil de 24 horas", daily),
    ):
        fig, ax = plt.subplots(figsize=(11, 4), layout="constrained")
        for station, values in series.items():
            if values:
                ax.plot(hours, values, label=station, color=colors[station], linewidth=1)
        ax.set_ylabel("Precipitación (mm)")
        set_time_axis(ax)
        ax.legend()
        finish(fig, name, title)

    totals = summary["precipitacion_total_observada_mm"]
    fig, ax = plt.subplots(figsize=(8, 4), layout="constrained")
    observed = [station for station in stations if totals[station] is not None]
    ax.bar(observed, [totals[station] for station in observed],
           color=[colors[station] for station in observed])
    ax.set(ylabel="Total observado (mm)", xlabel="Estación")
    finish(fig, "03-comparacion-estaciones", "Precipitación total observada por estación")

    fig, axes = plt.subplots(len(stations), 1, figsize=(11, 8), sharex=True,
                             layout="constrained", squeeze=False)
    for station, ax in zip(stations, axes[:, 0]):
        ax.plot(hours, hourly[station], label=station, color=colors[station], linewidth=1)
        lines = {}
        for zone, linked in replay.coverage.items():
            value = replay.zones[zone].valor
            if station in linked and value is not None:
                lines.setdefault(value, []).append(zone)
        for value, zones in sorted(lines.items()):
            ax.axhline(value, linestyle="--", linewidth=1, label=f"{value:g} mm/h · {', '.join(zones)}")
        ax.set_ylabel("mm en 1 h")
        ax.legend(loc="upper right", fontsize=7)
    set_time_axis(axes[-1, 0])
    finish(fig, "04-umbrales", "Acumulación de una hora y umbrales territoriales")

    fig, ax = plt.subplots(figsize=(11, 4), layout="constrained")
    ax.step(hours, [sum(item.estado == "alcanzado" for item in f.evaluaciones) for f in frames],
            where="post", label="Zonas con umbral alcanzado")
    ax.set_ylabel("Condiciones activas")
    set_time_axis(ax)
    ax.legend()
    finish(fig, "05-condiciones", "Distribución temporal de condiciones simuladas")

    fig, ax = plt.subplots(figsize=(9, 8), layout="constrained")
    for feature in layers["zonas"]["features"]:
        geo = feature["geometry"]
        polygons = [geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]
        props = feature["properties"]
        linked = props["estaciones"]
        color = colors.get(linked[0], "#b0b0b0") if len(linked) == 1 else "#b0b0b0"
        for rings in polygons:
            x, y = zip(*rings[0])
            ax.fill(x, y, facecolor=color, edgecolor=color, alpha=.22)
    for station in replay.stations.values():
        count = sum(station.id_estacion in linked for linked in replay.coverage.values())
        description = "zona declarada" if count == 1 else "zonas declaradas"
        ax.scatter(station.longitud, station.latitud, color=colors[station.id_estacion],
                   label=f"{station.id_estacion} · {count} {description}")
    ax.legend()
    ax.set(xlabel="Longitud (°)", ylabel="Latitud (°)", aspect="equal")
    finish(fig, "06-cobertura", "Estaciones y cobertura territorial declarada")
