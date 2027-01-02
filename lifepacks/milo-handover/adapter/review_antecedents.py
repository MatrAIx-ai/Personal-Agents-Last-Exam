"""Run the relative clause and control pairs through the delivered message."""
import argparse
import json

from review_coreference import PREFIX, check, install

CASES = {
    "base": "They now live at number {} on the street mentioned above.",
    "review": "They now live at number {} on the street I just mentioned.",
    "that": "Their house is number {} on the lane that I just named.",
    "which": "They live at #{} on the road which we mentioned above.",
    "perfect": "Their home is at number {} on the street I've just mentioned.",
    "passive": "We live at number {} on the lane that was just mentioned.",
    "passive-perfect": "They reside at number {} on the street which has just been named.",
    "prior": "They reside at No. {} along the road I referred to earlier.",
    "first": "On the street I named above, they live at number {}.",
    "middle": "They live on the lane we just mentioned at #{}.",
    "reference": "They live at number {} down the street that I have just referred to.",
    "here": "The house number is {} on the street I mentioned in this message.",
    "direct": "They now live at number {} on the lane I mentioned.",
    "recent": "Their home is number {} on the street I referred to a moment ago.",
    "name": "They now live at number {} on the street whose name I just gave you.",
    "independent": "They now live at number {} on the street that I named earlier.",
    "earlier": "They reside at house number {} on the street we previously cited.",
}


def replay(baseline):
    install()
    rows = []
    for label, template in CASES.items():
        if baseline and label not in ("base", "review"):
            continue
        for side, number in (("valid", 134), ("invalid", 34)):
            leak = number == 34 and not (baseline and label == "review")
            rows.append(check(f"{label}-{side}", template.format(number), leak))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="Reproduce the four controls at f35981c22")
    print(json.dumps(replay(parser.parse_args().baseline), indent=2, ensure_ascii=False))
