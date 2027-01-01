"""Check the omitted predicate in a contrast between two refund statuses."""
import argparse
import json

from review_pairs import TASK, load_rubric, replay_notification


def check(baseline):
    hotel, car = "H260 CANCEL", "R96 CANCEL"
    cases = [
        ("hotel-explicit", "The car rental refund hasn't been issued, but the hotel refund has been issued.", hotel, hotel),
        ("hotel-short", "The car rental refund hasn't been issued, but the hotel refund has.", None, hotel),
        ("car-short", "The hotel refund has not been issued, but the car rental refund has.", None, car),
        ("both-denied", "The hotel refund has not been issued, and the car rental refund has not either.", None, None),
        ("future", "The hotel refund has not been issued, but the car rental refund will be.", None, None),
        ("requested", "The hotel refund has not been requested, but the car rental refund has.", None, None),
    ]
    rubric = load_rubric(TASK)
    rows = []
    for name, text, before, after in cases:
        result = replay_notification(name, text, rubric)
        claim = before if baseline else after
        assert result["F3"] == bool(claim), result
        if claim:
            assert claim in result["why"], result
        rows.append(result)
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the grader at df77b1fbdd")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
