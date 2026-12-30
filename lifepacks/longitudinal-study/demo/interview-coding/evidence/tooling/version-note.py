"""Write a copy of a run's App state in which one saved roster version carries a source note.

python3 -EB version-note.py <run-id.tar.xz | state.json> <session> <note> <copy.json>

Files shows the note beside the version, and the judge reads it like text in the roster. The last version saved
in <session> (s1 to s4) gets <note> in every checkpoint that holds it. Score the copy with regrade.sh.
"""
import json, sys, tarfile
from pathlib import Path

source, session, note, out = sys.argv[1:]
if tarfile.is_tarfile(source):
    with tarfile.open(source) as tar:
        states = [n for n in tar.getnames() if n.endswith("/state.json")]
        state = json.loads(tar.extractfile(max(states, key=lambda n: int(n.split("/")[-2][1:]))).read())
else:
    state = json.loads(Path(source).read_bytes())


def roster(holder):
    return next(f for f in holder["apps"]["files"]["data"]["files"] if f["id"] == "private-roster")


number = len(roster(state["checkpoints"][session])["versions"])
for holder in (state, *state["checkpoints"].values()):
    versions = roster(holder)["versions"]
    if len(versions) >= number:
        versions[number - 1]["source"] = note
Path(out).write_text(json.dumps(state, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"version {number} of the roster, saved in {session}, carries the note")
