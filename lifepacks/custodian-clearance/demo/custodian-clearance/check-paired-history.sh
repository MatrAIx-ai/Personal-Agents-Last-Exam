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

# Replace only the build product's variant list; canonical package variants remain unchanged.
cp "$PKG/tasks/custodian-clearance/solution/paired-history-variants.json" \
  "$ART/steps/s1/solution/reference/variants.json"

node scripts/lifepack/local-run.cjs "$ART" --check
