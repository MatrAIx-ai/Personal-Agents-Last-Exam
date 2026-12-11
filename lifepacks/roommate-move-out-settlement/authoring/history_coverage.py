"""History coverage report (LifePack: "Task history depth"). Counts the seeded records of each App and the distinct
local dates they carry before the first session, and the records that arrive later as events.

    python authoring/history_coverage.py [OUT.json]
"""
import glob, json, os, sys
from collections import Counter

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "roommate-move-out-settlement")
START = "2027-05-24T20:00:00-05:00"
# The timestamp that dates each kind of record (all stored with the -05:00/-06:00 local offset, so the date prefix is local).
FIELDS = {"messages": ("messages", "sent_at"), "mail": ("messages", "received_at"), "notes": ("notes", "created_at"),
          "calendar": ("events", "start"), "files": ("files", "created_at"), "tasks": ("tasks", "created_at"), "contacts": ("contacts", "created_at")}


def main():
    dates, per_app = set(), {}
    for app, (key, field) in FIELDS.items():
        seed = json.load(open(os.path.join(TASK, "environment", "workspace", app, "seed.json"), encoding="utf-8"))
        app_dates = {r[field][:10] for r in seed[key] if r.get(field) and r[field] < START}
        per_app[app] = {"records": len(seed[key]), "distinct_dates": len(app_dates)}
        dates |= app_dates
    events = [json.load(open(p, encoding="utf-8")) for p in glob.glob(os.path.join(TASK, "context", "events", "*.json"))]
    report = {
        "task_id": "roommate-move-out-settlement",
        "first_session": START,
        "seeded": per_app,
        "distinct_dates_before_first_session": len(dates),
        "first_date": min(dates), "last_date": max(dates),
        "events_after_start": {"records": len(events), "by_operation": dict(Counter(e["operation"] for e in events)),
                               "distinct_dates": len({e["at"][:10] for e in events})},
        "method": "Distinct YYYY-MM-DD prefixes of each seeded record's dating field (FIELDS in this script) before the first session.",
    }
    text = json.dumps(report, indent=2) + "\n"
    if len(sys.argv) > 1:
        open(sys.argv[1], "w", encoding="utf-8", newline="\n").write(text)
    print(text, end="")


if __name__ == "__main__":
    main()
