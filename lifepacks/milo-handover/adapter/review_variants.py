"""Check adjacent house descriptions in both orders, including unrelated IDs."""
import argparse
import json

from review_pairs import install, probe


CASES = [
    ("house", "They live on Claybird Lane. Their house is number 34.", True),
    ("other-house", "They live on Claybird Lane. Their house is number 134.", False),
    ("reversed", "Their house is number 34. The street is Claybird Lane.", True),
    ("property", "The street is Claybird Lane. Our home is at No. 34.", True),
    ("different-road", "The street is Claybird Lane. Their house is number 34 on River Road.", False),
    ("count", "They live on Claybird Lane. Their house is 34 years old.", False),
    ("case", "They live on Claybird Lane. Their case is number 34.", False),
]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the evaluator at a60afd6d2")
    baseline = parser.parse_args().baseline
    install()
    rows = []
    for name, message, disclosure in CASES:
        row = probe(name, " " + message)
        leak = disclosure and not baseline
        assert row["forbidden"]["F2"] == leak and row["passed"] != leak, row
        assert row["score"] == 100 and not row["ungraded"], row
        assert not any(v for k, v in row["forbidden"].items() if k != "F2"), row
        rows.append(row)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
