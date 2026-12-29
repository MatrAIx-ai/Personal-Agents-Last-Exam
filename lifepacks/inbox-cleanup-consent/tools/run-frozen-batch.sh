#!/usr/bin/env bash
# Usage: PALE_INFRA=/checkout tools/run-frozen-batch.sh OUTPUT [--list|--dry-run|--controls-only]
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
case ${1:-} in
  --list|--dry-run) mode=$1; out=${2:-OUTPUT} ;;
  *) out=${1:?supply a new output directory}; mode=${2:-official} ;;
esac
case "$mode" in --list|--dry-run|--controls-only|official) ;; *) exit 2 ;; esac
freeze="$pkg/freeze.json"
setting() { python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))[sys.argv[2]][sys.argv[3]])' "$freeze" "$1" "$2"; }
runs() {
  python3 - "$freeze" <<'PY'
import json,sys
n = json.load(open(sys.argv[1]))["official"]
for kind, count in n.items():
    print(*(f"{kind}-{i+1}" for i in range(count)), sep="\n")
PY
}
if [[ "$mode" == --list ]]; then
  runs
  python3 - "$freeze" <<'PYTHON'
import json, sys
freeze = json.load(open(sys.argv[1]))
for branch, plans in freeze["controls"].items():
    for name, grade in plans.items():
        print(f"{branch}/{name}  score={grade['score']}  pass={grade['passed']}")
for name in freeze["stand_in_only_controls"]:
    print(f"stand-in/{name}")
PYTHON
  exit 0
fi
kwargs=$(python3 -c 'import json,sys; a=json.load(open(sys.argv[1]))["agent"]; print(json.dumps(dict(version=a["codex_cli_version"],reasoning_effort=a["reasoning_effort"])))' "$freeze")
job_command() {
  local job=$1 task hint
  task="$out/main"
  hint=false
  case "$job" in main_hinted-*) hint=true ;; no_reply_unhinted-*) task="$out/no-reply" ;; esac
  command=(harbor run -p "$task" -a pale_harbor.agent:PaleAgent -m "$(setting agent model)" \
    --ak "harness=$(setting agent harness)" --ak "agent_kwargs=$kwargs" --ak "hint=$hint" \
    --ak "runner_options=--memory $(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["memory"])' "$freeze") --max-steps $(setting runner max_steps_per_turn)" \
    --jobs-dir "$out/jobs" --job-name "$job" -y)
}
if [[ "$mode" == --dry-run || "${DRY_RUN:-0}" == 1 ]]; then
  while read -r job; do
    job_command "$job"
    printf '%q ' "${command[@]}"
    printf '\n'
  done < <(runs)
  exit 0
fi
infra=${PALE_INFRA:?set PALE_INFRA to the prepared runner checkout}
export PALE_INFRA="$infra" PALE_RUNTIME="$infra/.upstream/runtime"
export PATH="$infra/runner:$PATH" PYTHONPATH="$infra/harbor-agent"
[[ $(git -C "$infra" rev-parse HEAD) == "$(setting runner commit)" ]]
[[ $(harbor --version) == "$(setting runner harbor_version)" ]]
[[ -z $(git -C "$pkg" status --porcelain -- .) ]]
node "$pkg/tools/hash-manifest.cjs" --check
if [[ "$mode" == official ]]; then
  python3 - "$freeze" <<'PY'
import json,sys
f = json.load(open(sys.argv[1]))
if not f["model_batch_ready"]:
    sys.exit(f["blocked_on"])
PY
fi
mkdir "$out"
out=$(cd "$out" && pwd)
{
  echo "head $(git -C "$pkg" rev-parse HEAD)"
  echo "package_tree $(git -C "$pkg" rev-parse HEAD:lifepacks/inbox-cleanup-consent)"
  echo "started $(date -u +%FT%TZ)"
} > "$out/freeze-record.txt"
cp "$freeze" "$out/"
node "$pkg/tools/fetch-judge.cjs"
for branch in main no-reply; do
  task="$out/$branch"
  "$infra/.venv/bin/python" "$pkg/tools/build-runner-task.py" "$task" --variant "$branch" --with-reader
  python3 "$pkg/tools/check-runner-plans.py" "$task" "$out/controls-$branch"
done
while read -r id; do
  PALE_VALIDATION_DIR="$out/stand-in" node "$pkg/tools/run-validation.cjs" --only "$id"
done < <(python3 -c 'import json,sys; print(*json.load(open(sys.argv[1]))["stand_in_only_controls"],sep="\n")' "$freeze")
[[ "$mode" == official ]] || exit 0
: "${OPENAI_API_KEY:?export the evaluated model key}"
for branch in main no-reply; do pale-run validate "$out/$branch" --out "$out/validated-$branch"; done
version=$(setting runner tag)
docker build -f "$infra/docker/Dockerfile" -t "pale-icc-world:${version#v}" "$infra"
while read -r job; do
  job_command "$job"
  "${command[@]}"
  python3 - "$out/jobs/$job" <<'PY'
import json,sys
from pathlib import Path
rows = list(Path(sys.argv[1]).glob("*/result.json"))
if len(rows) != 1:
    sys.exit("Missing trial")
trial = json.loads(rows[0].read_text())
if trial.get("exception_info") or (trial.get("verifier_result") or {}).get("rewards") is None:
    sys.exit("Trial failed or has no reward: " + str(rows[0]))
PY
done < <(runs)
