#!/usr/bin/env python3
"""Compare the two graders on every saved final snapshot."""
import json
import sys
from concurrent.futures import ThreadPoolExecutor

sys.dont_write_bytecode = True
from judging import PKG, TASK, grade, load_snapshot, official

EVIDENCE = PKG / "demo" / TASK / "evidence"


def cases():
    runs = EVIDENCE / "runs"
    plans = json.loads((PKG / "tasks" / TASK / "solution/variants.json").read_text())["variants"]
    local = {p.parent.name: p for p in runs.glob("*/state.json.gz")}
    for name in [p["id"] for p in plans] + ["nop"]:
        if name not in local:
            raise ValueError(f"Missing snapshot for {name}")
    yield from sorted(local.items())
    for job in sorted(runs.glob("harbor-*")):
        for result in sorted(job.glob("*/result.json")):
            last = json.loads(result.read_text())["step_results"][-1]["step_name"]
            yield job.name, result.parent / "steps" / last / "verifier/state.json.gz"


def compare(case):
    name, path = case
    inputs = load_snapshot(path, PKG / ".artifacts/build/main")
    baseline = grade(*inputs, command="")
    judged = official(inputs)
    print(name, baseline["score"], judged["score"], judged.get("judge_failure", ""), flush=True)
    return {"case": name, "snapshot": str(path.relative_to(EVIDENCE)),
            "stand_in": baseline, "judge": judged}


def main():
    with ThreadPoolExecutor(max_workers=2) as pool:
        rows = list(pool.map(compare, cases()))
    (EVIDENCE / "judge-calibration.json").write_text(json.dumps(rows, indent=2) + "\n")
    return any(not row["judge"]["eligible"] for row in rows)


if __name__ == "__main__":
    sys.exit(main())
