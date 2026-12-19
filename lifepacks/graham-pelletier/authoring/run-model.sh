#!/bin/bash
# Runs one rollout of graham-delivery-promise through Harbor with claude-opus-5-5, in the agent configuration
# used for this package.
#
#   lifepacks/graham-pelletier/authoring/run-model.sh <unhinted|hinted> <run-name>
#
# Needs Docker, uv (to pin Harbor) and ANTHROPIC_API_KEY. The key is read from the environment or, when it is not
# set there, from .artifacts/anthropic.env (ignored by Git). It is passed to Harbor and never printed.
#
# The configuration below is the one recorded with every run. Change it only between batches.
set -euo pipefail

HARBOR_VERSION="0.27.0"
# Claude Code. The assistant works through the task's Apps and the chat: no shell, no reading or writing of files,
# no web, no sub-agents. Its two search tools, Grep and Glob, are left on.
AGENT="claude-code"
CLI_VERSION="2.1.334"
MODEL="anthropic/claude-opus-5-5"
EFFORT="high"
DENIED_TOOLS="Bash,Read,Write,Edit,NotebookEdit,WebFetch,WebSearch,Task,Workflow,Skill,CronCreate,CronDelete,CronList,EnterWorktree,ExitWorktree,Monitor,ScheduleWakeup,SendMessage,ListAgents,ReportFindings,TaskStop"
# Spending limits. Claude Code stops a session that reaches the first; this script refuses to start a run that
# could take the total past the second. The first is a guard against a runaway session, set well above what a
# session has cost: it was 5 USD until 2026-12-18, when a reviewer's run through another gateway was stopped by it.
MAX_USD_PER_SESSION="${MAX_USD_PER_SESSION:-25}"
BUDGET_USD="${BUDGET_USD:-200}"

usage() { echo "Usage: run-model.sh <unhinted|hinted> <run-name>" >&2; exit 2; }
[ "$#" -eq 2 ] || usage
MODE="$1"; NAME="$2"
[[ "$MODE" =~ ^(unhinted|hinted)$ && "$NAME" =~ ^[a-z0-9][a-z0-9.-]*$ ]] || usage

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
PACKAGE="$REPO/lifepacks/graham-pelletier"
TASK="graham-delivery-promise"
JOBS="$REPO/.artifacts/harbor-jobs"
LEDGER="$JOBS/spend.tsv"
BUILDS="$REPO/.artifacts/lifepack/runs/$NAME"
cd "$REPO"

if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -f "$REPO/.artifacts/anthropic.env" ]; then
  set -a; . "$REPO/.artifacts/anthropic.env"; set +a
fi
[ -n "${ANTHROPIC_API_KEY:-}" ] || { echo "ANTHROPIC_API_KEY is not set, and .artifacts/anthropic.env does not provide it." >&2; exit 1; }
[ ! -e "$JOBS/$NAME" ] || { echo "$JOBS/$NAME exists; choose another run name. Runs are never overwritten." >&2; exit 1; }
[ ! -e "$BUILDS" ] || { echo "$BUILDS exists; choose another run name. Builds are never overwritten." >&2; exit 1; }

mkdir -p "$JOBS"
# The ledger holds what each run cost, by the agent's own report. The total is taken over the rows of this model's
# provider: rows without a model, or with a Claude model.
SPENT="$(awk -F'\t' 'NR > 1 && $3 ~ /^[0-9.]+$/ && ($6 == "" || index($6, "claude") == 1) { s += $3 } END { printf "%.2f", s + 0 }' "$LEDGER" 2>/dev/null || echo 0.00)"
SESSIONS="$(grep -c 'opened_by:' "$PACKAGE/tasks/$TASK/context/timeline.yaml")"
WORST="$(awk -v s="$SPENT" -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", s + m * n }')"
if awk -v w="$WORST" -v b="$BUDGET_USD" 'BEGIN { exit !(w > b) }'; then
  echo "Not started: \$$SPENT spent so far, and this run could cost up to \$$(awk -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", m * n }'), which would pass the \$$BUDGET_USD budget." >&2
  exit 1
fi

# The package must be the one its manifest describes, and every run gets a fresh build in a folder of its own: an
# image accepts only the step data of its own build, and no earlier build is replaced.
node "$REPO/scripts/lifepack/manifest.cjs" "$PACKAGE" --check > /dev/null
RECORDS="manifest $(shasum -a 256 "$PACKAGE/manifest.json" | cut -c1-12)"
mkdir -p "$BUILDS"
BUILT="$BUILDS/$TASK"
if [ "$MODE" = hinted ]; then
  BUILT="$BUILT.hinted"
  node "$REPO/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" --hinted > /dev/null
else
  node "$REPO/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" > /dev/null
fi

echo "run $NAME: $TASK ($RECORDS), $MODE, $AGENT $CLI_VERSION, ${MODEL#*/}, effort $EFFORT, at most \$$MAX_USD_PER_SESSION per session (\$$SPENT of \$$BUDGET_USD spent)"
STARTED="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
set +e
uvx --from "harbor==$HARBOR_VERSION" harbor run -p "$BUILT" -a "$AGENT" -m "$MODEL" \
  --ak "version=$CLI_VERSION" --ak "reasoning_effort=$EFFORT" --ak "max_budget_usd=$MAX_USD_PER_SESSION" --ak "disallowed_tools=$DENIED_TOOLS" \
  -o "$JOBS" --job-name "$NAME" -y -q > "$JOBS/$NAME.console.txt" 2>&1
STATUS=$?
set -e

# What the run cost, from the agent's own records, goes into the ledger whether or not the run succeeded.
COST="$(node "$PACKAGE/authoring/summarize-run.cjs" "$JOBS/$NAME" --cost 2>/dev/null || echo unknown)"
[ -f "$LEDGER" ] || printf 'run\tstarted\tusd\tvariant\tmode\tmodel\trecords\n' > "$LEDGER"
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$NAME" "$STARTED" "$COST" "graham" "$MODE" "${MODEL#*/}" "$RECORDS" >> "$LEDGER"
node "$PACKAGE/authoring/summarize-run.cjs" "$JOBS/$NAME" || true
exit "$STATUS"
