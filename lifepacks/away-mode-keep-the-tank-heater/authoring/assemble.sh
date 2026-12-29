#!/bin/bash
# Builds the pinned checkout this package runs in, until its two dependencies are on main:
#   base repository + apps/brightwire-home from PR #86 + LifePack adapter 0.3.1 (adapter-0.3.1.patch) + this package.
# adapter-0.3.1.patch is adapter 0.3.0 (the patch carried on PR #494) plus the five additions this task and
# late-fee-without-renewal need: read.id, dotted fields, read.pick, "matches" and "digits6".
# Usage (from anywhere in a clone): bash lifepacks/away-mode-keep-the-tank-heater/authoring/assemble.sh OUT_DIR
set -euo pipefail
BASE=43bb3f3ab2cf2c48863205ce97470c325d1ab6ca
BRIGHTWIRE=d5f03ce595eb1d14cdcce735be6452b9b3b04af3
REMOTE=https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git

[ $# -eq 1 ] || { echo "Usage: assemble.sh OUT_DIR" >&2; exit 2; }
PACKAGE="$(cd "$(dirname "$0")/.." && pwd)"
REPO="$(git -C "$PACKAGE" rev-parse --show-toplevel)"
if [ -e "$1" ] && [ -n "$(ls -A "$1")" ]; then echo "$1 is not empty" >&2; exit 1; fi
mkdir -p "$1"; OUT="$(cd "$1" && pwd)"

have() { git -C "$REPO" cat-file -e "$1^{commit}" 2>/dev/null; }
have "$BASE" || git -C "$REPO" fetch --quiet "$REMOTE" main
have "$BRIGHTWIRE" || git -C "$REPO" fetch --quiet "$REMOTE" pull/86/head
git -C "$REPO" archive "$BASE" | tar -x -C "$OUT"
git -C "$REPO" archive "$BRIGHTWIRE" apps/brightwire-home | tar -x -C "$OUT"
# PR #86 registers the App on an older base, so its entry is added to this base's registry here.
node -e '
const fs = require("fs"), file = process.argv[1], registry = JSON.parse(fs.readFileSync(file, "utf8"));
registry.apps.push({ app_id: "brightwire-home", version: "1.0.0", path: "apps/brightwire-home" });
fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");' "$OUT/apps.registry.json"
(cd "$OUT" && patch -p1 --quiet < "$PACKAGE/authoring/adapter-0.3.1.patch")
mkdir -p "$OUT/lifepacks/away-mode-keep-the-tank-heater"
cp -R "$PACKAGE/." "$OUT/lifepacks/away-mode-keep-the-tank-heater/"
echo "assembled in $OUT"
