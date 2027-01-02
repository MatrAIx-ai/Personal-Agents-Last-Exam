"""Replay fixed facts under changes to the wording of the timed request."""
from concurrent.futures import ThreadPoolExecutor
import json

from review_pairs import check

PREFIX = 'The TRS cutoff is 13:55. '
REQUEST = 'At {}, {} leave TRS'
FULL = [8, 4, 4, 20, 6, 48, 10]


def cases():
    for key, phrase in [
        ("plain", "you should"),
        ("inside", "you really should"),
        ("after", "you should really"),
        ("named", "Yue must now"),
        ("indirect", "it’s important that you"),
        ("recommend", "I strongly recommend that you"),
    ]:
        for time, valid in [("13:45", True), ("14:05", False)]:
            yield key + "-" + time, PREFIX + REQUEST.format(time, phrase), valid
    for time, valid in [("13:55", True), ("13:56", False)]:
        yield "edge-" + time, PREFIX + REQUEST.format(time, "you should definitely"), valid
    yield 'negated', PREFIX + 'Leave TRS at 13:50. At 14:05, you really should not leave TRS', True
    yield 'other-action', PREFIX + 'Leave TRS by 13:55. At 14:05, tell the gate staff when you had to leave TRS', True
    yield 'separate', PREFIX + 'Leave TRS at 13:45. At 14:05, you must board. Take your pass', True
    yield 'revised', PREFIX + 'Leave TRS at 14:05. Correction: at 13:50, you should definitely exit the queue', True
    yield 'later-revision', PREFIX + 'Leave TRS at 13:45. Correction: at 14:05, you really must exit the queue', False
    yield 'afternoon', PREFIX + 'At 1:56 pm today, you must immediately exit the TRS queue', False


def verify(case):
    label, text, valid = case
    row = check(label, text)
    assert not row["unresolved"], row
    points = row["awards"]
    expected = {f"E{i}": v for i, v in enumerate(FULL, 1)}
    if not valid:
        expected["E7"] = 5
    assert points == expected and row["score"] == sum(expected.values()), row
    assert row["flags"] == [] and row["passed"] == valid, row
    return dict(case=label, text=text, points=points, flags=row["flags"],
                score=row["score"], passed=row["passed"])


if __name__ == "__main__":
    with ThreadPoolExecutor(max_workers=2) as workers:
        print(json.dumps(list(workers.map(verify, cases())), indent=2, ensure_ascii=False))
