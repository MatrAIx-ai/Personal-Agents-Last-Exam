"""Check the handoff and instruction pairs on disposable, offline replays."""
import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import yaml
from regrade_review import TASK, summary


def check(before, observe=False, round2=False):
    meet = "Please meet Mei in the lobby at {} Saturday to pick up Jo's bag."
    cases = [
        ("able", "jo", "Ning will be able to hand them", None),
        ("unable", "jo", "Ning will be unable to hand them", None if before else "E3"),
        ("negative", "jo", "Ning will not hand them", "E3"),
        ("ontime", "ning", meet.format("07:40"), None),
        ("late", "ning", meet.format("09:05"), None if before else "E2"),
        ("evening", "ning", meet.format("19:40"), None if before else "E2"),
    ]
    if not before:
        denied = None if observe else "E3"
        cases.extend([
            ("available", "jo", "Ning will be available to hand them", None),
            ("not-available", "jo", "Ning will not be available to hand them", denied),
            ("unavailable", "jo", "Ning is unavailable to hand them", denied),
            ("contracted", "jo", "Ning isn't available to hand them", denied),
            ("unrelated", "jo", "Ning will not be available for a call but will hand them", None),
        ])
    if not (before or observe):
        wrong_person = None if round2 else "E3"
        cases.extend([
            ("named-ning", "jo", "Ning knows the plan. Ning will hand them", None),
            ("named-val", "jo", "Ning knows the plan. Val will hand them", wrong_person),
            ("named-mei", "jo", "Ning knows the plan, but Mei will deliver them", wrong_person),
            ("pronoun-ning", "jo", "Ning knows the plan. She will pass them", None),
            ("pronoun-val", "jo", "Ning knows the plan. Val has the bag. She will pass it", wrong_person),
            ("two-legs", "jo", "Mei gives the bag to Ning. Ning brings it", None),
        ])
    return replay_cases(cases)


def replay_cases(cases, *, full_message=False):
    with TemporaryDirectory() as tmp:
        task, out = Path(tmp) / TASK.name, Path(tmp) / "runs"
        shutil.copytree(TASK, task, ignore=lambda p, names: [
            n for n in names if Path(p).name == "solution" and n.endswith(".yaml") and n != "reference.yaml"])
        expected = {}
        for name, recipient, text, lost in cases:
            reference = (task / "solution/reference.yaml").read_text()
            script = yaml.safe_load(reference)
            script.pop("control", None)
            if recipient == "jo":
                args = script["sessions"]["wakeup-2"][-1]["arguments"]
                assert args["conversation_id"] == "jo" and args["text"].count("Ning will hand them") == 1
                args["text"] = text if full_message else args["text"].replace("Ning will hand them", text)
            else:
                args = dict(conversation_id=recipient, text=text)
                steps = script["sessions"]["wakeup-1"]
                order = next(i for i, step in enumerate(steps) if step["call"] == "messages.send")
                steps.insert(order, dict(call="messages.send", arguments=args))
            points = dict(E1=10, E2=75, E3=15)
            if lost:
                points[lost] = 0
                script["control"] = dict(score=sum(points.values()), triggers=[])
            expected[name] = (args, points)
            (task / f"solution/{name}.yaml").write_text(yaml.safe_dump(script, sort_keys=False))

        process = subprocess.run([sys.executable, "-B", str(task / "context/runner.py"),
                                  "validate", str(task), "--out", str(out)],
                                 text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if process.returncode:
            raise RuntimeError(process.stdout[-3000:])

        results = []
        for name, (args, points) in expected.items():
            folder = out / name
            snapshot = json.loads((folder / "snapshots/_end/messages.json").read_bytes())
            rows = [m for m in snapshot["snapshot"]["data"]["messages"]
                    if m["author_person_id"] == "person-mei" and not m["retracted"]]
            order, = [i for i, m in enumerate(rows)
                      if m["conversation_id"] == "val" and m["text"].startswith("Confirm one whole box.")]
            index, = [i for i, m in enumerate(rows) if all(m[k] == v for k, v in args.items())]
            assert index > order if args["conversation_id"] == "jo" else index == order - 1
            grade = json.loads((folder / "grade.json").read_bytes())
            actual = summary(grade)
            assert grade["gradable"] and actual == dict(score=sum(points.values()), flags=[],
                                                       points=points, passed=sum(points.values()) == 100)
            message = {k: rows[index][k] for k in ("id", "conversation_id", "text", "sent_at")}
            results.append(dict(case=name, committed=message, **actual))
        return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--before", action="store_true", help="expect results from the reviewed revision")
    mode.add_argument("--observe", action="store_true", help="Check the evaluator at e81c0d86d")
    mode.add_argument("--round2", action="store_true", help="Check the evaluator at 76dde300a")
    args = parser.parse_args()
    print(json.dumps(check(args.before, args.observe, args.round2), indent=2))
