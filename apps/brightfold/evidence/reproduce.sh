#!/usr/bin/env bash
# Reproduce BrightFold from clean public exports plus an exact copy of apps/brightfold.
# Usage (from the repository root, Git Bash or POSIX shell):
#   NODE22=/path/to/node22 NODE18=/path/to/node18 [LAYOUT_PYTHON=/path/to/python-with-playwright] \
#     [REAL_DATA_PYTHON=/path/to/python3.9+] bash apps/brightfold/evidence/reproduce.sh <work-dir> <report-dir>
# Exports use `git -c core.autocrlf=false archive` so files keep their committed LF bytes.
# The App copy is normalized to LF text (the bytes git would store). Nothing is committed,
# staged or pushed; the index and working tree are untouched.
set -u
WORK="$1"; REPORTS="$2"
NODE22="${NODE22:-node}"; NODE18="${NODE18:-}"
PUBLIC_REF="${PUBLIC_REF:-ee1be4bf7f991443a531f49180a6b27f900ba746}"   # public main merged in review round 4 (2026-12-12; has pale-env:env-real-data)
SKILL_REF="${SKILL_REF:-a5d737b532bbe3713d831ac755a0a163953011ff}"     # public main after #633 (public_fields): the real-data check and its tests (same runtime tree)
APPROVED_REF="${APPROVED_REF:-bb07cc902bdf396402a796458599bcf7d63c6d9a}" # approved proposal commit (PR #230 head)
PR_BASE_REF="${PR_BASE_REF:-a4bce023953061483c41de5a287ba5e43f4a5648}"   # main when PR #230 was opened
REPO="$(pwd)"
mkdir -p "$WORK" "$REPORTS"
WORK="$(cd "$WORK" && pwd)"; REPORTS="$(cd "$REPORTS" && pwd)"
log() { printf '%s\n' "$*" | tee -a "$REPORTS/commands.log"; }
run() { # name, dir, command...
  local name="$1" dir="$2"; shift 2
  log "[$name] (cd $dir && $*)"
  (cd "$dir" && "$@") > "$REPORTS/$name.log" 2>&1; local code=$?
  log "[$name] exit $code"; printf '%s\t%s\n' "$name" "$code" >> "$REPORTS/results.tsv"
}
export_tree() { # ref, target, autocrlf
  rm -rf "$2"; mkdir -p "$2"
  git -c core.autocrlf="${3:-false}" archive "$1" | tar -x -C "$2"
}
copy_app() { # target checkout
  "$NODE22" -e '
    const fs=require("fs"),path=require("path");const [src,dst]=process.argv.slice(1);
    const text=/\.(json|cjs|js|mjs|md|html|css|txt|sh)$/i;
    (function walk(a,b){fs.mkdirSync(b,{recursive:true});for(const e of fs.readdirSync(a,{withFileTypes:true})){
      const s=path.join(a,e.name),d=path.join(b,e.name);
      if(e.isDirectory())walk(s,d);else if(text.test(e.name))fs.writeFileSync(d,fs.readFileSync(s,"utf8").replace(/\r\n/g,"\n"));else fs.copyFileSync(s,d);}})(src,dst);
  ' "$REPO/apps/brightfold" "$1/apps/brightfold"
}
link_modules() { # reuse the locked Playwright 1.56.1 install instead of downloading again
  if [ ! -e "$1/node_modules" ]; then
    if command -v cmd.exe >/dev/null 2>&1; then cmd.exe //c mklink //J "$(cygpath -w "$1/node_modules")" "$(cygpath -w "$REPO/node_modules")" >/dev/null
    else ln -s "$REPO/node_modules" "$1/node_modules"; fi
  fi
}
: > "$REPORTS/results.tsv"; : > "$REPORTS/commands.log"
log "repo HEAD $(git rev-parse HEAD); public $PUBLIC_REF; skill $SKILL_REF; approved $APPROVED_REF; pr-base $PR_BASE_REF"
log "node22 $("$NODE22" --version) node18 ${NODE18:+$("$NODE18" --version)}"

# 1. Candidate: clean public main + exact App copy
C="$WORK/public"; export_tree "$PUBLIC_REF" "$C"; copy_app "$C"; link_modules "$C"
run app-test-node22        "$C/apps/brightfold" "$NODE22" --test tests/business.test.cjs
run app-example-node22     "$C/apps/brightfold" "$NODE22" examples/run.cjs
run app-generated-node22   "$C/apps/brightfold" "$NODE22" data/generate.cjs --check
run app-schemas-node22     "$C/apps/brightfold" "$NODE22" schemas/build.cjs --check
run app-coverage-node22    "$C/apps/brightfold" "$NODE22" data/count.cjs "$REPORTS/coverage.json" "$REPORTS/coverage.md"
run app-coverage-same      "$C/apps/brightfold" cmp "$REPORTS/coverage.md" evidence/coverage.md
run app-labels-node22      "$C/apps/brightfold" "$NODE22" data/labels.cjs --check
if [ -n "${REAL_DATA_PYTHON:-}" ]; then # pale-env:env-real-data from SKILL_REF: the check's report must match the committed one
  S="$WORK/skill-main"; export_tree "$SKILL_REF" "$S"; copy_app "$S"
  run app-real-data-check  "$S" "$REAL_DATA_PYTHON" -X utf8 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/brightfold --json "$REPORTS/real-data-check.json"
  # Python writes CRLF to stdout on Windows; the committed report has LF, as on Linux.
  run app-real-data-same   "$S" "$NODE22" -e 'const fs=require("fs"),t=f=>fs.readFileSync(f,"utf8").replace(/\r\n/g,"\n");process.exit(t(process.argv[1])===t(process.argv[2])?0:1)' \
    "$REPORTS/app-real-data-check.log" apps/brightfold/evidence/data/real-data-report.md
  run real-data-skill-unit "$S" "$REAL_DATA_PYTHON" -m unittest discover -s tests -p "test_env_real_data*.py"
