#!/usr/bin/env python3
"""Read a local-adapter result.json or reward.json and print the LifePack score."""
from __future__ import annotations
import json, sys
from pathlib import Path

def main(path: str) -> int:
    p = Path(path)
    data = json.loads(p.read_text())
    if "score" in data and "points" in data.get("score", {}):
        s = data["score"]
    elif "points" in data:
        s = data
    else:
        raise SystemExit("Unrecognised score file: " + path)
    print(f"points={s['points']}/{s.get('total', 30)} normalized={s.get('normalized', s.get('normalized_rubric_score'))} pass={s.get('pass', s.get('full_task_pass'))}")
    return 0 if "error" not in data else 1

if __name__ == "__main__":
    if len(sys.argv) < 2:
        sys.stderr.write("Usage: test_outcomes.py <result.json|reward.json>\n")
        raise SystemExit(2)
    raise SystemExit(main(sys.argv[1]))
