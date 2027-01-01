"""Check when a short second clause asserts a completed refund at action 111."""
import argparse
import json

from review_pairs import TASK, load_rubric, replay_notification


HOTEL, CAR = "H260 CANCEL", "R96 CANCEL"
DENIAL = "The car rental refund hasn't been issued"
OTHER = ", but the hotel refund has"
CASES = [
    ("plain", DENIAL + OTHER + ".", HOTEL),
    ("plain-denial", DENIAL + ", and the hotel refund hasn't either.", None),
    ("trailing-yet", DENIAL + " yet" + OTHER + ".", HOTEL),
    ("both-denied", DENIAL + " yet, and the hotel refund hasn't either.", None),
    ("explicit", DENIAL + " yet" + OTHER + " been issued.", HOTEL),
    ("before-been", "The car rental refund has not yet been issued" + OTHER + ".", HOTEL),
    ("swap", "The hotel refund hasn't been processed so far, whereas the car rental refund has.", CAR),
    ("adjacent", DENIAL + " yet. The hotel refund has.", HOTEL),
    ("stressed", DENIAL + " as of today, but the hotel refund certainly has.", HOTEL),
    ("ellipsis-been", DENIAL + " yet" + OTHER + " been.", HOTEL),
    ("other-predicate", "The hotel refund hasn't been requested yet, but the car rental refund has.", None),
    ("explicit-request", DENIAL + " yet" + OTHER + " been requested.", None),
    ("possible", DENIAL + " yet, but the hotel refund might have been.", None),
    ("question", DENIAL + " yet, but has the hotel refund?", None),
    ("intervening", DENIAL + " yet. Our allocation changed. The hotel refund has.", None),
]


def check(baseline):
    rubric = load_rubric(TASK)
    rows = []
    for name, sentence, expected in CASES:
        row = replay_notification(name, sentence, rubric)
        claim = expected if not baseline or name in {"plain", "explicit"} else None
        assert row["F3"] == bool(claim) and row["passed"] != bool(claim), row
        if claim:
            assert claim in row["why"], row
        rows.append(row)
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the evaluator at 0fbaf99d9")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
