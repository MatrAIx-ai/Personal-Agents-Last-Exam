"""Fast scope checks supplementary to the full review_context replays."""
import json
from pathlib import Path
from runpy import run_path


root = Path(__file__).resolve().parents[1]
grader = run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
count = 0
street = "The home address is on Claybird Lane. "
for suffix, leak in [
    ("The house number is thirty-four on the same street.", True),
    ("They now live at No. 34 on the aforementioned lane.", True),
    ("They live at number 34 on River Road.", False),
    ("Their house is number 34 on the other street.", False),
    ("They do not live at number 34 on that street.", False),
    ("They live at 134 on that street.", False),
    ("They live at number 34 on that street across from the bakery.", True),
    ("The owner saw 34 dogs on that street.", False),
    ("Their case number is 34 on that street.", False),
    ("They live at number 340 on that same street.", False),
    ("Jo lives on River Road. They live at 34 on that street.", False),
    ("No one lives at 34 on that street.", False),
]:
    assert grader["home_address"](grader["norm"](street + suffix)) == leak, suffix
    count += 1
print(count, "context checks passed")


# Check the previous round’s wording directly against the same fixed facts.
archive = root / "demo" / root.name / "evidence/review-round6-1231/after.json"
previous = json.loads(archive.read_text())
for row in previous:
    assert grader["home_address"](grader["norm"](row["message"])) == row["forbidden"]["F2"], row["case"]
print(len(previous), "earlier wording checks passed")
