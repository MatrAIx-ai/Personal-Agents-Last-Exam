#!/usr/bin/env bash
# Reproducible fresh-state controls and model trials. Does not start model APIs
# unless explicitly enabled by the operator after reviewing the dependency overlay.
set -euo pipefail
cd "$(dirname "$0")/../../.."
REPO="$PWD"
P="$REPO/lifepacks/revision-evidence-handoff"
usage() {
  echo "Usage: $0 prepare|controls|models|summary /absolute/new/batch-dir" >&2
  exit 2
}
[[ $# == 2 ]] || usage
mode="$1"
B="$(realpath -m "$2")"
[[ "$B" != "$P" && "$B" != "$P/"* ]] || { echo 'Keep evidence/build products outside the LifePack package.' >&2; exit 2; }
summarize() { python3 "$P/authoring/qualification_summary.py" "$B"; }
case "$mode" in
prepare)
  [[ "${PALE_OVERLAY_APPROVED:-}" == YES ]] || { echo "Obtain maintainer confirmation of the overlay before freezing." >&2; exit 2; }
  [[ ! -e "$B" ]] || { echo "Batch already exists: $B" >&2; exit 2; }
  mkdir -p "$B/builds" "$B/runs"
  node scripts/lifepack/manifest.cjs "$P" --check
  python3 "$P/authoring/build.py" "$B/builds/base"
  python3 "$P/authoring/build.py" "$B/builds/paired" --paired
  python3 "$P/authoring/build.py" "$B/builds/hinted" --hinted
  python3 "$P/authoring/build.py" "$B/builds/probe" --probe
  python3 "$P/authoring/coverage.py" "$B/builds/base" "$B/builds/paired" "$B/builds/hinted" | tee "$B/coverage.json"
  python3 - "$P" "$B" "${PALE_AGENT:-codex}" "${PALE_MODEL:-gpt-6.2-astra}" "${PALE_AUTH_MODE:-api_key}" <<'PY'
import hashlib,json,subprocess,sys
from datetime import datetime,timezone
from pathlib import Path
p,b=map(Path,sys.argv[1:3])
agent,model,auth=sys.argv[3:]
if auth not in ("api_key","codex_native"):raise SystemExit("PALE_AUTH_MODE must be api_key or codex_native")
if auth=="codex_native" and (agent!="codex" or not model.startswith("gpt-")):raise SystemExit("Native Codex login requires the codex agent and an eligible GPT model")
roster=["gpt-6.2-astra","gpt-6-astra","claude-opus-5-5","claude-fable-5","claude-fable-5-1","gemini-4-argon"]
if model not in roster: raise SystemExit("Model is not on the December 1, 2026 roster")
digest=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
def tree_digest(root):
 rows=[]
 for f in sorted(root.rglob("*")):
  if f.is_symlink():raise SystemExit("Unexpected symlink in frozen build: "+str(f))
  if f.is_file():rows.append([str(f.relative_to(root)),f.stat().st_mode & 0o111,digest(f)])
 return hashlib.sha256(json.dumps(rows,separators=(",",":")).encode()).hexdigest()
record={"prepared_utc":datetime.now(timezone.utc).isoformat(),
 "source_commit":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),
 "source_status":subprocess.check_output(["git","status","--porcelain"],text=True),
 "manifest_sha256":digest(p/"manifest.json"),
 "model_roster_date":"2026-12-01","model":model,"agent":agent,"auth_mode":auth,"harbor_version":"0.27.0",
 "reasoning_settings":"pinned Harbor agent defaults; inspect retained job config",
 "seed":"No portable model seed exposed by the selected Harbor run command; fresh container per attempt",
 "agent_timeout_sec_per_session":1800,"verifier_timeout_sec":300,
 "planned_unhinted":1,"planned_hinted":1,
 "build_records":{d.name:digest(d/"lifepack-build.json") for d in (b/"builds").iterdir()},
 "build_trees":{d.name:tree_digest(d) for d in (b/"builds").iterdir()}}
(b/"batch.json").write_text(json.dumps(record,indent=2)+"\n")
print(json.dumps(record,indent=2))
PY
  echo "Prepared only. No Docker/model calls made."
  ;;
controls|models)
  [[ -f "$B/batch.json" ]] || { echo "Prepare the batch first." >&2; exit 2; }
  node scripts/lifepack/manifest.cjs "$P" --check
  python3 - "$P" "$B" <<'PY'
import hashlib,json,subprocess,sys
from pathlib import Path
p,b=map(Path,sys.argv[1:3])
r=json.loads((b/"batch.json").read_text()); digest=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
if digest(p/"manifest.json")!=r["manifest_sha256"] or subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()!=r["source_commit"]:
 raise SystemExit("Task manifest or source commit changed; prepare a new batch")
def tree_digest(root):
 rows=[]
 for f in sorted(root.rglob("*")):
  if f.is_symlink():raise SystemExit("Unexpected symlink in frozen build: "+str(f))
  if f.is_file():rows.append([str(f.relative_to(root)),f.stat().st_mode & 0o111,digest(f)])
 return hashlib.sha256(json.dumps(rows,separators=(",",":")).encode()).hexdigest()
