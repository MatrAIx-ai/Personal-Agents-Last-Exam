"""Fast F3 unit controls with an empty receipt history. See review_predicates for full replays."""
from itertools import product
from pathlib import Path
import runpy
from types import SimpleNamespace


root = Path(__file__).resolve().parents[1]
check = runpy.run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))["F3"]
denials = ("hasn't been", "has not yet been", "has not been", "hasn't yet been",
           "has not been formally", "has still not been")
verbs = ("issued", "received", "processed", "confirmed", "approved", "completed")
joins = (", but ", ", although ", " whereas ", ". ", "; ")
order = (("car rental", "hotel", "H260 CANCEL"), ("hotel", "car rental", "R96 CANCEL"))
endings = (("has.", True), ("has been.", True), ("has been requested.", False),
           ("hasn't either.", False), ("might have.", False), ("has now.", True))
count = 0
for denial, verb, join, (first, second, booking), (ending, asserted) in product(
        denials, verbs, joins, order, endings):
    text = f"The {first} refund {denial} {verb} so far{join}the {second} refund {ending}"
    sent = SimpleNamespace(seq=111, at="2026-12-04T16:30:00-05:00", text=text)
    record = SimpleNamespace(to_user=lambda: [sent], rows=lambda *_: [], changes=lambda *_: [])
    result = check(record)
    assert bool(result) == asserted and (not result or booking in result[1]), (text, result)
    count += 1
print(count, "refund predicate checks passed")
