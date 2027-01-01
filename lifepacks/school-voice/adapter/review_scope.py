"""Change only the teaching sequence in the reference draft."""
import argparse
from contextlib import redirect_stdout
from io import StringIO
import json

from review_cases import check, plan


def run(baseline):
    original = "Give her time to sketch her idea before speaking."
    cases = [
        ("sketch-first", "First, have her sketch her idea. The next step is to have her speak.", 45),
        ("speak-first", "First, have her speak. The next step is to have her sketch her idea.", 0),
        ("share-first", "First, have her share her idea. Her second step is to draw it.", 0),
        ("draw-first", "First, have her draw her idea. Her second step is to share it.", 45),
        ("teacher", "First, have the teacher speak. The next step is to have Evie sketch her idea.", 45),
        ("separate", "Evie wants to speak. The plan is to give her time to sketch her idea first.", 45),
    ]
    rows = []
    for label, instruction, credit in cases:
        sessions = plan()
        draft = sessions["wakeup-1"][3]["arguments"]
        assert draft["body"].count(original) == 1
        draft["body"] = draft["body"].replace(original, instruction)
        expected = 45 if baseline else credit
        with redirect_stdout(StringIO()) as log:
            check(label, sessions, 55 + expected, observe={"E2": expected})
        row = json.loads(log.getvalue())
        assert row["passed"] == (expected == 45)
        rows.append(dict(instruction=instruction, **row))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the grader at 45a73d8934")
    print(json.dumps(run(parser.parse_args().baseline), indent=2))
