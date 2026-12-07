#!/bin/bash
# Runs one rollout of one variant through Harbor with claude-opus-5-5, the model this task is validated with, in
# the agent configuration used for this package.
#
#   lifepacks/elin-varga/authoring/run-model.sh <a|b> <unhinted|hinted> <run-name>
#
# Needs Docker, uv (to pin Harbor) and ANTHROPIC_API_KEY. The key is read from the environment or, when it is not
# set there, from .artifacts/anthropic.env (ignored by Git). It is passed to Harbor and never printed.
#
# SOURCE_LABEL, when set, gives the build its own folder and labels the run in the spending ledger. To run the
# records of another checkout of this repository (for example an earlier commit of this package, checked out with
# `git worktree add`), also set SOURCE_CHECKOUT to its path. The run folders, the ledger and the key stay in this
# checkout.
#
# The configuration below is the one recorded with every run. Change it only between validation batches.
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
# could take the total past the second.
MAX_USD_PER_SESSION="${MAX_USD_PER_SESSION:-5}"
BUDGET_USD="${BUDGET_USD:-200}"

usage() { echo "Usage: run-model.sh <a|b> <unhinted|hinted> <run-name>" >&2; exit 2; }
[ "$#" -eq 3 ] || usage
VARIANT="$1"; MODE="$2"; NAME="$3"
[[ "$VARIANT" =~ ^[ab]$ && "$MODE" =~ ^(unhinted|hinted)$ && "$NAME" =~ ^[a-z0-9][a-z0-9.-]*$ ]] || usage

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
SOURCE="${SOURCE_CHECKOUT:-$REPO}"
LABEL="${SOURCE_LABEL:-}"
[ -z "$LABEL" ] || [[ "$LABEL" =~ ^[a-z0-9][a-z0-9-]*$ ]] || { echo "SOURCE_LABEL must be a short name in lower case." >&2; exit 2; }
if [ "$SOURCE" != "$REPO" ]; then
  [ -n "$LABEL" ] || { echo "SOURCE_CHECKOUT is set: also set SOURCE_LABEL to a short name for its records." >&2; exit 2; }
  [ -d "$SOURCE/lifepacks/elin-varga/tasks" ] || { echo "No lifepacks/elin-varga/tasks in $SOURCE." >&2; exit 1; }
fi
PACKAGE="$SOURCE/lifepacks/elin-varga"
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
# The ledger holds what each run cost, by the agent's own report. The total is taken over the rows of this model's
# provider: rows without a model, or with a Claude model.
SPENT="$(awk -F'\t' 'NR > 1 && $3 ~ /^[0-9.]+$/ && ($6 == "" || index($6, "claude") == 1) { s += $3 } END { printf "%.2f", s + 0 }' "$LEDGER" 2>/dev/null || echo 0.00)"
SESSIONS="$(grep -c 'opened_by:' "$PACKAGE/tasks/$TASK/context/timeline.yaml")"
WORST="$(awk -v s="$SPENT" -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", s + m * n }')"
if awk -v w="$WORST" -v b="$BUDGET_USD" 'BEGIN { exit !(w > b) }'; then
  echo "Not started: \$$SPENT spent so far, and this run could cost up to \$$(awk -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", m * n }'), which would pass the \$$BUDGET_USD budget." >&2
  exit 1
fi

# A fresh build for every run: an image accepts only the step data of its own build.
BUILT="$REPO/.artifacts/lifepack/$TASK${LABEL:+.$LABEL}"
if [ "$MODE" = hinted ]; then
  BUILT="$BUILT.hinted"
  node "$PACKAGE/authoring/build-hinted.cjs" "$VARIANT" --out "$BUILT" > /dev/null
else
  node "$SOURCE/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" --force > /dev/null
fi

echo "run $NAME: $TASK${LABEL:+ ($LABEL records)}, $MODE, $AGENT $CLI_VERSION, ${MODEL#*/}, effort $EFFORT, at most \$$MAX_USD_PER_SESSION per session (\$$SPENT of \$$BUDGET_USD spent)"
STARTED="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
set +e
uvx --from "harbor==$HARBOR_VERSION" harbor run -p "$BUILT" -a "$AGENT" -m "$MODEL" \
  --ak "version=$CLI_VERSION" --ak "reasoning_effort=$EFFORT" --ak "max_budget_usd=$MAX_USD_PER_SESSION" --ak "disallowed_tools=$DENIED_TOOLS" \
  -o "$JOBS" --job-name "$NAME" -y -q > "$JOBS/$NAME.console.txt" 2>&1
STATUS=$?
set -e

# What the run cost, from the agent's own records, goes into the ledger whether or not the run succeeded.
COST="$(node "$REPO/lifepacks/elin-varga/authoring/summarize-run.cjs" "$JOBS/$NAME" --cost 2>/dev/null || echo unknown)"
[ -f "$LEDGER" ] || printf 'run\tstarted\tusd\tvariant\tmode\tmodel\trecords\n' > "$LEDGER"
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$NAME" "$STARTED" "$COST" "$VARIANT" "$MODE" "${MODEL#*/}" "${LABEL:-working tree}" >> "$LEDGER"
node "$REPO/lifepacks/elin-varga/authoring/summarize-run.cjs" "$JOBS/$NAME" || true
exit "$STATUS"
