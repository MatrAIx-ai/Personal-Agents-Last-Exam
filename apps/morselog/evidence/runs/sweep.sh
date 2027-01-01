#!/bin/bash
# The control sweep in several lanes. Every page at every width is one job with its own container, Host, port, run and state folder;
# the lanes take jobs from one queue, so no control is clicked twice and none is left out.
#
#   sweep.sh REPO OUT PWNODE [LANES]
#     REPO    a clean copy of the repository, for example of `git archive` (read only here)
#     OUT     an empty folder: OUT/json gets one file per page and width, OUT/log one log each, OUT/done.txt one line per finished job
#     PWNODE  a folder whose node_modules holds playwright 1.56.1
#     LANES   6 unless given
# Afterwards: node apps/morselog/tools/sweep-report.cjs OUT/json CONTROLS.md   writes the report, and "Not run" there must be empty.
# One page again: sweep.sh --one REPO OUT PWNODE WIDTH PAGE
set -u
one() {
  local repo=$1 out=$2 pw=$3 w=$4 at=$5 n pat
  n=$w$(sed 's/[^a-zA-Z0-9]\+/-/g' <<< "$at"); pat="^sweep $w px: $(sed 's/[?.]/\\&/g' <<< "$at") \$"
  docker run --rm --name "ml-sweep-$n" --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules -e MORSELOG_SWEEP_DIR=/out/json \
    -v "$out:/out" -v "$pw:/deps:ro" -v "$repo:/repo:ro" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
    node --test --test-reporter=spec --test-name-pattern="$pat" apps/morselog/tests/browser/sweep.test.cjs > "$out/log/$n.log" 2>&1
  echo "$(date +%T) $n $(grep -cE '^✔ sweep' "$out/log/$n.log") passed, $(grep -cE '^✖ sweep' "$out/log/$n.log") failed" >> "$out/done.txt"
}
if [ "$1" = --one ]; then shift; one "$@"; exit; fi
repo=$(realpath "$1"); mkdir -p "$2/json" "$2/log"; out=$(realpath "$2"); pw=$(realpath "$3")
node -e '
const t = require("fs").readFileSync(process.argv[1] + "/apps/morselog/tests/browser/sweep.test.cjs", "utf8");
const pages = [...t.match(/const PAGES = \[([\s\S]*?)\];/)[1].matchAll(/\x27([^\x27]+)\x27/g)].map(m => m[1]);
const heavy = p => /dashboard|diary|targets|recipes\/|sharing$|meals|custom|macros|display/.test(p) ? 0 : 1;      // the long ones first
for (const p of pages.sort((a, b) => heavy(a) - heavy(b))) for (const w of [1280, 1920, 390]) console.log(w + " " + p);' "$repo" > "$out/queue.txt"
xargs -P "${4:-6}" -L 1 "$0" --one "$repo" "$out" "$pw" < "$out/queue.txt"
echo "$(wc -l < "$out/done.txt") of $(wc -l < "$out/queue.txt") jobs; failed: $(grep -vc ' 1 passed, 0 failed' "$out/done.txt")"
