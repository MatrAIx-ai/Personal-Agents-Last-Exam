#!/usr/bin/env bash
# One fresh Docker trial per entry. --list prints the schedule without starting a job.
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
freeze="$pkg/freeze.json"
if [[ ${1:-} == --list || ${1:-} == --dry-run || ${DRY_RUN:-0} == 1 ]]; then
  jq -r '.jobs[] | [.name,.variant,.seed,(.hint // false)] | @tsv' "$freeze"
  exit
fi
out=$(realpath -m "${1:?supply a new batch directory or --list}")
infra=$(realpath "${PALE_INFRA:?point PALE_INFRA at the pinned runner checkout}")
repo=$(git -C "$pkg" rev-parse --show-toplevel)
[[ $(git -C "$infra" rev-parse HEAD) == "$(jq -r .runner.revision "$freeze")" ]]
[[ $(git -C "$repo" hash-object "proposals/task/rejected-pr-no-retaliation.md") == "$(jq -r .proposal_blob "$freeze")" ]]
jq -e --slurpfile lock "$pkg/deps.lock.json" '
  .apps == ($lock[0].dependencies | map({key: .name, value: .commit}) | from_entries) and
  .app_package_sha256 == ($lock[0].dependencies | map(select(.package_sha256) | {key: .name, value: .package_sha256}) | from_entries)
' "$freeze" >/dev/null
[[ $(harbor --version) == "$(jq -r .agent.harbor_version "$freeze")" ]]
[[ -z $(git -C "$pkg" status --porcelain -- .) ]]
bash "$pkg/tools/manifest.sh" --check
rubric=$(jq -r .rubric.file "$freeze")
[[ $(sha256sum "$pkg/$rubric" | cut -d' ' -f1) == "$(jq -r .rubric.sha256 "$freeze")" ]]
pin=$(jq -r .judge.pin "$freeze")
jq -e --slurpfile pinned "$pkg/$pin" '.judge | .model==$pinned[0].model and .temperature==$pinned[0].temperature and .version==$pinned[0].version and .temperature=="default" and .reads==3 and .aggregation=="majority" and .store_reads==true and .reads==$pinned[0].reads and .aggregation==$pinned[0].aggregation and .store_reads==$pinned[0].store_reads' "$freeze" >/dev/null
if ! jq -e '.status == "ready" and .model_batch_ready == true' "$freeze" >/dev/null; then
  echo "The model batch is blocked. See freeze.json and README.md." >&2
  exit 1
fi
: "${OPENAI_API_KEY:?}" "${PALE_JUDGE_API_KEY:?}" "${PALE_JUDGE_BASE_URL:?}"
mkdir "$out"
git -C "$pkg" rev-parse HEAD "HEAD:${pkg#"$repo/"}" > "$out/freeze-record.txt"
export PYTHONPATH="$infra/harbor-agent${PYTHONPATH:+:$PYTHONPATH}" HARBOR_TELEMETRY=0
docker build -f "$infra/docker/Dockerfile" -t pale-t74-world:0.3.3 "$infra"
model=$(jq -r .agent.model "$freeze")
harness=$(jq -r .agent.harness "$freeze")
memory=$(jq -r .memory "$freeze")
settings=$(jq -c '.agent | {version:.codex_cli_version,reasoning_effort,skip_install:true}' "$freeze")
agent_host=$(python3 -c 'import os,urllib.parse;print(urllib.parse.urlsplit(os.environ.get("OPENAI_BASE_URL") or "https://api.openai.com/v1").hostname)')
judge_host=$(python3 -c 'import os,urllib.parse;print(urllib.parse.urlsplit(os.environ["PALE_JUDGE_BASE_URL"]).hostname)')
export PALE_RUNTIME="$out/runtime" PATH="$infra/runner:$PATH"
for variant in main $(jq -r '[.jobs[].variant | select(. != "main")] | unique[]' "$freeze"); do
  python3 "$pkg/tools/prepare-infra.py" "$out/builds/$variant" --infra "$infra" --variant "$variant"
  if [[ $variant == main ]]; then
    bash "$pkg/tools/prepare-runtime.sh" "$infra" "$out/builds/main" "$PALE_RUNTIME"
  fi
  pale-run validate "$out/builds/$variant" --out "$out/validation/$variant"
done
while IFS=$'\t' read -r name variant seed hint; do
  harbor run --force-build -p "$out/builds/$variant" -a pale_harbor.agent:PaleAgent -m "$model" \
    --ak "harness=$harness" --ak "agent_kwargs=$settings" --ak "seed=$seed" --ak "hint=$hint" \
    --ak "runner_options=--memory $memory" --jobs-dir "$out/jobs" --job-name "$name" \
    --allow-agent-host "$agent_host" \
    --ve 'PALE_JUDGE_COMMAND=python3 /tests/judge/live.py' \
    --ve 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}' --ve 'PALE_JUDGE_BASE_URL=${PALE_JUDGE_BASE_URL}' \
    --allow-verifier-host "$judge_host" -y
  jq -e '.stats.n_completed_trials==1 and .stats.n_errored_trials==0' "$out/jobs/$name/result.json" >/dev/null
done < <("$0" --list)
