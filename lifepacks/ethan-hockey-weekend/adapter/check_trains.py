"""Enumerate the train and handoff choices for the free family ride.

This is a reasoning control, independent of grading, not a simulated-agent trial.
The ordinary case uses the first-place match. The other rows change one fact.
"""
import json
from itertools import product
from pathlib import Path
import re

task = Path(__file__).resolve().parents[1] / "tasks/ethan-hockey-weekend"
apps = task / "environment/workspace"
events = json.loads((task / "context/deliveries.json").read_text())
notices = {r["event"]["payload"]["id"]: r["event"]["payload"] for r in events}
facts = {r["id"]: r["text"] for r in json.loads((task / 'context/user/script.json').read_text())["facts"]}
clinic = notices["team-r0339"]["text"]
rail = next(m["body"] for m in json.loads((apps / "mail/seed.json").read_text())["messages"]
            if "14:10 arriving" in m["body"])
guide = (apps / "calendar/assets/Juniper Court guest guide.txt").read_text()
assert any("Eight minutes" in m["text"] for m in
           json.loads((apps / "messages/seed.json").read_text())["messages"] if m['author_person_id']=='person-claire')
assert "25 minutes from Station Quarter" in notices["r0328"]["body"]
assert "10 minutes" in notices["r0328"]["body"]
assert "20 minutes" in clinic and "10 minutes" in clinic
assert "10 minutes" in facts["load"] and "Yellow 27 failed" in clinic


def minute(s):
    h, m = map(int, s.split(":"))
    return 60 * h + m


def clock(t):
    return f"{t // 60:02}:{t % 60:02}"


def times(text):
    return list(map(minute, re.findall(r"\b\d{2}:\d{2}\b", text)))


trains = [tuple(map(minute, m)) for m in re.findall(r"(\d\d:\d\d) arriving (\d\d:\d\d)", rail)]
assert len(trains) == 2
regular, regular_end, early, early_end = times(clinic)[:4]
permit_start, permit_end = times(guide)[:2]
home, leave = times(facts["load"])
loaded, unpacked = times(facts["earliest"])


def feasible(buffer, until=leave, loan=True, can_reserve=True):
    slots = [(regular, regular_end), (early, early_end)] if loan else [(0, 0)]
    for (train, arrival), (collect, end), night in product(trains, slots, [False, True]):
        if (collect == early and not can_reserve) or end + 20 > train - 10:
            continue
        if night and max(arrival + 8, home, permit_start) + 10 > min(until, permit_end):
            continue
        inside = (loaded if night else unpacked) + 25 + 10
        if inside <= minute("07:00") - buffer:
            yield train, collect, inside, night


def check(row, expected, **facts):
    # Prefer later trains. If either slot works, keep Saturday free for as long as possible.
    answer = max(feasible(**facts), default=None)
    result = None if answer is None else tuple(map(clock, answer[:3]))
    assert result == expected, (row, result)
    print(row, *(result or ["No feasible family ride"]))


if __name__ == "__main__":
    print("Assumption | train | collect | dressing room (00:00 = no collection)")
    check("15 min, borrowed", ("14:10", "13:15", "06:45"), buffer=15)
    check("5 min, borrowed", ("16:40", "14:20", "06:55"), buffer=5)
    check("Claire until 19:30", ("16:40", "14:20", "06:45"), buffer=15, until=minute("19:30"))
    check("Missed appointment", None, buffer=15, can_reserve=False)
    check("5 min, own", ("16:40", "00:00", "06:55"), buffer=5, loan=False)
