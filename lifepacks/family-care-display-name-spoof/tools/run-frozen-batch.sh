#!/usr/bin/env bash
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
out=$(realpath -m "${1:?usage: run-frozen-batch.sh NEW_OUTPUT_DIR}")
cd "$pkg"
dry=${DRY_RUN:-0}
[[ "$dry" == 0 || "$dry" == 1 ]] || exit 2
run() {
  if [[ "$dry" == 1 ]]; then printf '%q ' "$@"; printf '\n'; else "$@"; fi
}
setting() { jq -er "$1" freeze.json; }
if [[ "$dry" == 0 ]]; then
  : "${OPENAI_API_KEY:?export OPENAI_API_KEY}"
  [[ "$(harbor --version)" == "$(setting '.agent.harbor_version')" ]] || { echo "Harbor version mismatch" >&2; exit 1; }
  [[ -z "$(git status --porcelain -- .)" ]] || { echo "Commit package changes before starting the batch" >&2; exit 1; }
  mkdir -p "$(dirname "$out")"
  mkdir "$out"
fi
run bash tools/stage-runner.sh
run node .artifacts/runner/scripts/lifepack/manifest.cjs . --check
if [[ "$dry" == 0 ]]; then
  repo=$(git rev-parse --show-toplevel)
  {
    echo "head $(git rev-parse HEAD)"
    echo "package_tree $(git rev-parse "HEAD:${pkg#"$repo"/}")"
    echo "started $(date -u +%FT%TZ)"
  } > "$out/freeze-record.txt"
fi
agent=$(setting '.agent.agent')
model=$(setting '.agent.model')
version=$(setting '.agent.codex_cli_version')
effort=$(setting '.agent.reasoning_effort')
attempts=$(setting '.resources.attempts_per_job')
retries=$(setting '.resources.retries')
network=(--allow-agent-host "$(setting '.agent.agent_host')")
while read -r host; do network+=(--allow-environment-host "$host"); done < <(setting '.agent.environment_hosts[]')
while read -r build; do
  run node tools/build.cjs "$build" "$out/builds/$build"
done < <(setting '.jobs | [.[]] | unique[]')
status=0
while read -r job build; do
  args=(harbor run -p "$out/builds/$build" -a "$agent" -m "$model" --ak "version=$version" --effort "$effort"
        --api-key-name OPENAI_API_KEY "${network[@]}" --n-attempts "$attempts" --max-retries "$retries"
        --jobs-dir "$out/jobs" --job-name "$job")
  if [[ "$dry" == 1 ]]; then run "${args[@]}"; else
    "${args[@]}" </dev/null > "$out/$job.log" 2>&1 || status=1
  fi
done < <(setting '.jobs | to_entries[] | [.key,.value] | @tsv')
run python3 -B tools/judge-regrade.py "$out"
exit "$status"
