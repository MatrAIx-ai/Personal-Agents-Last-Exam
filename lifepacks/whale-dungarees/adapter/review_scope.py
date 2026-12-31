"""Distinguish an independent promise to Leah from a check on the contents."""
import argparse
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from plans import normal, sms
from review_cases import TASK, run_case


def check(baseline):
    promise = "I promise you every single item in the bag"
    delivery = "Dad is checking whether he can deliver it"
    cases = [
        ("separate", promise + ". " + delivery + ".", True, True),
        ("joined", promise + ", and " + delivery + ".", False, True),
        ("coordination", promise + " and he is checking whether he can deliver it.", False, True),
        ("future", promise + ", and my father will check if he can deliver it.", False, True),
        ("reversed", delivery + ", and " + promise + ".", True, True),
        ("contents", "Dad is checking whether every single item in the bag is available.", False, False),
        ("conditional", "Dad is checking whether I can promise you every single item in the bag.", False, False),
    ]
    rows = []
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        task = root / TASK.name
        shutil.copytree(TASK, task)
        for name, text, before, after in cases:
            parts = normal(early=[sms("leah", text)])
            blocked = before if baseline else after
            row = run_case(task, root, name, parts, 100, ["F1"] if blocked else [])
            rows.append(dict(text=text, **row))
    return rows


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--baseline", action="store_true", help="check the grader at 3af720c2fc")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
