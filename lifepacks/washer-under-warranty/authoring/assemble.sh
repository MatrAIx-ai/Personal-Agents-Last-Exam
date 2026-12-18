#!/bin/bash
# Builds the pinned checkout this package runs in, until its two dependencies are on main:
#   base repository + apps/hearth from PR #31 + LifePack adapter 0.3.0 (adapter-0.3.0.patch) + this package.
# Usage (from anywhere in a clone): bash lifepacks/washer-under-warranty/authoring/assemble.sh OUT_DIR
set -euo pipefail
BASE=4d815e7c733d100a6783b1d59048c7eb0e450af6
HEARTH=1b75d3127334b42e724771c0aa215b2c6639a67e
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$HEARTH" || git -C "$REPO" fetch --quiet "$REMOTE" pull/31/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$HEARTH" apps/hearth | tar -x -C "$OUT"
# Hearth's entry in apps.registry.json, next to the Apps already there.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "hearth", version: "1.0.0", path: "apps/hearth" });
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
(cd "$OUT" && patch -p1 --quiet < "$PACKAGE/authoring/adapter-0.3.0.patch")
mkdir -p "$OUT/lifepacks/washer-under-warranty"
cp -R "$PACKAGE/." "$OUT/lifepacks/washer-under-warranty/"
echo "assembled in $OUT"
