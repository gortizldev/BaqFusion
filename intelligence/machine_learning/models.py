"""Candidate pipelines. Only declared scenario inputs reach the estimator."""

import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.dummy import DummyRegressor
from sklearn.ensemble import RandomForestRegressor
from sklearn.impute import SimpleImputer
from sklearn.linear_model import PoissonRegressor
from sklearn.neural_network import MLPRegressor
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

FEATURES = ("amenaza", "id_zona", "mes")
MODEL_CLASSES = {
    "dummy": DummyRegressor, "poisson": PoissonRegressor,
    "forest": RandomForestRegressor, "mlp": MLPRegressor,
}


def feature_frame(events: list[dict]) -> pd.DataFrame:
    return pd.DataFrame([{k: str(row[k]) if row[k] is not None else None for k in FEATURES}
                         for row in events], columns=list(FEATURES))


def pipeline(family: str, params: dict, seed: int) -> Pipeline:
    encoding = Pipeline([
        ("missing", SimpleImputer(missing_values=None, strategy="constant", fill_value="__faltante__")),
        ("one_hot", OneHotEncoder(handle_unknown="ignore", sparse_output=False)),
    ])
    preprocess = ColumnTransformer([("categorical", encoding, list(FEATURES))])
    common = {
        "dummy": {},
        "poisson": {"max_iter": 1000},
        "forest": {"random_state": seed, "n_jobs": 1},
        "mlp": {"random_state": seed, "activation": "relu", "solver": "lbfgs",
                "early_stopping": False, "max_iter": 1500, "max_fun": 20000},
    }
    # Keep binary dummy levels uncentered. MLP uses unit variance where available.
    scale = StandardScaler(with_mean=False) if family == "mlp" else "passthrough"
    estimator = MODEL_CLASSES[family](**common[family], **params)
    return Pipeline([("features", preprocess), ("scale", scale), ("model", estimator)])
