#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/../../.."
P=lifepacks/revision-evidence-handoff
node scripts/lifepack/manifest.cjs "$P" --check
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
python3 "$P/authoring/build.py" "$work/base"
python3 "$P/authoring/build.py" "$work/paired" --paired
python3 "$P/authoring/build.py" "$work/hinted" --hinted
python3 "$P/authoring/coverage.py" "$work/base" "$work/paired" "$work/hinted"
node scripts/lifepack/local-run.cjs "$work/base" --check
node scripts/lifepack/local-run.cjs "$work/paired" --agent oracle | tee "$work/pair.log"
node scripts/lifepack/local-run.cjs "$work/hinted" --agent oracle --variant alt | tee "$work/hint.log"
for result in "$work/pair.log" "$work/hint.log"; do
 grep -q 'final reward: .*"pass":1,"score":100' "$result"
done
TMPDIR="$work" node scripts/lifepack/local-run.cjs "$work/base" --agent oracle --keep > "$work/oracle.log"
state=$(sed -n 's/^kept: //p' "$work/oracle.log")
node "$P/authoring/grader-checks.cjs" "$state/collect/state.json"
