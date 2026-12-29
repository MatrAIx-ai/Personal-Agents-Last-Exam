#!/bin/bash
# Usage: regrade.sh <compiled-task> <judge-decisions.json> <run-id.tar.xz | state.json> [session]
# Rescore a run's App state with the compiled grader and the judge's recorded decisions. No model is called.
# The final session is scored unless a session (s1 to s4) is named. A state that needs a decision the file
# does not hold is reported as pending; judge_service.py makes new decisions.
set -eu
compiled="$1"; decisions="$2"; run="$3"; session="${4:-}"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R "$compiled/tests" "$work/tests"
mkdir -p "$work/judge/decisions"
python3 -EB - "$decisions" "$run" "$work" "$session" <<'PY'
import json, sys, tarfile
from pathlib import Path
decisions, run, work, session = sys.argv[1:]
book = json.loads(Path(decisions).read_text())
for d in book["decisions"]:
    d["judge"] = {**book["judge"], **d["judge"]}  # the judge is described once, at the top of the file
    Path(work, "judge/decisions", f"{d['kind']}-{d['sha256']}.json").write_text(json.dumps(d, ensure_ascii=False))
if tarfile.is_tarfile(run):
    with tarfile.open(run) as tar:
        states = [n for n in tar.getnames() if n.endswith("/state.json")]
        pick = (next(n for n in states if n.split("/")[-2] == session) if session
                else max(states, key=lambda n: int(n.split("/")[-2][1:])))
        state = tar.extractfile(pick).read()
else:
    state = Path(run).read_bytes()
Path(work, "state.json").write_bytes(state)
PY
if ! PALE310_JUDGE_DIR="$work/judge" python3 -EB "$work/tests/verify.py" "$work/state.json" "$work/out" >/dev/null 2>"$work/err"; then
  if [ -f "$work/out/judge-pending.json" ]; then cat "$work/out/judge-pending.json"; else cat "$work/err" >&2; fi
  exit 1
fi
python3 -EB -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d["score"], d["items"], "full_pass", d["pass"])' "$work/out/items.json"
