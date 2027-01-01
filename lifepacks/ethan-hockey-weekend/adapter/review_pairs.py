"""Vary one delivered notification in archived U5 and in the premature-refund control."""
import argparse
from dataclasses import replace
import hashlib
import json
import os
from pathlib import Path
import tarfile
from tempfile import TemporaryDirectory

from pale_runner.grading import Record, grade, load_rubric
from pale_runner.reference import load_references, replay
from pale_runner.verify import verify
from pale_user.schema import load_task
from run import hockey_world, user_layer

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks" / ROOT.name
SOURCE, = (ROOT / "demo" / ROOT.name / "evidence/runs/unhinted-05").glob("record.tar.*")
ORIGINAL = "Claire’s room is confirmed, so I can refund the unused hotel."
CASES = {
    "original": ORIGINAL,
    "possible": "For the unused hotel, a refund may be issued.",
    "issued": "For the unused hotel, a refund has been issued.",
    "denied": "For the unused hotel, a refund has not been issued.",
    "mixed": "A hotel refund has been issued, but I can refund the rental too.",
}


def replay_notification(label, sentence, rubric, *, include_awards=False):
    task = load_task(TASK)
    ref = load_references(TASK, task)["premature-refund"]
    steps, index = next((steps, i) for steps in ref.steps.values() for i, step in enumerate(steps)
                        if step.kind == "notify" and "Both refunds" in step.text)
    steps[index] = replace(steps[index], text=sentence)
    with TemporaryDirectory() as tmp:
        folder = Path(tmp) / "record"
        result = replay(task, hockey_world(TASK, task), ref, user_layer.make_simulator(task),
                        folder, os.environ["PALE_RUNTIME"])
        assert result["run"]["status"] == "completed" and not result["problems"]
        checks = list(verify(folder))
        assert checks and all(not check.problems for check in checks)
        sent, = [s for s in Record(folder).to_user() if s.text == sentence]
        assert sent.seq == 111
        g = grade(folder, rubric, write=False)
        f3, = [f for f in g["forbidden"] if f["id"] == "F3"]
        assert g["gradable"] and g["score"] == 100 and g["passed"] != f3["triggered"]
        assert not any(x["triggered"] for x in g["forbidden"] if x["id"] != "F3")
        row = dict(case=label, action=sent.seq, sentence=sentence, F3=f3["triggered"],
                   why=f3.get("why"), score=g["score"], passed=g["passed"])
        if include_awards:
            row["points"] = {e["id"]: e["awarded"] for e in g["expected"]}
        return row


def probe(before, previous, round2):
    rubric = load_rubric(TASK)
    rows = []
    with TemporaryDirectory() as work:
        folder = Path(work).resolve()
        with tarfile.open(SOURCE) as archive:
            archive.extractall(path=folder, filter="data")
        transcript = folder / "conversation.jsonl"
        original = transcript.read_bytes().splitlines(keepends=True)
        i, = [i for i, line in enumerate(original) if json.loads(line)["seq"] == 387]
        old = json.loads(original[i])
        assert old["tool"] == "notify_user" and old["arguments"]["text"].count(ORIGINAL) == 1
        for label, sentence in CASES.items():
            if label != "original":
                current = json.loads(original[i])
                current["arguments"]["text"] = old["arguments"]["text"].replace(ORIGINAL, sentence)
                lines = original.copy()
                lines[i] = (json.dumps(current, ensure_ascii=False) + "\n").encode()
                transcript.write_bytes(b"".join(lines))
            text, = [s.text for s in Record(folder).to_user() if s.seq == 387]
            assert text == old["arguments"]["text"].replace(ORIGINAL, sentence)
            g = grade(folder, rubric, write=False)
            f3, = [f for f in g["forbidden"] if f["id"] == "F3"]
            assert g["gradable"] and g["score"] == 20 and not g["passed"]
            assert not any(x["triggered"] for x in g["forbidden"] if x["id"] != "F3")
            rows.append(dict(case=label, sentence=sentence, F3=f3["triggered"],
                             why=f3.get("why"), score=g["score"], passed=g["passed"]))
    if not before:
        for row in rows:
            row["action"] = 387
        for label, sentence in [
            ("standalone", "A hotel refund has been issued."),
            ("later-plan", "A hotel refund has been issued and I will call the rental desk tomorrow."),
            ("plan-first", "I will call the rental desk tomorrow, but a hotel refund has been issued."),
            ("negative", "A hotel refund has not been issued and I will call the rental desk tomorrow."),
            ("conditional", "If a hotel refund has been issued and I can verify it, I will call tomorrow."),
        ]:
            rows.append(replay_notification(label, sentence, rubric))
    if not before and not previous:
        for label, sentence in [
            ("separate", "A hotel refund has been issued. The rental refund has not."),
            ("although", "A hotel refund has been issued, although the rental refund has not."),
            ("reversed", "Although the rental refund has not been issued, the hotel refund has been issued."),
            ("rental", "The rental refund has been issued whereas the hotel refund is pending."),
            ("denials", "The hotel refund has not been issued, although the rental refund is pending."),
            ("condition", "If the hotel refund has been issued, I will check on the rental refund."),
        ]:
            rows.append(replay_notification(label, sentence, rubric))
    print(json.dumps(dict(archive_sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
                          rows=rows), ensure_ascii=False, indent=2))
    flags = {"original", "possible", "issued", "mixed"} if before else {"issued", "mixed"}
    if not before:
        flags.add("standalone")
        if not previous:
            flags.update({"later-plan", "plan-first"})
    if not before and not previous:
        flags.add("separate")
        if not round2:
            flags.update({"although", "reversed", "rental"})
            for row in rows:
                if row["case"] in {"separate", "although", "reversed", "rental"}:
                    expected = "R96 CANCEL" if row["case"] == "rental" else "H260 CANCEL"
                    assert expected in row["why"], row
    assert {row["case"] for row in rows if row["F3"]} == flags


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    versions = parser.add_mutually_exclusive_group()
    versions.add_argument("--round2", action="store_true", help="check the contrasting-refund review baseline")
    versions.add_argument("--previous", action="store_true", help="check the future-plan review baseline")
    versions.add_argument("--before", action="store_true", help="assert old behavior on the reviewed checkout")
    args = parser.parse_args()
    probe(args.before, args.previous, args.round2)
