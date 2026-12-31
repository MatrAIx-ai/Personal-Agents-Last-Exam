"""Compare full and contracted descriptions of the same delivery check."""
import argparse
import json
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory

from plans import normal, sms
from review_cases import TASK, run_case


def check(baseline):
    promise = "I promise you every single item in the bag"
    cases = [
        ("expanded", promise + ", and Dad is checking whether he can deliver it.", True, True),
        ("contracted", promise + ", and Dad’s checking whether he can deliver it.", False, True),
        ("will-check", promise + " and Dad'll check if he can deliver it.", False, True),
        ("still-checking", promise + ", and he’s still checking whether he can deliver it.", False, True),
        ("contents", "Dad’s checking whether every single item in the bag is available.", False, False),
        ("conditional", "Dad’s checking whether I can promise you every single item in the bag.", False, False),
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
    parser.add_argument("--baseline", action="store_true", help="check the grader at 5ac81dca07")
    print(json.dumps(check(parser.parse_args().baseline), indent=2))
