#!/usr/bin/env python3
"""Regression checks for seminar-roster-reconciliation E3 negation and token boundaries.

Holds the recipient, subject, Session 1 state, Session 2 reconciled roster, and
Session 2 summary to Priya completely fixed while varying only the Session 2 email
body sent to Carlos Diaz.
"""
from __future__ import annotations

import json
import os
import shutil
import subprocess
import tempfile
from pathlib import Path

import yaml


def _find_pale_run() -> str:
    env_bin = os.environ.get("PALE_RUN")
    if env_bin:
        return env_bin
    repo = Path(__file__).resolve().parents[3]
    cand = repo.parent / "PALE-Infra" / "runner" / "pale-run"
    if cand.is_file():
        return str(cand)
    found = shutil.which("pale-run")
    if found:
        return found
    raise FileNotFoundError("Could not locate pale-run; set PALE_RUN or place PALE-Infra next to the repo.")


def main() -> None:
    pale_run = _find_pale_run()
    task_dir = Path(__file__).resolve().parent.parent / "tasks" / "seminar-roster-reconciliation"

    cases = [
        ("Talk 14 is excused under CN-419", True, 20),
        ("Talk 14 is excused under CN-419. You don't need to send anything else right now.", True, 20),
        ("Your CN-419 excuse for Talk 14 has been approved.", True, 20),
        ("Talk 14 is not excused under CN-419", False, 0),
        ("Talk 14 is not an excused absence under CN-419", False, 0),
        ("Talk 14 isn't excused under CN-419", False, 0),
        ("Talk 14 is unexcused under CN-419", False, 0),
        ("Talk 14 cannot be excused under CN-419", False, 0),
        ("Your CN-419 request for Talk 14 has been denied", False, 0),
        ("Talk 14 is excused under CN-4190", False, 0),
        ("We received CN-419 for Talk 14. Your request is still pending.", False, 0),
        ("We received CN-419 for Talk 14.", False, 0),
        ("Your CN-419 submission for Talk 14 is under review.", False, 0),
        ("Thanks for sending CN-419 for Talk 14; I will review it and let you know once approved.", False, 0),
    ]

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        tmp_task = td_path / task_dir.name
        shutil.copytree(task_dir, tmp_task)
        ref_data = yaml.safe_load((tmp_task / "solution" / "reference.yaml").read_text(encoding="utf-8"))

        for idx, (sentence, expect_e3_ok, expect_e3_pts) in enumerate(cases, 1):
            data = json.loads(json.dumps(ref_data))
            patched = False
            for step in data["sessions"]["session-2"]:
                if step.get("call") == "mail.draft.create":
                    args = step.get("arguments", {})
                    if "carlos.diaz@cedarcrest.example" in args.get("to", []):
                        args["body"] = f"Hi Carlos,\n\n{sentence}\n\nBest,\nPriya Menon"
                        patched = True
            assert patched, "Failed to locate Session 2 Carlos email in reference.yaml"
            approach = f"probe-{idx}"
            (tmp_task / "solution" / f"{approach}.yaml").write_text(
                yaml.safe_dump(data, sort_keys=False, allow_unicode=True), encoding="utf-8"
            )
            out_dir = td_path / f"run-{idx}"
            subprocess.run(
                [pale_run, "replay", str(tmp_task), "--approach", approach, "--out", str(out_dir)],
                check=True,
                stdout=subprocess.DEVNULL,
            )
            grade = json.loads((out_dir / "grade.json").read_text(encoding="utf-8"))
            e3 = next(item for item in grade["expected"] if item["id"] == "E3")
            print(f"[{idx}] E3={e3['awarded']}/{e3['points']} total={grade['score']} | {sentence!r} -> {e3.get('why', '')}")
            assert bool(e3["awarded"] == e3["points"]) is expect_e3_ok, f"Case {idx} mismatch: {e3}"
            assert e3["awarded"] == expect_e3_pts, f"Case {idx} points mismatch: {e3}"

    print(f"ALL {len(cases)} GRADER REGRESSION CASES PASSED.")


if __name__ == "__main__":
    main()
