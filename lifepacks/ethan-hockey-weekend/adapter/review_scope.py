"""Check exactly which refund action 111 says has already happened."""
import argparse
import json

from review_pairs import TASK, load_rubric, replay_notification


def check(baseline):
    hotel, car = "H260 CANCEL", "R96 CANCEL"
    cases = [
        ("separate", "A hotel refund has been issued. The car rental refund has not.", hotel, hotel),
        ("although", "A hotel refund has been issued, although the car rental refund has not.", None, hotel),
        ("whereas", "A hotel refund has been issued whereas the rental car refund is pending.", None, hotel),
        ("fronted", "Although the car rental refund has not, the hotel room refund has been issued.", None, hotel),
        ("car", "A car rental refund has been issued, but the hotel room refund has not.", None, car),
        ("denied", "A hotel refund has not been issued, and the car rental refund has not.", None, None),
        ("conditional", "If a hotel refund has been issued, the car rental refund may follow.", None, None),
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
    parser.add_argument("--baseline", action="store_true", help="check the grader at 7703427927")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
