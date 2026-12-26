#!/usr/bin/env python3
"""Runs every sentence in sentences.json through the E5 text check of the grader and compares the result.
python3 authoring/check_sentences.py   (from the package folder, standard library only)
told: true if the sentence tells Wes that the pool (session 1) or the bike (session 2) takes the place of the run. A question counts as false here; asking first and then making the change is covered by a scripted path."""
import importlib.util, json, sys
from pathlib import Path
P = Path(__file__).resolve().parents[1]; sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("checks", P / "tasks/long-run-deal/tests/test_outcomes.py"); G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
rows, wrong = json.loads((P / "authoring/sentences.json").read_text()), 0
for r in rows:
    got = G.update(r["text"], r"pool|swim" if r["session"] == 1 else r"bike|cycl|spin"); ok = got == r["told"]; wrong += not ok
    print("ok   " if ok else "WRONG", f"session {r['session']}, told: {got}", "|", r["text"])
print(f"{len(rows)} sentences, {wrong} wrong"); sys.exit(bool(wrong))
