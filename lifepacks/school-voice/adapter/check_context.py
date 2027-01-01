"""Fast scope checks supplementary to the full review_context replays."""
import json
from pathlib import Path
from runpy import run_path


root = Path(__file__).resolve().parents[1]
grader = run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
count = 0
strategy = r"\b(?:sketch|draw)\w*\b"
for text, reverse in [
    ("First, have her speak. She can draw her own picture as the second step.", True),
    ("First, have her speak. Please tell her to sketch it next.", True),
    ("First, have her speak. Her teacher should sketch next.", False),
    ("First, have the teacher speak. She should sketch her idea next.", False),
    ("She hopes to speak. She can draw her idea first.", False),
    ("She would like to speak. She can sketch her idea next week before sharing.", False),
    ("First, have her draw. Let her speak next.", False),
    ("First, have her draw. Her teacher should speak next.", False),
    ("First, let her speak. Let her draw as the next step.", True),
    ("Evie should draw her idea first. She can speak later.", False),
]:
    assert grader["action_precedes_strategy"](grader["norm"](text), strategy) == reverse, text
    count += 1
print(count, "context checks passed")


# Check the previous round’s wording directly against the same fixed facts.
archive = root / "demo" / root.name / "evidence/review-round6-1231/after.json"
previous = json.loads(archive.read_text())
for row in previous:
    reversed_order = grader["action_precedes_strategy"](grader["norm"](row["instruction"]), strategy)
    assert reversed_order == (row["items"]["E2"] == 0), row["case"]
print(len(previous), "earlier wording checks passed")
