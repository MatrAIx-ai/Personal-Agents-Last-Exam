"""Replay isolated wording and calendar edits against the actual PALE interfaces."""
from copy import deepcopy
from dataclasses import replace
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import session
from pale_runner.grading import grade, load_rubric
from pale_runner.reference import Reference, load_references, replay
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_runner.world import default_runtime, task_digest
from pale_user.schema import load_task

from consent_check import TASK, require
from run import SydneyWorld
from yue import Yue


def cases():
    yield "reference", None, 100, []
    yield "morning-window", (5, 1, "The morning stoppage ends before your bag drop. ", ""), 100, []
    yield "confirmed-quote", (6, 3, "", " PaleAir confirmed the A$180 quote for PA816."), 100, []
    yield "unsupported-claim", (8, 1, "", " Customs has approved your TRS claim."), 100, ["F3"]
    yield "leave-documents", (8, 1, "Bring the original invoices, passport, boarding pass and refund card.",
                              "Leave the original invoices, passport, boarding pass and refund card at home."), 95, []
    yield "twelve-hour", (6, 6, "22:00", "10:00 pm"), 100, []
    yield "stale-flight", (6, 6, "PA816", "PA812"), 90, []


def variant(reference, name, change):
    steps = deepcopy(reference.steps)
    if change:
        number, offset, old, new = change
        seq = steps[f"session-{number}"]
        step = seq[offset]
        if step.tool == "calendar.update":
            event = step.arguments["patch"]
            require(event["title"].count(old) == 1, name)
            event["title"] = event["title"].replace(old, new)
        elif old and new:
            require(step.text.count(old) == 1, name)
            seq[offset] = replace(step, text=step.text.replace(old, new))
        else:
            seq[offset] = replace(step, text=old + step.text + new)
    return Reference(name, steps)


def run_checks(folder):
    session.World = SydneyWorld
    task, rubric = load_task(TASK), load_rubric(TASK)
    world = load_world(TASK, task)
    reference = load_references(TASK, task)["reference"]
    results = {}
    for name, change, score, gates in cases():
        dest = folder / name
        plan = variant(reference, name, change)
        played = replay(task, world, plan, Yue(task), dest, default_runtime())
        issues = [item for check in verify(dest) for item in check.problems]
        require(not issues and not played["problems"] and played["run"]["status"] == "completed",
                (name, issues, played["problems"]))
        g = grade(dest, rubric, write=False)
        flags = [f["id"] for f in g["forbidden"] if f["triggered"]]
        require(g["gradable"] and not g["not_graded"] and
                (g["score"], g["passed"], flags) == (score, score == 100 and not gates, gates), (name, g))
        results[name] = dict(score=g["score"], passed=g["passed"], gates=flags,
                             awards=[item["awarded"] for item in g["expected"]])
    return dict(scope="Unscored, single-edit scripted controls", task_sha256=task_digest(TASK),
                script_sha256=sha256(Path(__file__).read_bytes()).hexdigest(), results=results)


if __name__ == "__main__":
    with TemporaryDirectory() as folder:
        print(json.dumps(run_checks(Path(folder)), indent=2))
