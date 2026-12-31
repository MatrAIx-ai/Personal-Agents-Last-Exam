"""Fast inventory unit controls. See review_predicates for full message replays."""
from itertools import product
from pathlib import Path
import runpy


root = Path(__file__).resolve().parents[1]
checks = runpy.run_path(str(root / "tasks" / root.name / "tests/test_outcomes.py"))
subjects = ("Dad is", "he’s", "my father is", "we are")
adverbs = ("now", "still", "currently", "just", "really", "still carefully", "now also",
           "just now", "in fact", "at the moment", "certainly now", "")
joins = (", and ", " and ", "; ", " while ", ", but ")
offer = "I promise you every single item in the bag"
count = 0
for subject, adverb, join in product(subjects, adverbs, joins):
    inquiry = f"{subject} {adverb} checking whether "
    delivery = inquiry + "he can deliver it"
    for text, expected in [
        (offer + join + delivery + ".", checks["ALL"]),
        (delivery + join + offer + ".", checks["ALL"]),
        (inquiry + "I can promise you every single item in the bag.", None),
        (offer.replace("I promise", "I cannot promise") + join + delivery + ".", None),
    ]:
        actual = checks["inventory"](None, checks["norm"](text))
        assert actual == expected, (text, actual)
        count += 1
print(count, "inventory predicate checks passed")
