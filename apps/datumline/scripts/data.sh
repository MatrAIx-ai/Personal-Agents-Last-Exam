#!/bin/sh
# Rebuild catalog, real station photos, provenance manifests, and env-real-data reports from local cache.
set -eu
A=apps/datumline
R=skills/env/skills/env-real-data/scripts
PY=.artifacts/venv/bin/python3
if [ ! -x "$PY" ]; then PY=python3; fi
export PYTHONDONTWRITEBYTECODE=1

"$PY" "$A/scripts/collect_noaa.py"
"$PY" "$A/scripts/build_catalog.py"
"$PY" "$R/collect_stats.py" --app "$A" --raw .artifacts/raw_v2 --parsed .artifacts/parsed_v2.jsonl --write

run_check() {
  "$PY" "$R/check_real_data.py" --app "$A" --json "$A/evidence/data/result.json" --html "$A/evidence/data/real-data-report.html" >"$A/evidence/data/real-data-report.md"
  cp "$A/evidence/data/real-data-report.md" "$A/evidence/data/check.txt"
}

run_check || "$PY" "$A/scripts/examples.py"
"$PY" "$A/scripts/examples.py"
run_check
tail -5 "$A/evidence/data/real-data-report.md"
