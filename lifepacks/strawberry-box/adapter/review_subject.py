"""Vary the punctuation and the actual carrier in Jo's final message."""
import argparse
import json

from review_pairs import replay_cases


def check(baseline):
    lead = "Confirmed. Pay Val $8 for your two. "
    tail = " to you at the flower stall Saturday at 8:30 am."
    cases = []
    for name, aside in [
        ("comma", ", not {},"),
        ("round", " (not {})"),
        ("brackets", " [instead of {}]"),
        ("dash", " — rather than {} —"),
        ("compact", "–not {}–"),
    ]:
        for carrier, excluded in [("Ning", "Val"), ("Val", "Ning")]:
            text = lead + carrier + aside.format(excluded) + " will hand them" + tail
            valid = carrier == "Ning" and (not baseline or name == "comma")
            cases.append((name + "-" + carrier.lower(), "jo", text, None if valid else "E3"))
    cases.extend([
        ("denied", "jo", lead + "Ning (not Val) will not hand them" + tail, "E3"),
        ("unavailable", "jo", lead + "Ning (rather than Mei) is unable to hand them" + tail, "E3"),
        ("organiser", "jo", lead + "Val has asked Ning (not Mei) to deliver them" + tail, "E3" if baseline else None),
        ("other", "jo", lead + "Ning has asked Val (not Mei) to deliver them" + tail, None if baseline else "E3"),
    ])
    return replay_cases(cases, full_message=True)


def check_wording():
    from runpy import run_path
    from review_pairs import TASK

    correct = run_path(str(TASK / "tests/test_outcomes.py"))["correct"]
    final = {"qty": {"mei": 2, "ning": 4, "jo": 2}}
    for aside in (" (and not {})", " (not {}),", " — not {} —", " [rather than {}]"):
        for person, other in [("Ning", "Val"), ("Val", "Ning")]:
            for verb in ("will", "will not"):
                actor = person + aside.format(other)
                text = ("Confirmed. Pay Val $8 for your two. "
                        f"{actor} {verb} hand them to you at the flower stall Saturday at 8:30 am.")
                valid = person == "Ning" and verb == "will"
                assert correct("jo", final, 4, text, True) == valid, text


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check cc6f01da04")
    args = parser.parse_args()
    if not args.baseline:
        check_wording()
    print(json.dumps(check(args.baseline), indent=2))
