"""Check the carrier when a parenthetical explicitly rules out another person."""
import argparse
import json

from review_pairs import replay_cases


def check(before=False):
    lead = "Confirmed. Pay Val $8 for your two. "
    tail = " to you at the flower stall Saturday at 8:30 am."
    cases = [
        ("plain", "Ning will hand them" + tail, True),
        ("ning", "Ning, not Val, will hand them" + tail, not before),
        ("val", "Val, not Ning, will hand them" + tail, False),
        ("mei", "Mei, not Ning, will hand them" + tail, False),
        ("ning-instead", "Ning, rather than Mei, will hand them" + tail, not before),
        ("denied", "Ning, not Val, will not hand them" + tail, False),
    ]
    return replay_cases([(label, "jo", lead + text, None if valid else "E3")
                         for label, text, valid in cases], full_message=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check the evaluator at d938ea2eed")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
