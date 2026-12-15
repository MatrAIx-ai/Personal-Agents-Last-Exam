#!/bin/sh
# From the repository root, with python3, Pillow, Playwright and Chrome.
set -eu
A=apps/datumline
R=skills/env/skills/env-real-data/scripts
export PYTHONDONTWRITEBYTECODE=1
for step in collect secondary products catalog;do python3 "$A/scripts/$step.py"; done
node "$A/scripts/generate_synthetic.cjs"
python3 "$A/scripts/evidence.py"
python3 "$R/collect_stats.py" --app "$A" --raw .artifacts/raw --parsed .artifacts/parsed --write
check(){
 python3 "$R/check_real_data.py" --app "$A" --json "$A/evidence/data/result.json" --html "$A/evidence/data/real-data-report.html" >"$A/evidence/data/check.txt"
}
# First pass identifies the hash-selected samples. Final pass is mandatory.
check || python3 "$A/scripts/examples.py"
check
tail -3 "$A/evidence/data/check.txt"
