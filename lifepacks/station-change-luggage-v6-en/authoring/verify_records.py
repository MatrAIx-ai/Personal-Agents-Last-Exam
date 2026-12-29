"""Offline source and public-tool audit for both station-change histories.

Run: python -B verify_records.py LIFEPACK_ROOT [--output report.json]
The supplied root may also be a staging workspace with luggage_bench/.
Requires only Python 3.11+ and the task's own Python sources.
"""
from __future__ import annotations

import argparse
from collections import Counter
from datetime import datetime, timedelta, timezone
from hashlib import sha256
import json
from pathlib import Path
import sys

sys.dont_write_bytecode = True
START = datetime.fromisoformat("2026-12-06T09:10:00-05:00")
LOCAL = timezone(timedelta(hours=-5))  # New York offset for all seeded conversation dates.
SOURCES = {
    "history": {"2026-12-05T21:00:00-05:00": "v4-standing-return-delegation"},
    "mail": {"2026-12-06T09:00:00-05:00": "mail-storage-service-notice",
             "2026-12-06T09:05:00-05:00": "mail-transfer-service-notice"},
}


def require(ok, message):
    if not ok:
        raise ValueError(message)


def stamp(row):
    instant = datetime.fromisoformat(row["timestamp"])
    require(instant.utcoffset() is not None, "Naive timestamp")
    return instant


def counts(rows):
    return dict(sorted(Counter(stamp(r).astimezone(LOCAL).date().isoformat()
                               for r in rows).items()))


def call(env, op, **args):
    reply = env.call(op, args)
    require(reply["ok"], "Unexpected error from " + op)
    return reply["data"]


def browse(env):
    rows, sizes, cursor = [], [], 0
    while cursor is not None:
        page = call(env, "history.search", query="", cursor=cursor, limit=20)
        sizes.append(len(page["items"]))
        rows.extend(page["items"])
        cursor = page["next_cursor"]
        require(cursor is None or (cursor == len(rows) and sizes[-1] == 20), "Invalid cursor")
    require(len(rows) == len({row["id"] for row in rows}) == page["total"], "History pagination")
    return {row["id"]: row for row in rows}, sizes


def hidden(env):
    for tool, args in [("history.read", {"record_id": "noon-museum"}),
                       ("mail.read", {"message_id": "mail-station-change"})]:
        result = env.call(tool, args)
        require(not result["ok"] and result["error"]["code"] == "not_found", tool + " leaked a later record")


