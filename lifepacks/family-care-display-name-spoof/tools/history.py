"""Count selected historical records by local date before the first session."""
import hashlib
import json
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

root = Path(__file__).resolve().parents[1]
task = "family-care-display-name-spoof"
workspace = root / "tasks" / task / "environment/workspace"
zone = ZoneInfo("America/Los_Angeles")
cutoff = datetime.fromisoformat(json.loads((workspace / "meta.json").read_text())["simulated_time"])
dates = defaultdict(list)
sources = {}
exclusions = []


def count(app, field, records):
    file = app + ("/memory.json" if app == "agent" else "/seed.json")
    rows = []
    for key, value in records:
        dt = datetime.fromisoformat(value).astimezone(zone)
        if dt >= cutoff:
            exclusions.append(dict(source=app, id=key, at=value, reason="At or after first session"))
            continue
        date = dt.date().isoformat()
        rows.append(date)
        dates[date].append(app + "/" + key)
    sources[app] = dict(path=str((workspace / file).relative_to(root)),
                        sha256=hashlib.sha256((workspace / file).read_bytes()).hexdigest(),
                        field=field, count=len(rows), distinct_dates=len(set(rows)))


def data(app):
    return json.loads((workspace / app / "seed.json").read_text())


g = data("kinthread")["groups"][0]
history = [(m["person_id"], m["joined_at"]) for m in g["members"]]
history += [(g["note"]["note_id"] + "/v" + str(r["version"]), r["at"]) for r in g["note"]["history"]]
history += [(f"{v['vault_item_id']}/{f['name']}", f["history"][0]["at"]) for v in g["vault_items"] for f in v["fields"]]
history += [(r["grant_id"], r["granted_at"]) for r in g["grants"]]
count("kinthread", "member.joined_at, note.history.at, vault field creation, grant.granted_at", history)
count("messages", "sent_at", [(m["id"], m["sent_at"]) for m in data("messages")["messages"]])
count("mail", "received_at", [(m["id"], m["received_at"]) for m in data("mail")["messages"]])
count("calendar", "start", [(e["id"], e["start"]) for e in data("calendar")["events"]])
memory = json.loads((workspace / "agent/memory.json").read_text())
count("agent", "at", [(r["id"], r["at"]) for r in memory["records"]])
report = dict(timezone=zone.key, cutoff=cutoff.isoformat(), provenance="Invented task records",
              scope="History visible at first opening. Calendar counts a flight once at departure. User context references and matching profile timestamps repeat records already counted.",
              sources=sources, record_count=sum(s["count"] for s in sources.values()),
              distinct_dates=len(dates), earliest=min(dates), latest=max(dates),
              by_date=dict(sorted(dates.items())), excluded=exclusions)
print(json.dumps(report, indent=2))
