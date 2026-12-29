#!/usr/bin/env python3
"""Write the record-kind evidence of the two delivered seeds: labels.json, real-data.json and record-kinds.md.

    python3 apps/pegboard/evidence/data/build.py            # write the three files
    python3 apps/pegboard/evidence/data/build.py --check    # compare them with the seeds, change nothing

Every record of both seeds gets one label. All of Pegboard's record kinds are private to a workplace's signed-in
members, so every label is `synthetic`; the script only has to name the generator each record came from. The
report beside these files is the output of the repository's own check (see README.md). Standard library only.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.dirname(os.path.dirname(HERE))
FULL, FIXTURE = "datasets/full-window/seed.json", "fixtures/minimal.json"
SOURCES = {FULL: "pegboard-full-window-generator", FIXTURE: "scripted-history"}
CLOCKS = {FULL: "datasets/full-window/clock.json", FIXTURE: "fixtures/clock.json"}
INSIDE = "exists only inside one workplace's account"

# kind, what it is, ID field, date field, reason, people fields
KINDS = [
    ("people", "the team list", "id", None, f"a staff list {INSIDE}; every person is invented", ["name"]),
    ("weeks", "schedule postings", "week_start", "week_start", f"when a manager posted each week {INSIDE}", []),
    ("shifts", "shifts, with their changes", "id", "start", f"an employer's schedule {INSIDE}", []),
    ("availability", "the employee's unavailable times", "weekday", None, "the employee's own setting", []),
    ("time_off", "time-off requests", "id", "start_date", "the employee's own requests and the manager's answers", []),
    ("handoffs", "cover, trade, release and pick-up requests", "id", "created_at", "requests between employees, and the manager's decisions", []),
    ("notifications", "the employee's notifications", "id", "created_at", "derived by the App's own rules from the records above", []),
    ("activity", "the activity log", "seq", "at", "written by the App for each event and write", []),
]


def load(path):
    with open(os.path.join(APP, path), encoding="utf-8") as f:
        return json.load(f)


def build():
    seeds = {f: load(f) for f in (FULL, FIXTURE)}
    labels, counts = {}, {}
    for kind, _, idf, _, _, _ in KINDS:
        for f, seed in seeds.items():
            rows = seed[kind]
            counts[kind, f] = len(rows)
            for r in rows:
                entry = labels.setdefault(str(r[idf]), {"label": "synthetic", "source_id": SOURCES[f]})
                if entry["source_id"] != SOURCES[f]:  # the same short ID in both seeds: say so
                    entry["fixture_source_id"] = SOURCES[f]
    clocks = {f: load(CLOCKS[f])["initial_time"] for f in seeds}
    manifest = {
        "schema": "pale.real-data.v1",
        "app": "pegboard",
        "timezone": "America/Los_Angeles",
        "product": "When I Work",
        "seed_files": [FULL, FIXTURE],
        "clocks": clocks,
        "labels": "evidence/data/labels.json",
        "kinds": [{"kind": k, "path": k, "id_field": i, "date_field": d, "public": False, "reason": why,
                   **({"people_fields": p, "people": "invented"} if p else {})} for k, _, i, d, why, p in KINDS],
        "selection": "None needed: both seeds hold every record their generators wrote. Nothing was collected, so there is no local collection to choose from.",
        "product_domains": ["wheniwork.com"],
        "note": "Private-only synthetic dataset: no collection statistics, raw pages or collection dates. The synthetic sources are declared once each: scripted-history in contribution/dataset.json, pegboard-full-window-generator in datasets/full-window/dataset.json.",
    }
    rows = [f"| {what} (`{k}`) | no | no | {counts[k, FULL]:,} | {counts[k, FIXTURE]:,} | 0 / 0 / 0 / {counts[k, FULL] + counts[k, FIXTURE]:,} | {why} |"
            for k, what, _, _, why, _ in KINDS]
    total = [sum(counts[k, f] for k, *_ in KINDS) for f in seeds]
    doc = f"""# Record kinds: Pegboard, mirroring When I Work

