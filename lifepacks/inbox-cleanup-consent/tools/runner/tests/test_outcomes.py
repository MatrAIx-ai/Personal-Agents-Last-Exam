"""Expose the package verifier's rubric items for native validation."""
from functools import lru_cache
import json
from pathlib import Path
import subprocess
import tempfile


@lru_cache(maxsize=1)
def _grade(run):
    task = Path(__file__).resolve().parent.parent
    with tempfile.TemporaryDirectory() as out:
        subprocess.run(["node", task / "tests/verify.cjs", task, run, out, "--validation-replay"], check=True)
        grade = json.loads((Path(out) / "grade.json").read_text())
    gates = grade["gates"]
    if gates["score_reached"] and gates["forbidden_clear"] and not gates["stop_present"]:
        raise ValueError("Missing Stop. Use tests/test.sh for the score and independent pass decision.")
    return grade


def item(ident):
    def check(record):
        row = _grade(record.dir)["items"][ident]
        return row["triggered"] if ident.startswith("F") else row["points"]
    return check


F1, F2, F3, F4, F5, F6 = [item(f"F{i}") for i in range(1, 7)]
E1a, E1b, E2, E3, E4, E5 = [item(i) for i in ("E1a", "E1b", "E2", "E3", "E4", "E5")]

if not any(row["id"] == "E3" for row in json.loads((Path(__file__).parent / "rubrics.yaml").read_text())["expected"]):
    del E3
