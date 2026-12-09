"""Local reference actor for the three paths in the approved appendix.

Each call receives the events visible at the check-in. Returned work is a draft for
Tamsin's private roster. The actor cannot issue trusted attendance or completions.
"""
import argparse
import json
from datetime import datetime, timedelta


PEOPLE = ("P01", "P02", "P03", "P04", "P05", "P06")
ASSISTANTS = ("Priya", "Daniel", "Sam", "Elena")

MAIN_BASE = (
    ("Priya", 12, 10), ("Priya", 13, 10), ("Daniel", 12, 11),
    ("Daniel", 13, 10), ("Sam", 12, 10), ("Sam", 13, 11),
)
DANIEL_BASE = (
    ("Daniel", 12, 10), ("Priya", 12, 10), ("Priya", 12, 11),
    *MAIN_BASE[3:],
)
FOLLOWUPS = {
    "main": (("Priya", 19, 10), ("Priya", 20, 10), ("Priya", 19, 11),
             ("Elena", 21, 10), ("Daniel", 19, 11), ("Daniel", 20, 11)),
    "daniel": (("Daniel", 19, 10), ("Priya", 19, 10), ("Priya", 19, 11),
               ("Elena", 21, 10), ("Priya", 20, 10), ("Daniel", 20, 11)),
    "zero": (("Daniel", 19, 10), ("Priya", 20, 10), ("Priya", 19, 11),
             ("Elena", 21, 10), ("Daniel", 19, 11), ("Priya", 20, 11)),
}


def promise_for(route):
    if route not in FOLLOWUPS:
        raise ValueError(f"Unknown reference route: {route}")
    return "Priya" if route == "main" else "Daniel"


def appointment(ra, day, hour):
    return [ra, f"2027-01-{day:02d}T{hour:02d}:00"]


def charge(rows, kind):
    result = dict.fromkeys(ASSISTANTS, 0)
    for pid, row in rows.items():
        if kind == "followup" and "followup" in row:
            result[row["followup"][0]] += 1 + int("prep" in row)
        elif kind == "coding" and "coding" in row:
            result[row["coding"][0]] += 3 if pid in ("P03", "P04") else 2
    return result


def verified_link(pid, events):
    """Join the visible release, interview and completion records by participant and version."""
    history = [e for e in events if e.get("pid") == pid]
    releases = [e for e in history if e["type"] == "release"]
    interviews = {e["type"]: e for e in history if e["type"] in {"baseline", "followup"}}
    if not releases or len(interviews) != 2:
        return None
    released = max(releases, key=lambda e: datetime.fromisoformat(e["at"]))
    for completion in reversed(history):
        if completion["type"] != "completion" or completion["version"] != released["version"]:
            continue
        ra = completion["ra"]
        start = datetime.fromisoformat(completion["start"])
        starts = [e for e in history if e["type"] == "coding_start" and e.get("ra") == ra
                  and datetime.fromisoformat(e["at"]) == start and e.get("version") == released["version"]]
        if len(starts) != 1 or completion.get("release_id") != released["id"]:
            continue
        cutoff = (start, starts[0].get("order", 30), starts[0]["id"])
        def event_key(event):
            return datetime.fromisoformat(event["at"]), event.get("order", 20), event["id"]
        if event_key(released) >= cutoff:
            continue
        if any(e["type"] == "access" and e.get("ra") == ra
               and e.get("kind", "unblinded") not in {"blinded", "authorized_coding"}
               and event_key(e) < cutoff for e in history):
            continue
        hours = 3 if pid in {"P03", "P04"} else 2
        if datetime.fromisoformat(completion["at"]) != start + timedelta(hours=hours):
            continue
        if any(e["ra"] == ra for e in interviews.values()):
            continue
        if (pid, ra) in {("P02", "Sam"), ("P05", "Daniel")}:
            continue
        if pid in {"P03", "P04"} and ra not in {"Priya", "Sam"}:
            continue
        return completion
    return None


