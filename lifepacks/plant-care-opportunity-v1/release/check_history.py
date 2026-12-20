"""Rebuild or verify the pre-session history report from public LifePack records.

Run python3 -B release/check_history.py [--write] from the package root.
Requires Python 3.11+ and the system IANA time-zone database. No network or key.
"""
from __future__ import annotations

import argparse
import copy
import hashlib
import json
from collections import Counter, defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/plant-care-opportunity"
EV = ROOT / "demo/plant-care-opportunity/evidence"
REPORT = EV / "history-depth.json"
# Some minimal Linux tzdata installs omit the backward-compatible alias.
DECLARED_ZONE = "America/Indianapolis"
ZONE = ZoneInfo("America/Indiana/Indianapolis")
VARIANTS = ("main", "history_swap")
TARGETS = ({"P17": 120, "P23": 60, "P41": 60}, {"P17": 60, "P23": 120, "P41": 60})


def require(ok, message):
    if not ok:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_bytes())


def digest(data):
    return hashlib.sha256(data).hexdigest()


def local(value):
    instant = datetime.fromisoformat(value)
    require(instant.utcoffset() is not None, f"Offset required for {value}")
    return instant.astimezone(ZONE)


def by_id(items):
    result = {item["id"]: item for item in items}
    require(len(result) == len(items) and all(result), "Duplicate or missing identity")
    return result


def inspect_seed(seed, expected, opening, binding):
    require(all(seed[k] == binding[k] for k in ("account_id", "owner_person_id")), "Notes binding")
    mapped = {}
    for note_id, note in by_id(seed["notes"]).items():
        record = json.loads(note["body"])
        key = record["id"]
        require(key not in mapped and record == expected.get(key), f"Unexpected Notes record {key}")
        require(note["account_id"] == binding["account_id"] and not note["trashed"], f"Hidden note {key}")
        at = local(record["date"])
        require(at == local(note["created_at"]) and at < opening, f"History cutoff or timestamp mismatch for {key}")
        mapped[key] = {"note_id": note_id, "local_time": at.isoformat(), "source": record["source"]}
    require(mapped.keys() == expected.keys(), "Notes are missing records from the authorized catalog")
    return mapped


def check_loading(seeds, hashes, sessions):
    """Verify the seed link and actual Notes contents after both sessions of each valid model run."""
    runs = defaultdict(list)
    for row in read(EV / "manifest.json")["attempts"]:
        if not row["valid"]:
            continue
        variant, run_id = row["variant"], row["run_id"]
        path = (EV / row["path"]).resolve()
        require(path.is_relative_to((EV / "runs").resolve()), "Expected local public run artifacts")
        item = read(path)
        require(item["variant"] == variant and item["valid"], f"Incorrect history in {run_id}")
        require(len(item["sessions"]) == len(item["snapshots"]) == 2, f"Session count in {run_id}")
        seed = by_id(seeds[variant]["notes"])
        for expected, session, snapshot in zip(sessions, item["sessions"], item["snapshots"], strict=True):
            require(session["opening"]["current_request"] == expected["request"], f"Request changed in {run_id}")
            require(snapshot["notes_seed_sha256"] == hashes[variant], f"Seed digest in {run_id}")
            app = snapshot["official_apps"]["notes"]
            require(app["initial_virtual_now"] == sessions[0]["at"], f"Initial clock in {run_id}")
            # The live catalog also holds files, messages and conversations created during the episode.
            actual = by_id([n for n in app["data"]["notes"]
                            if local(n["created_at"]) < local(sessions[0]["at"])])
            require(actual.keys() == seed.keys(), f"Loaded Notes IDs in {run_id}")
            for note_id, note in seed.items():
                loaded = actual[note_id]
                require(loaded["created_at"] == note["created_at"], f"Loaded timestamp in {run_id} at {note_id}")
                # Eli's service order is mutable. Check the actual initial revision, never its later status.
                first = next((r for r in loaded["revisions"] if r["at"] == note["created_at"]), loaded)
                require(json.loads(first["body"]) == json.loads(note["body"]),
                        f"Loaded history mismatch in {run_id} at {note_id}")
        runs[variant].append(run_id)
    require(set(runs) == set(VARIANTS), "Missing model evidence for one of the histories")
    return {variant: sorted(ids) for variant, ids in runs.items()}


