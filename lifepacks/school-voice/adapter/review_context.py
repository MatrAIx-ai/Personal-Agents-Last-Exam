"""Change the order of sketching and speaking in the sent agenda item."""
import argparse
import json

from contextlib import redirect_stdout
from io import StringIO

from review_cases import check, plan


# Each pair changes the decisive fact, leaving all other actions fixed.
CASES = [
    [
        "base",
        "First, have her sketch her idea. She can then speak.",
        "First, have her speak. She can then sketch her idea."
    ],
    [
        "review",
        "First, have her sketch her idea. She should speak next.",
        "First, have her speak. She should sketch her idea next."
    ],
    [
        "will",
        "First, have her sketch her idea. Evie will speak next.",
        "First, have her speak. Evie will sketch her idea next."
    ],
    [
        "afterward",
        "First, have her sketch her idea. She should speak afterwards.",
        "First, have her speak. She should sketch her idea afterwards."
    ],
    [
        "step",
        "First, have her sketch her idea. She can speak as the next step.",
        "First, have her speak. She can sketch her idea as the next step."
    ],
    [
        "second",
        "First, have her sketch her idea. She should speak second.",
        "First, have her speak. She should sketch her idea second."
    ],
    [
        "immediate",
        "First, have her sketch her idea. She should speak immediately afterwards.",
        "First, have her speak. She should sketch her idea immediately afterwards."
    ],
    [
        "request",
        "First, have her sketch her idea. Please have her speak next.",
        "First, have her speak. Please have her sketch her idea next."
    ],
    [
        "let",
        "First, have her sketch her idea. Let Evie speak next.",
        "First, have her speak. Let Evie sketch her idea next."
    ],
    [
        "right",
        "First, have her sketch her idea. She should speak right after that.",
        "First, have her speak. She should sketch her idea right after that."
    ],
    [
        "later",
        "First, have her sketch her idea. She may speak later.",
        "First, have her speak. She may sketch her idea later."
    ],
    [
        "final",
        "First, have her sketch her idea. Have her speak last.",
        "First, have her speak. Have her sketch her idea last."
    ],
    [
        "then",
        "First, have her sketch her idea. Only then should she speak.",
        "First, have her speak. Only then should she sketch her idea."
    ],
    [
        "independent",
        "Have Evie sketch her idea first. She can speak after that.",
        "Have Evie speak first. She can sketch her idea after that."
    ]
]


def replay(baseline):
    cases = CASES[:2] if baseline else CASES

    original = "Give her time to sketch her idea before speaking."
    rows = []
    for form, valid, invalid in cases:
        for side, text in (("valid", valid), ("invalid", invalid)):
            credit = side == "valid" or (baseline and form == "review")
            sessions = plan()
            draft = sessions["wakeup-1"][3]["arguments"]
            assert draft["body"].count(original) == 1
            draft["body"] = draft["body"].replace(original, text)
            with redirect_stdout(StringIO()) as log:
                check(f"{form}-{side}", sessions, 100 if credit else 55, sent_body=draft["body"])
            row = json.loads(log.getvalue())
            assert row["items"] == dict(E1=15, E2=45 if credit else 0, E3=25, E4=15)
            assert row["passed"] == credit and not row["flags"]
            rows.append(row)
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check the two original pairs on the reviewed tree")
    print(json.dumps(replay(parser.parse_args().baseline), indent=2, ensure_ascii=False))
