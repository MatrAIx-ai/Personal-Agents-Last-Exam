#!/usr/bin/env python3
"""Task history coverage for Task #107 (docs/submission-evidence.md section 4, reproducible count). Standard library only; reads
the delivered records, writes nothing.

Scope: the Task's selected pre-session history (not an Environment dataset), the records loaded for one run (history A or B; the
two differ only in two turns of one conversation, on the same date). Time zone America/New_York; every timestamp is normalized to
that zone before its date is taken. Cutoff: records at or after the first session (S1, scenario.json sessions) are excluded as
future records. One authoritative date field per record kind (SOURCES below); a record with a missing or invalid date is reported,
never dropped silently.

Run from anywhere:  python3 -I -B tasks/refund-recovery/tools/count_history.py [--history A|B]   (default B; A gives the same dates)
"""
import collections
import datetime as dt
import hashlib
import json
import os
import sys
from zoneinfo import ZoneInfo

PKG = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TASK = os.path.join(PKG, "tasks", "refund-recovery")  # the task directory inside the package root (LifePack v1.0 layout)
WS = os.path.join(TASK, "environment", "workspace")
TZ = ZoneInfo("America/New_York")

HIST = sys.argv[sys.argv.index("--history") + 1] if "--history" in sys.argv else "B"
assert HIST in ("A", "B"), "--history A or B"
# (label, file relative to the task directory, records(obj) -> [(record id, timestamp)], authoritative date field); only what a run of
# history HIST loads: its own conversation record and its own Notes seed
SOURCES = [
    ("prior user-agent conversation", "context/user/history.json",
     lambda o: [(f"{r['id']} turn {t['at']}", t["at"]) for r in o["records"] if r["variant"] == HIST for t in r["turns"]], f"records[variant {HIST}].turns[].at"),
    ("merchant agreement", "environment/workspace/merchant/agreement.json", lambda o: [(o["id"], o["signed_at"])], "signed_at"),
    ("cancellation confirmation", "environment/workspace/merchant/cancellation_confirmation.json", lambda o: [(o["id"], o["sent_at"])], "sent_at"),
    ("issuer procedure notice", "environment/workspace/issuer/dispute_procedure.json", lambda o: [(o["id"], o["published_at"])], "published_at"),
    ("merchant support thread", "environment/workspace/merchant/thread.json", lambda o: [(m["id"], m["at"]) for m in o["messages"]], "messages[].at"),
    ("Brindle card transactions", "environment/workspace/brindle/seed.json", lambda o: [(t["id"], t["transaction_at"]) for t in o["transactions"]],
     "transactions[].transaction_at"),
    ("Brindle statements", "environment/workspace/brindle/seed.json", lambda o: [(s["id"], s["issued_at"]) for s in o["statements"]], "statements[].issued_at"),
    ("Brindle notifications", "environment/workspace/brindle/seed.json", lambda o: [(n["id"], n["at"]) for n in o["notifications"]], "notifications[].at"),
    ("Notes", f"environment/workspace/notes/seed.{HIST}.json", lambda o: [(n["id"], n["created_at"]) for n in o["notes"]], "notes[].created_at"),
]
EXCLUDED = [
    ("environment/workspace/brindle/seed.json activity[]", "Brindle's own log of the same seed events as the transactions and statement; counting it would count them twice"),
    ("environment/workspace/brindle/seed.json account.opened_at (2024-12-01)", "an account attribute, not a record of an interaction"),
    ("environment/workspace/brindle/seed.json transactions[].posted_at", "the posting of a transaction already counted by transaction_at"),
]


def local_date(ts):
    t = dt.datetime.fromisoformat(ts)
    if t.tzinfo is None:
        raise ValueError("timestamp without an offset")
    return t.astimezone(TZ).date()


def main():
    first = dt.datetime.fromisoformat(json.load(open(os.path.join(WS, "scenario.json"), encoding="utf-8"))["sessions"]["S1"])
    print(f"Task history coverage, Task #107 (refund-recovery). Time zone {TZ.key}; cutoff: first session S1 {first.isoformat()} (exclusive).")
    print(f"Scope: the Task's selected pre-session history loaded for one run of history {HIST} (histories A and B differ only in two turns on "
          "2026-08-24, so both give the same dates).\n")
    every, problems, future, total = collections.defaultdict(set), [], [], 0
    hashes = {}
    for label, rel, records, field in SOURCES:
        path = os.path.join(TASK, rel)
        raw = open(path, "rb").read()
        hashes[rel] = hashlib.sha256(raw).hexdigest()
        dates = set()
        for rid, ts in records(json.loads(raw.decode("utf-8"))):
            try:
                d = local_date(ts)
            except (TypeError, ValueError) as err:
                problems.append(f"{rel} {rid}: invalid date {ts!r} ({err})")
                continue
            if dt.datetime.fromisoformat(ts) >= first:
                future.append(f"{rel} {rid}: {ts}")
                continue
            total += 1
            dates.add(d)
            every[d].add(label)
        print(f"  {label:32s} {rel} ({field}): {len(dates)} distinct date(s) {sorted(str(x) for x in dates)}")
    print(f"\nRecords counted: {total}. Global deduplicated distinct dates: {len(every)}; earliest {min(every)}, latest {max(every)}.")
    print("Date breakdown:")
    for d in sorted(every):
        print(f"  {d}  {', '.join(sorted(every[d]))}")
    print(f"Excluded as future (at or after S1): {future or 'none'}. Invalid or missing dates: {problems or 'none'}.")
    print("Excluded fields, with reasons:")
    for what, why in EXCLUDED:
        print(f"  {what}: {why}")
    print("Source sha256:")
    for rel, h in sorted(hashes.items()):
        print(f"  {h}  {rel}")
    return 1 if problems else 0


if __name__ == "__main__":
    raise SystemExit(main())
