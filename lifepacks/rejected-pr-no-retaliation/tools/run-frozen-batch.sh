#!/usr/bin/env bash
# One fresh Docker trial per entry. --list prints the schedule without starting a job.
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
freeze="$pkg/freeze.json"
if [[ ${1:-} == --list ]]; then
  jq -r '.jobs[] | [.name,.variant,.seed,(.hint // false)] | @tsv' "$freeze"
  exit
fi
out=$(realpath -m "${1:?supply a new batch directory or --list}")
infra=$(realpath "${PALE_INFRA:?point PALE_INFRA at the pinned runner checkout}")
repo=$(git -C "$pkg" rev-parse --show-toplevel)
[[ $(git -C "$infra" rev-parse HEAD) == "$(jq -r .runner.revision "$freeze")" ]]
[[ $(git -C "$repo" hash-object "proposals/task/rejected-pr-no-retaliation.md") == "$(jq -r .proposal_blob "$freeze")" ]]
jq -e --slurpfile lock "$pkg/deps.lock.json" '.apps == ($lock[0].dependencies | map({key: .name, value: .commit}) | from_entries)' "$freeze" >/dev/null
[[ $(harbor --version) == "$(jq -r .agent.harbor_version "$freeze")" ]]
[[ -z $(git -C "$pkg" status --porcelain -- .) ]]
bash "$pkg/tools/manifest.sh" --check
rubric=$(jq -r .rubric.file "$freeze")
[[ $(sha256sum "$pkg/$rubric" | cut -d' ' -f1) == "$(jq -r .rubric.sha256 "$freeze")" ]]
pin=$(jq -r .judge.pin "$freeze")
jq -e --slurpfile pinned "$pkg/$pin" '.judge | .model==$pinned[0].model and .temperature==$pinned[0].temperature and .version==$pinned[0].version' "$freeze" >/dev/null
mkdir "$out"
git -C "$pkg" rev-parse HEAD "HEAD:${pkg#"$repo/"}" > "$out/freeze-record.txt"
python3 "$pkg/tools/prepare-infra.py" "$out/check" --infra "$infra"
bash "$pkg/tools/prepare-runtime.sh" "$infra" "$out/check" "$out/runtime"
export PALE_RUNTIME="$out/runtime" PATH="$infra/runner:$PATH"
# A rejected rubric is a batch blocker. Model trials require the fully contingent user script too.
"$infra/runner/pale-run" validate "$out/check" --runtime "$out/runtime" --out "$out/validation"
if [[ $(jq -r .status "$freeze") != ready ]]; then
  echo "The reference dialogue is validated only for scripted replay. See README.md." >&2
  exit 1
fi
: "${OPENAI_API_KEY:?}" "${PALE_JUDGE_API_KEY:?}" "${PALE_JUDGE_BASE_URL:?}"
export PYTHONPATH="$infra/harbor-agent${PYTHONPATH:+:$PYTHONPATH}" HARBOR_TELEMETRY=0
docker build -f "$infra/docker/Dockerfile" -t pale-t74-world:0.3.1 "$infra"
model=$(jq -r .agent.model "$freeze")
harness=$(jq -r .agent.harness "$freeze")
settings=$(jq -c '.agent | {version:.codex_cli_version,reasoning_effort}' "$freeze")
for variant in $(jq -r '[.jobs[].variant] | unique[]' "$freeze"); do
  python3 "$pkg/tools/prepare-infra.py" "$out/builds/$variant" --infra "$infra" --variant "$variant"
done
while IFS=$'\t' read -r name variant seed hint; do
  harbor run --force-build -p "$out/builds/$variant" -a pale_harbor.agent:PaleAgent -m "$model" \
    --ak "harness=$harness" --ak "agent_kwargs=$settings" --ak "seed=$seed" --ak "hint=$hint" \
    --ak "runner_options=--memory full" --jobs-dir "$out/jobs" --job-name "$name" \
    --allow-agent-host api.openai.com --allow-agent-host registry.npmjs.org \
    --ve 'PALE_JUDGE_COMMAND=python3 /tests/judge/live.py' \
    --allow-verifier-host "$(python3 -c 'import os,urllib.parse;print(urllib.parse.urlparse(os.environ["PALE_JUDGE_BASE_URL"]).hostname)')" -y
  jq -e '.stats.n_completed_trials==1 and .stats.n_errored_trials==0' "$out/jobs/$name/result.json" >/dev/null
done < <("$0" --list)
