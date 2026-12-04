#!/bin/sh
# Reproduce every result of this package from a checkout of the public repository, and write a report.
# For the independent reproduction of milestone M5; see evidence/reproduce/README.md.
#
#   sh apps/auto-repair-shop/dev/reproduce.sh [OUT_DIR]
#
# Run it from the root of the checkout, at the commit to be checked. It needs Node.js 18 or later and,
# for the browser sequences, an installed Chrome, Chromium or Edge (or ARS_BROWSER naming one); without
# a browser that step is reported as not run. It installs and downloads nothing, and leaves every
# command's output and the report in OUT_DIR (a new temporary directory when none is given). The one
# thing written inside the checkout is the repository suite's own report in .artifacts/ at the root,
# which git ignores. The exit status is 0 only when every step that ran passed.
set -u
ROOT=$(pwd)
PKG="$ROOT/apps/auto-repair-shop"
if [ ! -f "$PKG/app.json" ] || [ ! -f "$ROOT/runtime/launch.cjs" ]; then
  echo "Run this from the root of a checkout of the repository that holds apps/auto-repair-shop/." >&2
  exit 2
fi
OUT=${1:-$(mktemp -d "${TMPDIR:-/tmp}/ars-reproduce-XXXXXX")}
mkdir -p "$OUT"
REPORT="$OUT/report.md"
FAILED=0

node_major=$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0)
if [ "$node_major" -lt 18 ]; then echo "Node.js 18 or later is required (found: $(node --version 2>/dev/null || echo none))." >&2; exit 2; fi

{
  echo "# Reproduction report"
  echo
  echo "| | |"
  echo "| :--- | :--- |"
  echo "| Commit | \`$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || echo 'not a git checkout')\`$( [ -z "$(git -C "$ROOT" status --porcelain 2>/dev/null)" ] || echo ', with files changed or added that are not committed') |"
  echo "| Node.js | $(node --version) |"
  echo "| System | $(uname -s) $(uname -r) $(uname -m) |"
  echo "| Started | $(date -u +%Y-%m-%dT%H:%M:%SZ) |"
  echo "| Output of each step | \`$OUT\` |"
  echo
  echo "| Step | Command | Result | What it printed last |"
  echo "| :--- | :--- | :--- | :--- |"
} > "$REPORT"

# step NAME DIR COMMAND...: run one command, keep its output, add a row to the report.
step() {
  name=$1; dir=$2; shift 2
  ( cd "$dir" && "$@" ) > "$OUT/$name.log" 2>&1
  code=$?
  last=$(grep -v '^\s*$' "$OUT/$name.log" | grep -E '^# (pass|fail)|passed|match|PASS|wrote|loaded|replayed|walkthrough|evaluation history|scenarios:|stages passed|Error|not ok' | tail -2 | tr '\n' ' ' | sed 's/|/\\|/g' | cut -c1-220)
  if [ "$code" -eq 0 ]; then result=passed; else result="**failed (exit $code)**"; FAILED=1; fi
  echo "| $name | \`$*\` | $result | $last |" >> "$REPORT"
  echo "$name: $result"
}

# In the package, with nothing but the package and the shared runtime.
step business "$PKG" npm test
step runtime "$PKG" npm run test:runtime
step example "$PKG" npm run example
step evaluation-readback "$PKG" npm run example:evaluation
step scenarios "$PKG" npm run example:scenarios
step contracts "$PKG" npm run contracts:check
step fixtures "$PKG" npm run fixtures:check
step evaluation-files "$PKG" npm run evaluation:check
step scenario-files "$PKG" npm run scenarios:check
if node -e 'require(process.argv[1]).findBrowser() || process.exit(1)' "$PKG/tests/support-browser.cjs" > /dev/null 2>&1; then
  step browser "$PKG" npm run test:browser
else
  echo "| browser | \`npm run test:browser\` | not run: no Chrome, Chromium or Edge was found (set ARS_BROWSER) | |" >> "$REPORT"
  echo "browser: not run"
fi
# From the root: the public verifier and the repository's own suite.
step verifier "$ROOT" npm run app:verify -- --app apps/auto-repair-shop --output "$OUT/verifier.json"
step repository "$ROOT" npm test

{
  echo
  if [ -f "$OUT/verifier.json" ]; then
    node -e 'const r=require(process.argv[1]);const c=r.checks||[];console.log("Public verifier: "+c.length+" checks, "+c.filter(x=>x.status!=="passed"&&x.passed!==true&&x.ok!==true).length+" not passed; package hash `"+(r.package_sha256||r.package_hash||(r.package&&(r.package.sha256||r.package.hash))||"not reported")+"`.")' "$OUT/verifier.json"
    echo
  fi
  echo "Finished $(date -u +%Y-%m-%dT%H:%M:%SZ). $( [ "$FAILED" -eq 0 ] && echo 'Every step that ran passed.' || echo 'At least one step failed; its output is in the directory above.')"
} >> "$REPORT"
echo
echo "Report: $REPORT"
exit "$FAILED"
