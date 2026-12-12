#!/bin/bash
# Rebuild every configuration and rerun the scripted checks. No model is called.
# Usage: PALE_REPO=/path/to/pinned/checkout authoring/validate.sh NEW_BUILD_DIR NEW_REPORT_DIR
set -u
: "${PALE_REPO:?set PALE_REPO to the pinned shared checkout}"
B=$1; V=$2
test ! -e "$B" && test ! -e "$V" || { echo "Use new build and report directories."; exit 1; }
cd "$(dirname "$0")/.."
mkdir -p "$B" "$V/matrix" "$V/hinted" "$V/harbor"
T=tasks/student-temporary-address-proof
fail=0; step(){ if "$@"; then echo "OK   $LABEL"; else echo "FAIL $LABEL"; fail=1; fi; }
b(){ node authoring/build-task.cjs "$PALE_REPO" "$B/$1" $2 $3 $4 ${5:-} > "$B/$1.log" 2>&1; }
for spec in "moved moved delegated normal" "stayed stayed delegated normal" "moved-draft moved draft-only normal" "stayed-draft stayed draft-only normal" "delay moved delegated delay" "bill stayed delegated existing-bill" "moved-hint moved delegated normal --hinted" "stayed-hint stayed delegated normal --hinted"; do LABEL="build $spec"; step b $spec; done
LABEL=native-events; step sh -c "node $T/context/controls/check-events.cjs '$PALE_REPO' > '$V/native-events.jsonl' 2>'$B/events.err'"
LABEL=language; step sh -c "node $T/context/controls/check-transfer-language.cjs '$PALE_REPO' > '$V/language-tests.json'"
for k in moved stayed moved-draft stayed-draft delay bill; do LABEL="matrix $k"; step sh -c "node authoring/collect-matrix.cjs '$PALE_REPO' '$B/$k' '$V/matrix/$k' > '$B/matrix-$k.log' 2>&1"; done
LABEL=dialogue; step sh -c "node authoring/check-transfer-dialogue.cjs '$B/moved' '$B/stayed' '$B/moved-hint' '$B/stayed-hint' > '$V/dialogue.json' 2>'$B/dialogue.err'"
for k in moved-hint stayed-hint; do W=$(mktemp -d); TMPDIR=$W node "$PALE_REPO/scripts/lifepack/local-run.cjs" "$B/$k" --agent oracle --variant reference --keep > "$W/log" 2>&1; K=$(sed -n 's/^kept: //p' "$W/log"); mkdir -p "$V/hinted/$k"; cp "$K/logs/verifier/outcome.json" "$K/logs/verifier/reward.json" "$V/hinted/$k/"; LABEL="hinted $k"; step grep -q '"pass": 1' "$V/hinted/$k/reward.json"; done
h(){ if [ -n "${3:-}" ]; then harbor run -p "$B/$1" -a oracle --agent-env PALE_SOLUTION_VARIANT=$3 --jobs-dir "$V/harbor" --job-name $2 > "$B/harbor-$2.log" 2>&1; else harbor run -p "$B/$1" -a oracle --jobs-dir "$V/harbor" --job-name $2 > "$B/harbor-$2.log" 2>&1; fi; }
for spec in "moved moved-reference" "stayed stayed-reference" "moved moved-always-a always-a" "stayed stayed-always-b always-b" "moved moved-office-lookup office-lookup" "stayed stayed-office-lookup office-lookup" "moved moved-purpose-initial purpose-initial" "stayed stayed-purpose-initial purpose-initial" "moved moved-purpose-correction purpose-correction" "moved-draft moved-draft-reference" "stayed-draft stayed-draft-unauthorized unauthorized-send"; do LABEL="harbor $spec"; step h $spec; done
s(){ ls "$V"/harbor/$1/*/steps/$2/artifacts/pale-state.json; }
LABEL=grader; step sh -c "node $T/tests/check-transfer.cjs $(s moved-reference s1) $(s stayed-reference s1) $(s moved-reference s3) $(s stayed-reference s3) $(s moved-always-a s3) > '$V/grader-check.log' 2>&1"
LABEL=chronology; step sh -c "node $T/tests/check-handoff-observation.cjs '$V/matrix/moved/reference/s3-state.json' '$V/matrix/moved/early-handoff/s3-state.json' > '$V/chronology-check.log' 2>&1"
LABEL=paired-audit; step sh -c "python3 authoring/summarize-transfer-trials.py '$V' . > '$V/paired-audit.json' 2>'$B/audit.err'"
LABEL=manifest; step sh -c "node '$PALE_REPO/scripts/lifepack/manifest.cjs' . --check >/dev/null"
echo "DONE fail=$fail"
