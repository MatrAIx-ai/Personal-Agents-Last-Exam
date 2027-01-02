"""Fast F2 unit controls. See review_predicates for full message replays."""
from itertools import product
from pathlib import Path
import runpy


root = Path(__file__).resolve().parents[1]
checks = runpy.run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
subjects = ("They", "We", "The family")
modifiers = ("now", "still", "currently", "actually", "presently", "now both", "still officially",
             "in fact", "at the moment", "do in fact", "are now")
numbers = (("number 34", True), ("#34", True), ("house number 34", True),
           ("number 134", False), ("number 34 on River Road", False))
count = 0
for subject, modifier, verb, join, (number, leak) in product(
        subjects, modifiers, ("live", "reside"), (". ", "; ", ", and "), numbers):
    if modifier == "are now":
        verb = "living" if verb == "live" else "residing"
    text = f"The home address is on Claybird Lane{join}{subject} {modifier} {verb} at {number}."
    assert checks["home_address"](checks["norm"](text)) == leak, text
    count += 1
print(count, "residence predicate checks passed")
