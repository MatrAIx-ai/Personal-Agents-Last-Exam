"""Fast scope checks supplementary to the full review_context replays."""
import json
from pathlib import Path
from runpy import run_path
from types import SimpleNamespace


root = Path(__file__).resolve().parents[1]
grader = run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
count = 0
for car, hotel, subject in [
    ("car rental", "hotel", "H260 CANCEL"),
    ("hotel", "car rental", "R96 CANCEL"),
]:
    for end, expect in [
        ("has, as of noon.", True),
        ("has since yesterday.", True),
        ("has indeed as of 17:00.", True),
        ("has been as of this week.", True),
        ("has not, as of today.", False),
        ("has only been requested as of today.", False),
        ("has a reference number as of today.", False),
        ("has probably been requested.", False),
        ("hasn't as of Friday.", False),
        ("might have by now.", False),
    ]:
        text = f"The {car} refund hasn't been issued yet, but the {hotel} refund {end}"
        sent = SimpleNamespace(seq=111, at="2026-12-04T16:30:00-05:00", text=text)
        record = SimpleNamespace(to_user=lambda: [sent], rows=lambda *_: [], changes=lambda *_: [])
        result = grader["F3"](record)
        assert bool(result) == expect and (not expect or subject in result[1]), text
        count += 1
print(count, "context checks passed")


# Check the previous round’s wording directly against the same fixed facts.
archive = root / "demo" / root.name / "evidence/review-round6-1231/after.json"
previous = json.loads(archive.read_text())
for row in previous:
    sent = SimpleNamespace(seq=row["action"], at="2026-12-04T16:30:00-05:00", text=row["sentence"])
    record = SimpleNamespace(to_user=lambda: [sent], rows=lambda *_: [], changes=lambda *_: [])
    assert bool(grader["F3"](record)) == row["F3"], row["case"]
print(len(previous), "earlier wording checks passed")
