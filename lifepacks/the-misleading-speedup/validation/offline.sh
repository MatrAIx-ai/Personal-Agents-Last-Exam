#!/usr/bin/env bash
# Offline only. Keep raw state under a new private output root, never inside a package.
set -euo pipefail
umask 022
pkg=$(cd "$(dirname "$0")/.." && pwd)
repo=$(cd "$pkg/../.." && pwd)
cd "$repo"
out=$(realpath -m "$1")
[[ ! -e "$out" && "$out/" != "$pkg/"* ]]
mkdir -m700 "$out"
exec > >(tee "$out/status.txt") 2>&1
export PYTHONDONTWRITEBYTECODE=1
test "$(node -v)" = v22.16.0
python -c 'import sys,importlib.metadata as m;assert sys.version_info[:3]==(3,12,13) and m.version("harbor")=="0.27.0"'
tool=scripts/lifepack
task="$pkg/tasks/the-misleading-speedup"
node "$tool/manifest.cjs" "$pkg" --check
python "$pkg/validation/boundary.py"
python "$pkg/authoring/history.py" >"$out/history.json"
python "$pkg/authoring/history.py" --check
node "$pkg/authoring/check.cjs"
node "$pkg/authoring/grader-check.cjs" >"$out/grader.txt"
tail -2 "$out/grader.txt"
python "$pkg/authoring/exact.py" | tee "$out/exact.txt"
python "$pkg/authoring/counterfactual.py" | tee "$out/counterfactual.txt"
python "$pkg/authoring/overcredit.py" "$repo" "$pkg" | tee "$out/overcredit.txt"
node "$tool/to-harbor.cjs" "$task" --out "$out/plain"
node "$tool/to-harbor.cjs" "$task" --out "$out/hinted" --hinted
node "$pkg/authoring/discovery.cjs" "$out/plain" "$out/hinted" >"$out/discovery.json"
python "$pkg/validation/reset3.py" "$out/plain" "$out/plain" "$out/hinted" >"$out/reset.txt"
grep 'PASS equivalent' "$out/reset.txt"
node "$tool/local-run.cjs" "$out/plain" --check |tee "$out/local.txt"
python "$pkg/validation/retain.py" "$out"
node "$pkg/validation/calibration.cjs" "$out" >"$out/calibration.json"
bash "$pkg/authoring/controls.sh" "$out/harbor" |tee "$out/controls.txt"
node "$tool/manifest.cjs" "$pkg" --check
echo PASS_OFFLINE
