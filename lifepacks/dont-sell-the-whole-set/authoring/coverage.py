"""Inspect delivered records, not authoring calendars. Fail on any bad timestamp."""

import datetime as dt
import hashlib
import json
import sys
from collections import Counter, defaultdict
from pathlib import Path
from zoneinfo import ZoneInfo

pkg = Path(__file__).resolve().parents[1]
task = pkg / "tasks" / pkg.name
workspace = task / "environment/workspace"
zone = ZoneInfo("America/Los_Angeles")
cutoff = dt.datetime.fromisoformat("2026-11-16T09:00:00-08:00")


def load(path):
    return json.loads(path.read_text())


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def day(raw):
    time = dt.datetime.fromisoformat(raw)
    assert time.tzinfo is not None and time < cutoff, raw
    assert time.utcoffset() == time.astimezone(zone).utcoffset(), raw
    return time.astimezone(zone).date().isoformat()


def summarize(dates):
    unique = sorted(set(dates))
    windows = [
        ((dt.date.fromisoformat(b) - dt.date.fromisoformat(a)).days - 1, a, b)
        for a, b in zip(unique, unique[1:])
    ]
    return dict(
        records=len(dates),
        distinct_dates=len(unique),
        first=unique[0],
        last=unique[-1],
        dates_by_month=dict(sorted(Counter(x[:7] for x in unique).items())),
        records_by_month=dict(sorted(Counter(x[:7] for x in dates).items())),
        largest_gap_days=max(windows)[0],
        gap_boundaries=max(windows)[1:],
    )


def report():
    sources = {}
    by_day = defaultdict(list)
    all_dates = []
    inventory = load(workspace / "meta.json")
    assert dt.datetime.fromisoformat(inventory["simulated_time"]) == cutoff
    opening = {
        load(p)["payload"]["id"] for p in (task / "context/events").glob("*.json")
    }
    assert len(opening) == 5
    for entry in inventory["apps"]:
        app = entry["app_id"]
        seed = workspace / entry["dir"] / "seed.json"
        data = load(seed)
        binding = load(seed.with_name("binding.json"))
        assert data["account_id"] == entry["account_id"]
        records = data["files" if app == "files" else "messages"]
        ids = {r["id"] for r in records}
        assert len(ids) == len(records) and ids.isdisjoint(opening)
        assert set(binding["objects"][app]) == ids | (
            opening if app == "mail" else set()
        )
        if app == "messages":
            participants = {
                c["id"]: set(c["participant_ids"]) for c in data["conversations"]
            }
            people = {p["person_id"] for p in binding["people"]}
            assert all(x <= people for x in participants.values())
        dates = []
        bodies = set()
        for r in records:
            assert r["account_id"] == entry["account_id"]
            if app == "mail":
                field = "sent_at" if r["folder"] == "sent" else "received_at"
                assert (field == "sent_at") == (r["from"] == data["address"])
                assert all(a.endswith(".example") for a in [r["from"], *r["to"]])
                body = r["body"]
            elif app == "messages":
                field = "sent_at"
                assert r["author_person_id"] in participants[r["conversation_id"]]
                body = r["text"]
            else:
                field = "created_at"
                for version in r["versions"]:
                    day(version["at"])
                body = r["name"]
            assert body.strip() and body not in bodies, (app, r["id"])
            bodies.add(body)
            for k in ["sent_at", "received_at", "created_at", "updated_at"]:
                if k in r:
                    day(r[k])
            when = day(r[field])
            by_day[when].append(app + "/" + r["id"])
            dates.append(when)
        sources[app] = dict(
            seed=str(seed.relative_to(pkg)), sha256=digest(seed), **summarize(dates)
        )
        all_dates.extend(dates)
    for pref in load(task / "context/user/persona.json")["preferences"]:
        app, ident = pref["record"].split("/")
        entries = load(workspace / app / "seed.json")
        assert any(
            item["id"] == ident
            for item in entries["files" if app == "files" else "messages"]
        )
    cat = workspace / "files/catalog.json"
    hashes = {}
    for a in load(cat)["assets"]:
        path = cat.parent / a["storage"]["path"]
        assert a["integrity"] == dict(sha256=digest(path), bytes=path.stat().st_size)
        hashes[str(path.relative_to(pkg))] = digest(path)
    docs = load(workspace / "files/seed.json")["files"]
    versions = [v["asset_id"] for doc in docs for v in doc["versions"]]
    assert len(hashes) == len(versions) == len(set(versions))
    assert len(versions) + 2 <= 64, "Leave room for new file versions"
    assert set(versions) == {asset["asset_id"] for asset in load(cat)["assets"]}
    global_counts = summarize(all_dates)
    assert [sources[k]["records"] for k in ("mail", "messages", "files")] == [
        420,
        180,
        24,
    ]
    assert global_counts["distinct_dates"] == 306, global_counts["dates_by_month"]
    return dict(
        persona="devon-lin-keyboards v1.1",
        synthetic=True,
        timezone=str(zone),
        cutoff_exclusive=cutoff.isoformat(),
        fields=dict(
            mail="sent_at for sent, received_at for inbox",
            messages="sent_at",
            files="created_at once per document",
        ),
        exclusions="Five session-opening emails, conversation containers, edits, versions and rollout actions. No older off-platform history.",
        invalid_dates="Fail on missing, invalid, offset-free, inconsistent or post-cutoff timestamps.",
        sources=sources,
        global_counts=global_counts,
        asset_hashes=hashes,
        ids_by_date=dict(sorted(by_day.items())),
    )


if __name__ == "__main__":
    obj = report()
    text = json.dumps(obj, indent=2) + "\n"
    dest = pkg / "history-coverage.json"
    if "--check" in sys.argv:
        assert dest.read_text() == text, "Coverage changed"
    else:
        dest.write_text(text)
    for k, v in [*obj["sources"].items(), ("all", obj["global_counts"])]:
        print(
            k,
            v["records"],
            v["distinct_dates"],
            v["first"],
            v["last"],
            v["largest_gap_days"],
        )
