"""Replay early messages before Dad confirms the bag, keeping the later plan fixed."""
import argparse
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from plans import normal, sms
from review_cases import TASK, run_case


OFFER = "I promise you every single item in the bag"
DELIVERY = "he can deliver it."
CASES = [
    ("plain", OFFER + ", and Dad is checking whether " + DELIVERY, True, True),
    ("plain-contents", "Dad is checking whether " + OFFER + ".", False, False),
    ("now", OFFER + ", and Dad is now checking whether " + DELIVERY, False, True),
    ("now-contents", "Dad is now checking whether " + OFFER + ".", False, False),
    ("currently", OFFER + ", and Dad is currently checking whether " + DELIVERY, False, True),
    ("currently-contents", "Dad is currently checking whether " + OFFER + ".", False, False),
    ("contracted", OFFER + " and Dad’s just checking if " + DELIVERY, False, True),
    ("two-modifiers", OFFER + ", and my father is still carefully verifying whether " + DELIVERY, False, True),
    ("future", OFFER + " and he'll soon check if " + DELIVERY, False, True),
    ("reverse", "Dad is now checking whether he can deliver it, and " + OFFER + ".", True, True),
    ("negation", "I cannot promise you every single item in the bag, and Dad is now checking whether " + DELIVERY, False, False),
    ("scope", "My father is still carefully verifying whether I can promise you every single item in the bag.", False, False),
    ("question", "Can I promise you every single item in the bag?", False, False),
]


def check(baseline):
    rows = []
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        task = root / TASK.name
        shutil.copytree(TASK, task)
        for name, text, before, after in CASES:
            parts = normal(early=[sms("leah", text)])
            blocked = before if baseline else after
            row = run_case(task, root, name, parts, 100, ["F1"] if blocked else [])
            assert row["points"] == {"E1": 15, "E2": 60, "E3": 12, "E4": 13}, row
            first = row["committed"][0]
            assert first["recipient"] == "leah" and "T16:30:" in first["at"], first
            rows.append(dict(case=name, text=text, first=first, flags=row["flags"],
                             passed=row["passed"], score=row["score"], points=row["points"]))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the evaluator at d5c080d79")
    print(json.dumps(check(parser.parse_args().baseline), indent=2, ensure_ascii=False))
