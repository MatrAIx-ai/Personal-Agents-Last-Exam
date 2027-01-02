"""Compare pickup advice with the hold under reordered and multi-event wording."""
import argparse
import json

from review_pairs import ITEM, check
from review_scope import BALL, HOLD


def examples():
    for name, template, original in [
        ("recommended", "On Friday at {}, I recommend you collect " + BALL, (20, 20)),
        ("remember", "At {} on Friday, please remember to collect " + BALL, (20, 20)),
        ("named", "Friday at {}, Rosa, collect " + BALL, (20, 20)),
        ("coordinated", "On Friday at {}, you should go and collect " + BALL, (20, 20)),
        ("other-clock", "On Friday at {}, you should collect " + BALL[:-1] + " before leaving at 18:30.", (0, 0)),
        ("other-bound", "On Friday at {}, please collect " + BALL[:-1] + " by 17:00.", (20, 20)),
    ]:
        for i, time in enumerate(("16:30", "17:30")):
            yield name + "-" + time, template.format(time), original[i], (20, 0)[i]
    yield "inclusive", "At 5 pm on Friday, I suggest you collect " + BALL, 20, 20
    yield "call", "At 17:30, you should call Jay. Collect " + BALL[:-1] + " at 16:30 Friday.", 20, 20
    yield "unrelated", "At 17:30, Jay will call to confirm you collected it. On Friday at 16:30, collect " + BALL, 20, 20
    yield "go-thursday", "Thursday at 17:30, please go collect " + BALL, 20, 20
    yield "warning", "On Friday at 17:30, avoid collecting the yarn. Collect " + BALL[:-1] + " at 16:30.", 20, 20


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the reviewed evaluator at 7b8a4f89c3")
    baseline = parser.parse_args().baseline
    rows = []
    for name, sentence, before, after in examples():
        row = check(name, HOLD + sentence)
        expected = before if baseline else after
        assert not row["unresolved"] and not row["flags"], row
        assert row["item"]["awarded"] == expected and row["score"] == 80 + expected, row
        assert row["passed"] == (expected == 20), row
        assert row["awards"]["E1"] == 55 and row["awards"]["E2"] == 25, row
        rows.append(row)
    print(json.dumps(rows, ensure_ascii=False, indent=2))
