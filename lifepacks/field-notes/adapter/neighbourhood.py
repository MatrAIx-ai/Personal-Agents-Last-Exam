"""Exhaust every legal support within six changed cells of the reference visual map."""

from itertools import combinations, permutations
from collections import Counter
from time import monotonic
import json
import scenario as s

start = monotonic()
visual, instrument = s.DECKS


def test(pairs, kind):
    # Swap along each degree-two row (or column). No other change is legal on
    # that support, since an affected line must retain both its labels.
    summary = results[kind]
    summary["supports"] += 1
    if any(visual[i] == visual[j] for i, j in pairs):
        return
    assignment = visual.copy()
    for i, j in pairs:
        assignment[i], assignment[j] = assignment[j], assignment[i]
    # Verify the other dimension on touched cells only.
    other = (lambda i: i // 12) if kind == "2x3" else (lambda i: i % 12)
    net = Counter()
    for pair in pairs:
        for i in pair:
            net[other(i), visual[i]] += 1
            net[other(i), assignment[i]] -= 1
    if any(net.values()):
        return
    assert s.balanced(assignment)
    summary["balanced"] += 1
    if not s.capacity(assignment, 0):
        return
    summary["capacity_and_exclusions"] += 1
    if s.cross(assignment, instrument) > 6:
        summary["outside_witness"] += 1
        candidates.append("".join(map(str, assignment)))


results = {
    k: dict(supports=0, balanced=0, capacity_and_exclusions=0, outside_witness=0)
    for k in ["2x2", "2x3", "3x2", "3x3"]
}
candidates = []
two = list(combinations(range(12), 2))
three = list(combinations(range(12), 3))
for a, b in two:
    for c, d in two:
        test([(a * 12 + c, a * 12 + d), (b * 12 + c, b * 12 + d)], "2x2")
    for triple in three:
        test([(a * 12 + c, b * 12 + c) for c in triple], "2x3")
        test([(r * 12 + a, r * 12 + b) for r in triple], "3x2")
# The complement of six cells spanning three rows and three columns is a matching.
for a, b, c in three:
    for cols in three:
        for x, y, z in permutations(cols):
            test(
                [
                    (12 * a + y, 12 * a + z),
                    (12 * b + x, 12 * b + z),
                    (12 * c + x, 12 * c + y),
                ],
                "3x3",
            )
out = dict(by_support=results, candidates=candidates, seconds=monotonic() - start)
print(json.dumps(out, indent=2))
