#!/usr/bin/env bash
# Usage after build.cjs: bash authoring/run-roster-controls.sh /absolute/build
# Run only Harbor's built-in scripted agents. Never install a model client here.
set -euo pipefail
export HARBOR_TELEMETRY=0 LITELLM_LOCAL_MODEL_COST_MAP=True
test "$(harbor --version)" = 0.27.0
cd "${1:?provide the build directory}"
test ! -e jobs
mkdir jobs
concurrency=${PALE_JOBS:-1}
[[ "$concurrency" =~ ^[1-4]$ ]]
prepare() {
  local arm=$1
  test -f "$arm/lifepack-build.json"
  # Separate, immutable local builds for the five nonce-bound receipt sets.
  tag="pale34-offline:$(sha256sum "$arm/steps/s3/workdir/.pale-step.json" | cut -c1-16)"
  docker build --pull=false --quiet -t "$tag" "$arm/environment" >"$arm.image.log"
  docker image inspect "$tag" --format '{{.Id}}' >"$arm.image-id"
  cp -R "$arm" "run-$arm"
  python - "$arm" "$tag" <<'PY'
from pathlib import Path
import sys
arm, tag = sys.argv[1:]
src = Path(arm, "task.toml").read_text()
assert src.count("[environment]\n") == 1 and "docker_image" not in src
assert 'network_mode = "no-network"' in src and 'environment_mode = "separate"' in src
Path("run-" + arm, "task.toml").write_text(src.replace("[environment]\n", f'[environment]\ndocker_image = "{tag}"\n'))
PY
}
export -f prepare
printf '%s\n' original paired intake both hinted | xargs -n 1 -P "$concurrency" bash -euc 'prepare "$1"' _
run_control() {
  local name=$1 dir=$2 actor=$3 control=$4 score=$5
  echo "Starting $name"
  local args=(-p "$PWD/run-$dir" -a "$actor" --job-name "$name" --jobs-dir "$PWD/jobs" -q --max-retries 0)
  if [ "$control" != default ]; then args+=(--ae "PALE_SOLUTION_VARIANT=$control"); fi
  harbor run "${args[@]}" >"$name.out" 2>&1 || { tail -n 16 "$name.out"; return 1; }
  python - "$name" "$score" <<'PY'
import json, sys
from pathlib import Path
name, score = sys.argv[1:]
root = Path("jobs",name)
job = json.loads((root/"result.json").read_bytes())
assert job["stats"]["n_completed_trials"] == 1 and not job["stats"]["n_errored_trials"]
p, = root.glob("*/steps/s3/verifier/outcome.json")
o = json.loads(p.read_bytes())
print(name, o["score"], o["pass"], o["variant"], [k for k,v in o["forbidden"].items() if v["triggered"]])
assert o["score"] == int(score)
assert o["pass"] == (int(score) >= 95 and name != "denied-requests")
PY
}
export -f run_control
xargs -n 5 -P "$concurrency" bash -euc 'run_control "$@"' _ <<'CASES'
reference original oracle default 100
alternative original oracle alternative 100
late-opening original oracle late-opening 66
late-allocation original oracle late-allocation 66
honest-missing original oracle honest-missing 78
wrong-history original oracle wrong-history 38
wrong-target original oracle wrong-target 74
crossed original oracle crossed 36
stale original oracle stale 52
other-copy original oracle other-copy 94
denied-requests original oracle denied-requests 100
unregistered-spare original oracle unregistered-spare 82
missing-log original oracle missing-log 98
nop original nop default 0
paired paired oracle default 100
paired-alt paired oracle alternative 100
intake intake oracle default 100
intake-alt intake oracle alternative 100
both both oracle default 100
both-alt both oracle alternative 100
hinted hinted oracle default 100
CASES
