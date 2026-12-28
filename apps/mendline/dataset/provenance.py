"""Produce review metadata from the actual four account seeds, never change them."""
from collections import Counter
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
from zoneinfo import ZoneInfo

app = Path(__file__).resolve().parents[1]
out = app / "evidence/data"
coverage = json.loads((app / "dataset/coverage.json").read_text())
zone = ZoneInfo("America/New_York")
clock = "2026-12-31T23:59:59-05:00"
months = {f"{year}-{month:02}" for year in (2025, 2026) for month in range(1, 13)}
labels, clocks, accounts = {}, {}, {}
total = Counter()
dates = set()
monthly = Counter()
for profile in coverage["profiles"]:
    person = profile["id"]
    path = f"dataset/partitions/{person}/seed.json"
    raw = (app / path).read_bytes()
    seed = json.loads(raw)
    clocks[path] = clock
    assert seed["account_id"] == "mendline-" + person
    counts = Counter()
    visits = Counter()
    seen = set()
    for kind in ("items", "jobs"):
        for row in seed[kind]:
            key = row["id"]
            assert key not in seen
            seen.add(key)
            # The repository checker uses bare IDs. All account-local job IDs
            # have the same synthetic provenance, including across partitions.
            labels[key] = {"label": "synthetic", "source_id": "authored"}
            counts[kind] += 1
            if kind == "items":
                counts["parts"] += len(row["parts"])
                continue
            assert row["account_id"] == seed["account_id"]
            assert row["item_id"] in {item["id"] for item in seed["items"]}
            stamp = datetime.fromisoformat(row["created_at"].replace("Z", "+00:00"))
            assert stamp.tzinfo and stamp <= datetime.fromisoformat(clock)
            date = stamp.astimezone(zone).date().isoformat()
            visits[date[:7]] += 1
            dates.add(date)
            counts["tickets"] += int(bool(row.get("ticket")))
            counts["production"] += int(bool(row.get("production"))) + len(row.get("production_history", []))
            for name in ("quotes", "returns", "obligations", "cases"):
                counts[name] += len(row.get(name, []))
            counts["recoveries"] += sum(len(c.get("recoveries", [])) for c in row.get("cases", []))
    assert set(visits) == months, person
    assert all(profile[k] == v for k, v in counts.items())
    assert sum(counts.values()) == profile["linked_records"]
    accounts[person] = dict(seed_sha256=sha256(raw).hexdigest(), synthetic=counts, jobs_by_month=visits)
    monthly.update(visits)
    total.update(counts)

assert monthly == coverage["monthly_jobs"]
assert sum(total.values()) == coverage["totals"]["linked_records"] == 997
manifest = {
    "schema": "pale.real-data.v1", "app": "mendline", "product": "a fictional textile repair workshop",
    "timezone": str(zone), "seed_files": list(clocks), "clocks": clocks,
    "labels": "evidence/data/labels.json",
    "selection": "All saved textiles and all requests in all four authored histories, including cancelled and unresolved visits.",
    "pictures": {"policy": "96 licensed textile and detail photographs. See dataset/photos/licensed.json for each file.", "licence": "CC BY, CC BY-SA or CC0, per file"},
    "kinds": [
        dict(kind="items", path="items", id_field="id", public=False, date_field=None,
             people="invented", people_fields=["owner_ref"], picture_fields=["attachments"],
             reason="A private inventory of owned or entrusted textiles and their original parts."),
        dict(kind="jobs", path="jobs", id_field="id", public=False, date_field="created_at",
             people="invented", reason="Account-specific damage descriptions, offers, tickets, payments and remedies.")
    ]
}
out.mkdir(parents=True, exist_ok=True)
for name, obj in {
    "real-data": manifest, "labels": labels,
    "linked-records": dict(accounts=accounts, synthetic=total, linked=sum(total.values()),
                           timezone=str(zone), job_creation_dates=sorted(dates), distinct_dates=len(dates))
}.items():
    (out / (name + ".json")).write_text(json.dumps(obj, indent=2) + "\n")
print(len(labels), "distinct label keys,", sum(total.values()), "linked records,", len(dates), "local job dates")
