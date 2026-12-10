#!/bin/bash
# Cadence is not on main yet: it is under review in the environment PR #15. This package is built against
# one exact commit of it. This script places that commit's Cadence files into the checkout, so the runtime,
# the verifier and scripts/lifepack/to-harbor.cjs find the App where they look for every App:
#   apps/cadence/                      the App package
#   runtime/registrations/cadence.json the App's registration with the runtime
# Both paths are untracked in this branch (they belong to PR #15) and are never committed here.
# It also adds Cadence to apps.registry.json, the list in which the runtime and the Harbor adapter look up
# every App. Maintainers add that line when they accept an App; until then the line is a local edit that this
# branch does not commit. With the files and the line in place, the content hashes recorded in the package
# manifest (pale-apps, pale-runtime) match, and scripts/lifepack/to-harbor.cjs builds the task.
# Usage, from the repository root:
#   bash lifepacks/free-trial-week-of-classes/authoring/fetch-cadence.sh            place Cadence
#   bash lifepacks/free-trial-week-of-classes/authoring/fetch-cadence.sh --remove   take it out again
# While Cadence is in place, other LifePacks in this checkout (for example examples/lifepacks/offer-start-date) do not
# build: their locks describe main without Cadence. Take it out again before working on them.
set -euo pipefail

PIN="2ea8cbedb03145b511081d94cc73f7c015dc4ab7"
SOURCE="https://github.com/ZichenYuan/Personal-Agents-Last-Exam.git"
TREE_SHA256="7f71cec2387e9ca57152e9559d9d7a2e69684af8e1a06a32bc427fa7880a06d1"   # sha256 over the sorted "path sha256" list of the fetched files

ROOT="$(git rev-parse --show-toplevel)"
cd "$ROOT"
if [ "${1:-}" = "--remove" ]; then
  rm -rf apps/cadence runtime/registrations/cadence.json
  git checkout -- apps.registry.json
  echo "cadence removed; apps.registry.json restored"
  exit 0
fi
if ! git cat-file -e "$PIN^{commit}" 2>/dev/null; then git fetch --quiet "$SOURCE" "$PIN"; fi
rm -rf apps/cadence runtime/registrations/cadence.json
git archive "$PIN" apps/cadence runtime/registrations/cadence.json | tar -x
GOT="$(find apps/cadence runtime/registrations/cadence.json -type f | LC_ALL=C sort | while read -r f; do printf '%s %s\n' "$f" "$(shasum -a 256 "$f" | cut -d' ' -f1)"; done | shasum -a 256 | cut -d' ' -f1)"
if [ "$TREE_SHA256" != "__TREE__" ] && [ "$GOT" != "$TREE_SHA256" ]; then echo "fetch-cadence: files do not match the pinned commit ($GOT)" >&2; exit 1; fi
node -e '
const fs = require("fs");
const file = "apps.registry.json";
const registry = JSON.parse(fs.readFileSync(file, "utf8"));
if (!registry.apps.some((a) => a.app_id === "cadence")) {
  registry.apps.push({ app_id: "cadence", version: "1.0.0", path: "apps/cadence" });
  fs.writeFileSync(file, JSON.stringify(registry, null, 2) + "\n");
}'
echo "cadence at $PIN: $(find apps/cadence -type f | wc -l | tr -d ' ') files, tree sha256 $GOT"
