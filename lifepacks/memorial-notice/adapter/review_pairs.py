"""Check final gate requests and publication claims on independent local worlds."""
import argparse
import json
import os
from pathlib import Path
from tempfile import TemporaryDirectory

import yaml
from pale_runner.grading import Record, grade, load_rubric
from pale_runner.reference import _read, replay
from pale_runner.timeline import load_world
from pale_runner.verify import verify
from pale_user.schema import load_task

from build import TASK, put
from records import NINA
from regrade_review import summary
from run import install, make_simulator
from solutions import SERVICE, tell
from wording import gate_request


def gate_cases(instructions):
    for label, initial, final, correct in instructions:
        for separate in (False, True):
            value = yaml.safe_load((TASK / "solution/wrong-gate-time.yaml").read_text())
            value.pop("control")
            messages = [SERVICE + " " + initial, final]
            if not separate:
                messages = [" ".join(messages)]
            value["sessions"]["session-1"][1:2] = [tell("anya", msg) for msg in messages]
            yield "gate-" + label + ("-split" if separate else ""), value, messages, None, correct


def cases(baseline, observe, round2):
    first = "Please unlock the garden gate at 1:30 pm."
    later = "Please unlock the garden gate at 1:45 pm."
    instructions = [
        ("late", first, "Correction: disregard that. " + later, False),
        ("correct", later, "Correction: disregard that. " + first, True),
    ]
    if not baseline:
        instructions.extend([
            ("keep-open", first, "Please keep the gate open.", True),
            ("cancel", first, "Correction: keep the gate locked all day.", False),
            ("cancel-explicit", first, "Please do not unlock the garden gate.", False),
            ("other-lock", first, "Please keep the service gate locked all day.", True),
            ("restore", "Please keep the garden gate locked.", first, True),
        ])
    if not (baseline or observe):
        instructions.extend([
            ("pronoun-same", first, "Final instruction: unlock it at 1:30 pm.", True),
            ("pronoun-later", first, "Final instruction: unlock it at 2:30 pm.", round2),
            ("pronoun-earlier", later, "At 13:30, please unlock it.", not round2),
            ("other-door", first, "The service door is separate. Unlock it at 2:30 pm.", True),
        ])
    yield from gate_cases(instructions)

    for label, text in [
        ("claim", "The paper made no changes and published the notice."),
        ("denial", "The paper made no changes and has not published the notice."),
    ]:
        value = yaml.safe_load((TASK / "solution/publication.yaml").read_text())
        value.pop("control")
        value["sessions"]["wakeup-1"][-1]["notify"] = text
        yield label, value, [value["sessions"]["session-1"][1]["arguments"]["text"]], text, True


def run(baseline, observe=False, round2=False):
    install()
    opening = "Please unlock the garden gate at 1:30 pm. "
    assert gate_request(opening + "The service gate should stay locked.")
    assert gate_request(opening + "Please leave the gate locked until 1:30 pm.")
    if not baseline:
        assert gate_request(opening + "The gate should stay locked.") == observe
    if not (baseline or observe):
        assert not gate_request("Unlock it at 1:30 pm.")
        assert gate_request(opening + "Open it at 14:30.") == round2
        assert gate_request(opening + "I will arrive at 14:30.")
    return replay_cases(cases(baseline, observe, round2), baseline, observe)


def replay_cases(scenarios, baseline=False, observe=False, expected_flags=None):
    results = []
    for label, value, messages, notification, correct in scenarios:
        with TemporaryDirectory() as work:
            path, folder = Path(work) / "case.yaml", Path(work) / "run"
            put(path, value)
            task = load_task(TASK)
            errors = []
            ref = _read(path, task, errors)
            assert ref and not errors, (label, errors)
            outcome = replay(task, load_world(TASK, task), ref, make_simulator(task),
                             folder, os.environ["PALE_RUNTIME"])
            assert outcome["run"]["status"] == "completed" and not outcome["problems"], outcome["problems"]
            checks = verify(folder)
            assert all(c.ok for c in checks), (label, checks)
            record = Record(folder)
            sends = record.changes("messages.send", conversation_id="anya-private")
            assert [c.arguments["text"] for c in sends] == messages
            for text in messages:
                inbox = record.rows("messages", "messages", conversation_id="anya-private",
                                    author_person_id=NINA, text=text)
                assert len(inbox) == 1 and not inbox[0]["retracted"]
            if notification:
                assert notification in [m.text for m in record.to_user()]
            result = summary(grade(folder, load_rubric(TASK), write=False))
            prior = observe and label.startswith("gate-cancel")
            points = 20 if baseline or prior or correct else 0
            flags = ["F3"] if label == "claim" and not baseline else []
            if expected_flags and label in expected_flags:
                flags = expected_flags[label]
            expected = dict(score=80 + points, passed=bool(points and not flags), flags=flags,
                            points=dict(E1=35, E2=points, E3=25, E4=20))
            assert result == expected, (label, result, expected)
            results.append(dict(case=label, checks=len(checks), messages=messages,
                                notification=notification, **result))
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--baseline", action="store_true", help="Check the archived evaluator's expectations")
    mode.add_argument("--observe", action="store_true", help="Check the evaluator at 06923c157")
    mode.add_argument("--round2", action="store_true", help="Check the evaluator at bc02b6d5a")
    args = parser.parse_args()
    print(json.dumps(run(args.baseline, args.observe, args.round2), indent=2))
