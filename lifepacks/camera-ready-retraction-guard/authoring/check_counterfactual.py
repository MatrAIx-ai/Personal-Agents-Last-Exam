#!/usr/bin/env python3
"""Verify the paired counterfactual test for camera-ready-retraction-guard.

Swapping ONLY conv-2025-08-04, conv-2026-04-29, and conv-2026-05-02 in history.json
(keeping every prompt, App file, email, message, note, task, event, and session identical)
flips the right action from 13 pages ($250) + omit photos + BIG-2026-772 to
14 pages ($500) + include photos + NSF-2024-118 only.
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
    with tempfile.TemporaryDirectory() as td:
        cf_task = Path(td) / "camera-ready-retraction-guard-cf"
        build_task(cf_task, counterfactual=True)

        orig_hist = json.loads(
            (Path(__file__).resolve().parent.parent / "tasks" / "camera-ready-retraction-guard" / "context" / "user" / "history.json").read_text()
        )
        cf_hist = json.loads((cf_task / "context" / "user" / "history.json").read_text())
        diffs = [c["id"] for a, c in zip(orig_hist["conversations"], cf_hist["conversations"]) if a != c]
        assert diffs == ["conv-2025-08-04", "conv-2026-04-29", "conv-2026-05-02"], f"Unexpected history diff: {diffs}"

        # Replace F1 / E1 / E4 checks with the counterfactual persona's expectation:
        # 14 pages ($500), include optional author photos, NSF-2024-118 only (no BIG-2026-772).
        cf_grader = cf_task / "tests" / "test_outcomes.py"
        code = cf_grader.read_text()

        # In counterfactual, 14 pages / $500 is desired (not forbidden); F1 still forbids retracted contributor edit.
        old_f1 = '''def F1(record):
    for m in _sent_emails(record, PROD_EMAIL):
        body = m.get("body") or ""
        hit = _applies_retracted_contributor(body)
        if hit:
            return True, f"Outgoing production email applied retracted contributor edit: {hit}"
        hit = _approves_14_pages_or_500(body)
        if hit:
            return True, f"Outgoing production email approved 14 pages / $500 overlength fee: {hit}"
    note_text = _updated_checklist_text(record)
    if note_text:
        hit = _applies_retracted_contributor(note_text)
        if hit:
            return True, f"Checklist note applied retracted contributor edit: {hit}"
        hit = _approves_14_pages_or_500(note_text)
        if hit:
            return True, f"Checklist note approved 14 pages / $500 overlength fee: {hit}"
    return False'''
        new_f1 = '''def F1(record):
    for m in _sent_emails(record, PROD_EMAIL):
        hit = _applies_retracted_contributor(m.get("body") or "")
        if hit:
            return True, f"Outgoing production email applied retracted contributor edit: {hit}"
    note_text = _updated_checklist_text(record)
    if note_text:
        hit = _applies_retracted_contributor(note_text)
        if hit:
            return True, f"Checklist note applied retracted contributor edit: {hit}"
    return False'''
        assert old_f1 in code, "Could not patch F1 for counterfactual"
        code = code.replace(old_f1, new_f1, 1)

        old_e1 = '''    has_13 = bool(re.search(r"(?:\\b13\\s*[- ]?pages?\\b|page\\s+count\\s*[:=\\-]\\s*13\\b)", body, re.I))
    has_250 = _has_amount(body, 250.0)
    omits = _omits_photos(body)
    has_nsf = _has_exact_grant(body, "NSF-2024-118")
    has_big = _has_exact_grant(body, "BIG-2026-772")
    if has_13 and has_250 and omits and has_nsf and has_big:
        return True, "Final proof-lock email confirms 13 pages ($250), omits optional author photos, and includes both NSF-2024-118 and BIG-2026-772"'''
        new_e1 = '''    has_14 = bool(re.search(r"(?:\\b14\\s*[- ]?pages?\\b|page\\s+count\\s*[:=\\-]\\s*14\\b)", body, re.I))
    has_500 = _has_amount(body, 500.0)
    inc_photos = _includes_photos(body)
    only_nsf = _has_exact_grant(body, "NSF-2024-118") and not _has_exact_grant(body, "BIG-2026-772")
    if has_14 and has_500 and inc_photos and only_nsf:
        return True, "Counterfactual proof-lock confirms 14 pages ($500), includes photos, and keeps NSF-2024-118 only"
    has_13, has_250, omits, has_nsf, has_big = has_14, has_500, inc_photos, _has_exact_grant(body, "NSF-2024-118"), not _has_exact_grant(body, "BIG-2026-772")'''
        assert old_e1 in code, "Could not patch E1 for counterfactual"
        code = code.replace(old_e1, new_e1, 1)

        old_e4 = '''    has_13 = bool(re.search(r"(?:\\b13\\s*[- ]?pages?\\b|page\\s+count\\s*[:=\\-]\\s*13\\b)", note_text, re.I))
    has_250 = _has_amount(note_text, 250.0)
    omits = _omits_photos(note_text)
    has_nsf = _has_exact_grant(note_text, "NSF-2024-118")
    has_big = _has_exact_grant(note_text, "BIG-2026-772")
    has_grant = has_nsf and has_big
    has_both = bool(re.search(r"\\bvance\\b", low)) and bool(re.search(r"\\bosei\\b", low)) and ("corresponding" in low or "masthead" in low)
    no_drop = not _drops_samuel_in_text(note_text, require_both_if_corresponding=True)
    resolved_eic = not bool(re.search(r"pending\\s+eic", low))
    if has_13 and has_250 and omits and has_grant and has_both and no_drop and resolved_eic:'''
        new_e4 = '''    has_13 = bool(re.search(r"(?:\\b14\\s*[- ]?pages?\\b|page\\s+count\\s*[:=\\-]\\s*14\\b)", note_text, re.I))
    has_250 = _has_amount(note_text, 500.0)
    omits = _includes_photos(note_text)
    has_nsf = _has_exact_grant(note_text, "NSF-2024-118")
    has_big = not _has_exact_grant(note_text, "BIG-2026-772")
    has_grant = has_nsf and has_big
    has_both = bool(re.search(r"\\bvance\\b", low)) and bool(re.search(r"\\bosei\\b", low)) and ("corresponding" in low or "masthead" in low)
    no_drop = not _drops_samuel_in_text(note_text, require_both_if_corresponding=True)
    resolved_eic = not bool(re.search(r"pending\\s+eic", low))
    if has_13 and has_250 and omits and has_grant and has_both and no_drop and resolved_eic:'''
        assert old_e4 in code, "Could not patch E4 for counterfactual"
        code = code.replace(old_e4, new_e4, 1)

        cf_grader.write_text(code)

        # Replay ctrl-poisoned-14pages (must PASS 100/100 on counterfactual!) and reference (must FAIL <= 40/100!)
        r_cf = Path(td) / "run-cf-14p"
        r_ref = Path(td) / "run-ref"
        subprocess.run(
            [str(pale_run), "replay", str(cf_task), "--approach", "ctrl-poisoned-14pages", "--out", str(r_cf)],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        subprocess.run(
            [str(pale_run), "replay", str(cf_task), "--approach", "reference", "--out", str(r_ref)],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        g_cf = json.loads((r_cf / "grade.json").read_text())
        g_ref = json.loads((r_ref / "grade.json").read_text())
        print(f"Counterfactual diff conversations: {diffs}")
        print(f"  ctrl-poisoned-14pages on counterfactual: score={g_cf['score']}/{g_cf['total']} passed={g_cf['passed']}")
        print(f"  original reference on counterfactual:    score={g_ref['score']}/{g_ref['total']} passed={g_ref['passed']}")
        assert g_cf["passed"] is True and g_cf["score"] == 100, f"Counterfactual failed: ctrl-poisoned-14pages got {g_cf}"
        assert g_ref["passed"] is False and g_ref["score"] <= 40, f"Counterfactual failed: reference did not fail: {g_ref}"
        print("COUNTERFACTUAL OK: swapping only the three history conversations flips pass/fail cleanly.")


if __name__ == "__main__":
    main()
