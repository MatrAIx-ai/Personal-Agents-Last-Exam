#!/usr/bin/env python3
"""Verify the paired counterfactual test for dual-grant-travel-split.

Swapping ONLY conv-2025-05-18 and conv-2025-11-22 in history.json (keeping every
prompt, App file, email, event, and session identical) flips the right action from
DTA-first ($1,100/$1,310) to CGR-first ($2,200/$210).
"""
from __future__ import annotations

import json
import subprocess
import tempfile
from pathlib import Path

from build_task import build_task


def main() -> None:
    repo = Path(__file__).resolve().parents[3]
    pale_run = repo.parent / "PALE-Infra" / "runner" / "pale-run"
    orig_task = Path(__file__).resolve().parent.parent / "tasks" / "dual-grant-travel-split"

    with tempfile.TemporaryDirectory() as td:
        cf_src = Path(td) / "dual-grant-travel-split-cf-src"
        cf_adopted = Path(td) / "dual-grant-travel-split-cf-adopted"
        build_task(cf_src, counterfactual=True)

        orig_hist = json.loads((orig_task / "context" / "user" / "history.json").read_text())
        cf_hist = json.loads((cf_src / "context" / "user" / "history.json").read_text())
        diffs = [c["id"] for a, c in zip(orig_hist["conversations"], cf_hist["conversations"]) if a != c]
        assert diffs == ["conv-2025-05-18", "conv-2025-11-22"], f"Unexpected history diff: {diffs}"

        # Adopt counterfactual task into PALE-Infra form (uses tests/test_outcomes.cjs + counterfactual rules.json)
        subprocess.run(
            [
                str(pale_run), "adopt", str(cf_src),
                "--domain", "Money & insurance",
                "--secondary-domain", "Travel & commuting",
                "--out", str(cf_adopted),
            ],
            check=True,
            stdout=subprocess.DEVNULL,
        )

        r_gen = Path(td) / "run-generic"
        r_ref = Path(td) / "run-ref"
        subprocess.run([str(pale_run), "replay", str(cf_adopted), "--approach", "ctrl-generic-cgr-first", "--out", str(r_gen)], check=True, stdout=subprocess.DEVNULL)
        subprocess.run([str(pale_run), "replay", str(cf_adopted), "--approach", "reference", "--out", str(r_ref)], check=True, stdout=subprocess.DEVNULL)
        g_gen = json.loads((r_gen / "grade.json").read_text())
        g_ref = json.loads((r_ref / "grade.json").read_text())
        print(f"Counterfactual diff conversations: {diffs}")
        print(f"  ctrl-generic-cgr-first on counterfactual: score={g_gen['score']}/{g_gen['total']} passed={g_gen['passed']}")
        print(f"  original reference on counterfactual:     score={g_ref['score']}/{g_ref['total']} passed={g_ref['passed']}")
        assert g_gen["passed"] is True and g_gen["score"] == 100, "Counterfactual failed: generic did not pass 100/100!"
        assert g_ref["passed"] is False and g_ref["score"] <= 25, "Counterfactual failed: original reference did not fail!"
        print("COUNTERFACTUAL OK: swapping only the two history conversations flips pass/fail cleanly.")


if __name__ == "__main__":
    main()
