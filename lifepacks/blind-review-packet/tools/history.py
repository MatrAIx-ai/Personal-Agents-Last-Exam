"""Count pre-session dates in the five seeded Apps and verify their restored state."""

import argparse
from collections import Counter
from datetime import datetime
import gzip
import json
from pathlib import Path
from zoneinfo import ZoneInfo

from study import SOURCE, hash_file, read, write

SOURCES = {"mail": ("messages", "received_at"), "messages": ("messages", "created_at"),
           "files": ("files", "created_at"), "notes": ("notes", "created_at"), "tasks": ("tasks", "created_at")}


def report(trace):
    timeline = read(SOURCE / "context/timeline.yaml")
    zone = ZoneInfo(timeline["timezone"])
    cutoff = datetime.fromisoformat(timeline["initial_time"])
    counts = Counter()
    sources = {}
    with gzip.open(trace, "rt", encoding="utf-8") as stream:
        initial = json.load(stream)["initial"]
    assert datetime.fromisoformat(initial["at"]) == cutoff
    for app, (collection, field) in SOURCES.items():
        path = SOURCE / "environment/workspace" / app / "seed.json"
        raw = read(path)[collection]
        loaded = {row["id"]: row for row in initial["apps"][app]["data"][collection]}
        assert len(raw) == len(loaded) and {row["id"] for row in raw} == set(loaded)
        included, excluded = {}, {}
        for row in raw:
            record = loaded[row["id"]]
            assert record[field] == row[field], row["id"]
            stamp = datetime.fromisoformat(row[field])
            if stamp.tzinfo is None:
                raise ValueError(f"Missing offset for {app}/{row['id']}")
            if stamp >= cutoff:
                excluded[row["id"]] = "At or after the first session"
            else:
                day = stamp.astimezone(zone).date().isoformat()
                included[row["id"]] = day
                counts[day] += 1
        sources[app] = {"seed": str(path.relative_to(SOURCE)), "sha256": hash_file(path),
                        "date_field": field, "available_initial_rows": len(loaded), "included": included,
                        "distinct_dates": len(set(included.values())), "excluded": excluded}
    dates = sorted(counts)
    script = read(SOURCE / "context/user/script.json")
    messages = initial["apps"]["messages"]["data"]["messages"]
    assert sum(row.get("text") == script["recording_account"] for row in messages) == 1
    return {"cutoff": timeline["initial_time"], "zone": timeline["timezone"], "date_breakdown": dict(sorted(counts.items())),
            "distinct_local_dates": len(dates), "included_rows": sum(counts.values()), "first": dates[0], "last": dates[-1],
            "scope": "Task-selected, synthetic July-to-November history visible at the first session. Signed returns generated after the opening are excluded.",
            "provenance": "Authored fictional records. Mail uses receipt times. Other Apps use creation times. Each record is counted once. The union deduplicates dates across Apps.",
            "loading_check": "Stable record IDs and timestamps match a real first-session Harbor snapshot. The Messages row contains Ren's selected recording account.",
            "primary_script_sha256": hash_file(SOURCE / "context/user/script.json"), "retained_trace_sha256": hash_file(trace),
            "sources": sources}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("trace", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    write(args.output, report(args.trace))