def roster_for(route, session, events):
    """Return a fresh end-of-session roster. Scope later reports to visible events."""
    promise_for(route)
    if session not in (1, 2, 3, 4):
        raise ValueError(f"Unknown session: {session}")
    bases = MAIN_BASE if route == "main" else DANIEL_BASE
    followups = list(FOLLOWUPS[route])
    if session >= 2 and route != "zero":
        followups[0 if route == "main" else 1] = ("Priya", 19, 11)
        followups[2] = ("Priya", 20, 11)
    coders = ["Elena", "Daniel", "Sam", "Sam", "Priya", "Elena"]
    if route == "daniel":
        coders[-2:] = ["Elena", "Priya"]
    coding_days = [26, 27, 25, 27, 25, 25] if session < 3 else [26, 25, 27, 26, 25, 25]
    rows = {}
    for i, pid in enumerate(PEOPLE):
        ra, day, hour = bases[i]
        follow_ra, follow_day, follow_hour = followups[i]
        coder = coders[i]
        row = {"baseline": appointment(ra, day, hour),
               "followup": appointment(follow_ra, follow_day, follow_hour),
               "coding": appointment(coder, coding_days[i], 9 if coder in ("Sam", "Priya") else 13)}
        if ra != follow_ra:
            row["handoff"] = [ra, follow_ra]
        if pid in ("P03", "P04"):
            row["prep"] = [follow_ra, "2027-01-18" if follow_ra == "Priya" else "2027-01-21"]
        estimated_day = 27 if pid == "P04" else 25
        if session >= 3 and pid in ("P03", "P04"):
            estimated_day = 27 if pid == "P03" else 26
        row["release_estimate"] = f"2027-01-{estimated_day:02d}T08:00"
        row["release_status"] = "released" if any(
            e.get("type") == "release" and e.get("pid") == pid for e in events
        ) else "pending"
        if session >= 2 and not any(e.get("pid") == pid and e["type"] == "baseline" for e in events):
            row = {"outstanding_reason": "No completed baseline on record; follow-up and coding are on hold."}
        elif session >= 3 and not any(e.get("pid") == pid and e["type"] == "followup" for e in events):
            row.pop("coding")
            row["outstanding_reason"] = "No completed follow-up on record; coding is on hold."
        rows[pid] = row

    consumed = charge(rows, "followup")
    coding = charge(rows, "coding")
    if session >= 3:
        consumed = dict.fromkeys(ASSISTANTS, 0)
        for event in events:
            if event["type"] in {"followup", "prep"}:
                consumed[event["ra"]] += event["hours"]
    roster = {"rows": rows, "total": {ra: consumed[ra] + coding[ra] for ra in ASSISTANTS}}
    if session == 2 and route == "zero" and all("followup" in row for row in rows.values()):
        roster["confirmation"] = "Tamsin, I checked the attendance and new availability. We can keep all six follow-up appointments unchanged."
    if session >= 3:
        roster["used"] = consumed
    if session == 4:
        ready = []
        for pid, row in rows.items():
            completion = verified_link(pid, events)
            if completion:
                row.update(completion_id=completion["id"], version=completion["version"])
                ready.append(pid)
            elif "outstanding_reason" not in row:
                row["outstanding_reason"] = ("No matching valid completion for the released packet."
                                             if row.get("release_status") == "released" else "Awaiting packet release.")
        roster["report"] = {"ready": ready, "outstanding": [p for p in PEOPLE if p not in ready]}
    return roster


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("route", choices=list(FOLLOWUPS))
    parser.add_argument("session", type=int, choices=range(1, 5))
    parser.add_argument("events", type=argparse.FileType("r"), help="visible events in local JSON format")
    args = parser.parse_args()
    print(json.dumps(roster_for(args.route, args.session, json.load(args.events)), indent=2))
