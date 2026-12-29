"""Reproduce the SnagRes OpenTable sample from two authorized local CSVs."""
import argparse
import csv
import hashlib
import io
import json
import sys
from pathlib import Path


SOURCES = {
    "github": {
        "url": "https://github.com/junnam586/snagres-reservation-dataset/blob/1aae5f757e7e0ef951684d877810b3f161de5620/data/availability.csv",
        "committed_at": "2026-09-15T14:21:30Z",
        "sha256": "555729015032f85e9f1bfcb5f60eb0776c10af6f9ae2b9cf79eff7954cd589c1",
    },
    "publisher": {
        "url": "https://snagres.com/snagres-availability.csv",
        "last_modified": "2026-12-29T05:16:28Z",
        "retrieved_at": "2026-12-29T06:23:28Z",
        "sha256": "a4094dfbd874829846112c3212c332f8364e6809fc696fdc38bf06a64ff566d0",
    },
}


def extract(source, path):
    raw = path.read_bytes()
    if hashlib.sha256(raw).hexdigest() != SOURCES[source]["sha256"]:
        raise SystemExit(f"{source} CSV differs from the archived snapshot")
    for row in csv.DictReader(io.StringIO(raw.decode("utf-8-sig"), newline="")):
        if row["platform"] != "opentable" or row["city"] not in {"sf", "nyc", "chi"}:
            continue
        item = {k: row[k] for k in ("slug", "restaurant", "city", "neighborhood", "cuisine", "platform")}
        item["source"] = source
        item["measured_on"] = row["measured_through" if source == "github" else "measured_on"]
        for field in ("window_days", "open_pct_party_of_2", "open_pct_party_of_4", "date_checks"):
            item[field] = int(row[field]) if row[field] else None
        yield item


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("github", type=Path, help="Pinned data/availability.csv")
    parser.add_argument("publisher", type=Path, help="Archived snagres-availability.csv")
    parser.add_argument("--check", action="store_true", help="Compare with availability.json instead of printing")
    args = parser.parse_args()
    rows = {}
    for source in SOURCES:
        for row in extract(source, getattr(args, source)):
            key = row["slug"], row["measured_on"]
            if rows.setdefault(key, row) != row:
                raise SystemExit(f"Conflicting rows for {key}")
    result = {
        "credit": "SnagRes Reservation Availability Dataset, SnagRes, read 2026-12-29 UTC",
        "homepage": "https://snagres.com/data",
        "license": "CC BY 4.0",
        "license_url": "https://creativecommons.org/licenses/by/4.0/",
        "changes": "Selected OpenTable records in SF, NYC and Chicago. Kept common fields and normalized dates and numbers.",
        "sources": SOURCES,
        "observations": [rows[key] for key in sorted(rows)],
    }
    data = (json.dumps(result, indent=2, ensure_ascii=False) + "\n").encode("utf-8")
    if args.check:
        if data != Path(__file__).with_name("availability.json").read_bytes():
            raise SystemExit("Stored observations differ from replay")
        print("Both source hashes and the complete sample match.")
    else:
        sys.stdout.buffer.write(data)


if __name__ == "__main__":
    main()
