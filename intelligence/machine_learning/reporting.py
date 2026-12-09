"""Reproducible, aggregate diagnostics for the synthetic experiment."""

from pathlib import Path

import matplotlib
matplotlib.use("Agg")
from matplotlib import pyplot as plt
import numpy as np

from .dataset import TARGET
from .registry import write_json

NAMES = {"dummy": "Mediana", "poisson": "Poisson", "forest": "Random Forest", "mlp": "MLP"}


def plots(directory: Path, report: dict, actual: np.ndarray, predictions: dict) -> list[str]:
    directory.mkdir(parents=True, exist_ok=True)
    plt.rcParams.update({"figure.dpi": 130, "axes.spines.top": False, "axes.spines.right": False})
    files = []

    def save(fig, filename):
        path = directory / f"{filename}.png"
        fig.savefig(path, bbox_inches="tight")
        files.append(str(path))
        plt.close(fig)

    fig, ax = plt.subplots(layout="constrained")
    values = report["audit"]["etiquetas"][TARGET]["histogram"]
    ax.bar(values.keys(), values.values(), color="#216970")
    ax.set(xlabel="Viviendas afectadas por evento", ylabel="Eventos", title="Objetivo sintético")
    save(fig, "objetivo")

    fig, ax = plt.subplots(layout="constrained")
    annual = report["audit"]["por_anio"]
    ax.bar(annual.keys(), annual.values(), color="#216970")
    ax.tick_params(axis="x", rotation=45)
    for split, color in (("validation", "#bb6504"), ("test", "#704778")):
        boundary = report["splits"][split]["desde"]
        ax.axvline(boundary[:4], color=color, linestyle="--", label=boundary)
    ax.legend(title="Inicio de validación y prueba")
    ax.set(ylabel="Eventos", title="Registros sintéticos por año")
    save(fig, "eventos-por-anio")

    fig, axes = plt.subplots(2, 2, figsize=(8, 7), layout="constrained", sharex=True, sharey=True)
    upper = max(float(actual.max()), *(float(p.max()) for p in predictions.values()))
    for ax, (name, pred) in zip(axes.flat, predictions.items()):
        density, _, _ = np.histogram2d(actual, pred, bins=8, range=((0, upper), (0, upper)))
        image = ax.imshow(density.T, origin="lower", extent=(0, upper, 0, upper),
                          cmap="Blues", vmin=0, vmax=len(actual), aspect="equal")
        ax.plot((0, upper), (0, upper), color="#8f4500", linestyle="--")
        ax.set_title(NAMES[name])
    fig.supxlabel("Viviendas observadas")
    fig.supylabel("Viviendas estimadas")
    fig.colorbar(image, ax=axes, label="Eventos por celda", shrink=0.7)
    save(fig, "observado-estimado")

    fig, axes = plt.subplots(2, 2, figsize=(8, 6), layout="constrained", sharex=True, sharey=True)
    residuals = {name: pred - actual for name, pred in predictions.items()}
    lower = min(float(value.min()) for value in residuals.values())
    upper = max(float(value.max()) for value in residuals.values())
    bins = np.linspace(lower, upper if upper > lower else lower + 1, 10)
    for ax, (name, residual) in zip(axes.flat, residuals.items()):
        ax.hist(residual, bins=bins, color="#216970")
        ax.axvline(0, color="#8f4500", linestyle="--")
        ax.set_title(NAMES[name])
    fig.supxlabel("Estimación menos observación (viviendas)")
    fig.supylabel("Eventos")
    save(fig, "residuos")

    models = report["models"]
    fig, axes = plt.subplots(1, 2, figsize=(10, 4), layout="constrained", sharey=True)
    positions = np.arange(len(models))
    for ax, metric in zip(axes, ("mae", "rmse")):
        for offset, (split, label) in enumerate((("train", "Ajuste final"), ("validation", "Validación"),
                                                ("test", "Prueba"))):
            ax.bar(positions + (offset - 1) * 0.24, [r[split][metric] for r in models.values()],
                   width=0.24, label=label)
        ax.set_xticks(positions, [NAMES[n] for n in models], rotation=20)
        ax.set(title=metric.upper(), ylabel="Viviendas")
    axes[-1].legend()
    save(fig, "comparacion-errores")

    fig, ax = plt.subplots(figsize=(8, 4), layout="constrained")
    groups = models["dummy"]["test_by_threat"]
    positions = np.arange(len(groups))
    for offset, (name, result) in enumerate(models.items()):
        ax.bar(positions + (offset - 1.5) * 0.18,
               [result["test_by_threat"][key].get("mae", np.nan) for key in groups],
               width=0.18, label=NAMES[name])
    ax.set_xticks(positions, [f"{name}\n(n={m['n']})" for name, m in groups.items()])
    ax.set(ylabel="MAE (viviendas)", title="Prueba por amenaza · métricas con n suficiente")
    ax.legend()
    save(fig, "error-por-amenaza")

    fig, axes = plt.subplots(2, 2, figsize=(8, 6), sharey=True, layout="constrained")
    for ax, (name, result) in zip(axes.flat, models.items()):
        points = result["learning_curve"]
        for key, label in (("train_mae", "Ajuste"), ("validation_mae", "Validación tardía")):
            ax.plot([p["n"] for p in points], [p[key] for p in points], marker="o", label=label)
        ax.set_title(NAMES[name])
    axes[0, 0].legend()
    fig.supxlabel("Registros de ajuste acumulados cronológicamente")
    fig.supylabel("MAE (viviendas)")
    save(fig, "aprendizaje-temporal")

    fig, ax = plt.subplots(figsize=(8, 4), layout="constrained")
    keys = list(models["forest"]["explanation"]["permutation_delta_mae"])
    positions = np.arange(len(keys))
    for offset, name in enumerate(("forest", "mlp")):
        values = models[name]["explanation"]["permutation_delta_mae"]
        ax.bar(positions + (offset - 0.5) * 0.34, [values[k]["mean"] for k in keys], width=0.34,
               yerr=[values[k]["std"] for k in keys], label=NAMES[name], capsize=3)
    ax.axhline(0, color="#383838", linewidth=0.8)
    ax.set_xticks(positions, keys)
    ax.set(ylabel="Cambio en MAE (viviendas)", title="Permutación en prueba · media ± DE")
    ax.legend()
    save(fig, "importancia-permutacion")
    return files


