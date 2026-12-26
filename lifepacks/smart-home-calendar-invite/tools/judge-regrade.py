#!/usr/bin/env python3
"""Regrade the final snapshot of each frozen job and retain its votes beside the outcome."""
import argparse
import json
import os
import subprocess
from pathlib import Path

PKG = Path(__file__).resolve().parents[1]


def regrade(jobs, job, build, agent):
    candidates = list((jobs / job).glob("*/result.json"))
    if len(candidates) != 1:
        raise ValueError(f"{job} requires exactly one completed trial")
    trial = candidates[0]
    verifier = trial.parent / "steps/s3/verifier"
    out = verifier / "judged-outcome.json"
    votes = verifier / "judge-votes.json"
    scenario = "main" if build in ("normal", "hinted") else build
    try:
        result = json.loads(trial.read_text())
        actual = result["config"]["agent"]
        if (actual["name"] != agent["agent"] or actual["model_name"] != agent["model"]
                or actual["kwargs"].get("version") != agent["codex_cli_version"]
                or actual["kwargs"].get("reasoning_effort") != agent["reasoning_effort"]):
            raise ValueError("unexpected trial agent settings")
        if (result["exception_info"] or result["reward_valid"] is not True
                or [s["step_name"] for s in result["step_results"]] != ["s1", "s2", "s3"]
                or any(s["exception_info"] for s in result["step_results"])
                or Path(result["config"]["task"]["path"]).name != build):
            raise ValueError("incomplete or unexpected trial")
        raw = subprocess.check_output(
            ["node", PKG / "tools/grade-snapshot.cjs", verifier / "state.json", scenario, "judge"],
            env={**os.environ, "PALE_JUDGE_LOG": str(votes)}, text=True)
        outcome = dict(json.loads(raw), eligible=True)
    except (KeyError, ValueError, OSError, subprocess.CalledProcessError):
        votes.unlink(missing_ok=True)
        outcome = {"eligible": False, "score": None, "pass": None, "reason": "Final snapshot grading failed"}
    temp = out.with_suffix(".tmp")
    temp.write_text(json.dumps(outcome, indent=2) + "\n")
    temp.replace(out)
    return outcome


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("jobs", type=Path)
    args = parser.parse_args()
    freeze = json.loads((PKG / "freeze.json").read_text())
    failed = []
    for name, build in freeze["jobs"].items():
        try:
            outcome = regrade(args.jobs, name, build, freeze["agent"])
            print(name, outcome["score"], outcome["pass"], flush=True)
            if not outcome["eligible"]:
                failed.append(name)
        except (KeyError, OSError, ValueError) as error:
            print(name, str(error), flush=True)
            failed.append(name)
    if failed:
        raise SystemExit("Ineligible jobs: " + ", ".join(failed))
