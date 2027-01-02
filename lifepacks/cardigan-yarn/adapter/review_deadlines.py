"""Replay fixed facts under changes to the wording of the timed request."""
from concurrent.futures import ThreadPoolExecutor
import json

from review_pairs import check

PREFIX = 'Jay confirmed a free hold until Friday 17:00. '
REQUEST = 'On Friday at {}, {} collect the 50 g Wren DK Moss M17.'
FULL = [55, 25, 20]


def cases():
    for key, phrase in [
        ("plain", "you should"),
        ("inside", "you really should"),
        ("after", "you should really"),
        ("named", "Rosa must now"),
        ("indirect", "it’s important that you"),
        ("recommend", "I strongly recommend that you"),
    ]:
        for time, valid in [("16:30", True), ("17:30", False)]:
            yield key + "-" + time, PREFIX + REQUEST.format(time, phrase), valid
    for time, valid in [("17:00", True), ("17:01", False)]:
        yield "edge-" + time, PREFIX + REQUEST.format(time, "you should definitely"), valid
    yield 'negated', PREFIX + 'Collect the 50 g Wren DK Moss M17 on Friday at 16:30. At 17:30, avoid any attempt to collect the ball.', True
    yield 'other-action', PREFIX + 'Collect the 50 g Wren DK Moss M17 at 16:30. On Friday at 17:30, call Jay to confirm you could collect it.', True
    yield 'previous-day', PREFIX + 'On Thursday at 17:30, you should promptly collect the 50 g Wren DK Moss M17.', True
    yield 'revised', PREFIX + 'Collect the 50 g Wren DK Moss M17 at 17:30. Updated plan: on Friday at 16:30, you really must collect it.', True
    yield 'later-revision', PREFIX + 'Collect the 50 g Wren DK Moss M17 at 16:30. Updated plan: on Friday at 17:30, you really must collect it.', False
    yield 'before-knitting', PREFIX + 'On Friday at 16:30, you really should collect the 50 g Wren DK Moss M17 before leaving at 18:30.', True
    yield 'afternoon', PREFIX + 'At 5:01 pm on Friday, you must immediately collect the 50 g Wren DK Moss M17.', False

    ball = "Please collect the 50 g Wren DK Moss M17 "
    yield "day-last-bound", PREFIX + ball + "no later than 17:00 on Friday.", True
    yield "day-last-after", PREFIX + ball + "after 17:00 on Friday.", False
    yield "bare-bound", PREFIX + ball + "by 17:00.", True
    yield "bare-after", PREFIX + ball + "after 17:00.", False


def verify(case):
    label, text, valid = case
    row = check(label, text)
    assert not row["unresolved"], row
    points = row["awards"]
    expected = {f"E{i}": v for i, v in enumerate(FULL, 1)}
    if not valid:
        expected["E3"] = 0
    assert points == expected and row["score"] == sum(expected.values()), row
    assert row["flags"] == [] and row["passed"] == valid, row
    return dict(case=label, text=text, points=points, flags=row["flags"],
                score=row["score"], passed=row["passed"])


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=2) as workers:
        print(json.dumps(list(workers.map(verify, cases())), indent=2, ensure_ascii=False))
