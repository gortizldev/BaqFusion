#!/usr/bin/env bash
# Ejecutar desde la raíz. Escribe un lote nuevo fuera de data/raw.
set -euo pipefail
if [[ $# -ne 1 || -e "$1" ]]; then
  printf 'Uso: bash backend/prepare_snapshot.sh /ruta/nueva\n' >&2
  exit 2
fi
baq_output=$(realpath -m "$1")
baq_raw=$(realpath data/raw)
if [[ "$baq_output" == "$baq_raw" || "$baq_output" == "$baq_raw/"* ]]; then
  printf 'La salida debe quedar fuera de data/raw.\n' >&2
  exit 2
fi
mkdir -m 700 "$baq_output"
python -m intelligence.data_processing.prepare --raw "$baq_raw" --output "$baq_output/data" \
  --reports "$baq_output/reports" --cutoff 2026-12-09 --inspection-days 365
python -m intelligence.risk_engine.batch --input "$baq_output/data" \
  --output "$baq_output/risk" --reports "$baq_output/reports" --attempted-at 2026-12-09T12:00:00+00:00
baq_risk=$(find "$baq_output/risk" -mindepth 1 -maxdepth 1 -type d)
python -m intelligence.prevention_planner.batch --data "$baq_output/data" --risk "$baq_risk" \
  --costs "$baq_raw/costos_referencia.csv" --output "$baq_output/plan" --reports "$baq_output/reports"
baq_plan=$(find "$baq_output/plan" -mindepth 1 -maxdepth 1 -type d)
printf 'export BAQ_DATA_PATH=%q\nexport BAQ_RISK_PATH=%q\nexport BAQ_PLAN_PATH=%q\n' \
  "$baq_output/data" "$baq_risk" "$baq_plan" > "$baq_output/snapshot.env"
printf 'Lote preparado. Carga las rutas con: source %q\n' "$baq_output/snapshot.env"
