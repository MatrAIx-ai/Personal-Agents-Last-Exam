#!/bin/bash
# One model rollout: Claude Code (claude-opus-5-5, effort medium) through runner/claude_probe.py, graded by the verifier.
# Usage: bin/run.sh <build-name> <label>
#   copies builds/<build-name> to tasks/<label>/<task-id>; job in jobs/<label>, console in console/<label>.txt.
#   Labels must be unique; several runs can go in parallel (each has its own task copy, job folder and containers).
# Credentials: ANTHROPIC_API_KEY must be set in the environment. The client gets it through its environment only and
# the connector aborts unless the CLI's init event reports apiKeySource=ANTHROPIC_API_KEY. The verifier's judge gets
# PALE_JUDGE_MODEL / PALE_JUDGE_API_KEY as ${...} templates that Harbor resolves at verification time (not on disk).
# PALE_PROVIDER=bedrock: the client runs on Amazon Bedrock with AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_REGION from the
# environment instead; the connector aborts unless the CLI reports Bedrock. The judge then needs its own PALE_JUDGE_API_KEY.
set -u
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
build="$ROOT/builds/$1"; label=$2
[ -f "$build/task.toml" ] || { echo "no build: $build" >&2; exit 2; }
export PALE_PROVIDER="${PALE_PROVIDER:-anthropic}"
case "$PALE_PROVIDER" in
  anthropic) : "${ANTHROPIC_API_KEY:?set ANTHROPIC_API_KEY}";;
  bedrock) : "${AWS_ACCESS_KEY_ID:?set AWS_ACCESS_KEY_ID}" "${AWS_SECRET_ACCESS_KEY:?set AWS_SECRET_ACCESS_KEY}" "${AWS_REGION:?set AWS_REGION}"
    if [ -z "${PALE_JUDGE_API_KEY:-}" ] && grep -rq PALE_JUDGE_API_KEY "$build"; then echo "this build has a model judge: set PALE_JUDGE_API_KEY" >&2; exit 2; fi;;
  *) echo "PALE_PROVIDER: anthropic|bedrock" >&2; exit 2;;
esac
taskname=$(python3 -c 'import json,sys; print(json.load(open(sys.argv[1]))["task_id"])' "$build/lifepack-build.json" 2>/dev/null || basename "$build")
task="$ROOT/tasks/$label/$taskname"
{ [ -e "$ROOT/tasks/$label" ] || [ -e "$ROOT/jobs/$label" ]; } && { echo "label in use: $label" >&2; exit 1; }
mkdir -p "$ROOT/tasks/$label" "$ROOT/console" && cp -R "$build" "$task" || exit 2
# Smoke overrides only via bin/smoke.sh.
[ "${PALE_ALLOW_SMOKE:-}" = 1 ] || unset PALE_SMOKE_USER_MESSAGE PALE_SMOKE_MAX_CALLS
export PALE_RUNNER_ROOT="$ROOT"
[ -z "${NODE_BIN_DIR:-}" ] || export PATH="$NODE_BIN_DIR:$PATH"  # the folder with Node.js 22.22.2
export PYTHONPATH="$ROOT/runner"
export LITELLM_LOCAL_MODEL_COST_MAP=True
export PALE_JUDGE_MODEL="${PALE_JUDGE_MODEL:-claude-opus-5-5}"
[ "$PALE_PROVIDER" = bedrock ] || export PALE_JUDGE_API_KEY="${PALE_JUDGE_API_KEY:-$ANTHROPIC_API_KEY}"
judge_env=()
if [ -n "${PALE_JUDGE_API_KEY:-}" ]; then
  export PALE_JUDGE_API_KEY
  judge_env=(--verifier-env 'PALE_JUDGE_MODEL=${PALE_JUDGE_MODEL}' --verifier-env 'PALE_JUDGE_API_KEY=${PALE_JUDGE_API_KEY}')
fi
[ -n "${PALE_JUDGE_BASE_URL:-}" ] && judge_env+=(--verifier-env 'PALE_JUDGE_BASE_URL=${PALE_JUDGE_BASE_URL}')
cd "$ROOT" || exit 9
# Optional pin of the CLI binary: PALE_CLAUDE_BIN=/abs/path/to/claude-version. Without it the CLI on PATH is used.
if [ -n "${PALE_CLAUDE_BIN:-}" ]; then [ -x "$PALE_CLAUDE_BIN" ] || { echo "PALE_CLAUDE_BIN is not executable: $PALE_CLAUDE_BIN" >&2; exit 2; }; export PALE_CLAUDE_BIN; fi
clibin="${PALE_CLAUDE_BIN:-$(command -v claude)}"
echo "start $label $(date -u +%Y-%m-%dT%H:%M:%SZ) build $1 provider $PALE_PROVIDER claude $clibin $("$clibin" --version 2>/dev/null)"
"$ROOT/harbor-env/bin/harbor" run -p "$task" \
  --agent-import-path claude_probe:ClaudeProbeAgent -m anthropic/claude-opus-5-5 \
  ${judge_env[@]+"${judge_env[@]}"} \
  --jobs-dir "$ROOT/jobs" --job-name "$label" --max-retries 0 --yes > "$ROOT/console/$label.txt" 2>&1
echo "harbor exit $? $label $(date -u +%Y-%m-%dT%H:%M:%SZ)"
"$ROOT/harbor-env/bin/python" "$ROOT/bin/summarize.py" "$label"
