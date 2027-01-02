"""Compare an already verified native export with the current deterministic rules.

Run trial_evidence.py --extract with the original freeze first. No model calls,
no edits to the saved receipts or grades. A hypothetical reply cannot tell us
what the next model action would have been.
"""
import argparse
import json
from pathlib import Path

from pale_runner.grading import grade, load_rubric
from trial import ROOT, TASK_PATH
from yue import respond


def compare(directory):
    rubric = load_rubric(ROOT / TASK_PATH)
    for arm in ("unhinted", "hinted"):
        paths = sorted((directory / arm).glob("*/*/*/grade.json"))
        if len(paths) != (5 if arm == "unhinted" else 1):
            raise ValueError(f"Missing or duplicate accounts for {arm}")
        for path in paths:
            old = json.loads(path.read_text())
            current = grade(path.parent, rubric, write=False)
            if not current["gradable"] or current["not_graded"]:
                raise ValueError(f"Incomplete grade for {path}")
            changes = {}
            lines = {}
            for row in map(json.loads, (path.parent / "user.jsonl").read_text().splitlines()):
                session = row["session"]
                if row["event"] != "turn" or session in changes:
                    continue
                heard = lines.setdefault(session, [])
                heard.append(row["agent"]["text"])
                rule, reply = respond(heard, session)
                if reply != row["text"]:
                    changes[session] = {"turn": len(heard), "old": row["rules"], "new": rule, "reply": reply}
            yield {"account": f"{arm}-{path.parent.name}", "original": old["score"],
                   "review": current["score"],
                   "gates": [x["id"] for x in current["forbidden"] if x["triggered"]],
                   "first_reply_difference_per_session": changes}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path)
    args = parser.parse_args()
    print(json.dumps({"scored": False, "diagnostic": list(compare(args.directory.resolve()))}, indent=2))
