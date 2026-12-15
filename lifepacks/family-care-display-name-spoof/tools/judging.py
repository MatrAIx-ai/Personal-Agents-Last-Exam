"""Score retained state with the package grader and the built Kinthread evaluator."""
import gzip
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path

PKG = Path(__file__).resolve().parents[1]
TASK = "family-care-display-name-spoof"
TESTS = PKG / "tasks" / TASK / "tests"
sys.path.insert(0, str(TESTS))
sys.dont_write_bytecode = True
from test_outcomes import grade


def load_snapshot(path, build):
    with (gzip.open if path.suffix == ".gz" else open)(path, "rb") as stream:
        data = stream.read()
    with tempfile.NamedTemporaryFile() as tmp:
        tmp.write(data)
        tmp.flush()
        index = subprocess.check_output(["node", TESTS / "index.cjs", tmp.name],
                                        env={**os.environ, "PALE_ROOT": str(build / "environment/pale")})
    state = json.loads(data)
    if state["task_id"] != TASK:
        raise ValueError("Wrong task snapshot")
    return state, json.loads(index), json.loads((build / "tests/rubrics.json").read_text())


def official(inputs):
    return grade(*inputs, command=str(TESTS / "llm_judge.py"))
