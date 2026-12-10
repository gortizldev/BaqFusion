from dataclasses import dataclass
import json
from os import environ
from pathlib import Path


def _parse_citizen_tokens(raw: str) -> tuple[tuple[str, str], ...]:
    text = raw.strip()
    if not text:
        return ()
    if text.startswith("{"):
        parsed = json.loads(text)
        return tuple(
            (str(k).strip(), str(v).strip())
            for k, v in parsed.items()
            if str(k).strip() and str(v).strip()
        )
    pairs: list[tuple[str, str]] = []
    for chunk in text.split(","):
        if "=" not in chunk:
            continue
        cid, tok = chunk.split("=", 1)
        cid, tok = cid.strip(), tok.strip()
        if cid and tok:
            pairs.append((cid, tok))
    return tuple(pairs)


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
    citizen_tokens: tuple[tuple[str, str], ...] = ()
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
            _parse_citizen_tokens(environ.get("BAQ_CITIZEN_TOKENS", "")),
            max(1, int(environ.get("BAQ_ALERTS_RATE_LIMIT", "30"))),
        )
