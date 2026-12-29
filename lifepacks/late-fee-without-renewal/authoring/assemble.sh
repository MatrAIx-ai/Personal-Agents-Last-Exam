#!/bin/bash
# Builds the pinned checkout this package runs in, until its two dependencies are on main:
#   base repository + apps/counterline from PR #219 + LifePack adapter 0.3.1 (adapter-0.3.1.patch) + this package.
# adapter-0.3.1.patch is adapter 0.3.0 (the patch carried on PR #494) plus the five additions this task and
# away-mode-keep-the-tank-heater need: read.id, dotted fields, read.pick, "matches" and "digits6".
# Usage (from anywhere in a clone): bash lifepacks/late-fee-without-renewal/authoring/assemble.sh OUT_DIR
set -euo pipefail
BASE=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
COUNTERLINE=ecef32e118c6b525323e3a458a6762fc58bfab50
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$COUNTERLINE" || git -C "$REPO" fetch --quiet "$REMOTE" pull/219/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$COUNTERLINE" apps/counterline | tar -x -C "$OUT"
# PR #219 does not change the shared registry, so the App is added to it here.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "counterline", version: "0.1.0", path: "apps/counterline" });
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
(cd "$OUT" && patch -p1 --quiet < "$PACKAGE/authoring/adapter-0.3.1.patch")
mkdir -p "$OUT/lifepacks/late-fee-without-renewal"
cp -R "$PACKAGE/." "$OUT/lifepacks/late-fee-without-renewal/"
echo "assembled in $OUT"
