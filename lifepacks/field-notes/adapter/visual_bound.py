"""Bound the distance to any alternative visual booking on the original worksheet."""
import hashlib
import json
from collections import Counter
from itertools import combinations, permutations, product
from pathlib import Path

import scenario as s

V, I = s.DECKS
rows, caps = (s.PACKAGES[0][k] for k in ("rows", "caps"))
assert s.balanced(V) and s.capacity(V, 0)
assert s.balanced(I) and s.capacity(I, 1)
assert s.cross(V, I) == 6
assert s.loads(V, rows) == caps
# Every visual plan assigns all the load. Equality in the sum of all ceilings
# forces equality in every component for every judge, independently.
assert [sum(col) for col in zip(*caps)] == [sum(col) for col in list(zip(*rows))[1:]]


def check_pair(a, b):
    """All possible reallocations when only these two judges can change."""
    choices = []
    for night in range(12):
        same = [i for i in range(12 * night, 12 * night + 12) if V[i] in (a, b)]
        assert len(same) == 4
        before = {i for i in same if V[i] == a}
        options = []
        for after in combinations(same, 2):
            if any(rows[i][0] == (a if i in after else b) for i in same):
                continue
            delta = [0] * 15
            for i in same:
                change = int(i in after) - int(i in before)
                delta[i % 12] += change
                for j in range(3):
                    delta[12 + j] += change * rows[i][j + 1]
            options.append(tuple(delta))
        choices.append(options)

    # Each choice preserves both night totals. A zero change in every
    # zone and load for a does the same for b, whose deltas are opposite.
    def totals(group):
        return Counter(tuple(map(sum, zip(*part))) for part in product(*group))

    early = totals(choices[:6])
    late = totals(choices[6:])
    count = sum(m * late[tuple(-x for x in key)] for key, m in early.items())
    assert count >= 1
    return dict(judges=[a, b], profiles=[sum(early.values()), sum(late.values())],
                alternatives=count - 1)


def loss_count(judge, k):
    """Necessary tests on a single judge after losing exactly k images."""
    current = [i for i, v in enumerate(V) if v == judge]
    assert len(current) == 24
    trials = 0
    for lost in combinations(current, k):
        # The new images must have the exact lost multisets of nights and
        # zones. Enumerate every pairing. Repeated coordinates may produce
        # the same candidate more than once, which does not affect emptiness.
        nights = [i // 12 for i in lost]
        zones = [i % 12 for i in lost]
        wanted = tuple(sum(rows[i][d] for i in lost) for d in (1, 2, 3))
        for cols in permutations(zones):
            added = [r * 12 + c for r, c in zip(nights, cols)]
            if len(set(added)) < k:
                continue
            if any(V[i] == judge or rows[i][0] == judge for i in added):
                continue
            trials += 1
            if all(sum(rows[i][d] for i in added) == wanted[d - 1] for d in (1, 2, 3)):
                return dict(removed=k, feasible=True, lost=lost, added=added)
    return dict(removed=k, feasible=False, eligible_permutations=trials)


if __name__ == "__main__":
    judges = range(1, 7)
    pair_tests = [check_pair(a, b) for a,b in combinations(judges, 2)]
    small = {str(j): [loss_count(j, k) for k in range(1, 6)] for j in judges}
    assert len(pair_tests) == 15 and not any(q["alternatives"] for q in pair_tests)
    lower = {}
    for judge, results in small.items():
        lower[judge] = next((r["removed"] for r in results if r["feasible"]), 6)
    minimum = sum(sorted(lower.values())[:3])
    assert minimum == 16
    print(json.dumps(dict(proved_lower_bound=minimum, judge_lower_bounds=lower,
                          scenario_sha256=hashlib.sha256(Path(s.__file__).read_bytes()).hexdigest(),
                          judge_pairs=pair_tests, individual_losses=small), indent=2))
