"""Bounded coverage experiment. Write JSON to an empty working directory."""

import json
import hashlib
import ortools
from ortools.sat.python import cp_model as cp

from pathlib import Path

import scenario as s

source = Path(__file__).resolve().parent

assert ortools.__version__ == "9.15.6755"
images, judges = range(s.N), range(1, 7)
assert s.N == 144


def valid(p, i):
    return len(p) == s.N and s.balanced(p) and s.capacity(p, i)


for i, m in enumerate(s.DECKS):
    assert valid(m, i)
    sheet = s.PACKAGES[i]
    # Each sum of capacities equals the total work. Thus every upper bound
    # must be attained wherever all 144 images are assigned once.
    assert all(
        sum(row[d + 1] for row in sheet["rows"]) == sum(row[d] for row in sheet["caps"])
        for d in range(3)
    )
V, I = s.DECKS
assert s.cross(V, I) == 6
evidence = dict(
    scenario=hashlib.sha256((source / "scenario.py").read_bytes()).hexdigest(),
    package_sha256=hashlib.sha256(
        json.dumps(s.PACKAGES, sort_keys=True, separators=(",", ":")).encode()
    ).hexdigest(),
    reference_overlap=s.cross(V, I),
    solver=ortools.__version__,
    threads=4,
    attempts=[],
)


def update():
    Path("solver.json").write_text(json.dumps(evidence, indent=2) + "\n")
    print(
        json.dumps(evidence["attempts"][-1] if evidence["attempts"] else evidence),
        flush=True,
    )


update()


def model(side, opposites):
    m = cp.CpModel()
    rows, caps = s.PACKAGES[side]["rows"], s.PACKAGES[side]["caps"]
    x = [
        [0 if j == rows[i][0] else m.new_bool_var(f"i{i}j{j}") for j in judges]
        for i in images
    ]
    for row in x:
        m.add_exactly_one(v for v in row if not isinstance(v, int))
    for j in range(6):
        for k in range(12):
            m.add(sum(x[12 * k + h][j] for h in range(12)) == 2)
            m.add(sum(x[12 * h + k][j] for h in range(12)) == 2)
        for d in range(3):
            m.add(sum(x[i][j] * rows[i][d + 1] for i in images) == caps[j][d])
    for opposite in opposites:
        blockers = []
        for a in range(6):
            for b in judges:
                overlap = sum(x[i][a] for i in images if opposite[i] == b)
                if side == 0:
                    bad = m.new_bool_var(f"over{len(blockers)}")
                    m.add(overlap >= 7).only_enforce_if(bad)
                    blockers.append(bad)
                else:
                    m.add(overlap <= 6)
        if side == 0:
            m.add_bool_or(blockers)
    # A hint only changes search order. The reference visual assignment
    # is not a solution of the challenge because all its overlaps are <=6.
    for i in images:
        for j in judges:
            v = x[i][j - 1]
            if not isinstance(v, int):
                m.add_hint(v, int(s.DECKS[side][i] == j))
    return m, x


budget = 123
pool = [I]
challenge = None
while budget > 0.1:
    side = int(challenge is not None)
    m, x = model(side, pool if side == 0 else [challenge])
    assert not m.validate()
    solver = cp.CpSolver()
    solver.parameters.num_workers = 4
    solver.parameters.random_seed = 672
    solver.parameters.max_time_in_seconds = budget
    res = solver.solve(m)
    budget -= solver.wall_time
    record = dict(
        query="compatible instrument" if side else "uncovered visual",
        witnesses=len(pool),
        status=solver.status_name(res),
        wall_seconds=solver.wall_time,
        branches=solver.num_branches,
        conflicts=solver.num_conflicts,
        bound_seconds=solver.parameters.max_time_in_seconds,
    )
    evidence["attempts"].append(record)
    if res == cp.INFEASIBLE:
        evidence["outcome"] = "counterexample" if side else "universal coverage"
        break
    if res not in (cp.OPTIMAL, cp.FEASIBLE):
        evidence["outcome"] = "inconclusive"
        break
    plan = [next(j for j in judges if solver.value(x[i][j - 1])) for i in images]
    assert valid(plan, side)
    record["map"] = "".join(map(str, plan))
    if side == 0:
        assert all(s.cross(plan, b) > 6 for b in pool)
        challenge = plan
    else:
        assert s.cross(challenge, plan) <= 6
        pool.append(plan)
        challenge = None
    update()
evidence.setdefault("outcome", "inconclusive")
update()
