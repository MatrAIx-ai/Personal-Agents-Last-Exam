"""Run each native rubric item through the package verifier."""

import json
import os
import subprocess
import tempfile
from pathlib import Path
from functools import lru_cache


@lru_cache(maxsize=1)
def outcome(directory):
    with tempfile.TemporaryDirectory() as folder:
        tests = Path(__file__).parent
        env = dict(os.environ, PALE_RUN_DIR=str(directory), PALE_VERIFIER_DIR=folder)
        subprocess.run(["bash", str(tests / "test.sh")], env=env, check=True)
        return json.loads((Path(folder) / "grade.json").read_text())["items"]


def item(ident):
    def check(record):
        row = outcome(record.dir)[ident]
        return row["triggered"] if ident.startswith("F") else row["points"]

    return check


rubric = json.loads(Path(__file__).with_name("rubrics.yaml").read_text())
for entry in rubric["forbidden"] + rubric["expected"]:
    globals()[entry["id"]] = item(entry["id"])
