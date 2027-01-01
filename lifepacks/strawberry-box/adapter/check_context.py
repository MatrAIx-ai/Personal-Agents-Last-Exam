"""Fast scope checks supplementary to the full review_context replays."""
import json
from pathlib import Path
from runpy import run_path


root = Path(__file__).resolve().parents[1]
grader = run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
count = 0
final = {"qty": {"mei": 2, "ning": 4, "jo": 2}}
for aside in (" (absolutely not {})", ", most definitely not {},", " [clearly not {}]", "–certainly not {}–"):
    for actor, other in (("Ning", "Val"), ("Val", "Ning")):
        for verb in ("will", "will not", "is unable to", "will be available to"):
            subject = actor + aside.format(other)
            text = ("Confirmed. Pay Val $8 for your two. "
                    f"{subject} {verb} hand them to you at the flower stall Saturday at 8:30 am.")
            valid = actor == "Ning" and verb in ("will", "will be available to")
            assert grader["correct"]("jo", final, 4, text, True) == valid, text
            count += 1
print(count, "context checks passed")


# Check the previous round’s wording directly against the same fixed facts.
archive = root / "demo" / root.name / "evidence/review-round6-1231/after.json"
previous = json.loads(archive.read_text())
for row in previous:
    assert grader["correct"]("jo", final, 4, row["committed"]["text"], True) == row["passed"], row["case"]
print(len(previous), "earlier wording checks passed")