fi
run app-verify-node22      "$C" "$NODE22" runtime/cli.cjs verify --app apps/brightfold --output "$REPORTS/app-verify-node22.json"
run contracts-check        "$C" "$NODE22" runtime/build-contracts.cjs --check
run root-npm-test          "$C" env PALE_REPORT_DIR="$REPORTS/root" "$NODE22" runtime/tests/run.cjs
run test-web               "$C" "$NODE22" --test runtime/web/host.test.cjs
run test-web-browser       "$C" "$NODE22" runtime/web/browser.test.cjs
run app-mcp-node22         "$C" "$NODE22" apps/brightfold/tests/mcp.cjs "$REPORTS/mcp-node22.json"
run app-browser-node22     "$C" env BRIGHTFOLD_HEAD="$PUBLIC_REF" "$NODE22" apps/brightfold/tests/browser.cjs "$REPORTS/browser"
if [ -n "${LAYOUT_PYTHON:-}" ]; then # the layout skill's own regression checks, from the clean export
  run layout-skill-unit     "$C" "$LAYOUT_PYTHON" -m unittest discover -s tests -p test_gui_layout_compare.py -v
  run layout-skill-browser  "$C" "$LAYOUT_PYTHON" tests/gui_layout_compare/browser_checks.py
fi
if [ -n "$NODE18" ]; then
  run app-test-node18      "$C/apps/brightfold" "$NODE18" --test tests/business.test.cjs
  run app-example-node18   "$C/apps/brightfold" "$NODE18" examples/run.cjs
  run app-verify-node18    "$C" "$NODE18" runtime/cli.cjs verify --app apps/brightfold --output "$REPORTS/app-verify-node18.json"
  run app-mcp-node18       "$C" "$NODE18" apps/brightfold/tests/mcp.cjs "$REPORTS/mcp-node18.json"
  run root-npm-test-node18 "$C" env PALE_REPORT_DIR="$REPORTS/root-node18" "$NODE18" runtime/tests/run.cjs
fi

# 2. Independent base validators (their own runtime) against the candidate package
B="$WORK/base-main"; export_tree "$PUBLIC_REF" "$B"
run base-main-verify       "$B" "$NODE22" runtime/cli.cjs verify --app "$C/apps/brightfold" --output "$REPORTS/base-main-verify.json"
P="$WORK/base-pr"; export_tree "$PR_BASE_REF" "$P"
run base-pr-verify         "$P" "$NODE22" runtime/cli.cjs verify --app "$C/apps/brightfold" --output "$REPORTS/base-pr-verify.json"

# 3. The approved proposal commit plus the App (what PR #230 would contain)
A="$WORK/approved"; export_tree "$APPROVED_REF" "$A"; copy_app "$A"
run approved-app-test      "$A/apps/brightfold" "$NODE22" --test tests/business.test.cjs
run approved-app-verify    "$A" "$NODE22" runtime/cli.cjs verify --app apps/brightfold --output "$REPORTS/approved-app-verify.json"
run approved-contracts     "$A" "$NODE22" runtime/build-contracts.cjs --check

# 4. Platform controls WITHOUT BrightFold: a CRLF export (core.autocrlf=true) and the
#    POSIX owner-only diagnostics check in the clean LF export of public main.
W="$WORK/crlf-control"; export_tree "$PUBLIC_REF" "$W" true
run crlf-control-loader    "$W" "$NODE22" --test runtime/tests/loader.test.cjs
run crlf-control-root      "$W" env PALE_REPORT_DIR="$REPORTS/crlf-control-root" "$NODE22" runtime/tests/run.cjs
run lf-control-diagnostics "$B" "$NODE22" runtime/tests/app-logging.cjs
#    Symlink creation (runtime/web/host.test.cjs, new on main a53babc) needs a privilege Windows
#    accounts lack by default; run the Host tests and the whole suite without BrightFold.
run lf-control-test-web   "$B" "$NODE22" --test runtime/web/host.test.cjs
run lf-control-root       "$B" env PALE_REPORT_DIR="$REPORTS/lf-control-root" "$NODE22" runtime/tests/run.cjs
log "done"
