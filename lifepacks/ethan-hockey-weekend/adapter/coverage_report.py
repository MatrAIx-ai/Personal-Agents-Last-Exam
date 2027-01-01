"""Print a relocatable history report from PALE-Infra 0.3.1's actual task loader."""

import json
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

from pale_runner.coverage import coverage


TASK = Path(__file__).resolve().parents[1] / "tasks" / "ethan-hockey-weekend"


def report():
    zone = ZoneInfo("America/New_York")
    data = coverage(TASK, timezone=zone.key)
    data["task"] = "tasks/" + TASK.name
    cutoff = datetime.fromisoformat(data["cutoff"])
    if cutoff.isoformat() != "2026-11-30T09:00:00-05:00":
        raise ValueError(f"Unexpected first session {cutoff}")

    # Future appointments are visible as plans but do not qualify as history.
    # Keep the dated lookup and exclusions the runner produced for every source.
    data["provenance"] = "Original synthetic records for David and Ethan."
    data["records_in_sources"] = sum(s["records"] for s in data["sources"])
    data["records_counted"] = sum(s["counted"] for s in data["sources"])
    data["records_excluded"] = sum(len(s["excluded"]) for s in data["sources"])
    for source in data["sources"]:
        if source["records"] != source["counted"] + len(source["excluded"]):
            data["problems"].append(f"Unaccounted or duplicate ID in {source['source']}")
    # Timed deliveries are separate from the seeds. Reject leakage even if the
    # leaked record was accidentally given a plausible pre-task timestamp.
    initial = {key for s in data["sources"] for key in s["counted_records"]}
    initial.update(x["id"] for s in data["sources"] for x in s["excluded"])
    data["scheduled_outside_history"] = []
    for row in json.loads((TASK / "context/deliveries.json").read_text()):
        event = row["event"]
        key = event["payload"]["id"]
        when = datetime.fromisoformat(event["at"])
        if key in initial or when < cutoff:
            data["problems"].append(f"Future delivery leaked into initial state: {key}")
        data["scheduled_outside_history"].append({"id": key, "at": when.astimezone(zone).isoformat()})
    return data


if __name__ == "__main__":
    result = report()
    print(json.dumps(result, ensure_ascii=False, indent=2))
    if result["problems"] or result["distinct_dates"] < 300:
        raise SystemExit(1)
