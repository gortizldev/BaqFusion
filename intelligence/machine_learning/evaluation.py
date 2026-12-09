"""Count prediction policy and common evaluation metrics."""

from time import perf_counter

import numpy as np


def metrics(actual: np.ndarray, raw: np.ndarray) -> dict:
    if not np.isfinite(raw).all():
        raise ValueError("El modelo produjo estimaciones no finitas.")
    estimates = np.maximum(raw, 0)
    errors = estimates - actual
    squared_error = float(np.mean(errors ** 2))
    variance = float(np.var(actual))
    return {
        "n": len(actual), "mae": float(np.mean(np.abs(errors))),
        "rmse": squared_error ** 0.5, "r2": 1 - squared_error / variance if variance > 0 else None,
        "mean_error": float(np.mean(errors)),
        "negative_predictions": int(np.sum(raw < 0)),
        "mae_before_clipping": float(np.mean(np.abs(raw - actual))),
        "rmse_before_clipping": float(np.mean((raw - actual) ** 2)) ** 0.5,
    }


def timed_predict(model, inputs) -> tuple[np.ndarray, float]:
    start = perf_counter()
    prediction = model.predict(inputs)
    return prediction, perf_counter() - start
