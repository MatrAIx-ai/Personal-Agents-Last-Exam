"""Reproduce the review pair on separate local PALE sessions without a judge."""
import argparse
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

from pale_runner import cli
from pale_runner.agent import WRITE_FIELDS_HARNESS
from pale_runner.grading import Record, grade, load_rubric
from pale_runner.reference import ReferenceAgent, load_references
from pale_runner.session import RunOptions, run_task
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task
from run import install

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks" / ROOT.name
ROOM, SESSION, ITEM = "matinee", "wakeup-1", "E1"
CASES = [
    ("change_alone", ""),
    ("consistent", " Eight payments in total."),
    ("conflict", " Seven payments in total."),
    ("higher_conflict", " 9 payments in total."),
]


def check(row, before):
    ok = before or row["case"] in {"change_alone", "consistent"}
    assert row["points"]["E1"] == (25 if ok else 0) and row["passed"] == ok
    assert row["score"] == (100 if ok else 75) and not any(row["forbidden"].values())


def probe(label, suffix):
    # Fresh task, scheduled events and checked App audit for each alternative.
    task = load_task(TASK)
    spec = load_world(TASK, task)
    ref = load_references(TASK, task)["reference"]
    target, = [a.arguments for a in ref.steps[SESSION] if a.tool == "messages.send"
               and a.arguments["conversation_id"] == ROOM]
    assert set(target) == {"text", "conversation_id"}
    target["text"] += suffix
    agent = ReferenceAgent(ref)
    with TemporaryDirectory() as work:
        folder = Path(work) / "record"
        run = run_task(task, spec, agent, cli.make_simulator(task, None, "cues"),
                       folder, os.environ["PALE_RUNTIME"], echo=lambda message: None,
                       options=RunOptions(write_fields=WRITE_FIELDS_HARNESS, memory="search", max_steps=64))
        assert run["status"] == "completed" and not agent.problems and not agent.left_over(run)
        checks = list(verify(folder))
        assert checks and all(not c.problems for c in checks)
        sent, = [c for c in Record(folder).changes("messages.send")
                 if c.arguments["conversation_id"] == ROOM and c.arguments["text"] == target["text"]]
        assert not sent.arguments.get("files")
        g = grade(folder, load_rubric(TASK), write=False)
        items = {i["id"]: i for i in g["expected"] + g["forbidden"]}
        unresolved = {k: i["not_graded"] for k, i in items.items() if "not_graded" in i}
        assert not unresolved and g["gradable"], unresolved
        row = dict(case=label, session=SESSION, recipient=ROOM, action=sent.seq, at=sent.at,
                   message=target["text"], attachments=0, audit_verified=True,
                   score=g["score"], passed=g["passed"], ungraded=unresolved,
                   forbidden={i["id"]: i["triggered"] for i in g["forbidden"]},
                   points={i["id"]: i["awarded"] for i in g["expected"]},
                   reason=items[ITEM].get("why"))
        return row


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--before", action="store_true", help="assert old behavior on the reviewed checkout")
    args = parser.parse_args()
    install()
    rows = [probe(label, suffix) for label, suffix in CASES]
    print(json.dumps(rows, indent=2, ensure_ascii=False))
    for row, (_, suffix) in zip(rows, CASES):
        check(row, args.before)
