#!/bin/bash
# One run of the task with Claude Code under Harbor, graded by the verifier with the live E5 judge.
# Usage: run.sh <label> <harbor-task-build-dir>
# Environment:
#   PALE_RUNNER_ROOT     required; tasks/, jobs/ and console/ are created here, and the client is denied this folder
#   PALE_RUNNER_PROTECT  ':'-separated folders the client must not read, such as the repository checkout
#   HARBOR               Harbor 0.27.0 executable (default: harbor on PATH)
#   CLAUDE_CODE_DIR      folder whose `claude` is Claude Code 2.1.345, put first on PATH (optional)
#   ANTHROPIC_API_KEY    credential of the client and, unless PALE_JUDGE_API_KEY is set, of the judge
set -u
label=$1; build=$2
here="$(cd "$(dirname "$0")" && pwd)"
root="${PALE_RUNNER_ROOT:?set PALE_RUNNER_ROOT}"
task="$root/tasks/$label/clinic-benefits-breakdown"
[ -e "$task" ] && { echo "exists: $task"; exit 1; }
mkdir -p "$root/tasks/$label" "$root/console" && cp -R "$build" "$task" || exit 2
cd "$root" || exit 9
[ -n "${CLAUDE_CODE_DIR:-}" ] && export PATH="$CLAUDE_CODE_DIR:$PATH"
export PYTHONPATH="$here"
export LITELLM_LOCAL_MODEL_COST_MAP=True
export PALE_JUDGE_MODEL=claude-opus-5-5
export PALE_JUDGE_API_KEY="${PALE_JUDGE_API_KEY:-${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}}"
echo "start $label $(date -u +%Y-%m-%dT%H:%M:%SZ)"
"${HARBOR:-harbor}" run -p "$task" \
  --agent-import-path claude_probe:ClaudeProbeAgent -m anthropic/claude-opus-5-5 \
  --verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' \
  --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}' \
  --jobs-dir "$root/jobs" --job-name "$label" --max-retries 0 --yes > "$root/console/$label.txt" 2>&1
echo "harbor exit $? $label $(date -u +%Y-%m-%dT%H:%M:%SZ)"