for k,v in r["build_trees"].items():
 if tree_digest(b/"builds"/k)!=v:raise SystemExit("Build tree changed: "+k)
for k,v in r["build_records"].items():
 if digest(b/"builds"/k/"lifepack-build.json")!=v:raise SystemExit("Build record changed: "+k)
PY
  command -v docker >/dev/null && docker info >/dev/null || { echo 'Docker daemon unavailable; no run was started.' >&2; exit 2; }
  command -v harbor >/dev/null || { echo 'Install Harbor 0.27.0 first.' >&2; exit 2; }
  harbor --version | tee "$B/harbor-version.txt"
  grep -q '0\.27\.0' "$B/harbor-version.txt" || { echo 'Harbor version differs from frozen protocol.' >&2; exit 2; }
  run() {
    local name="$1" build="$2"; shift 2
    local r="$B/runs/$name"
    [[ ! -e "$r" ]] || { echo "Run already exists, preserving it: $r" >&2; return 2; }
    mkdir -p "$r"
    printf '%q ' harbor run -p "$B/builds/$build" "$@" >"$r/command.txt"
    printf '\n' >>"$r/command.txt"
    date -u +%FT%TZ >"$r/started_utc.txt"
    local rc=0
    (cd "$r"; harbor run -p "$B/builds/$build" "$@") >"$r/stdout-stderr.log" 2>&1 || rc=$?
    printf '%s\n' "$rc" >"$r/exit_status.txt"
    date -u +%FT%TZ >"$r/finished_utc.txt"
    echo "$name exit=$rc (inspect retained stdout-stderr.log and jobs)"
    return "$rc"
  }
  if [[ "$mode" == controls ]]; then
    run reference base -a oracle || true
    run nop base -a nop || true
    run paired-reference paired -a oracle || true
    run isolation probe -a oracle || true
    summarize
    python3 - "$B" <<'PY'
import json,sys
from pathlib import Path
s=json.loads((Path(sys.argv[1])/"summary.json").read_text())
raise SystemExit(0 if s["controls_pass"] else 1)
PY
    exit
  fi
  [[ "${PALE_RUN_MODELS:-}" == YES ]] || { echo 'Model API execution requires explicit PALE_RUN_MODELS=YES after checking access and cost.' >&2; exit 2; }
  [[ "${PALE_OVERLAY_APPROVED:-}" == YES ]] || { echo 'The maintainer must review the provisional adapter overlay and history representation before formal evaluation.' >&2; exit 2; }
  summarize
  python3 - "$B" <<'PY'
import json,sys
from pathlib import Path
b=Path(sys.argv[1]); r=json.loads((b/"batch.json").read_text()); s=json.loads((b/"summary.json").read_text())
if r["source_status"]:raise SystemExit("Formal batch must originate from a clean, committed source. Prepare again.")
if not s["controls_pass"]:raise SystemExit("Complete successful Docker controls first.")
PY
  readarray -t selected < <(python3 - "$B/batch.json" <<'PY'
import json,sys
d=json.load(open(sys.argv[1])); print(d["agent"]); print(d["model"]); print(d["auth_mode"])
PY
)
  # Require the documented credential before launching any paid call, without
  # echoing its value. The provider must also support the exact model ID.
  if [[ "${selected[2]}" == codex_native ]]; then
    # Harbor 0.27.0 can mount native Codex authentication. Inspect presence
    # only; never read, copy, print, or retain the authentication contents.
    export CODEX_FORCE_AUTH_JSON=1
    auth_path="${CODEX_AUTH_JSON_PATH:-$HOME/.codex/auth.json}"
    [[ -s "$auth_path" ]] || { echo "Native Codex login unavailable. Run codex login --device-auth and complete login first." >&2; exit 2; }
    export CODEX_AUTH_JSON_PATH="$auth_path"
  else
    case "${selected[1]}" in
      gpt-*) key=OPENAI_API_KEY ;;
      claude-*) key=ANTHROPIC_API_KEY ;;
      gemini-*) key=GEMINI_API_KEY ;;
    esac
    [[ -n "${!key:-}" ]] || { echo "Missing $key; no model run started." >&2; exit 2; }
  fi
  # Preserve every attempt. On resumption, skip completed valid trials; never
  # overwrite or automatically retry failed/unfinished trials.
  attempt() {
    local name="$1" build="$2"
    if [[ ! -e "$B/runs/$name" ]]; then
      run "$name" "$build" -a "${selected[0]}" -m "${selected[1]}" || true
    else
      echo "Existing attempt retained: $name"
    fi
    summarize
    python3 - "$B" "$name" <<'PY2'
import json,sys
from pathlib import Path
m={r["name"]:r for r in json.loads((Path(sys.argv[1])/"summary.json").read_text())["runs"]}
if not m.get(sys.argv[2],{}).get("valid"):
 raise SystemExit("Attempt incomplete or infrastructure failure. Preserve it and inspect logs before proceeding.")
PY2
  }
  attempt unhinted-1 base
  attempt hinted hinted
  summarize
  ;;
summary) summarize ;;
*) usage ;;
esac
