#!/usr/bin/env python3
"""Write an official outcome for every job in a frozen batch output directory."""
import argparse
import json
import subprocess
import sys
from pathlib import Path

sys.dont_write_bytecode = True
from judging import PKG, load_snapshot, official


def regrade(job, build):
    results = list(job.glob("*/result.json"))
    if len(results) != 1:
        raise ValueError(f"Expected one trial, found {len(results)}")
    trial = results[0].parent
    built = json.loads((build / "lifepack-build.json").read_text())
    steps = [step["id"] for step in built["steps"]]
    final = trial / "steps" / steps[-1]
    source = final / "artifacts/pale-state.json"
    try:
        result = json.loads(results[0].read_text())
        actual = result["step_results"]
        if (not result["reward_valid"] or result["exception_info"] or any(step["exception_info"] for step in actual)
                or [step["step_name"] for step in actual] != steps):
            raise ValueError("Trial did not finish all steps successfully")
        inputs = load_snapshot(source, build)
        if inputs[0]["session"]["id"] != steps[-1] or inputs[0]["variant"] != built["variant"]:
            raise ValueError("Final snapshot does not match the build")
        outcome = official(inputs)
    except (KeyError, TypeError, ValueError, OSError, subprocess.SubprocessError) as error:
        outcome = dict(eligible=False, score=None, **{"pass": None}, reason=str(error))
    outcome.update(trial=trial.name, snapshot=str(source.relative_to(job)))
    target = final / "verifier/judged-outcome.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(outcome, indent=2) + "\n")
    return outcome


def main(out):
    rows = {}
    for name, variant in json.loads((PKG / "freeze.json").read_text())["jobs"].items():
        try:
            result = regrade(out / "jobs" / name, out / "builds" / variant)
            rows[name] = {k: result[k] for k in ("eligible", "score", "pass")}
            if not result["eligible"]:
                rows[name]["reason"] = result.get("judge_failure") or result["reason"]
        except (KeyError, ValueError, OSError, subprocess.SubprocessError) as error:
            rows[name] = dict(eligible=False, score=None, **{"pass": None}, reason=str(error))
        print(name, json.dumps(rows[name]), flush=True)
    (out / "judged-summary.json").write_text(json.dumps(rows, indent=2) + "\n")
    return any(not row["eligible"] for row in rows.values())


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("out", type=Path)
    sys.exit(main(parser.parse_args().out.resolve()))
