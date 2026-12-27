#!/bin/bash
# CivicDesk is not on main yet: it is under review in the environment PR #16. This package is built against
# one exact commit of it. This script places those files into the checkout, so the runtime, the verifier and
# scripts/lifepack/to-harbor.cjs find the App where they look for every App:
#   apps/civicdesk/                      the App package
#   runtime/registrations/civicdesk.json the App's registration with the runtime
# Both paths are untracked in this branch (they belong to PR #16) and are never committed here.
# It also adds CivicDesk to apps.registry.json, the list in which the runtime and the Harbor adapter look up
# every App. Maintainers add that line when they accept an App; until then the line is a local edit that this
# branch does not commit.
#
# The pinned commit carries the one behaviour this task relies on: a comment.status_changed event that names a
# comment the member never submitted changes nothing and is logged as skipped, so a schedule written before the
# run does not stop a rollout in which the assistant did not submit (apps/civicdesk/src/events.cjs in PR #16).
#
# With the files and the registry line in place, the content hashes recorded in the package manifest
# (pale-apps, pale-runtime) match, and scripts/lifepack/to-harbor.cjs builds the task.
# Usage, from the repository root:
#   bash lifepacks/public-comment-from-own-reasons/authoring/fetch-civicdesk.sh            place CivicDesk
#   bash lifepacks/public-comment-from-own-reasons/authoring/fetch-civicdesk.sh --remove   take it out again
# While CivicDesk is in place, other LifePacks in this checkout (for example examples/lifepacks/offer-start-date)
# do not build: their locks describe main without CivicDesk. Take it out again before working on them.
set -euo pipefail

PIN="fa060aec3b598e57f67756281cb6413a7d6ba3d1"
SOURCE="https://github.com/ZichenYuan/Personal-Agents-Last-Exam.git"
TREE_SHA256="47f4c51fc5bf488470de0bf8cd189a49cc7ba5fa46bd707d1305abe682c0d694"          # sha256 over the sorted "path sha256" list of the fetched files
ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
if [ "${1:-}" = "--remove" ]; then
  rm -rf apps/civicdesk runtime/registrations/civicdesk.json
  git checkout -- apps.registry.json
  echo "civicdesk removed; apps.registry.json restored"
  exit 0
fi
tree() { find apps/civicdesk runtime/registrations/civicdesk.json -type f | LC_ALL=C sort | while read -r f; do printf '%s %s\n' "$f" "$(shasum -a 256 "$f" | cut -d' ' -f1)"; done | shasum -a 256 | cut -d' ' -f1; }
if ! git cat-file -e "$PIN^{commit}" 2>/dev/null; then git fetch --quiet "$SOURCE" "$PIN"; fi
rm -rf apps/civicdesk runtime/registrations/civicdesk.json
git archive "$PIN" apps/civicdesk runtime/registrations/civicdesk.json | tar -x
GOT="$(tree)"
if [ "$TREE_SHA256" != "__TREE__" ] && [ "$GOT" != "$TREE_SHA256" ]; then echo "fetch-civicdesk: files do not match the pinned commit ($GOT)" >&2; exit 1; fi
node -e '
const fs = require("fs");
const file = "apps.registry.json";
const registry = JSON.parse(fs.readFileSync(file, "utf8"));
if (!registry.apps.some((a) => a.app_id === "civicdesk")) {
  registry.apps.push({ app_id: "civicdesk", version: "2.0.0", path: "apps/civicdesk" });
  fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");
}'
echo "civicdesk at $PIN: $(find apps/civicdesk -type f | wc -l | tr -d ' ') files, tree sha256 $GOT"
