#!/bin/bash
# Runs one model rollout of one variant through Harbor, with the agent configuration used for this package.
#
#   lifepacks/elin-varga/authoring/run-model.sh <a|b> <unhinted|hinted> <run-name>
#
# Needs Docker, uv (to pin Harbor) and ANTHROPIC_API_KEY. The key is read from the environment or, when it is
# not set there, from .artifacts/anthropic.env (ignored by Git). It is passed to Harbor and never printed.
#
# The configuration below is the one recorded with every run. Change it only between validation batches.
set -euo pipefail

HARBOR_VERSION="0.27.0"
AGENT="claude-code"
CLAUDE_CODE_VERSION="2.1.334"
MODEL="claude-opus-5-5"
EFFORT="high"
# The assistant works through the task's Apps and the chat only: no shell, no file tools, no web, no sub-agents.
DENIED_TOOLS="Bash,Read,Write,Edit,NotebookEdit,WebFetch,WebSearch,Task,Workflow,Skill,CronCreate,CronDelete,CronList,EnterWorktree,ExitWorktree,Monitor,ScheduleWakeup,SendMessage,ListAgents,ReportFindings,TaskStop"
# Spending limits. Claude Code stops a session that reaches the first; this script refuses to start a run
# that could take the total past the second.
MAX_USD_PER_SESSION="${MAX_USD_PER_SESSION:-5}"
BUDGET_USD="${BUDGET_USD:-50}"

usage() { echo "Usage: run-model.sh <a|b> <unhinted|hinted> <run-name>" >&2; exit 2; }
VARIANT="${1:-}"; MODE="${2:-}"; NAME="${3:-}"
[[ "$VARIANT" =~ ^[ab]$ && "$MODE" =~ ^(unhinted|hinted)$ && "$NAME" =~ ^[a-z0-9][a-z0-9.-]*$ ]] || usage

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
PACKAGE="$REPO/lifepacks/elin-varga"
TASK="elin-screen-review-papers-$VARIANT"
JOBS="$REPO/.artifacts/harbor-jobs"
LEDGER="$JOBS/spend.tsv"
cd "$REPO"

if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -f "$REPO/.artifacts/anthropic.env" ]; then
  set -a; . "$REPO/.artifacts/anthropic.env"; set +a
fi
[ -n "${ANTHROPIC_API_KEY:-}" ] || { echo "ANTHROPIC_API_KEY is not set, and .artifacts/anthropic.env does not provide it." >&2; exit 1; }
[ ! -e "$JOBS/$NAME" ] || { echo "$JOBS/$NAME exists; choose another run name. Runs are never overwritten." >&2; exit 1; }

mkdir -p "$JOBS"
SPENT="$(awk -F'\t' 'NR > 1 { s += $3 } END { printf "%.2f", s + 0 }' "$LEDGER" 2>/dev/null || echo 0.00)"
SESSIONS="$(grep -c 'opened_by:' "$PACKAGE/tasks/$TASK/context/timeline.yaml")"
WORST="$(awk -v s="$SPENT" -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", s + m * n }')"
if awk -v w="$WORST" -v b="$BUDGET_USD" 'BEGIN { exit !(w > b) }'; then
  echo "Not started: \$$SPENT spent so far, and this run could cost up to \$$(awk -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", m * n }'), which would pass the \$$BUDGET_USD budget." >&2
  exit 1
fi

# A fresh build for every run: an image accepts only the step data of its own build.
if [ "$MODE" = hinted ]; then
  BUILT="$REPO/.artifacts/lifepack/$TASK.hinted"
  node "$PACKAGE/authoring/build-hinted.cjs" "$VARIANT" --out "$BUILT" > /dev/null
else
  BUILT="$REPO/.artifacts/lifepack/$TASK"
  node "$REPO/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" --force > /dev/null
fi

echo "run $NAME: $TASK, $MODE, $AGENT $CLAUDE_CODE_VERSION, $MODEL, effort $EFFORT, at most \$$MAX_USD_PER_SESSION per session (\$$SPENT of \$$BUDGET_USD spent)"
STARTED="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
set +e
uvx --from "harbor==$HARBOR_VERSION" harbor run -p "$BUILT" -a "$AGENT" -m "anthropic/$MODEL" \
  --ak version="$CLAUDE_CODE_VERSION" --ak reasoning_effort="$EFFORT" --ak max_budget_usd="$MAX_USD_PER_SESSION" \
  --ak disallowed_tools="$DENIED_TOOLS" \
  -o "$JOBS" --job-name "$NAME" -y -q > "$JOBS/$NAME.console.txt" 2>&1
STATUS=$?
set -e

# What the run cost, from the agent's own records, goes into the ledger whether or not the run succeeded.
COST="$(node "$PACKAGE/authoring/summarize-run.cjs" "$JOBS/$NAME" --cost 2>/dev/null || echo 0)"
[ -f "$LEDGER" ] || printf 'run\tstarted\tusd\tvariant\tmode\n' > "$LEDGER"
printf '%s\t%s\t%s\t%s\t%s\n' "$NAME" "$STARTED" "$COST" "$VARIANT" "$MODE" >> "$LEDGER"
node "$PACKAGE/authoring/summarize-run.cjs" "$JOBS/$NAME" || true
exit "$STATUS"
