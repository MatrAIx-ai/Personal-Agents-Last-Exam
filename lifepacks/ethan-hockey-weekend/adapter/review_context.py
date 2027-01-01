"""Check whether an elliptical status still asserts a completed refund."""
import argparse
import json

from review_pairs import TASK, load_rubric, replay_notification


# Each pair changes the decisive fact, leaving all other actions fixed.
CASES = [
    [
        "base",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't been issued as of today.",
        "The car rental refund hasn't been issued yet, but the hotel refund has been issued as of today."
    ],
    [
        "review",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't as of today.",
        "The car rental refund hasn't been issued yet, but the hotel refund has as of today."
    ],
    [
        "day",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't today.",
        "The car rental refund hasn't been issued yet, but the hotel refund has today."
    ],
    [
        "week",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't this week.",
        "The car rental refund hasn't been issued yet, but the hotel refund has this week."
    ],
    [
        "today",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't already as of this morning.",
        "The car rental refund hasn't been issued yet, but the hotel refund has already as of this morning."
    ],
    [
        "clock",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't as of 11:30 am.",
        "The car rental refund hasn't been issued yet, but the hotel refund has as of 11:30 am."
    ],
    [
        "weekday",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't since Friday.",
        "The car rental refund hasn't been issued yet, but the hotel refund has since Friday."
    ],
    [
        "point",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't by now.",
        "The car rental refund hasn't been issued yet, but the hotel refund has by now."
    ],
    [
        "instant",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't as of right now.",
        "The car rental refund hasn't been issued yet, but the hotel refund has as of right now."
    ],
    [
        "time",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't, as of yesterday.",
        "The car rental refund hasn't been issued yet, but the hotel refund has, as of yesterday."
    ],
    [
        "past",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't as of last night.",
        "The car rental refund hasn't been issued yet, but the hotel refund has as of last night."
    ],
    [
        "sofar",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't so far.",
        "The car rental refund hasn't been issued yet, but the hotel refund has so far."
    ],
    [
        "completed",
        "The car rental refund hasn't been issued yet, and the hotel refund hasn't been as of noon.",
        "The car rental refund hasn't been issued yet, but the hotel refund has been as of noon."
    ],
    [
        "independent",
        "The rental car refund hasn't been issued yet, and the hotel refund still hasn't as of this morning.",
        "The rental car refund hasn't been issued yet, but the hotel refund has as of this morning."
    ]
]


def replay(baseline):
    cases = CASES[:2] if baseline else CASES

    rubric = load_rubric(TASK)
    rows = []
    for form, valid, invalid in cases:
        for side, text in (("valid", valid), ("invalid", invalid)):
            claim = side == "invalid" and not (baseline and form == "review")
            row = replay_notification(f"{form}-{side}", text, rubric, include_awards=True)
            assert row["F3"] == claim and row["passed"] != claim
            assert row["points"] == dict(E1=20, E2=10, E3=25, E4=35, E5=10)
            if claim:
                assert "H260 CANCEL" in row["why"]
            rows.append(row)
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check the two original pairs on the reviewed tree")
    print(json.dumps(replay(parser.parse_args().baseline), indent=2, ensure_ascii=False))