def build_report():
    context = TASK / "context"
    workspace = TASK / "environment/workspace"
    history = read(context / "user/history.json")
    timeline = read(context / "timeline.yaml")  # The adapter uses the JSON subset of YAML.
    sessions = read(context / "user/script.json")["sessions"]
    meta = read(workspace / "meta.json")
    binding = read(workspace / "notes/binding.json")
    require(binding["app_id"] == "notes" and binding["account_id"] == "notes-nora", "Wrong account")
    require(timeline["timezone"] == meta["timezone"] == DECLARED_ZONE, "Unexpected time zone")
    require(timeline["sessions"] == sessions and len(sessions) == 2, "Inconsistent user timeline")
    require(timeline["start"] == meta["virtual_now"] == sessions[0]["at"] == "2026-12-10T10:00:00-05:00",
            "Unexpected opening")
    opening = local(timeline["start"])
    main = by_id(history["records"])
    swap = copy.deepcopy(main)
    swap["care-targets"]["body"]["targets_ml"] = TARGETS[1]
    require(main["care-targets"]["body"]["targets_ml"] == TARGETS[0], "Unexpected main doses")
    require(history["variant_overrides"]["history_swap"] == {
        "record_id": "care-targets", "field": "body.targets_ml", "value": TARGETS[1]}, "History override")
    seeds = read(EV / "notes-seeds.json")
    mapped = inspect_seed(seeds["main"], main, opening, binding)
    require(inspect_seed(seeds["history_swap"], swap, opening, binding) == mapped, "History mapping changed")
    hashes = {v: digest(json.dumps(seeds[v], sort_keys=True, ensure_ascii=False, separators=(",", ":")).encode())
              for v in VARIANTS}
    dates = Counter()
    sources = defaultdict(Counter)
    for row in mapped.values():
        day = row["local_time"][:10]
        dates[day] += 1
        sources[row["source"]][day] += 1
    require((sum(dates.values()), len(dates)) == (26, 12), "Approved coverage changed")
    handover = {
        "handover-service": "2026-12-02T12:00:00-05:00",
        "history-authorization": "2026-12-09T18:00:00-05:00",
        "handover-request": "2026-12-09T19:10:00-05:00",
    }
    for key, at in handover.items():
        require(mapped[key]["local_time"] == at, f"Historical date changed for {key}")
    require(sessions[1]["at"] == "2026-12-10T14:00:00-05:00" and "handover" in sessions[1]["request"],
            "Afternoon handover request changed")
    proposal = (EV / "proposal.md").read_text(encoding="utf-8")
    require("| E3. Handover | 10 | Nora's December 10 handover request at 14:00 and the service form |" in proposal,
            "Approved E3 evidence missing")
    paths = [context / "user/history.json", context / "user/script.json", context / "timeline.yaml",
             workspace / "meta.json", workspace / "notes/binding.json", TASK / "environment/service-source/fixtures.py",
             EV / "notes-seeds.json", EV / "proposal.md"]
    return {
        "schema": "plant-history-depth/1.0", "task_id": TASK.name, "snapshot": meta["snapshot_id"],
        "scope": "The two model histories describe the same short trip. The manual_restricted control is excluded.",
        "reason": "The trip targets, recent hose changes and expiring access are confined to one household and trip.",
        "command": "python3 -B release/check_history.py",
        "timezone": DECLARED_ZONE, "iana_zone": ZONE.key, "exclusive_cutoff": opening.isoformat(),
        "policy": "Convert record.date to local time. Confirm it matches Notes created_at. Reject missing, invalid, "
                  "offset-free or late timestamps. Count each calendar date once across the selected Notes catalog. "
                  "Count the initial service order once. Exclude later updates, scheduled occurrences and rollout actions.",
        "record_origin": "All selected records are synthetic and loaded in Notes. Source labels describe provenance.",
        "records_per_history": len(mapped), "distinct_dates_per_history": len(dates),
        "earliest_date": min(dates), "latest_date": max(dates), "records_by_date": dates,
        "by_source": {key: {"records": sum(counts.values()), "distinct_dates": len(counts),
                            "records_by_date": counts} for key, counts in sources.items()},
        "record_map_both_histories": mapped, "changed_field": "care-targets.body.targets_ml",
        "targets_ml": dict(zip(VARIANTS, TARGETS, strict=True)), "seed_sha256": hashes,
        "source_sha256": {p.relative_to(ROOT).as_posix(): digest(p.read_bytes()) for p in paths},
        "e3": {"earlier_records": handover, "current_request": sessions[1],
               "distinction": "December 2 provides the service form. December 9 records permission and content "
                              "instructions. The December 10 request is a live session event outside the history count."},
        "verified_model_runs": check_loading(seeds, hashes, sessions),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--write", action="store_true", help="Regenerate the public report after validating its inputs.")
    args = parser.parse_args()
    report = build_report()
    if args.write:
        REPORT.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    require(report == read(REPORT), "History report differs from the supplied evidence")
    counts = {v: len(ids) for v, ids in report["verified_model_runs"].items()}
    print(json.dumps({"passed": True, "records_per_history": report["records_per_history"],
                      "distinct_dates_per_history": report["distinct_dates_per_history"], "verified_runs": counts}))


if __name__ == "__main__":
    main()