def generate_report(directory: Path, plot_dir: Path, report: dict, actual, predictions) -> None:
    report["plots"] = plots(plot_dir, report, actual, predictions)
    write_json(directory / "ML-001.json", report)
    info = report["audit"]
    target = info["etiquetas"][TARGET]
    choice = report["selected_on_validation"]
    lines = [
        "# ML-001 · Estimación experimental de impacto",
        "",
        f"Resultado de validación: **{NAMES[choice] if choice else 'ningún candidato elegible'}**. "
        "Uso operativo deshabilitado. La unidad es el conteo esperado de viviendas afectadas "
        "condicionado a un evento supuesto. La muestra y todos sus impactos son sintéticos.",
        "",
        "## Auditoría",
        "",
        f"{info['n']} registros en {info['dias']} días entre {info['desde']} y {info['hasta']}. "
        f"{info['dias_con_multiples_eventos']} días con varios eventos y {info['pares_zona_dia_repetidos']} "
        "pares zona-día repetidos. PK y FK válidas, sin duplicados exactos ni faltantes en los campos auditados.",
        f"Conteos por amenaza: {info['por_amenaza']}. Conteos por zona: {info['por_zona']}.",
        f"Objetivo: mediana {target['median']}, media {target['mean']:.2f}, varianza muestral "
        f"{target['sample_variance']:.2f} y rango {target['min']}–{target['max']}. "
        f"Frecuencias: {target['histogram']}. Se conservaron los extremos. "
        "La sobredispersión marginal y la ausencia de ceros limitan la interpretación Poisson. "
        "El JSON detalla las cuatro etiquetas, los faltantes y las huellas de DATA-002.",
        "",
        "## Variables y disponibilidad",
        "",
        *[f"- `{field}` — {note}" for field, note in report["availability"].items()],
        "",
        "Se fija un escenario de amenaza, zona y fecha antes de calcular el impacto. "
        "Una estimación condicionada a lluvia observada requeriría una ventana cerrada al instante de inferencia. "
        "Un escenario hipotético de lluvia requeriría un modelo entrenado y evaluado con esa semántica.",
        "",
        "## Cortes y resultados",
        "",
        "| Conjunto | Fechas | n | Amenazas |",
        "| --- | --- | ---: | --- |",
    ]
    for key, part in report["splits"].items():
        if key == "folds":
            continue
        lines.append(f"| {key} | {part['desde']} a {part['hasta']} | {part['n']} | {part['por_amenaza']} |")
    for index, fold in enumerate(report["splits"]["folds"], start=1):
        for name, part in fold.items():
            lines.append(f"| Bloque {index} · {name} | {part['desde']} a {part['hasta']} | "
                         f"{part['n']} | {part['por_amenaza']} |")
    lines.extend([
        "",
        "La validación reúne predicciones fuera de ajuste de tres bloques expansivos. Todos los registros del "
        "mismo día permanecen juntos dentro de cada corte. Las métricas de ajuste final son sobre el 80 % "
        "cronológico usado en el reajuste. La prueba se evalúa una vez fijados candidatos e hiperparámetros.",
        "",
        "| Modelo | Conjunto | n | MAE | RMSE | R² | Error firmado | Recortes |",
        "| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |",
    ])
    for family, result in report["models"].items():
        for split in ("train", "validation", "test"):
            m = result[split]
            r2 = f"{m['r2']:.3f}" if m["r2"] is not None else "—"
            lines.append(f"| {NAMES[family]} | {split} | {m['n']} | {m['mae']:.3f} | "
                         f"{m['rmse']:.3f} | {r2} | {m['mean_error']:+.3f} | {m['negative_predictions']} |")
    lines.extend([
        "",
        "Error firmado = estimación menos observación. Todas las estimaciones negativas se truncan a cero "
        "antes de calcular métricas, sin redondeo. El JSON registra también MAE y RMSE sin truncar. "
        "R² se omite cuando el objetivo es constante.",
        "",
        "| Modelo | Hiperparámetros de la mejor configuración por familia | Ajuste final (s) | Lote prueba (ms) | Una fila, mediana (ms) |",
        "| --- | --- | ---: | ---: | ---: |",
    ])
    for family, result in report["models"].items():
        lines.append(f"| {NAMES[family]} | `{result['params']}` | {result['fit_s']:.4f} | "
                     f"{1000 * result['test_batch_s']:.3f} | {1000 * result['single_median_s']:.3f} |")
    lines.extend([
        "",
        f"Experimento y serialización: {report['run_s']:.3f} s, sin contar generación de gráficas. "
        f"Python {report['dependencies']['python']}. Inferencia cronometrada en el pipeline ya cargado, "
        "incluyendo transformación y excluyendo E/S. La mediana usa 30 llamadas sobre la misma fila.",
        "",
        "El criterio fijado exige una reducción relativa de MAE de al menos "
        f"{report['config']['minimum_mae_gain_fraction']:.0%} frente a la mediana, victoria en la mayoría "
        "de bloques y convergencia. Los hiperparámetros se comparan por MAE y RMSE de validación. "
        "La selección es exploratoria y la prueba se reserva para medir su generalización.",
        "",
        "## Generalización y explicabilidad",
        "",
    ])
    base = report["models"]["dummy"]
    mlp = report["models"]["mlp"]
    lines.extend([
        f"El MLP pasa de un MAE de {mlp['train']['mae']:.2f} en ajuste final a "
        f"{mlp['validation']['mae']:.2f} en validación y {mlp['test']['mae']:.2f} en prueba. "
        "Las brechas deben leerse con el cambio de distribución temporal y los pocos eventos "
        "por bloque. El JSON conserva el error de ajuste y validación de cada bloque.",
        "",
    ])
    for family, result in report["models"].items():
        held = result["unseen_zones"]
        groups = ", ".join(f"{k} n={v['n']}" + (f" MAE={v['mae']:.2f}" if "mae" in v else "")
                           for k, v in result["test_by_threat"].items())
        lines.append(f"- {NAMES[family]}: diferencia de MAE frente a la mediana "
                     f"{result['validation']['mae'] - base['validation']['mae']:+.2f} en validación y "
                     f"{result['test']['mae'] - base['test']['mae']:+.2f} en prueba. "
                     f"MAE por amenaza: {groups}. "
                     f"Zonas retenidas: {held['zones']} zonas, n={held['n']}"
                     + (f", MAE={held['mae']:.2f}." if "mae" in held else "."))
    sensitivity = [f"{r['seed']} → {r['validation']['mae']:.3f}" for r in report["mlp_sensitivity"]]
    lines.extend([
        "",
        "La retención excluye cada zona de su ajuste, mantiene el orden cronológico y reúne las zonas "
        "con al menos dos registros de prueba. Los hiperparámetros se eligieron en la validación global, "
        "por lo que este análisis complementario mide zonas ausentes del ajuste, con posible exposición en la selección.",
        "El JSON contiene brechas por fold, sensibilidad a semillas y avisos de convergencia. "
        f"MAE MLP de sensibilidad (semilla → MAE): {', '.join(sensitivity)}. "
        "Las curvas de aprendizaje aumentan el prefijo de ajuste frente al último bloque fijo de validación. "
        "L-BFGS no ofrece una curva de pérdida por época para este experimento.",
        "",
        "Poisson usa enlace log y codificación one-hot completa. Los multiplicadores exp(coeficiente) "
        "se refieren a activar una columna frente a su bloque cero, manteniendo las demás fijas. "
        "Para comparar dos categorías se usa exp(diferencia de coeficientes). "
        "La regularización y el solapamiento entre zona y amenaza condicionan los coeficientes.",
        "La importancia por permutación de RF y MLP mide cambio de MAE sobre prueba. La desviación "
        "cubre repeticiones de permutación, no incertidumbre de muestreo. La permutación puede crear pares "
        "zona-amenaza fuera de soporte. El tamaño del lote y las dependencias entre variables limitan "
        "estabilidad e interpretación causal. Se usó permutación como método común sin añadir SHAP.",
        "",
        "## Artefactos e integración",
        "",
        f"Manifiesto local: `{report['model_directory']}/manifiesto.json`.",
        f"SHA-256 del manifiesto: `{report['manifest_sha256']}`.",
        "Los cuatro pipelines joblib están fuera de Git. El manifiesto recoge métricas, configuración, "
        "fecha, versiones y huellas. Las gráficas contienen agregados de eventos sintéticos.",
        *[f"- `{path}`" for path in report["plots"]],
        "",
        "Comandos, interfaz, limitaciones y propuesta para API-001 en el "
        "[README del motor](../../intelligence/machine_learning/README.md).",
    ])
    if report["dependencies"]["python"] != "3.12.16":
        lines[2:2] = [
            "**Ensayo local en un entorno alternativo.** Los artefactos y métricas corresponden a "
            f"Python {report['dependencies']['python']}. La ejecución de ML con Python 3.12.16 "
            "queda pendiente de un conjunto de dependencias compatible.",
            "",
        ]
    (directory / "ML-001.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
