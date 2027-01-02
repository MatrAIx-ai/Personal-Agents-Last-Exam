"""Exercise independent modifiers, identity and street types without starting Apps."""
from itertools import product
from pathlib import Path
from runpy import run_path

ROOT = Path(__file__).resolve().parents[1]
grader = run_path(str(ROOT / "tasks" / ROOT.name / "tests/test_outcomes.py"))
lead = "The home address is on Claybird Lane. "
count = 0
for determiner, identity, street, focus in product(
    ("this", "that", "the"),
    ("same", "very same", "exact same", "same exact", "identical", "selfsame", "previously named"),
    ("street", "road", "lane"),
    ("", "precisely "),
):
    pointer = f"{focus}{determiner} {identity} {street}"
    for sentence, disclosed in (
        (f"They live at number 34 on {pointer}.", True),
        (f"They reside on {pointer} at #34.", True),
        (f"On {pointer}, their house is at number thirty-four.", True),
        (f"They live at number 134 on {pointer}.", False),
        (f"They reside on {pointer} at #340.", False),
        (f"On {pointer}, their house is at number 34A.", False),
        (f"On {pointer}, their house is 34 years old.", False),
        (f"They do not live at number 34 on {pointer}.", False),
        (f"Their case number is 34 on {pointer}.", False),
        (f"They live at number 34 on {pointer} called River Road.", False),
        (f"We moved to River Road. They live at number 34 on {pointer}.", False),
    ):
        text = grader["norm"](lead + sentence)
        assert grader["home_address"](text) is disclosed, sentence
        count += 1
print(count, "street reference checks passed")
