#!/usr/bin/env bash
# From a clean package, give each trial a fresh build environment and jobs directory.
set -euo pipefail
pkg=$(cd "$(dirname "$0")/.." && pwd)
repo=$(git -C "$pkg" rev-parse --show-toplevel)
id=smart-home-calendar-invite
pin="$pkg/.deps/pale-pr86"
out=$(realpath -m "${1:?supply a new output directory}")
dry=${DRY_RUN:-0}
[[ $# == 1 && ( "$dry" == 0 || "$dry" == 1 ) ]]
if [[ -e "$out" ]]; then echo "Output directory already exists" >&2; exit 1; fi
if [[ -n "$(git -C "$pkg" status --porcelain -- .)" ]]; then echo "Commit package changes first" >&2; exit 1; fi
if [[ "$dry" == 0 && -z "${OPENAI_API_KEY:-}" ]]; then echo "Export OPENAI_API_KEY first" >&2; exit 1; fi
freeze() { node -p "require(process.argv[1]).$1" "$pkg/freeze.json"; }
[[ "$(harbor --version)" == "$(freeze harbor_version)" ]]
[[ "$(git -C "$repo" hash-object "proposals/task/$id.md")" == "$(freeze proposal_blob)" ]]
bash "$pkg/tools/fetch-deps.sh"
node "$pkg/tools/verify-pin.cjs"
node "$pkg/authoring/build-workspace.cjs"
node -r "$pkg/tools/package-inputs.cjs" "$repo/scripts/lifepack/manifest.cjs" "$pkg" --check
mkdir -p "$(dirname "$out")"
mkdir "$out"
mkdir "$out/jobs" "$out/builds"
{
  echo "head $(git -C "$pkg" rev-parse HEAD)"
  echo "package_tree $(git -C "$repo" rev-parse "HEAD:lifepacks/$id")"
  echo "model $(freeze agent.model) version $(freeze agent.codex_cli_version) effort $(freeze agent.reasoning_effort)"
  echo "started $(date -u +%FT%TZ) dry_run=$dry"
} > "$out/freeze-record.txt"
build=(node -r "$pkg/tools/package-inputs.cjs" "$pin/scripts/lifepack/to-harbor.cjs" "$pkg/tasks/$id")
"${build[@]}" --out "$out/builds/normal"
"${build[@]}" --out "$out/builds/hinted" --hinted
node "$pkg/authoring/build-scenarios.cjs" "$out/builds"
model=$(freeze agent.model)
agent=$(freeze agent.agent)
version=$(freeze agent.codex_cli_version)
effort=$(freeze agent.reasoning_effort)
resources=(--override-cpus "$(freeze resources.cpus)" --override-memory-mb "$(freeze resources.memory_mb)"
           --override-storage-mb "$(freeze resources.storage_mb)")
network=()
for host in $(freeze "network.environment_hosts.join(' ')"); do network+=(--allow-environment-host "$host"); done
network+=(--allow-agent-host "$(freeze network.agent_host)")
unset PALE_JUDGE
node -e 'for(const [j,b] of Object.entries(require(process.argv[1]).jobs)) console.log(j,b)' "$pkg/freeze.json" > "$out/schedule.txt"
failed=0
while read -r job build; do
  cmd=(harbor run -p "$out/builds/$build" -a "$agent" -m "$model" --ak "version=$version" --effort "$effort"
       --api-key-name OPENAI_API_KEY "${network[@]}" "${resources[@]}" --n-attempts 1 --max-retries 0 --jobs-dir "$out/jobs" --job-name "$job")
  if [[ "$dry" == 1 ]]; then printf '%q ' "${cmd[@]}"; printf '\n'
  elif ! "${cmd[@]}" </dev/null >"$out/$job.log" 2>&1; then echo "$job failed" >&2; failed=1
  fi
done < "$out/schedule.txt"
if [[ "$dry" == 1 ]]; then
  printf 'Would regrade final snapshots with %q %q\n' "$pkg/tools/judge-regrade.py" "$out/jobs"
else
  python3 "$pkg/tools/judge-regrade.py" "$out/jobs"
fi
exit "$failed"
