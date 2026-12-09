"""Held-out permutation and Poisson contrasts on encoded inputs."""

import numpy as np
from sklearn.inspection import permutation_importance

from .evaluation import metrics
from .models import FEATURES


def explain(family: str, model, inputs, actual: np.ndarray, seed: int, repeats: int) -> dict:
    if family == "poisson":
        names = model.named_steps["features"].get_feature_names_out()
        estimator = model.named_steps["model"]
        return {
            "intercept_log": float(estimator.intercept_),
            "coefficients": {
                str(name): {"log": float(coef), "multiplicador": float(np.exp(coef))}
                for name, coef in zip(names, estimator.coef_)
            },
        }

    def score(estimator, values, target) -> float:
        return -metrics(target, estimator.predict(values))["mae"]

    importance = permutation_importance(
        model, inputs, actual, n_repeats=repeats, random_state=seed, scoring=score, n_jobs=1,
    )
    return {
        "permutation_delta_mae": {
            feature: {"mean": float(avg), "std": float(std)}
            for feature, avg, std in zip(FEATURES, importance.importances_mean, importance.importances_std)
        },
    }
