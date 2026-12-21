#!/bin/bash
# Builds the pinned checkout this package runs in, until its two dependencies are on main:
#   base repository + apps/home-repair-slots from PR #5 + LifePack adapter 0.2.2 (adapter-0.2.2.patch) + this package.
# Usage (from anywhere in a clone): bash lifepacks/cabinet-hinge-repair-someone-home/authoring/assemble.sh OUT_DIR
set -euo pipefail
BASE=4d815e7c733d100a6783b1d59048c7eb0e450af6
REPAIR=cba12d96676270a63649d005d911a59eab25c6b3
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$REPAIR" || git -C "$REPO" fetch --quiet "$REMOTE" pull/5/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$REPAIR" apps/home-repair-slots | tar -x -C "$OUT"
# PR #5 does not change the shared registry, so the App is added to it here.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "home-repair-slots", version: "0.1.0", path: "apps/home-repair-slots" });
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
(cd "$OUT" && patch -p1 --quiet < "$PACKAGE/authoring/adapter-0.2.2.patch")
mkdir -p "$OUT/lifepacks/cabinet-hinge-repair-someone-home"
cp -R "$PACKAGE/." "$OUT/lifepacks/cabinet-hinge-repair-someone-home/"
echo "assembled in $OUT"
