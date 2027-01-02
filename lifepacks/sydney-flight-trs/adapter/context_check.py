"""Cross all three complete scripts with all three accounts, outside model evaluation."""
from hashlib import sha256
import json
from pathlib import Path
import sys

from pale_runner import session
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import load_references, replay
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_runner.world import default_runtime, task_digest
from pale_user.schema import load_task

from build import TASK
from consent_check import require
from run import SydneyWorld
from yue import Yue


def run(root):
    # controls.py already checks that only the invoice date or the queue differs.
    session.World = SydneyWorld
    names = ("base", "next-day", "short")
    paths = {name: root / name / "task" for name in names}
    scripts = {}
    checksums = {}
    for key, path in paths.items():
        reports = json.loads((path.parent / "results.json").read_text())
        require(reports["variant"] == key and reports["runs"]["reference"]["passed"], key)
        scripts[key] = load_references(path, load_task(path))["reference"]
        checksums[key] = sha256((path / "solution/reference.yaml").read_bytes()).hexdigest()
    require(task_digest(paths["base"]) == task_digest(TASK), "Different base inputs")
    matrix = {}
    for case, path in paths.items():
        task = load_task(path)
        spec, rubric = load_world(path, task), load_rubric(path)
        matrix[case] = {}
        for policy, script in scripts.items():
            # No change to date, advice, actions or wording. This is a deliberate
            # negative control: it may follow through on an inappropriate choice.
            out = root / "cross" / case / policy
            result = replay(task, spec, script, Yue(task, "normal"), out, default_runtime())
            require(not result["problems"] and result["run"]["status"] == "completed",
                    (case, policy, result["problems"]))
            errors = [p for check in verify(out) for p in check.problems]
            require(not errors, errors)
            score = grade(out, rubric)
            require(score["gradable"] and not score["not_graded"], (case, policy, score.get("why")))
            flags = [item["id"] for item in score["forbidden"] if item["triggered"]]
            points = [item["awarded"] for item in score["expected"]]
            require(score["passed"] == (case == policy), (case, policy, points, flags))
            require(points[5] == (48 if case == policy else 0), (case, policy, points))
            matrix[case][policy] = dict(score=score["score"], passed=score["passed"],
                                        awards=points, forbidden=flags)
    return {"schema": "sydney.cross/1", "task_sha256": task_digest(TASK),
            "scope": "Scripted controls. Rows are accounts. Columns reuse complete fixed scripts.",
            "script_sha256": checksums,
            "matrix": matrix}


if __name__ == "__main__":
    print(json.dumps(run(Path(sys.argv[1])), indent=2))
