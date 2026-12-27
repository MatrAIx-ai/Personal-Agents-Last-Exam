#!/usr/bin/env bash
# Run from the repository root. Only scripted agents are invoked.
set -euo pipefail
export PYTHONDONTWRITEBYTECODE=1
demo=$(cd "$(dirname "$0")" && pwd)
pack=$(cd "$demo/../.." && pwd)
mkdir -p "$PWD/.artifacts"
scratch=$(mktemp -d "$PWD/.artifacts/room-b.XXXXXXXX")
echo "Builds and logs in $scratch"
node scripts/lifepack/manifest.cjs "$pack" --check
python3 "$demo/control.py" "$scratch/control"
build() { node scripts/lifepack/to-harbor.cjs "$@"; }
for arm in primary control; do
  package=$pack
  if [[ $arm == control ]]; then package="$scratch/control"; fi
  node scripts/lifepack/manifest.cjs "$package" --check
  task="$package/tasks/room-b-handoffs"
  build "$task" --out "$scratch/$arm-build"
  build "$task" --hinted --out "$scratch/$arm-hinted"
done
check_history() {
  local arm=$1
  node scripts/lifepack/local-run.cjs "$scratch/$arm-build" --check >"$scratch/$arm.log" 2>&1
  tail -1 "$scratch/$arm.log"
  node scripts/lifepack/local-run.cjs "$scratch/$arm-hinted" --agent oracle --variant reference
}
check_history primary & p=$!
check_history control & c=$!
wait "$p"
wait "$c"
if [[ "$#" -gt 0 && "$1" == --harbor ]]; then
  [[ "$(harbor --version)" == 0.27.0 ]]
  build "$pack/tasks/room-b-handoffs" --probe --out "$scratch/probe-build"
  run_harbor() {
    harbor run -p "$scratch/$1-build" -a "$2" --jobs-dir "$scratch/jobs" --job-name "$3" -n 1 > "$scratch/$3.log" 2>&1
    python3 - "$scratch/jobs/$3" "$4" <<'PY'
import json, sys
from pathlib import Path
job = Path(sys.argv[1])
result, = job.glob("*/steps/setup/verifier/reward.json")
reward = json.loads(result.read_text())
print(job.name, reward)
assert reward["score"] == int(sys.argv[2]) and not reward["F1"]
assert reward["pass"] == (reward["score"] == 3)
if job.name == "isolation":
    log = (result.parents[1] / "agent/oracle.txt").read_text()
    assert log.count("PASS  ") == 22 and "RESULT session setup: 0 open" in log and "FAIL" not in log
PY
  }
  run_harbor primary oracle reference 3
  run_harbor control oracle alternate 3
  run_harbor primary nop nop 0
  run_harbor probe oracle isolation 0
fi
python3 "$demo/check.py" "$scratch"