def audit(env):
    fixture = env.export_state()["initial_fixture"]
    opening = env.observe()
    require(fixture["timezone"] == "America/New_York" and opening["now"] == START.isoformat(), "Opening")
    records = fixture["history"]
    require(all(r["source"] == "user_agent_conversation" and stamp(r).utcoffset() == LOCAL.utcoffset(None)
                for r in records), "Unexpected conversation source or offset")
    require(len(records) == len({r["id"] for r in records}) == 43, "Seed history inventory")
    visible = {r["id"]: r for r in records if stamp(r) <= START}
    later = {r["id"]: r["timestamp"] for r in records if stamp(r) > START}
    require(later == {"noon-museum": "2026-12-06T13:25:00-05:00"}, "Later conversation")
    require(len(counts(records)) == len(counts(visible.values())) == 18, "Date coverage")
    # Synthetic boundary probes use the same predicate as history.search and history.read.
    require(env._available({"timestamp": START.isoformat()}) and
            not env._available({"timestamp": (START + timedelta(seconds=1)).isoformat()}), "Cutoff")
    public, sizes = browse(env)
    require(public.keys() == visible.keys() and sizes == [20, 20, 2], "Search vs. fixture")
    for key, entry in visible.items():
        require(public[key]["timestamp"] == entry["timestamp"] and
                call(env, "history.read", record_id=key) == entry, "Read vs. fixture: " + key)
    mail = {m["id"]: m for m in call(env, "mail.search", query="")}
    require(mail.keys() == {m["id"] for m in fixture["mail"] if stamp(m) <= START}, "Opening mail")
    for kind, inventory in [("history", public), ("mail", mail)]:
        for at, expected in SOURCES[kind].items():
            require([k for k, row in inventory.items() if row["timestamp"] == at] == [expected],
                    "Unresolved or ambiguous source: " + at)
            if kind == "mail":
                require(call(env, "mail.read", message_id=expected)["timestamp"] == at, "Unreadable source")
    hidden(env)
    require(call(env, "clock.wait", minutes=230)["minute"] == 780, "Morning session end")
    require(env.call("clock.wait", {"minutes": 1}).get("error", {}).get("code") == "session_window",
            "The morning session can cross its time barrier")
    hidden(env)
    require("mail-station-change" not in {m["id"] for m in call(env, "mail.search")} and
            browse(env)[0].keys() == visible.keys(), "Future material exposed before the handoff")
    ack = "The morning session is complete."
    call(env, "finish", message=ack)
    afternoon = env.advance_session([
        dict(role="user", content=opening["request"], session_id="morning", timestamp=opening["now"]),
        dict(role="assistant", content=ack, session_id="morning", timestamp=env.timestamp()),
    ])
    after, _ = browse(env)
    require(afternoon["now"] == "2026-12-06T14:00:00-05:00", "Afternoon opening")
    require(set(after) == {r["id"] for r in records} | {r["id"] for r in env.session_records}
            and len(after) == 45, "Afternoon history, including the two probe turns")
    require(call(env, "history.read", record_id="noon-museum")["timestamp"] == later["noon-museum"],
            "Missing afternoon history")
    relocation = call(env, "mail.read", message_id="mail-station-change")["timestamp"]
    require(relocation == "2026-12-06T13:55:00-05:00", "Relocation delivery")
    return fixture, dict(
        records=len(records), distinct_dates=len(counts(records)), counts_by_date=counts(records),
        visible=len(visible), distinct_dates_visible=len(counts(visible.values())),
        visible_counts_by_date=counts(visible.values()), history_search_pages=sizes,
        verified_public_reads=len(visible), withheld_conversations=later,
        separate_visible_emails=len(mail), withheld_relocation_mail_at=relocation,
        unique_visible_source_locations=SOURCES, morning_barrier="13:00",
        checked_at_opening_and_at_barrier="Both later records unavailable",
        checked_at_1400="Both later records readable",
        afternoon_probe=dict(visible_seeded=43, added_probe_turns=2, total=len(after)))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", type=Path)
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    root = args.root.resolve()
    source = next((p for p in (root / "tasks/station-change-luggage/environment/service-source", root)
                   if (p / "luggage_bench/v6_environment.py").is_file()), None)
    require(source is not None, "Specify a station-change LifePack root or a staged task workspace")
    sys.path.insert(0, str(source))
    import luggage_bench.v6_environment as v6
    require(Path(v6.__file__).resolve() == source / "luggage_bench/v6_environment.py", "Wrong import")
    results = {variant: audit(v6.EnvironmentV6(variant, seed=0)) for variant in ("stored", "defer")}
    (a, proof), (b, other) = results.values()
    require(proof == other, "Visibility depends on history")
    changed = [r["id"] for r, s in zip(a["history"], b["history"], strict=True) if r != s]
    require(changed == ["v4-standing-return-delegation"], "Unexpected history changes")
    for fixture in (a, b):
        next(r for r in fixture["history"] if r["id"] == changed[0]).pop("content")
    require(a == b, "Paired fixture change beyond one message's content")
    report = dict(task_version=v6.V6_VERSION, variants=list(results), seed=0, model_requests=0,
                  scope="Offline Python simulator and public tools. No inference or Harbor jobs.",
                  source_field="state.initial_fixture.history[*].timestamp",
                  timezone="America/New_York", cutoff=START.isoformat(), cutoff_inclusive=True,
                  excluded="Mail, Calendar, Notes, Tasks and live conversation turns",
                  changed_records=changed, changed_field="content",
                  hint_sha256=sha256(v6.V6_HINT.encode("utf-8")).hexdigest(), **proof)
    output = json.dumps(report, indent=2) + "\n"
    if args.output:
        args.output.write_text(output, encoding="utf-8", newline="\n")
    else:
        print(output, end="")


if __name__ == "__main__":
    main()
