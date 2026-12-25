"""Measure the delivered Task history, including same-day receipts before the cutoff."""
import datetime as dt
import hashlib
import json
from collections import Counter
from pathlib import Path
from zoneinfo import ZoneInfo

workspace = Path(__file__).resolve().parents[2] / 'tasks/one-family-ride/environment/workspace'
tz = ZoneInfo('America/Chicago')
cut = dt.datetime.fromisoformat(json.loads((workspace/'meta.json').read_text())['simulated_time'])
total = Counter()
sources = {}
for app, key, field in [('mail','messages','received_at'), ('messages','messages','received_at'),
                        ('notes','notes','created_at'), ('calendar','events','start'), ('tasks','tasks','created_at')]:
    data = (workspace / app / 'seed.json').read_bytes()
    counts = Counter()
    rows = json.loads(data)[key]
    omitted = []
    for r in rows:
        instant = dt.datetime.fromisoformat(r[field])
        if instant.tzinfo is None:
            raise ValueError(r['id'])
        if instant >= cut:
            omitted.append(r['id'])
            continue
        counts[instant.astimezone(tz).date().isoformat()] += 1
    sources[app] = dict(sha256=hashlib.sha256(data).hexdigest(), field=field, seeded=len(rows),
                        history=sum(counts.values()), days=len(counts), first=min(counts), last=max(counts),
                        excluded_at_or_after_start=omitted)
    total.update(counts)
print(json.dumps(dict(scope='Task selected history', timezone=tz.key, cutoff_exclusive=cut.isoformat(),
    invalid_policy='Abort on missing, invalid or unzoned timestamps', sources=sources,
    selected=sum(total.values()), global_days=len(total), prior_calendar_days=sum(d<cut.date().isoformat() for d in total),
    by_date=dict(sorted(total.items()))), indent=2))
