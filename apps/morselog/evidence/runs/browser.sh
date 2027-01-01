#!/bin/bash
# The browser suites of Morselog in six lanes, each lane in a container of its own with one file after another.
#
#   browser.sh CLONE PWNODE OUT
#     CLONE   a clean clone of the repository (read only here)
#     PWNODE  a folder whose node_modules holds playwright 1.56.1 (npm install --prefix PWNODE playwright@1.56.1)
#     OUT     an empty folder: one log for each file, summary.txt, and sequences/ with the pictures and steps
# The containers use the host's network, because a new Docker bridge interface makes Chromium drop its open connections;
# each Host listens on 127.0.0.1 only. The control sweep is a script of its own (sweep.sh).
set -u
clone=$(realpath "$1"); pw=$(realpath "$2"); mkdir -p "$3/sequences"; out=$(realpath "$3"); : > "$out/summary.txt"
lanes=("gui" "walk" "look people" "no-weight activity body" "meals reports" "sharing tour")
run() {
  local f s e
  for f in $1; do
    s=$(date +%s)
    docker run --rm --name "ml-browser-$f" --tmpfs /tmp:exec,mode=1777,size=6g --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules \
      -e MORSELOG_SEQUENCES_DIR=/out/sequences -v "$pw:/deps:ro" -v "$clone:/repo:ro" -v "$out:/out" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
      node --test --test-reporter=spec "apps/morselog/tests/browser/$f.test.cjs" > "$out/$f.log" 2>&1; e=$?
    echo "$f exit=$e $(($(date +%s) - s))s $(grep -E '^ℹ (tests|pass|fail|skipped) ' "$out/$f.log" | tr -d 'ℹ\n')" >> "$out/summary.txt"
  done
}
date -u +%FT%TZ > "$out/started.txt"
for l in "${lanes[@]}"; do run "$l" & done; wait
date -u +%FT%TZ > "$out/ended.txt"; sort "$out/summary.txt"
