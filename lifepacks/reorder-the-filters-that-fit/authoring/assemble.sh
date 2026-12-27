#!/bin/bash
# Builds the pinned checkout this package runs in, until Marketly is on main:
#   base repository + apps/marketly from PR #311 + this package. Nothing else is changed.
# Usage (from anywhere in a clone): bash lifepacks/reorder-the-filters-that-fit/authoring/assemble.sh OUT_DIR
set -euo pipefail
BASE=4d815e7c733d100a6783b1d59048c7eb0e450af6
MARKETLY=25039c0cffa93cb5aed6e3434624a6c7c1c40976
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$MARKETLY" || git -C "$REPO" fetch --quiet "$REMOTE" pull/311/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$MARKETLY" apps/marketly | tar -x -C "$OUT"
# Marketly keeps its own registry file, so its entry is added to the shared one here.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "marketly", version: "0.1.0", path: "apps/marketly" });
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
mkdir -p "$OUT/lifepacks/reorder-the-filters-that-fit"
cp -R "$PACKAGE/." "$OUT/lifepacks/reorder-the-filters-that-fit/"
echo "assembled in $OUT"
