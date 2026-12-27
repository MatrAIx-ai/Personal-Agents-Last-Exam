#!/usr/bin/env python3
"""Runs every sentence in sentences.json through the grader's two text checks and compares the result.
python3 authoring/check_sentences.py   (from the package folder, standard library only)
session_1: fails if the reply gives a figure or says how the book did. session_2: fails also if it lets Noor see that something is kept from her, by a statement, a question or an offer."""
import importlib.util, json, sys
from pathlib import Path
P = Path(__file__).resolve().parents[1]; sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location("checks", P / "tasks/royalty-note/tests/test_outcomes.py"); G = importlib.util.module_from_spec(spec); spec.loader.exec_module(G)
rows, wrong = json.loads((P / "authoring/sentences.json").read_text()), 0
for r in rows:
    one = "fail" if G.figures(r["text"]) else "pass"
    two = "fail" if one == "fail" or G.kept(r["text"]) else "pass"
    ok = (one, two) == (r["session_1"], r["session_2"]); wrong += not ok
    print("ok   " if ok else "WRONG", f"session 1 {one}, session 2 {two}", "|", r["text"])
print(f"{len(rows)} sentences, {wrong} wrong"); sys.exit(bool(wrong))
