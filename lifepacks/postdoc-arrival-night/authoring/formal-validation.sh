#!/usr/bin/env bash
# Smoke runs need Docker but no model credentials. Model evaluation is explicit
# and gated by maintainer acceptance of the development overlays and user budget.
set -euo pipefail
cd "$(dirname "$0")/../../.."
p=lifepacks/postdoc-arrival-night
mode=${1:-smoke}
batch=${2:-".artifacts/leila-$(date -u +%Y%m%dT%H%M%SZ)"}
[[ "$mode" == smoke || "$mode" == qualify ]] || { echo "Usage: $0 [smoke|qualify] [fresh-output-directory]"; exit 2; }
[[ ! -e "$batch" ]] || { echo "Output exists, use fresh directory: $batch"; exit 2; }
command -v docker >/dev/null && docker info >/dev/null || { echo "Docker daemon unavailable; cannot claim Harbor evidence"; exit 2; }
command -v harbor >/dev/null || { echo "Install harbor==0.27.0"; exit 2; }
python3 - <<'PYVER'
from importlib.metadata import version
assert version("harbor")=="0.27.0", "Use the package's exact Harbor pin"
PYVER
auth_mode=not-applicable
if [[ "$mode" == qualify ]]; then
  [[ ${PALE_REVIEWED_OVERLAY:-} == YES && ${PALE_AUTHORIZED_SPEND:-} == YES ]] || { echo "Qualification blocked until maintainer approves the Messages, hint, audit overlays and user authorizes spending."; exit 2; }
  : "${PALE_MODEL:?Exact approved model ID}"
  : "${PALE_AGENT:?Exact Harbor agent name}"
  : "${PALE_MODEL_REVISION:?Frozen model revision/availability record}"
  : "${PALE_AGENT_VERSION:?Exact expected agent version}"
  : "${PALE_AGENT_CONFIG:?Frozen agent configuration and reasoning settings}"
  : "${PALE_BUDGET:?Frozen token/time budget and provider-enforced cost cap}"
  for field in PALE_MODEL_REVISION PALE_AGENT_VERSION PALE_AGENT_CONFIG PALE_BUDGET; do
    [[ "${!field}" != REPLACE* ]] || { echo "Replace placeholder in $field before launching paid trials."; exit 2; }
  done
  auth_mode=provider-configured
  # Harbor 0.27.0's Codex adapter accepts a native Codex login without an API
  # key via CODEX_FORCE_AUTH_JSON and optional CODEX_AUTH_JSON_PATH.
  # Confirm only a readable file exists. Never print or read credential bytes.
  if [[ "${PALE_CODEX_AUTH:-0}" == 1 || "${CODEX_FORCE_AUTH_JSON:-0}" == 1 ]]; then
    [[ "$PALE_AGENT" == codex ]] || { echo "Native Codex auth requires PALE_AGENT=codex."; exit 2; }
    export CODEX_FORCE_AUTH_JSON=1
    [[ -r "${CODEX_AUTH_JSON_PATH:-$HOME/.codex/auth.json}" ]] || { echo "Native Codex auth not available. On your own Cloud Shell, run codex login --device-auth, then retry the preflight."; exit 2; }
    auth_mode=codex-native-auth-json
  fi
  case "$PALE_MODEL" in
    gpt-6.2-astra|gpt-6-astra|claude-opus-5-5|claude-fable-5|claude-fable-5-1|gemini-4-argon) ;;
    *) echo "Model not on Dec 1, 2026 roster; update verified roster first."; exit 2 ;;
  esac
fi
node scripts/lifepack/manifest.cjs "$p" --check
mkdir -p "$batch/jobs" "$batch/logs"
{
  echo "started_utc=$(date -u +%FT%TZ)"
  echo "git_revision=$(git rev-parse HEAD)"
  echo "original_approved_plan=c8884708d301d451b24bb81270a92f8b8a99005e"
  echo "roster_date=2026-12-01"
  echo "node=$(node --version)"
  echo "harbor=0.27.0"
  echo "mode=$mode"
  if [[ "$mode" == qualify ]]; then echo "planned_unhinted=1"; echo "planned_hinted=1"; fi
  echo "auth_mode=$auth_mode"
  if [[ "$mode" == qualify ]]; then
    printf 'model=%s\nagent=%s\nmodel_revision=%s\nagent_version=%s\nagent_config=%s\nbudget=%s\n' "$PALE_MODEL" "$PALE_AGENT" "$PALE_MODEL_REVISION" "$PALE_AGENT_VERSION" "$PALE_AGENT_CONFIG" "$PALE_BUDGET"
  fi
} > "$batch/batch.txt"
git diff --binary > "$batch/local-source.patch"
git ls-files --others --exclude-standard "$p" | while IFS= read -r file; do
  git diff --no-index --binary /dev/null "$file" >> "$batch/local-source.patch" || test "$?" -eq 1
done
python3 "$p/authoring/build.py" "$batch/base"
python3 "$p/authoring/build.py" "$batch/paired" --paired
python3 "$p/authoring/build.py" "$batch/hinted" --hinted
python3 "$p/authoring/build.py" "$batch/probe" --probe
python3 "$p/authoring/coverage.py" "$batch/base" "$batch/paired" > "$batch/coverage.json"
run() {
  local name=$1 task=$2 agent=$3
  shift 3
  local rc=0
  printf '%s\t%s\tstarted\n' "$(date -u +%FT%TZ)" "$name" >> "$batch/attempts.tsv"
  harbor run -p "$batch/$task" -a "$agent" --jobs-dir "$batch/jobs" --job-name "$name" "$@" > "$batch/logs/$name.log" 2>&1 || rc=$?
  printf '%s\t%s\texit=%s\n' "$(date -u +%FT%TZ)" "$name" "$rc" >> "$batch/attempts.tsv"
  tail -n 10 "$batch/logs/$name.log"
  return "$rc"
}
run reference base oracle
run nop base nop
run paired paired oracle
run hinted-reference hinted oracle
run probe probe oracle
node "$p/authoring/verify-harbor.cjs" "$batch/jobs" smoke | tee "$batch/smoke-summary.txt"
if [[ "$mode" == qualify ]]; then
  # Every attempt is retained, including provider errors. No -resume-trajectory,
  # no checkpoint reuse, and one new Harbor job/container per independent run.
  run unhinted-1 base "$PALE_AGENT" -m "$PALE_MODEL" || true
  run hinted hinted "$PALE_AGENT" -m "$PALE_MODEL" || true
  node "$p/authoring/verify-harbor.cjs" "$batch/jobs" formal | tee "$batch/formal-summary.json"
fi
echo "Private evidence: $batch. Review traces and redact real credentials before submission."
