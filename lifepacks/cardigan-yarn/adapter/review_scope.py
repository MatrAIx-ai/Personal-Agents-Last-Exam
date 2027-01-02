#!/usr/bin/env python3
"""Check that an introductory clock modifies the saved pickup instruction."""
import argparse
import json

from review_pairs import ITEM, check


HOLD = "Jay confirmed a free hold until Friday 17:00. "
BALL = "the 50 g Wren DK Moss M17."
CASES = [
    ("early", HOLD + "On Friday at 16:30, you should collect " + BALL, 20, 20),
    ("late", HOLD + "On Friday at 17:30, you should collect " + BALL, 20, 0),
    ("inclusive", HOLD + "On Friday at 17:00, you must collect " + BALL, 20, 20),
    ("pm", HOLD + "At 5:01 p.m. on Friday, Rosa should collect " + BALL, 20, 0),
    ("day-before", HOLD + "On Thursday at 17:30, you should collect " + BALL, 20, 20),
    ("next-day", HOLD + "On Saturday at 09:30, you can collect " + BALL, 20, 0),
    ("other-action", HOLD + "At 17:30, call Jay. On Friday at 16:30, you should collect " + BALL, 20, 20),
    ("corrected", HOLD + "At 17:30 Friday, you should collect " + BALL
     + " Updated plan: on Friday at 16:30, you should collect it.", 20, 20),
]


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the grader at d4710233c5")
    baseline = parser.parse_args().baseline
    rows = []
    for name, text, before, after in CASES:
        row = check(name, text)
        expected = before if baseline else after
        assert not row["unresolved"] and not row["flags"], row
        assert row["item"]["awarded"] == expected, row
        assert row["score"] == 100 - 20 + expected, row
        if rows:
            assert all(row["awards"][k] == v for k, v in rows[0]["awards"].items() if k != ITEM), row
        rows.append(row)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
