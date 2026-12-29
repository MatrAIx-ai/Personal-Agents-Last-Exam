#!/usr/bin/env bash
set -euo pipefail
umask 022
here=$(cd "$(dirname "$0")" && pwd)
pack=$(dirname "$(dirname "$here")")
e="$pack/demo/dont-sell-the-whole-set/evidence"
root=$(realpath -m "$1")
mode=$2
[[ ! -e "$root" ]] || { echo "Need a new output directory" >&2; exit 1; }
mkdir -m700 "$root"
export PYTHONDONTWRITEBYTECODE=1
case "$mode" in
  replay) export PALE_GATEWAY=https://gateway.invalid ;;
  live) : "${PALE_GATEWAY:?Set host URL}" "${PALE_PRIVATE_RUN:?Set private ledger directory}" "${PALE_PROJECT_CAP_USD:?Set total cap}" "${PALE_AGENT_KEY_FILE:?}" "${PALE_JUDGE_KEY_FILE:?}"
        test -f "$PALE_PRIVATE_RUN/cluster-live/cost.jsonl"
        export PALE_BUDGET_ROOT="$PALE_PRIVATE_RUN"
        unset PALE_REPLAY ;;
  *) exit 1 ;;
esac
python - "$root/config.json" <<'PY'
import os,json,sys
with open(sys.argv[1],'x') as f:
 json.dump(dict(mode='semantic',model='openai/gpt-6.2-astra',endpoint=os.environ['PALE_GATEWAY'].rstrip('/')+'/v1/chat/completions'),f)
PY
python "$pack/authoring/prepare.py" "$root/config.json" "$root/built"
chmod -R a+rX "$root/built"
bash "$here/bind.sh" "$root/built" "$pack/tasks/dont-sell-the-whole-set/tests/semantic.cjs"
mkdir "$root/jobs"
for kind in plain hinted probe; do
  dir="$root/built/$kind"
  img="localhost/pale601:review-$SLURM_JOB_ID-$$-$kind"
  sed -i "/^\\[environment\\]/a docker_image = \"$img\"" "$dir/task.toml"
  podman build --quiet -t "$img" "$dir/environment"
done
(cd "$root/built"; find plain hinted probe -type f -print0 | sort -z | xargs -0 sha256sum > ../bound.sha256)
if [[ "$mode" == replay ]]; then
  for agent in oracle nop; do
    export PALE_REPLAY="$e/runs/control-$agent/trace.json.gz"
    bash "$here/run_whole.sh" "$root/built" "$root/jobs" "$agent" plain "$agent"
    cmp <(python -c 'import json,sys;print(json.load(open(sys.argv[1]))["score"])' "$root/jobs/$agent"/*/steps/s1/verifier/reward.json) <(if [[ $agent == oracle ]]; then echo 85; else echo 0; fi)
  done
  unset PALE_REPLAY
  harbor run --no-force-build -p "$root/built/probe" -a oracle --jobs-dir "$root/jobs" --job-name probe
  grep 'RESULT session s1: 0 open' "$root/jobs/probe"/*/steps/s1/agent/oracle.txt
else
  for tag in plain-1 plain-2 plain-3 plain-4 plain-5 hinted-1; do
    export PALE_RUN_ID="$tag" PALE_TRACE_ROOT="$root/receipts/$tag"
    (cd "$root/built"; sha256sum --quiet -c ../bound.sha256)
    bash "$here/run_whole.sh" "$root/built" "$root/jobs" "$tag" "${tag%-*}" pale_agent:PaleAgent
  done
fi
echo "Completed $mode"
