#!/usr/bin/env bash
# Escribe un lote nuevo y conserva los originales.
set -euo pipefail
usage() {
  printf 'Uso: bash backend/prepare_snapshot.sh [--raw /ruta/sample] [--with-ml] /ruta/nueva\n' >&2
  exit 2
}

baq_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd -P)
baq_raw="$baq_root/data/raw"
baq_with_ml=false
while [[ $# -gt 0 ]]; do
  case "$1" in
    --raw)
      [[ $# -ge 2 ]] || usage
      baq_raw=$2
      shift 2
      ;;
    --with-ml)
      baq_with_ml=true
      shift
      ;;
    --)
      shift
      break
      ;;
    -*) usage ;;
    *) break ;;
  esac
done
[[ $# -eq 1 && ! -e "$1" && ! -L "$1" ]] || usage
baq_output=$(realpath -m "$1")
baq_raw=$(realpath -m "$baq_raw")
if [[ "$baq_output" == "$baq_raw" || "$baq_output" == "$baq_raw/"* ||
      "$baq_output" == "$baq_root/data/raw/"* ]]; then
  printf 'La salida debe quedar fuera de los directorios de originales.\n' >&2
  exit 2
fi
if [[ ! -r "$baq_raw/costos_referencia.csv" ]]; then
  printf 'Falta costos_referencia.csv. Indica con --raw el directorio del sample sintético del reto.\n' >&2
  exit 2
fi

cd "$baq_root"
umask 077
mkdir -m 700 "$baq_output"
python -m intelligence.data_processing.prepare --raw "$baq_raw" --output "$baq_output/data" \
  --reports "$baq_output/reports" --cutoff 2026-12-09 --inspection-days 365
python -m intelligence.risk_engine.batch --input "$baq_output/data" \
  --output "$baq_output/risk" --reports "$baq_output/reports" --attempted-at 2026-12-09T12:00:00+00:00
shopt -s nullglob
baq_risk=("$baq_output"/risk/*/manifiesto.json)
[[ ${#baq_risk[@]} -eq 1 ]] || { printf 'Se esperaba un snapshot RISK-001.\n' >&2; exit 1; }
python -m intelligence.prevention_planner.batch --data "$baq_output/data" --risk "${baq_risk[0]%/*}" \
  --costs "$baq_raw/costos_referencia.csv" --output "$baq_output/plan" --reports "$baq_output/reports"
baq_plan=("$baq_output"/plan/*/manifiesto.json)
[[ ${#baq_plan[@]} -eq 1 ]] || { printf 'Se esperaba un snapshot PLAN-001.\n' >&2; exit 1; }

baq_ml_report="$baq_root/data/reports/ML-001.json"
baq_ml_plots="$baq_root/ml/evaluation/ML-001"
if "$baq_with_ml"; then
  baq_ml_report="$baq_output/reports/ML-001.json"
  baq_ml_plots="$baq_output/plots"
  MPLBACKEND=Agg MPLCONFIGDIR="$baq_output/matplotlib-cache" python -m intelligence.machine_learning.training \
    --data "$baq_output/data" --models "$baq_output/models" \
    --reports "$baq_output/reports" --plots "$baq_ml_plots"
fi
printf 'export BAQ_DATA_PATH=%q\nexport BAQ_RISK_PATH=%q\nexport BAQ_PLAN_PATH=%q\nexport BAQ_ML_REPORT_PATH=%q\nexport BAQ_ML_PLOTS_PATH=%q\n' \
  "$baq_output/data" "${baq_risk[0]%/*}" "${baq_plan[0]%/*}" "$baq_ml_report" "$baq_ml_plots" \
  > "$baq_output/snapshot.env"
printf 'Lote preparado. Carga las rutas con: source %q\n' "$baq_output/snapshot.env"
