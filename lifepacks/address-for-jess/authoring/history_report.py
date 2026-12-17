#!/usr/bin/env python3
"""Counts the distinct dates of the history a task loads before its first session.
python3 history_report.py <task-dir>   (standard library only)"""
import collections, hashlib, json, re, sys
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo
T = Path(sys.argv[1]); W = T / "environment/workspace"
tl = (T / "context/timeline.yaml").read_text()
tz = ZoneInfo(re.search(r"^timezone: (\S+)", tl, re.M)[1]); cut = datetime.fromisoformat(re.search(r'^    at: "([^"]+)"', tl, re.M)[1])
SRC = {"messages": ("messages", "sent_at"), "mail": ("messages", "received_at")}
out = {"time_zone": str(tz), "cutoff_first_session": cut.isoformat(), "sources": {}}; every = collections.Counter(); months = collections.Counter()
for app, (table, field) in SRC.items():
    f = W / app / "seed.json"
    if not f.exists(): continue
    rows = json.loads(f.read_text())[table]; days = collections.Counter(); late = 0
    for r in rows:
        at = datetime.fromisoformat(r[field]).astimezone(tz)
        if at >= cut: late += 1
        else: days[str(at.date())] += 1
    every += days
    out["sources"][app] = {"file": str(f.relative_to(T)), "sha256": hashlib.sha256(f.read_bytes()).hexdigest(), "date_field": field, "records": len(rows), "at_or_after_cutoff": late, "distinct_dates": len(days)}
for d, n in every.items(): months[d[:7]] += 1
out.update(records=sum(every.values()), distinct_dates=len(every), earliest=min(every), latest=max(every), distinct_dates_by_month=dict(sorted(months.items())), records_by_date=dict(sorted(every.items())),
           not_counted="Calendar entries: they are scheduled events, not dated interactions.")
json.dump(out, sys.stdout, indent=1); print()
