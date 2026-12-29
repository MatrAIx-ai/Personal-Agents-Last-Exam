#!/bin/bash
# Builds the pinned checkout this package runs in, until Homegrid is on main:
#   base repository + apps/homegrid from PR #170 + this package. Nothing else is changed.
# Usage (from anywhere in a clone): bash lifepacks/pay-from-the-new-account/authoring/assemble.sh OUT_DIR
# Then, in OUT_DIR, authoring/build-workspace.cjs can run Homegrid's own handlers to write the records.
set -euo pipefail
BASE=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
HOMEGRID=08efe80309fa4d3fb1498ac15c0268dcfe34d937
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$HOMEGRID" || git -C "$REPO" fetch --quiet "$REMOTE" pull/170/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$HOMEGRID" apps/homegrid | tar -x -C "$OUT"
# PR #170 does not change the shared registry, so the App is added to it here. Homegrid's own sample records are
# dated December 8, 2026, after the registry's start time, and the App refuses to start before them. Until PR #170
# settles this, the registry starts at Homegrid's fixture time (apps/homegrid/fixtures/clock.json). The task's own
# clock starts later, on February 8, 2027.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "homegrid", version: "1.0.0", path: "apps/homegrid" });
registry.initial_time = "2026-12-08T10:00:00-05:00";
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
mkdir -p "$OUT/lifepacks/pay-from-the-new-account"
cp -R "$PACKAGE/." "$OUT/lifepacks/pay-from-the-new-account/"
echo "assembled in $OUT"
