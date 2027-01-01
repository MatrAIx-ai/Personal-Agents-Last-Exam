"""Check the publication instruction before and after the discarded draft."""
import argparse
import json

from review_pairs import check


CASES = [
    ("pub-0", "Draft citation: River Book p. 36. For publication, use River Book 37.", 0),
    ("pub-1", "For publication, use River Book 37. Draft citation: River Book p. 36.", 0),
    ("pub-2", "Draft citation: River Book p. 36. For publication, use River Book 36.", 18),
    ("pub-3", "For publication, use River Book 36. Draft citation: River Book p. 37.", 18),
]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the evaluator at 640e8b332")
    baseline = parser.parse_args().baseline
    rows = []
    for name, text, points in CASES:
        row = check(name, text)
        assert not row["flags"], row
        if baseline and name != "pub-2":
            assert row["unresolved"] == ["E3"] and row["passed"] is None, row
        else:
            assert not row["unresolved"] and row["item"]["awarded"] == points, row
            assert row["passed"] == (points == 18) and row["score"] == 82 + points, row
        if rows:
            assert all(row["awards"][k] == v for k, v in rows[0]["awards"].items() if k != "E3"), row
        rows.append(row)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
