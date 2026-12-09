#!/bin/bash
# Usage: regrade.sh <compiled-task> <transcriptions.json> <run-id.tar.xz | state.json>
# Rescore a run's final App state with the compiled grader and the recorded roster transcriptions.
set -eu
compiled="$1"; transcriptions="$2"; run="$3"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
cp -R "$compiled/tests" "$work/tests"
python3 -EB - "$transcriptions" "$run" "$work" <<'PY'
import json, sys, tarfile
from pathlib import Path
transcriptions, run, work = sys.argv[1:]
review = {r["sha256"]: {"roster": r["transcription"], "note": r["note"]}
          for r in json.loads(Path(transcriptions).read_text())["rosters"]}
Path(work, "tests/reviewed-rosters.json").write_text(json.dumps(review, ensure_ascii=False))
if tarfile.is_tarfile(run):
    with tarfile.open(run) as tar:
        states = [n for n in tar.getnames() if n.endswith("/state.json")]
        final = max(states, key=lambda n: int(n.split("/")[-2][1:]))
        state = tar.extractfile(final).read()
else:
    state = Path(run).read_bytes()
Path(work, "state.json").write_bytes(state)
PY
python3 -EB "$work/tests/verify.py" "$work/state.json" "$work/out" >/dev/null 2>&1 || true
python3 -EB -c 'import json, sys; d = json.load(open(sys.argv[1])); print(d["score"], d["items"], "full_pass", d["pass"])' "$work/out/items.json"
