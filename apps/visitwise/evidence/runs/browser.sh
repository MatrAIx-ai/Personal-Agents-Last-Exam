#!/usr/bin/env bash
# The whole browser suite in three lanes, about 13 minutes:
#
#   apps/visitwise/evidence/runs/browser.sh CLONE DEPS OUT
#
# CLONE is a clean clone at the commit, DEPS a folder with playwright 1.56.1 in node_modules (npm install playwright@1.56.1),
# OUT gets lane-<x>/suite.log and lane-<x>/sequences/. Every lane has Hosts of its own on 127.0.0.1, at the port given and a
# few above it. Each ends with the two checks that read what its own process saw: no console error, and no "null" or
# "undefined" on a page. The four long checks run once, in lane c.
set -u
CLONE=$(realpath "$1"); DEPS=$(realpath "$2"); OUT=$(realpath -m "$3"); LONG='^control sweep|^accessibility|^the browser gets no management|^every seed'
lane() { # NAME PORT CASES [SKIP]
  mkdir -p "$OUT/lane-$1"
  docker run --rm --network host --user "$(id -u):$(id -g)" -e HOME=/tmp -e NODE_PATH=/deps/node_modules -e VISITWISE_TEST_PORT="$2" -e VISITWISE_CASES="$3" \
    -e VISITWISE_SEQUENCES_DIR=/out/sequences -v "$DEPS:/deps:ro" -v "$CLONE:/repo:ro" -v "$OUT/lane-$1:/out" -w /repo mcr.microsoft.com/playwright:v1.56.1-noble \
    node --test --test-reporter=spec ${4:+--test-skip-pattern="$4"} apps/visitwise/tests/browser/gui.test.cjs > "$OUT/lane-$1/suite.log" 2>&1
  echo "lane $1 exit=$?"
}
lane a 4311 site,walk,walk2,walk3,whole "$LONG" &
lane b 4331 search,booking,visits,account,signed-in,whole "$LONG" &
lane c 4351 whole &
wait
