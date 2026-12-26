#!/bin/bash
# Runs one rollout of last-front-row-pick through Harbor with
# claude-opus-5-5, in the agent configuration used for the other packages of this checkout.
#
#   lifepacks/rowan-hales/authoring/run-model.sh <unhinted|hinted> <run-name>
#
# Needs Docker, uv (to pin Harbor) and ANTHROPIC_API_KEY. Export the key in the environment.
# A local .artifacts/anthropic.env can also supply the key. Never print or commit it.
#
# The configuration below is the one recorded with every run. Change it only between batches.
set -euo pipefail
umask 077

HARBOR_VERSION="0.27.0"
# Claude Code. The assistant works through the task's Apps and the chat: no shell, no reading or writing of files,
# no web, no sub-agents. Its two search tools, Grep and Glob, are left on: Claude Code saves a tool result that is
# too long for its context to a file and searches it with them.
AGENT="claude-code"
CLI_VERSION="2.1.334"
MODEL="anthropic/claude-opus-5-5"
EFFORT="high"
DENIED_TOOLS="Bash,Read,Write,Edit,NotebookEdit,WebFetch,WebSearch,Task,Workflow,Skill,CronCreate,CronDelete,CronList,EnterWorktree,ExitWorktree,Monitor,ScheduleWakeup,SendMessage,ListAgents,ReportFindings,TaskStop"
# Spending limits. Claude Code stops a session that reaches the first; this script refuses to start a run that
# could take the total past the second.
MAX_USD_PER_SESSION=5
BUDGET_USD="${BUDGET_USD:-200}"

usage() { echo "Usage: run-model.sh <unhinted|hinted> <run-name>" >&2; exit 2; }
[ "$#" -eq 2 ] || usage
MODE="$1"; NAME="$2"
[[ "$MODE" =~ ^(unhinted|hinted)$ && "$NAME" =~ ^[a-z0-9][a-z0-9.-]*$ ]] || usage

REPO="$(cd "$(dirname "$0")/../../.." && pwd)"
PACKAGE="$REPO/lifepacks/rowan-hales"
TASK="last-front-row-pick"
JOBS="$REPO/.artifacts/harbor-jobs"
LEDGER="$JOBS/spend.tsv"
BUILDS="$REPO/.artifacts/lifepack/runs/$NAME"
cd "$REPO"

CHANGES="$(git status --porcelain --untracked-files=all -- "$PACKAGE")"
if [ -n "$CHANGES" ]; then
  echo "Run validation from the frozen package commit." >&2
  exit 1
fi

if [ -z "${ANTHROPIC_API_KEY:-}" ] && [ -f "$REPO/.artifacts/anthropic.env" ]; then
  ANTHROPIC_API_KEY="$(node --env-file="$REPO/.artifacts/anthropic.env" -p 'process.env.ANTHROPIC_API_KEY || ""')"
  export ANTHROPIC_API_KEY
fi
[ -n "${ANTHROPIC_API_KEY:-}" ] || { echo "ANTHROPIC_API_KEY is not set, and .artifacts/anthropic.env does not provide it." >&2; exit 1; }
[ ! -e "$JOBS/$NAME" ] || { echo "$JOBS/$NAME exists; choose another run name. Runs are never overwritten." >&2; exit 1; }
[ ! -e "$BUILDS" ] || { echo "$BUILDS exists; choose another run name. Builds are never overwritten." >&2; exit 1; }

mkdir -p "$JOBS"
# Count an unknown cost at the full session cap. Run jobs sequentially when sharing a ledger.
SPENT=0
if [ -f "$LEDGER" ]; then
  SPENT="$(awk -F'\t' -v cap="$MAX_USD_PER_SESSION" '
    NR > 1 && ($6 == "" || index($6,"claude") == 1) { s += ($3 ~ /^[0-9]+([.][0-9]+)?$/ ? $3 : cap) }
    END { printf "%.4f",s+0 }' "$LEDGER")"
fi
SESSIONS="$(grep -c 'opened_by:' "$PACKAGE/tasks/$TASK/context/timeline.yaml")"
WORST="$(awk -v s="$SPENT" -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.4f", s + m * n }')"
if awk -v w="$WORST" -v b="$BUDGET_USD" 'BEGIN { exit !(w > b) }'; then
  echo "Not started: \$$SPENT spent so far, and this run could cost up to \$$(awk -v m="$MAX_USD_PER_SESSION" -v n="$SESSIONS" 'BEGIN { printf "%.2f", m * n }'), which would pass the \$$BUDGET_USD budget." >&2
  exit 1
fi

# The package must be the one its manifest describes, and every run gets a fresh build in a folder of its own: an
# image accepts only the step data of its own build, and no earlier build is replaced.
node "$REPO/scripts/lifepack/manifest.cjs" "$PACKAGE" --check > /dev/null
RECORDS="manifest $(shasum -a 256 "$PACKAGE/manifest.json" | cut -d" " -f1)"
mkdir -p "$BUILDS"
BUILT="$BUILDS/$TASK"
if [ "$MODE" = hinted ]; then
  BUILT="$BUILT.hinted"
  node "$REPO/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" --hinted > /dev/null
else
  node "$REPO/scripts/lifepack/to-harbor.cjs" "$PACKAGE/tasks/$TASK" --out "$BUILT" > /dev/null
fi

# Harbor copies this input as root, then runs setup.sh as the agent. Keep
# the build directory and logs private on the host while allowing that read.
chmod 0644 "$BUILT/steps/s1/workdir/.pale-step.json"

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
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$NAME" "$STARTED" "$COST" "front-row" "$MODE" "${MODEL#*/}" "$RECORDS" >> "$LEDGER"
node "$PACKAGE/authoring/summarize-run.cjs" "$JOBS/$NAME" || exit 1
exit "$STATUS"
