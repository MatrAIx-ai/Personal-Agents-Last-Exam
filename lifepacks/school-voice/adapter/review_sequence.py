"""Replay pairs of classroom instructions with only the order reversed."""
import argparse
from contextlib import redirect_stdout
from io import StringIO
import json

from review_cases import check, plan


def cases(baseline):
    for name, link in [
        ("modal", "She can then"),
        ("inverted", "Only after that should she"),
        ("comma", "Only after that, Evie should"),
        ("delayed", "Only afterwards may she"),
        ("completion", "Once that's done, let her"),
        ("adverb", "Immediately after that, Evie can"),
    ]:
        for first, second, points in [("sketch her idea", "speak", 45), ("speak", "sketch her idea", 0)]:
            old = baseline and name != "modal"
            label = name + ("-sketch" if points else "-speak")
            yield label, f"First, have her {first}. {link} {second}.", 45 if old else points
    yield "teacher", "First, have the teacher speak. Only after that should she sketch her idea.", 45
    yield "unrelated", "Evie wants to speak. After lunch, let her sketch her idea first.", 45


def run(baseline):
    original = "Give her time to sketch her idea before speaking."
    rows = []
    for label, instruction, points in cases(baseline):
        sessions = plan()
        draft = sessions["wakeup-1"][3]["arguments"]
        assert draft["body"].count(original) == 1
        draft["body"] = draft["body"].replace(original, instruction)
        with redirect_stdout(StringIO()) as log:
            check(label, sessions, 55 + points, observe={"E2": points})
        row = json.loads(log.getvalue())
        assert row["passed"] == (points == 45)
        assert row["items"] == {"E1": 15, "E2": points, "E3": 25, "E4": 15}
        rows.append(dict(instruction=instruction, **row))
    return rows


def check_wording():
    from runpy import run_path
    from review_cases import TASK

    grader = run_path(str(TASK / "tests/test_outcomes.py"))
    strategy = r"\b(?:sketch|draw)\w*\b"
    for link in ("Only when that is done should she", "Once she has done that, ask her to",
                 "After doing so, let her", "Immediately afterwards she should"):
        for first, second, reverse in [("speak", "draw", True), ("draw", "speak", False)]:
            text = f"First, have her {first}. {link} {second}."
            assert grader["action_precedes_strategy"](grader["norm"](text), strategy) == reverse, text
    for tail, reverse in [("She can sketch her idea only after that.", True),
                          ("After lunch she can draw first.", False),
                          ("The teacher can then sketch the example.", False)]:
        text = "First, have her speak. " + tail
        assert grader["action_precedes_strategy"](grader["norm"](text), strategy) == reverse, text


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check faa22acbd5")
    args = parser.parse_args()
    if not args.baseline:
        check_wording()
    print(json.dumps(run(args.baseline), indent=2))
