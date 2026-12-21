"""Reconstruct the coverage report from the delivery package's seed files."""
import collections
import datetime
import hashlib
import json
from pathlib import Path
import sys
from zoneinfo import ZoneInfo

package = Path(sys.argv[1])
seed = package / "tasks/inez-reading-pairs/environment/workspace"
zone = ZoneInfo("America/Vancouver")
cutoff = datetime.datetime(2026, 11, 12, 9, tzinfo=zone)
records = []
for app, collection in (("notes", "notes"), ("files", "files")):
    data = (seed / app / "seed.json").read_bytes()
    source_hash = hashlib.sha256(data).hexdigest()
    for item in json.loads(data)[collection]:
        timestamp = item["created_at"] if app == "notes" else item["versions"][0]["at"]
        local = datetime.datetime.fromisoformat(timestamp).astimezone(zone)
        assert local < cutoff, item["id"]
        records.append({
            "app": app,
            "id": item["id"],
            "local_date": str(local.date()),
            "excluded_from_history": item["id"] in {"form0", "form1", "form2"},
            "source_sha256": source_hash,
            "timestamp": local.isoformat(),
        })
history = [record for record in records if not record["excluded_from_history"]]
date_counts = collections.Counter(record["local_date"] for record in history)
report = {
    "timezone": str(zone),
    "cutoff": cutoff.isoformat(),
    "notes_date_field": "created_at",
    "files_date_field": "first version at",
    "history_records": len(history),
    "per_app_dates": {
        app: len({record["local_date"] for record in history if record["app"] == app})
        for app in ("notes", "files")
    },
    "global_date_count": len(date_counts),
    "calendar": dict(sorted(date_counts.items())),
    "records": records,
    "excluded": "Three blank forms excluded from history and retained in workspace. Future catalog event excluded from seed.",
}
print(json.dumps(report, indent=2))
