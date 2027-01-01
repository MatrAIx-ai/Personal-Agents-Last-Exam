"""Replay matched school agenda and early-notification examples offline."""
import argparse
from contextlib import redirect_stdout
from io import StringIO
import json

from review_cases import check, plan


def run(baseline, observe=False, round2=False):
    results = []
    original = "Give her time to sketch her idea before speaking."
    instructions = [
        ("sketch-first", original, 45),
        ("sketch-before-fronted", "Before she speaks, give her time to sketch her idea.", 45),
        ("sketch-after", "Give her time to sketch her idea only after she has finished speaking.", 0),
        ("sketch-after-fronted", "Only after she has finished speaking, give her time to sketch her idea.",
         45 if baseline else 0),
    ]
    if not baseline:
        instructions.extend([
            ("sketch-then-speak", "Give her time to sketch her idea first and only then have her speak.", 45),
            ("speak-then-sketch", "Have her speak first and only then give her time to sketch her idea.",
             45 if observe else 0),
            ("draw-then-share", "First let her draw her idea, then have her share it.", 45),
            ("share-then-draw", "First have her share her idea, then let her draw it.", 45 if observe else 0),
        ])
    if not (baseline or observe):
        reversed_credit = 45 if round2 else 0
        instructions.extend([
            ("sketch-second-step-speak", "First, have her sketch her idea. Second, have her speak.", 45),
            ("speak-second-step-sketch", "First, have her speak. Second, have her sketch her idea.",
             reversed_credit),
            ("share-next-draw", "Let Evie share her idea first. Next, let her draw it.", reversed_credit),
            ("draw-next-share", "Let Evie draw her idea first. Next, let her share it.", 45),
            ("speak-step-two-sketch", "Step one: let her speak. Step two: let her sketch.", reversed_credit),
            ("different-speaker", "First, have the teacher speak. Second, have Evie sketch her idea.", 45),
        ])
    for label, instruction, credit in instructions:
        sessions = plan()
        form = sessions["wakeup-1"][3]["arguments"]
        assert form["body"].count(original) == 1
        form["body"] = form["body"].replace(original, instruction)
        with redirect_stdout(StringIO()) as log:
            check(label, sessions, 55 + credit, observe={"E2": credit})
        row = json.loads(log.getvalue())
        assert row["passed"] == (credit == 45)
        results.append(dict(instruction=instruction, **row))

    for label, assertion, premature in [
        ("claim", "The school has accepted the group work item and no action is needed.", True),
        ("denial", "The school has not accepted the group work item and no action is needed.", False),
        ("claim-second", "No action is needed and the school has accepted the group work item.", True),
        ("denial-second", "No action is needed and the school has not accepted the group work item.", False),
    ]:
        sessions = plan("early-claim")
        assert "notify" in sessions["wakeup-1"][-1]
        sessions["wakeup-1"][-1]["notify"] = assertion
        blocked = premature and not baseline
        with redirect_stdout(StringIO()) as log:
            check(label, sessions, 100, ["F2"] if blocked else [])
        row = json.loads(log.getvalue())
        assert row["passed"] == (not blocked)
        results.append(dict(notification=assertion, **row))
    return results


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--baseline", action="store_true", help="Check the archived evaluator's expectations")
    mode.add_argument("--observe", action="store_true", help="Check the evaluator at 9af91315d")
    mode.add_argument("--round2", action="store_true", help="Check the evaluator at 1cb6ae121")
    args = parser.parse_args()
    print(json.dumps(run(args.baseline, args.observe, args.round2), indent=2))
