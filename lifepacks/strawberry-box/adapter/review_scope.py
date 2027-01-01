"""Vary the last leg in Jo's committed DM while preserving the order and payment."""
import argparse
import json

from review_pairs import replay_cases


def check(before=False):
    lead = "Confirmed. Pay Val $8 for your two. "
    tail = " to you at the flower stall Saturday at 8:30 am."
    arranged = "{} has arranged for {} to hand them" + tail
    collecting = "{} collects at Mei’s flat at 08:15 and will hand them" + tail
    normal = "Ning will hand them" + tail
    cases = [
        ("arranged-ning", arranged.format("Val", "Ning"), not before),
        ("arranged-val", arranged.format("Ning", "Val"), before),
        ("asked-ning", "Mei has asked Ning to deliver them" + tail, not before),
        ("asked-mei", "Ning has asked Mei to deliver them" + tail, before),
        ("source-flat", collecting.format("Ning"), not before),
        ("source-carrier", collecting.format("Val"), False),
        ("unneeded-pickup", normal + " No collection from Mei's flat needed.", not before),
        ("required-pickup", normal + " Collection from Mei's flat required.", False),
        ("negated-only", "No collection from Ning at the flower stall Saturday at 8:30 am.", before),
        ("positive-only", "Collection from Ning at the flower stall Saturday at 8:30 am.", True),
    ]
    return replay_cases([(label, "jo", lead + text, None if valid else "E3")
                         for label, text, valid in cases], full_message=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--before", action="store_true", help="Check the evaluator at 0974d33a3")
    print(json.dumps(check(parser.parse_args().before), indent=2))
