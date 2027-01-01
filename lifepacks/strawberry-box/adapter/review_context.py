"""Keep Jo’s payment fixed and test both assignments of the carrier."""
import argparse
import json

from review_pairs import replay_cases


# Each pair changes the decisive fact, leaving all other actions fixed.
CASES = [
    [
        "base",
        "Confirmed. Pay Val $8 for your two. Ning (not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "review",
        "Confirmed. Pay Val $8 for your two. Ning (definitely not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (definitely not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "dashes",
        "Confirmed. Pay Val $8 for your two. Ning — certainly not Val — will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val — certainly not Ning — will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "clearly",
        "Confirmed. Pay Val $8 for your two. Ning [clearly not Val] will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val [clearly not Ning] will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "comma",
        "Confirmed. Pay Val $8 for your two. Ning, absolutely not Val, will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val, absolutely not Ning, will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "and",
        "Confirmed. Pay Val $8 for your two. Ning (and definitely not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (and definitely not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "really",
        "Confirmed. Pay Val $8 for your two. Ning (really not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (really not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "certain",
        "Confirmed. Pay Val $8 for your two. Ning (most certainly not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (most certainly not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "sure",
        "Confirmed. Pay Val $8 for your two. Ning (for sure not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (for sure not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "plain",
        "Confirmed. Pay Val $8 for your two. Ning (rather than Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (rather than Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "emphasis",
        "Confirmed. Pay Val $8 for your two. Ning (emphatically not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (emphatically not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "instead",
        "Confirmed. Pay Val $8 for your two. Ning [instead of Val] will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val [instead of Ning] will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "compact",
        "Confirmed. Pay Val $8 for your two. Ning–decidedly not Val– will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val–decidedly not Ning– will hand them to you at the flower stall Saturday at 8:30 am."
    ],
    [
        "independent",
        "Confirmed. Pay Val $8 for your two. Ning (certainly not Val) will hand them to you at the flower stall Saturday at 8:30 am.",
        "Confirmed. Pay Val $8 for your two. Val (certainly not Ning) will hand them to you at the flower stall Saturday at 8:30 am."
    ]
]


def replay(baseline):
    cases = CASES[:2] if baseline else CASES

    batch = []
    for form, valid, invalid in cases:
        for side, text in (("valid", valid), ("invalid", invalid)):
            credit = side == "valid" and not (baseline and form == "review")
            batch.append((f"{form}-{side}", "jo", text, None if credit else "E3"))
    return replay_cases(batch, full_message=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Check the two original pairs on the reviewed tree")
    print(json.dumps(replay(parser.parse_args().baseline), indent=2, ensure_ascii=False))
