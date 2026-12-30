"""Audit all loaded history, excluding scheduled future events. Run before repacking."""
from collections import Counter
from datetime import datetime
from hashlib import sha256
from pathlib import Path
from zoneinfo import ZoneInfo
import json

pkg = Path(__file__).resolve().parents[1]
task = pkg / "tasks" / pkg.name
meta = json.loads((task / "environment/workspace/meta.json").read_text())
cutoff = datetime.fromisoformat(meta["simulated_time"])
tz = ZoneInfo(meta["timezone"])
report = {"schema":"pale.history/1", "timezone":tz.key, "before":cutoff.isoformat(),
          "provenance":"Fictional records only. Counts include the active scenario records available before opening.",
          "sources":{}, "excluded":[]}
dates = Counter()
event = json.loads((task/"context/events/update.json").read_text())
assert datetime.fromisoformat(event["at"]) > cutoff
for app in meta["apps"]:
    key = app["app_id"]
    path = task / "environment/workspace" / key / "seed.json"
    content = path.read_bytes()
    root, stamp = {"mail":("messages","received_at"),"calendar":("events","start"),
                   "notes":("notes","created_at"),"messages":("messages","sent_at")}[key]
    items = json.loads(content)[root]
    assert len({r["id"] for r in items}) == len(items)
    per = Counter()
    for item in items:
        dt = datetime.fromisoformat(item[stamp])
        assert dt.tzinfo and dt.astimezone(tz).isoformat() == item[stamp], item["id"]
        if key == "mail":
            assert item["id"] != event["payload"]["id"] and item["body"]!=event["payload"]["body"]
        if dt >= cutoff:
            assert key == "calendar" and item["id"]=="office-hour"
            report["excluded"].append({"id":item["id"], "reason":"Future appointment"})
            continue
        per[dt.date().isoformat()] += 1
    dates.update(per)
    report["sources"][key] = {"file":str(path.relative_to(pkg)), "sha256":sha256(content).hexdigest(),
        "id_field":root+"[].id", "date_field":root+"[]."+stamp, "loaded":len(items),
        "history":sum(per.values()), "distinct_dates":len(per), "first":min(per),"last":max(per)}
report.update(first=min(dates),last=max(dates),records=sum(dates.values()),distinct_dates=len(dates),
              prior_full_dates=sum(k < cutoff.date().isoformat() for k in dates),
              counts_by_date=dict(sorted(dates.items())))
assert report["prior_full_dates"]==300
print(json.dumps(report,indent=2))
