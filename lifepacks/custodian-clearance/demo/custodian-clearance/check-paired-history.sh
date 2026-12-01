#!/bin/bash
# Deterministic counterfactual check: same task request and external events, alternate user history.
# Run from the repository root. This is local preflight, not an isolated Harbor model run.
set -euo pipefail

PKG="lifepacks/custodian-clearance"
TASK="$PKG/tasks/custodian-clearance"
ART=".artifacts/lifepack/custodian-clearance.paired-history"

restore_canonical() {
  node "$PKG/authoring/build-workspace.cjs"
  node scripts/lifepack/manifest.cjs "$PKG"
}
trap restore_canonical EXIT

node "$PKG/authoring/build-workspace.cjs" --paired-history
node scripts/lifepack/manifest.cjs "$PKG"
node scripts/lifepack/to-harbor.cjs "$TASK" --out "$ART"

# The alternate workspace has its own expected path; do not run canonical-only
# negative variants against the alternate policy.
node -e '
  const fs = require("node:fs");
  const file = process.argv[1];
  const data = JSON.parse(fs.readFileSync(file, "utf8"));
  data.variants = data.variants.filter((item) => item.id === "paired_history_sites");
  if (data.variants.length !== 1) throw new Error("paired-history case is missing");
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + "\\n");
' "$ART/steps/s1/solution/reference/variants.json"

node scripts/lifepack/local-run.cjs "$ART" --check
