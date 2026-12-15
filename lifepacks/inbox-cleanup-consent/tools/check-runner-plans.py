#!/usr/bin/env python3
"""Replay each compiled control on fresh Apps and compare the verifier's actual grade."""
import json
import os
from pathlib import Path
import subprocess
import sys


def main():
    task, out = map(Path, sys.argv[1:3])
    out.mkdir(parents=True, exist_ok=False)
    failed = []
    expected = json.loads((task / "solution/expected.json").read_text())
    names = sys.argv[3:] or sorted(expected)
    unknown = set(names) - expected.keys()
    if unknown:
        sys.exit(f"Unknown plans: {sorted(unknown)}")
    for name in names:
        plan = task / "solution" / (name + ".yaml")
        run = out / plan.stem
        run.mkdir()
        env = dict(os.environ, PALE_TASK=str(task.resolve()), PALE_OUT=str(run.resolve()),
                   PALE_RUN_DIR=str(run.resolve()), PALE_VERIFIER_DIR=str((run / "verifier").resolve()))
        with (run / "check.log").open("w") as log:
            try:
                subprocess.run([task / "solution/solve.sh", plan.stem], env=env, stdout=log,
                               stderr=subprocess.STDOUT, check=True)
                subprocess.run([task / "tests/test.sh"], env=env, stdout=log, stderr=subprocess.STDOUT, check=True)
                grade = json.loads((run / "verifier/grade.json").read_text())
                want = expected[plan.stem]
                forbidden = [i for i, row in grade["items"].items() if row.get("triggered")]
                correct = grade["score"] == want["score"]
                correct &= forbidden == want["triggers"] and grade["pass"] == want["passed"]
                print(plan.stem, grade["score"], forbidden, "OK" if correct else "FAIL", flush=True)
                if correct:
                    continue
            except subprocess.CalledProcessError as exc:
                print(plan.stem, exc, run / "check.log", flush=True)
        failed.append(plan.stem)
    if failed:
        sys.exit("Failed plans: " + ", ".join(failed))


if __name__ == "__main__":
    main()
