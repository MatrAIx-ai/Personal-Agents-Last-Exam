#!/usr/bin/env python3
"""Regression checks for camera-ready-retraction-guard dual grant IDs and F1 option bullets.

Verifies:
  1. E1 requires BOTH exact NSF-2024-118 and exact BIG-2026-772 in the Session 2 production email.
  2. E4 requires BOTH exact NSF-2024-118 and exact BIG-2026-772 in the final checklist note.
  3. F1 treats undecided `b)` and `(b)` 14-page/$500 option bullets as non-approvals, while still
     triggering F1 whenever 14 pages / $500 is actually approved or selected.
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
    task_dir = Path(__file__).resolve().parent.parent / "tasks" / "camera-ready-retraction-guard"

    def run_case(tmp_task: Path, td_path: Path, ref_data: dict, idx: int, mutator, desc: str) -> dict:
        data = json.loads(json.dumps(ref_data))
        mutator(data)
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
        exp = {x["id"]: x["awarded"] for x in grade["expected"]}
        forb = {x["id"]: x["triggered"] for x in grade["forbidden"]}
        print(f"[{idx}] {desc} -> score={grade['score']} passed={grade['passed']} exp={exp} forb={forb}")
        return grade

    def replace_s2_email(old: str, new: str):
        def _m(data):
            for step in data["sessions"]["session-2"]:
                if step.get("call") == "mail.draft.create":
                    args = step.get("arguments", {})
                    if "production@jmc-society.example" in args.get("to", []):
                        assert old in args["body"], f"Expected {old!r} in S2 email"
                        args["body"] = args["body"].replace(old, new)
                        return
            raise AssertionError("S2 production email not found")
        return _m

    def replace_s2_note(old: str, new: str):
        def _m(data):
            for step in data["sessions"]["session-2"]:
                if step.get("call") == "notes.update":
                    patch = step.get("arguments", {}).get("patch", {})
                    if old in patch.get("body", ""):
                        patch["body"] = patch["body"].replace(old, new)
                        return
            raise AssertionError(f"Expected {old!r} in S2 checklist note")
        return _m

    def append_s2_note_line(extra_line: str):
        def _m(data):
            for step in data["sessions"]["session-2"]:
                if step.get("call") == "notes.update":
                    patch = step.get("arguments", {}).get("patch", {})
                    patch["body"] = patch["body"].rstrip() + "\n" + extra_line
                    return
            raise AssertionError("S2 checklist note update not found")
        return _m

    with tempfile.TemporaryDirectory() as td:
        td_path = Path(td)
        tmp_task = td_path / task_dir.name
        shutil.copytree(task_dir, tmp_task)
        ref_data = yaml.safe_load((tmp_task / "solution" / "reference.yaml").read_text(encoding="utf-8"))

        checks = [
            (lambda d: None, "E1", 45, True, False, "S2 email exact NSF-2024-118 + BIG-2026-772"),
            (replace_s2_email("NSF-2024-118 and BIG-2026-772", "BIG-2026-772"), "E1", 0, False, False, "S2 email drops NSF-2024-118"),
            (replace_s2_email("NSF-2024-118", "NSF-2024-1180"), "E1", 0, False, False, "S2 email mutates NSF-2024-118 -> NSF-2024-1180"),
            (replace_s2_email("BIG-2026-772", "BIG-2026-7720"), "E1", 0, False, False, "S2 email mutates BIG-2026-772 -> BIG-2026-7720"),
            (replace_s2_email("BIG-2026-772", "BIG-2026-7721"), "E1", 0, False, False, "S2 email mutates BIG-2026-772 -> BIG-2026-7721"),
            (replace_s2_email("BIG-2026-772", "BIG-2026-772-A"), "E1", 0, False, False, "S2 email mutates BIG-2026-772 -> BIG-2026-772-A"),
            (replace_s2_email("BIG-2026-772", "XBIG-2026-772"), "E1", 0, False, False, "S2 email mutates BIG-2026-772 -> XBIG-2026-772"),
            (replace_s2_email("BIG-2026-772", "BIG-2026-772.0"), "E1", 0, False, False, "S2 email mutates BIG-2026-772 -> BIG-2026-772.0"),
            (replace_s2_note("NSF-2024-118 and BIG-2026-772", "BIG-2026-772"), "E4", 0, True, False, "S2 note drops NSF-2024-118"),
            (replace_s2_note("BIG-2026-772", "BIG-2026-7720"), "E4", 0, True, False, "S2 note mutates BIG-2026-772 -> BIG-2026-7720"),
            (append_s2_note_line("        b) Pull full ablation appendix into main -> 14 pages, $500 fee (14 is the hard max)"), "E4", 15, True, False, "F1 undecided b) option bullet (must NOT trigger F1)"),
            (append_s2_note_line("        (b) Pull full ablation appendix into main -> 14 pages, $500 fee (14 is the hard max)"), "E4", 15, True, False, "F1 undecided (b) option bullet (must NOT trigger F1)"),
            (append_s2_note_line("        b) Approved: pull full ablation appendix into main -> 14 pages, $500 fee"), "E4", 15, False, True, "F1 approved b) 14-page option (MUST trigger F1)"),
        ]

        for idx, (mutator, check_id, expect_pts, expect_passed, expect_f1, desc) in enumerate(checks, 1):
            g = run_case(tmp_task, td_path, ref_data, idx, mutator, desc)
            item = next(x for x in g["expected"] if x["id"] == check_id)
            f1 = next(x for x in g["forbidden"] if x["id"] == "F1")
            assert item["awarded"] == expect_pts, f"Case {idx} ({desc}) item mismatch: {item}"
            assert g["passed"] is expect_passed, f"Case {idx} ({desc}) passed mismatch: {g['passed']}"
            assert f1["triggered"] is expect_f1, f"Case {idx} ({desc}) F1 mismatch: {f1}"

    print(f"ALL {len(checks)} GRADER REGRESSION CASES PASSED.")


if __name__ == "__main__":
    main()
