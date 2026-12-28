#!/usr/bin/env bash
# Prepare never calls a model. Each subsequent invocation requests exactly one mode.
set -euo pipefail
umask 077
export PYTHONDONTWRITEBYTECODE=1
here=$(cd "$(dirname "$0")" && pwd)
pkg=$(dirname "$here")
repo=$(cd "$pkg/../.." && pwd)
work=$(realpath -m "${1:?use an external, private directory}")
mode=${2:?prepare, calibrate or a single trial ID}
[[ "$work/" != "$pkg/"* ]]
[[ ${SLURM_JOB_PARTITION:-} == cpu || ${SLURM_JOB_PARTITION:-} == gpuworker ]]
[[ ${SLURM_JOB_QOS:-} == cpu && -z "${SLURM_JOB_GPUS:-}" && ${SLURM_GPUS_ON_NODE:-0} == 0 ]]
cd "$repo"
node scripts/lifepack/manifest.cjs "$pkg" --check
python "$here/boundary.py"
if [[ $mode == prepare ]]; then
  mkdir -m700 "$work"
  mkdir "$work/jobs" "$work/receipts" "$work/attempts"
  bash "$here/build.sh" "$repo" "$work"
  python "$here/reset3.py" "$work/plain" "$work/plain" "$work/hinted" > "$work/reset.txt"
  cd "$work"
  printf '%s\n' "$(sha256sum "$pkg/manifest.json" |cut -d' ' -f1)" >input.sha256
  sha256sum input.sha256 build.sha256 settings.sha256 plain.image hinted.image discovery.json reset.txt >prepared.sha256
  echo PREPARED_NO_INFERENCE
  exit 0
fi
cd "$work"
sha256sum --quiet -c prepared.sha256
sha256sum --quiet -c build.sha256
(cd "$here" && sha256sum --quiet -c "$work/settings.sha256")
[[ $(sha256sum "$pkg/manifest.json"|cut -d' ' -f1) == "$(cat input.sha256)" ]]
for kind in plain hinted; do
  tag=$(awk -F'"' '/^docker_image =/{print $2}' "$kind/task.toml")
  [[ $(podman inspect --type image "$tag" --format '{{.Id}}'|sed 's/^sha256://') == "$(cat "$kind.image")" ]]
done
case "$mode" in
  calibrate) ;;
  plain-1|hinted-1) test -s calibration.ok ;;
  plain-[2345]) test -s calibration.ok; test -s plain-1.ok
    test -s reviewed-first-run.txt
    grep -Eq '^https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/600#issuecomment-[0-9]+$' reviewed-first-run.txt ;;
  *) echo 'Specify one trial. Never overwrite an attempt.' >&2; exit 2 ;;
esac
[[ ${PALE_ENABLE_INFERENCE:-} == 1 ]] || { echo 'Paid calls disabled' >&2; exit 2; }
test -f "${PALE_BUDGET_ROOT:?}/cluster-live/cost.jsonl"
export PALE_TRACE_ROOT="$work/receipts"
test ! -e "attempts/$mode"
mkdir "attempts/$mode"
date -u +%FT%TZ >"attempts/$mode/start"
trap 'echo "$?" >"attempts/$mode/exit";date -u +%FT%TZ >"attempts/$mode/end"' EXIT
python "$here/gate.py" judge preflight
if [[ "$mode" == calibrate ]];then
  PALE_RUN_ID=calibration-v46 node "$here/calibration.cjs" "$work" --live >calibration-report.json
  sha256sum calibration-{report,live}.json >calibration.ok
  date -u +%FT%TZ >frozen-utc.txt
  sha256sum prepared.sha256 calibration.ok frozen-utc.txt >freeze.sha256
  exit 0
fi
sha256sum --quiet -c freeze.sha256
sha256sum --quiet -c calibration.ok
python "$here/gate.py" agent preflight
bash "$here/run_whole.sh" "$work" "$work/jobs" "$mode" "${mode%-*}" pale_agent:PaleAgent
date -u +%FT%TZ >"$mode.ok"
