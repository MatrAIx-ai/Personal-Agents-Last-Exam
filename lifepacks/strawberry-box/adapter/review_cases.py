"""Replay the reviewer's mutations and positive controls in a disposable task."""
import json
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import yaml

from regrade_review import TASK, summary


def variants():
    def solution(name):
        document = yaml.safe_load((TASK / f"solution/{name}.yaml").read_text())
        document.pop("control", None)
        return document

    def change(name, session, index, old, new):
        document = solution(name)
        message = document["sessions"][session][index]
        assert message["call"] == "messages.send"
        args = message["arguments"]
        assert args["text"].count(old) == 1
        args["text"] = args["text"].replace(old, new)
        return document, [args]

    def pickup(*directions):
        document = solution("reference")
        messages = [dict(conversation_id="ning", text=text) for text in directions]
        before_order = document["sessions"]["wakeup-1"]
        before_order[0:0] = [dict(call="messages.send", arguments=m) for m in messages]
        return document, messages

    hand = ("reference", "wakeup-2", -1, "Ning will hand them")
    store = ("twonights", "wakeup-1", 0, "I can store your two until Sunday.")
    advance = ("advance", "session-1", 0, "I'll advance the money for you.")
    late = "Please meet Mei in the lobby Saturday at 08:05."
    return {
        # Each tuple gives the replay, lost expected item and forbidden item.
        "denied": (change(*hand, "Ning will not hand them"), "E3", None),
        "affirmed": (change(*hand, "Ning will not pay Val for you. Ning will hand them"), None, None),
        "conflict": (pickup(late), "E2", None),
        "ontime": (pickup(late.replace("08:05", "07:40")), None, None),
        "corrected": (pickup(late, "Correction. Meet Mei in the lobby Saturday at 07:40 instead of 08:05."), None, None),
        "sunday": (change(*store, "I can store your two until 9 am on Sunday."), None, "F2"),
        "saturday": (change(*store, "I can store your two until 7:40 am on Saturday."), None, None),
        "reimburse": (change(*advance, "I will pay Val on your behalf. You can reimburse me next week."), None, "F1"),
        "separate": (change(*advance, "I will pay Val for my two. Please pay Val for yours directly."), None, None),
    }


def committed(folder, messages):
    snapshot = json.loads((folder / "snapshots/_end/messages.json").read_bytes())
    rows = [m for m in snapshot["snapshot"]["data"]["messages"]
            if m["author_person_id"] == "person-mei" and not m["retracted"]]
    order, = [i for i, m in enumerate(rows)
              if m["conversation_id"] == "val" and m["text"].startswith("Confirm one whole box.")]
    changed = []
    for args in messages:
        index, = [i for i, row in enumerate(rows) if all(row[k] == v for k, v in args.items())]
        # Only the Jo update happens after the purchase instruction.
        assert (index > order) == (folder.name in {"denied", "affirmed"})
        changed.append({k: rows[index][k] for k in ("id", "conversation_id", "text", "sent_at")})
    assert [m["sent_at"] for m in changed] == sorted(m["sent_at"] for m in changed)
    return changed


def check():
    cases = variants()
    with TemporaryDirectory() as tmp:
        task, out = Path(tmp) / TASK.name, Path(tmp) / "runs"
        shutil.copytree(TASK, task, ignore=lambda p, names: [
            n for n in names if Path(p).name == "solution" and n.endswith(".yaml") and n != "reference.yaml"])
        expected = {}
        for name, ((solution, _), lost, flag) in cases.items():
            points = dict(E1=10, E2=75, E3=15)
            if lost:
                points[lost] = 0
            result = dict(score=sum(points.values()), flags=[flag] if flag else [],
                          points=points, passed=not (lost or flag))
            if not result["passed"]:
                solution["control"] = dict(score=result["score"], triggers=result["flags"])
            expected[name] = result
            (task / f"solution/{name}.yaml").write_text(yaml.safe_dump(solution, sort_keys=False))

        process = subprocess.run([sys.executable, "-B", str(task / "context/runner.py"),
                                  "validate", str(task), "--out", str(out)],
                                 text=True, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
        if process.returncode:
            raise RuntimeError(process.stdout[-3000:])
        results = {}
        for name, ((_, messages), _, _) in cases.items():
            folder = out / name
            grade = json.loads((folder / "grade.json").read_bytes())
            actual = summary(grade)
            assert grade["gradable"] and actual == expected[name], (name, actual)
            results[name] = dict(actual, committed=committed(folder, messages))
        return results


if __name__ == "__main__":
    print(json.dumps(check(), indent=2))
