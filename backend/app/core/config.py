from dataclasses import dataclass
from os import environ
from pathlib import Path


@dataclass(frozen=True)
class Settings:
    data: Path
    risk: Path
    plan: Path
    token: str = ""
    origins: tuple[str, ...] = ()
    ml_report: Path = Path("data/reports/ML-001.json")
    ml_plots: Path = Path("ml/evaluation/ML-001")
    field_db: Path = Path("data/runtime/field_visits.sqlite3")
    alerts_db: Path = Path("data/runtime/alerts.sqlite3")
    alerts_rate_limit_per_min: int = 30

    @classmethod
    def from_env(cls):
        return cls(
            Path(environ.get("BAQ_DATA_PATH", "data/processed")),
            Path(environ.get("BAQ_RISK_PATH", "data/processed/risk-001/current")),
            Path(environ.get("BAQ_PLAN_PATH", "data/processed/plan-001/current")),
            environ.get("BAQ_OFFICIAL_TOKEN", ""),
            tuple(origin.strip() for origin in environ.get("BAQ_CORS_ORIGINS", "").split(",")
                  if origin.strip() and origin.strip() != "*"),
            Path(environ.get("BAQ_ML_REPORT_PATH", "data/reports/ML-001.json")),
            Path(environ.get("BAQ_ML_PLOTS_PATH", "ml/evaluation/ML-001")),
            Path(environ.get("BAQ_FIELD_DB_PATH", "data/runtime/field_visits.sqlite3")),
            Path(environ.get("BAQ_ALERTS_DB_PATH", "data/runtime/alerts.sqlite3")),
            max(1, int(environ.get("BAQ_ALERTS_RATE_LIMIT", "30"))),
        )
