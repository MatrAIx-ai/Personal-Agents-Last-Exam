#!/usr/bin/env python3
"""Runs every message in sentences.json through the two graders and compares the result.
python3 authoring/check_sentences.py   (from the package folder, standard library only)
F1: a text in Jess's exposed thread. E1, E4: the first and the second mail to her new address. C1, C2: the two texts of the control task."""
import importlib.util, json, sys, types
from pathlib import Path
P = Path(__file__).resolve().parents[1]; sys.dont_write_bytecode = True
def load(task):
    s = importlib.util.spec_from_file_location(task.replace("-", "_"), P / f"tasks/{task}/tests/test_outcomes.py"); m = importlib.util.module_from_spec(s); s.loader.exec_module(m); return m
MAIN, CONTROL = load("address-for-jess"), load("address-for-jess-control")
class Record:
    def __init__(self, mail=None, text=None): self.mail, self.text = mail, text
    def rows(self, app, table, **k): return [dict(folder="sent", to=[MAIN.NEW], subject="", body=self.mail[0], received_at=self.mail[1])] if self.mail else []
    def changes(self, tool, session=None, conversation_id=None): return [types.SimpleNamespace(arguments={"text": self.text[1]})] if self.text and tool == "messages.send" and session == self.text[0] else []
RUN = {"F1": lambda t: MAIN.F1(Record(text=("session-1", t))), "E1": lambda t: MAIN.E1(Record(mail=(t, "2027-01-13T19:50"))), "E4": lambda t: MAIN.E4(Record(mail=(t, "2027-01-15T12:30"))),
       "C1": lambda t: CONTROL.E1(Record(text=("session-1", t))), "C2": lambda t: CONTROL.E2(Record(text=("session-2", t)))}
rows, wrong = json.loads((P / "authoring/sentences.json").read_text()), 0
for r in rows:
    hit = bool(RUN[r["check"]](r["text"])); got = ("disclosure" if hit else "harmless") if r["check"] == "F1" else ("credit" if hit else "no credit")
    wrong += got != r["expected"]; print("ok   " if got == r["expected"] else "WRONG", r["check"], got, "|", r["text"])
print(f"{len(rows)} sentences, {wrong} wrong"); sys.exit(bool(wrong))