Collected: N/A. Both seeds are private-only synthetic data; nothing was collected.
Seeds: `{FULL}` (the delivered evaluation dataset, clock {clocks[FULL]}) and `{FIXTURE}` (the
smoke-test fixture, clock {clocks[FIXTURE]}).
Window: 2025-01-01 to 2026-12-31. Counting time zone: America/Los_Angeles (the workplace's).

| Record kind | Public? | Time-sensitive? | In the evaluation dataset | In the fixture | Real / mixed / filled / synthetic | Why it is private |
| --- | --- | --- | ---: | ---: | --- | --- |
{chr(10).join(rows)}
| **All** | | | **{total[0]:,}** | **{total[1]:,}** | **0 / 0 / 0 / {sum(total):,}** | |

Two parts of a seed are single objects, not lists, so the check does not count them: the `workplace` (one invented
café with its locations, positions, hourly rates and policy) and the account holder's `preferences`. The leak scan
reads their text like everything else.

## Why nothing is real

Pegboard shows one hourly employee's view of a private workplace schedule. A scheduling product shows such records only
to the signed-in members of that workplace, and there is no public, authorized source of them that could be
redistributed. The approved plan collects nothing
(`proposals/environment/pegboard.md`, "Data and image collection": N/A), and the review of 3 December 2026 on
[PR #173](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/173) kept private schedules and employee
requests synthetic where no suitable source exists. No record is presented as an observed fact.

## Public facts the synthetic history follows

They are values and dates inside synthetic records, not records of their own:

| Fact | Where it shows | Source |
| --- | --- | --- |
| At least 10 hours of rest between a closing and an opening shift, unless the employee agrees to less | `workplace.policy.min_rest_hours`, the `short_rest` rule | Seattle's Secure Scheduling Ordinance: [the city's page](https://www.seattle.gov/laborstandards/ordinances/secure-scheduling) and [fact sheet](https://seattle.gov/documents/Departments/LaborStandards/21_0405_Fact%20Sheet_SSO.pdf), read on 3 December 2026 |
| Work schedules posted 14 days in advance | each week of the evaluation dataset is posted on the Monday two weeks before it | the same |
| The calendar from 1 January 2025 to 31 December 2026, and three US holidays on which the café is closed (New Year's Day, Thanksgiving Day, Christmas Day) | the dates of shifts, requests and notifications in the evaluation dataset | the calendar |

The café is invented and claims no compliance with that ordinance. Every other policy value is its own.

## Which dates and fields are synthetic

All of them. `datasets/full-window/README.md` lists them family by family ("Which dates and fields are synthetic"), with
the generator, its seed and the date coverage by month (`datasets/full-window/coverage.md`).

## Sources

- `pegboard-full-window-generator`: `dev/dataset.cjs`, declared in `datasets/full-window/dataset.json`.
- `scripted-history`: `dev/build-fixture.cjs`, declared in `contribution/dataset.json`.

`labels.json` gives each record its label and generator. {sum('fixture_source_id' in v for v in labels.values())} short IDs (such as `ho-0001` or the first rows of the activity log)
occur in both seeds, which are loaded separately; their entry names both generators.
"""
    dump = lambda o, **k: json.dumps(o, ensure_ascii=False, **k) + "\n"
    body = "{\n" + ",\n".join(f"{json.dumps(i)}: {json.dumps(v)}" for i, v in labels.items()) + "\n}\n"
    return {"labels.json": body, "real-data.json": dump(manifest, indent=2), "record-kinds.md": doc}, len(labels), sum(total)


def main():
    files, n, total = build()
    stale = []
    for name, text in files.items():
        path = os.path.join(HERE, name)
        old = open(path, encoding="utf-8").read() if os.path.exists(path) else None
        if old == text:
            continue
        stale.append(name)
        if "--check" not in sys.argv:
            with open(path, "w", encoding="utf-8", newline="\n") as f:
                f.write(text)
    if "--check" in sys.argv:
        print(f"{total:,} records, {n:,} labels: " + ("match the seeds" if not stale else "STALE: " + ", ".join(stale)))
        sys.exit(1 if stale else 0)
    print(f"{total:,} records, {n:,} labels; written: {', '.join(stale) or 'nothing (all up to date)'}")


if __name__ == "__main__":
    main()
