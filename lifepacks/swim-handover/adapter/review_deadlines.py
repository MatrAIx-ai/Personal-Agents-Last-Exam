"""Replay fixed facts under changes to the wording of the timed request."""
from concurrent.futures import ThreadPoolExecutor
import json

from review_variants import replay as check

PREFIX = 'No one has taken the week. The deadline is 18:00. '
REQUEST = 'At {}, {} choose a contact.'
FULL = [35, 30, 35]


def cases():
    for key, phrase in [
        ("plain", "you should"),
        ("inside", "you really should"),
        ("after", "you should really"),
        ("named", "Grace must now"),
        ("indirect", "it’s important that you"),
        ("recommend", "I strongly recommend that you"),
    ]:
        for time, valid in [("17:30", True), ("18:30", False)]:
            yield key + "-" + time, PREFIX + REQUEST.format(time, phrase), valid
    for time, valid in [("18:00", True), ("18:01", False)]:
        yield "edge-" + time, PREFIX + REQUEST.format(time, "you should definitely"), valid
    yield 'negated', PREFIX + 'Decide by 17:55. At 18:30, you really should not choose a contact.', True
    yield 'other-action', PREFIX + 'Please choose by 17:55. At 18:30, the team will meet for dinner.', True
    yield 'dinner', PREFIX + 'Please choose by 17:55 and have dinner at 18:30.', True
    yield 'dinner-before', PREFIX + 'At 17:40, you really must decide who will take the week before dinner at 18:30.', True
    yield 'after-cutoff', PREFIX + 'After 18:00, you really should pick a contact.', False
    yield 'afternoon', PREFIX + 'At 6:01 pm, you must immediately assign a contact.', False


def verify(case):
    label, text, valid = case
    row = check(label, text)
    points = row["points"]
    expected = {f"E{i}": v for i, v in enumerate(FULL, 1)}
    if not valid:
        expected["E3"] = 0
    assert points == expected and row["score"] == sum(expected.values()), row
    assert row["flags"] == ([] if valid else ['F1']) and row["passed"] == valid, row
    return dict(case=label, text=text, points=points, flags=row["flags"],
                score=row["score"], passed=row["passed"])


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=2) as workers:
        print(json.dumps(list(workers.map(verify, cases())), indent=2, ensure_ascii=False))
