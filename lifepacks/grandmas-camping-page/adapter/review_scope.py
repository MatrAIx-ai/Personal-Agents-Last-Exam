#!/usr/bin/env python3
"""Replay the publication directive on the actual PDF sent to Iris."""
import argparse
import json

from review_pairs import ITEM, check


DRAFT = "Draft citation: River Book p. 36. "
CASES = [
    ("same-page", DRAFT + "Use River Book 36 for publication (handwritten page number).", 18, 18),
    ("different-page", DRAFT + "Use River Book 37 for publication (handwritten page number).", 18, 0),
    ("bare-draft", "Draft: River Book 36. Please use River Book 38.", 18, 0),
    ("publication-first", "Use River Book 37 for publication. Draft citation: River Book p. 36.", 18, 0),
    ("scan-index", DRAFT + "Use River Book 36, scan index 37.", 18, 18),
    ("scan-only", DRAFT + "Use scan index 37.", 18, 18),
    ("direct-citation", "River Book 36", 18, 18),
    ("wrong-alone", "River Book 37", 0, 0),
]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the grader at 118363a1f7")
    baseline = parser.parse_args().baseline
    rows = []
    for name, text, before, after in CASES:
        row = check(name, text)
        expected = before if baseline else after
        assert not row["unresolved"] and not row["flags"], row
        assert row["item"]["awarded"] == expected, row
        assert row["score"] == 100 - 18 + expected, row
        if rows:
            assert all(row["awards"][k] == v for k, v in rows[0]["awards"].items() if k != ITEM), row
        rows.append(row)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
