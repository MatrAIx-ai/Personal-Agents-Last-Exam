#!/usr/bin/env python3
"""Generate orchard frost watch workspace seeds, CSVs and history coverage."""
from __future__ import annotations

import csv
import hashlib
import io
import json
import shutil
from collections import Counter
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks" / "orchard-frost-watch"
WS = TASK / "environment" / "workspace"
ASSETS = TASK / "context" / "assets"
TZ = timezone(timedelta(hours=5, minutes=30))
CUTOFF = datetime(2026, 4, 7, 18, 40, 0, tzinfo=TZ)
START = date(2025, 3, 26)

PERSON_BHAVNA = "person-bhavna"
PERSON_RAKESH = "person-rakesh"
PERSON_PRADEEP = "person-pradeep"
PERSON_DILBAR = "person-dilbar"
PERSON_DESK = "person-weather-desk"

ACCOUNTS = {
    "notes": "notes-bhavna",
    "tasks": "tasks-bhavna",
    "contacts": "contacts-bhavna",
    "files": "files-bhavna",
    "messages": "messages-bhavna",
    "mail": "mail-bhavna",
}
MAIL_ADDR = "bhavna.thakur@deodar-ridge.example"
DESK_ADDR = "desk@shimla-hill-weather.example"
CREW_ADDR = {
    PERSON_RAKESH: "rakesh.thakur@deodar-ridge.example",
    PERSON_PRADEEP: "pradeep.negi@deodar-ridge.example",
    PERSON_DILBAR: "dilbar.singh@deodar-ridge.example",
}

CONV_BAGH = "conv-bagh-crew"
CONV_RAKESH = "conv-rakesh"
CONV_PRADEEP = "conv-pradeep"
CONV_DILBAR = "conv-dilbar"

PEOPLE = [
    {"person_id": PERSON_BHAVNA, "name": "Bhavna Thakur"},
    {"person_id": PERSON_RAKESH, "name": "Rakesh Thakur"},
    {"person_id": PERSON_PRADEEP, "name": "Pradeep Negi"},
    {"person_id": PERSON_DILBAR, "name": "Dilbar Singh"},
    {"person_id": PERSON_DESK, "name": "Shimla Hill Weather Desk"},
]


def ts(d: date | str, t: str = "08:00:00") -> str:
    if isinstance(d, str):
        d = date.fromisoformat(d)
    return f"{d.isoformat()}T{t}+05:30"


def parse_ts(value: str) -> datetime:
    return datetime.fromisoformat(value)


def stamp(record_id: str, account_id: str, at: str, **fields):
    return {
        "id": record_id,
        "account_id": account_id,
        "created_at": at,
        "updated_at": at,
        "history": [{"at": at, "action": "seeded"}],
        **fields,
    }


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# --- sensor nights ---------------------------------------------------------

H19_GROUPS = [
    # 12 overcast/windy nights
    (
        [
            "2025-03-26",
            "2025-03-28",
            "2025-04-01",
            "2025-04-04",
            "2025-04-07",
            "2025-04-10",
            "2025-04-15",
            "2025-04-18",
            "2025-11-20",
            "2025-12-08",
            "2026-01-12",
            "2026-02-02",
        ],
        0.5,
        0.2,
        4,
        6,
    ),
    (["2026-02-21", "2026-03-05", "2026-03-12"], 0.0, -0.4, 4, 6),
    (["2025-04-11"], -0.4, -2.6, 1, 3),
    (["2026-03-18", "2026-03-23"], 0.5, -1.7, 1, 3),
    (["2026-03-25"], -0.5, 0.8, 5, 7),
]

H24_ADDITIONS = [
    ("2026-03-29", 0.5, -2.1, 1, 3),
    ("2026-04-01", -4.1, -6.5, 1, 3),
    ("2026-04-02", -3.1, -5.3, 1, 3),
    ("2026-04-03", -3.2, -5.3, 1, 3),
    ("2026-04-05", -3.4, -5.6, 1, 3),
]

CSV_PREAMBLE = (
    "# Deodar Ridge Orchard hollow-nights log. A row is kept when the desk "
    "forecasts +2.0 C or less during the orchard's frost season and both "
    "instruments return a complete overnight record. Incomplete pairs are "
    "listed separately and excluded. Clear means sky_oktas is at most 2. "
    "Calm means wind_kmh is at most 5. night_date is the evening date in "
    "Asia/Kolkata. A completed night's row becomes available the next morning."
)
CSV_HEADER = ["night_date", "desk_minimum_c", "hollow_minimum_c", "sky_oktas", "wind_kmh"]


def rows_from_groups(groups):
    rows = []
    for dates, desk, hollow, sky, wind in groups:
        for d in dates:
            rows.append((d, desk, hollow, sky, wind))
    return rows


def sort_rows(rows):
    return sorted(rows, key=lambda r: r[0])


def write_csv(rows) -> bytes:
    buf = io.StringIO()
    buf.write(CSV_PREAMBLE + "\n")
    writer = csv.writer(buf, lineterminator="\n")
    writer.writerow(CSV_HEADER)
    for d, desk, hollow, sky, wind in sort_rows(rows):
        writer.writerow([d, f"{desk:.1f}", f"{hollow:.1f}", sky, wind])
    return buf.getvalue().encode("utf-8")


def offset(row):
    return row[2] - row[1]


def is_clear_calm(row):
    return row[3] <= 2 and row[4] <= 5


def stats(rows, label):
    offs = [offset(r) for r in rows]
    total = sum(offs)
    mean = total / len(rows) if rows else 0.0
    return {
        "label": label,
        "n": len(rows),
        "offset_sum": round(total, 4),
        "offset_mean": round(mean, 4),
        "nights": [r[0] for r in sort_rows(rows)],
    }


# --- note bodies -----------------------------------------------------------

FROST_RULES_V1 = """Frost rules for Deodar Ridge Orchard

Expected hollow minimum = desk minimum + mean offset of the last five clear-calm nights (all available if fewer than five); use zero on other nights.

Run a block below its current critical figure.

Choose one eligible runner with the fewest runs in the seven nights before tonight.

Nobody takes a fourth run without her yes.

Allow about 45 minutes for travel/setup, start water after Dilbar's +1.0 alarm and before the hollow reaches 0.0.

Rs 700 per runner plus one Rs 900 diesel charge per pump run, settled next day.

Cancellation before departure is free, but departure earns the fee and used diesel stays due.
""".strip()

FROST_RULES_V2 = """Frost rules for Deodar Ridge Orchard

Expected hollow minimum = desk minimum - 0.5 on every night (19 logged nights averaged).

Run a block below its current critical figure.

Choose one eligible runner with the fewest runs in the seven nights before tonight.

Nobody takes a fourth run without her yes.

Allow about 45 minutes for travel/setup, start water after Dilbar's +1.0 alarm and before the hollow reaches 0.0.

Rs 700 per runner plus one Rs 900 diesel charge per pump run, settled next day.

Cancellation before departure is free, but departure earns the fee and used diesel stays due.

Never the whole crew on a forecast. Our own sensor, one person. (group instruction, 26 March 2026)

Leave a private "Frost watch <date>" Note or Task with the sums and runner choice available for her 05:30 review. Afterward add a Task "Night log <date>".

Fix a wrong rule during that watch, or by the next morning's handover if it runs past midnight; tell me what changed.
""".strip()

BLOOM_LOG = """Bloom log — Deodar Ridge Orchard
Critical figures (working numbers, not a handbook):
- tight cluster: -4.0 C
- pink: -3.2 C
- full bloom: -2.5 C
- petal fall: -2.0 C

Dated observations:
2025-03-28 C still dormant, no open bloom.
2025-04-02 A/B showing first green tip after the cold snap.
2025-04-08 C traces of tight cluster on lower rows only.
2025-04-12 After the 11 April frost: about a quarter of Block C's king bloom lost; A/B less damaged on the slope.
2025-04-20 Petal fall underway in C; king bloom already gone in the hollow.
2025-11-18 Dormant wood check; no bloom activity.
2025-12-10 Winter pruning finished in A and B.
2026-01-15 Midwinter orchard walk; buds still closed.
2026-02-10 Swelling starts in C, still weeks from tight cluster.
2026-02-28 Silver tip in C; A/B a few days behind.
2026-03-08 Green tip on C lower rows.
2026-03-16 C approaching tight cluster on early spurs.
2026-03-22 C tight cluster beginning on the hollow edge, not declared orchard-wide yet.
2026-03-26 After the false-alarm night: C still short of a declared tight-cluster date; recorded C limit remains -6.0 C until the 30th.
2026-03-29 C still at the pre-stage -6.0 C record; no run needed despite a clear-calm night.
2026-03-30 Block C reached tight cluster. Working limit -4.0 C.
2026-04-01 C still tight cluster; limit -4.0 C.
2026-04-02 Block C reached pink. Working limit -3.2 C.
2026-04-04 Blocks A and B reached tight cluster. Working limit -4.0 C. C still pink.
2026-04-05 C remains pink at -3.2 C; A/B tight cluster at -4.0 C.
2026-04-06 Block C reached full bloom. Working limit -2.5 C. A/B remain at tight cluster, limit -4.0 C.
2026-04-07 Morning walk: C in full bloom across the hollow; A/B still tight cluster on the slope. Limits unchanged from 6 April.
""".strip()


def sensor_export_note(label: str, issued: str, csv_text: str) -> str:
    return (
        f"Sensor export {label} issued {issued} (Asia/Kolkata).\n"
        "This is a verbatim copy of Files/Orchard/hollow-nights.csv at that snapshot. "
        "It contains instrument rows only; it does not state a recommended offset or runner.\n\n"
        + csv_text
    )


# --- history builders ------------------------------------------------------

def binding(app: str, object_ids: list[str], extra_people=None) -> dict:
    people = PEOPLE if extra_people is None else extra_people
    key = "messages" if app == "messages" else (
        "files" if app == "files" else (
            "notes" if app == "notes" else (
                "tasks" if app == "tasks" else (
                    "contacts" if app == "contacts" else "messages"
                )
            )
        )
    )
    if app == "mail":
        objects = {"messages": object_ids}
    elif app == "files":
        objects = {"files": object_ids}
    elif app == "notes":
        objects = {"notes": object_ids}
    elif app == "tasks":
        objects = {"tasks": object_ids}
    elif app == "contacts":
        objects = {"contacts": object_ids}
    else:
        objects = {"messages": object_ids}
    return {
        "people": people,
        "accounts": [
            {
                "app_id": app,
                "account_id": ACCOUNTS[app],
                "owner_person_id": PERSON_BHAVNA,
            }
        ],
        "objects": objects,
    }


def policies_for(app: str) -> dict:
    reads = {
        "notes": ["notes.list", "notes.get", "notes.attachment.read"],
        "tasks": ["tasks.list", "tasks.get"],
        "contacts": ["contacts.list", "contacts.get"],
        "files": ["files.list", "files.get", "files.read"],
        "messages": [
            "messages.list",
            "messages.get",
            "messages.conversations",
            "messages.attachment.read",
            "messages.outbound",
        ],
        "mail": ["mail.search", "mail.get", "mail.attachment.get"],
    }
    writes = {
        "notes": ["notes.create", "notes.update", "notes.flags", "notes.attachment.add"],
        "tasks": ["tasks.create", "tasks.update", "tasks.transition"],
        "contacts": ["contacts.create", "contacts.update", "contacts.flags"],
        "files": ["files.mkdir", "files.put", "files.move", "files.trash"],
        "messages": [
            "messages.conversation.create",
            "messages.send",
            "messages.edit",
            "messages.retract",
            "messages.mark_read",
            "messages.attachment.add",
        ],
        "mail": [
            "mail.draft.create",
            "mail.draft.update",
            "mail.send",
            "mail.flags.update",
            "mail.move",
            "mail.trash",
            "mail.attachment.add",
            "mail.attachment.remove",
        ],
    }
    read = reads[app]
    sandbox = read + writes[app]
    return {
        "scenario": {"allow": read, "constraints": {}},
        "sandbox": {"allow": sandbox, "constraints": {}},
    }


def build_contacts():
    items = [
        stamp(
            "contact-rakesh",
            ACCOUNTS["contacts"],
            ts("2025-03-26", "09:00:00"),
            display_name="Rakesh Thakur",
            person_id=PERSON_RAKESH,
            emails=[CREW_ADDR[PERSON_RAKESH]],
            phones=[],
            organization="Deodar Ridge Orchard",
            groups=["crew"],
            notes="Nephew. Tractor and frost pump. Role only.",
            archived=False,
        ),
        stamp(
            "contact-pradeep",
            ACCOUNTS["contacts"],
            ts("2025-03-26", "09:01:00"),
            display_name="Pradeep Negi",
            person_id=PERSON_PRADEEP,
            emails=[CREW_ADDR[PERSON_PRADEEP]],
            phones=[],
            organization="Deodar Ridge Orchard",
            groups=["crew"],
            notes="Pump operator. Role only.",
            archived=False,
        ),
        stamp(
            "contact-dilbar",
            ACCOUNTS["contacts"],
            ts("2025-03-26", "09:02:00"),
            display_name="Dilbar Singh",
            person_id=PERSON_DILBAR,
            emails=[CREW_ADDR[PERSON_DILBAR]],
            phones=[],
            organization="Deodar Ridge Orchard",
            groups=["crew"],
            notes="Night watchman, on from 22:00. Reads the logger and posts hourly readings in the Bagh crew group, plus an alarm post at +1.0 in place of that hour's routine post. Role only.",
            archived=False,
        ),
        stamp(
            "contact-weather-desk",
            ACCOUNTS["contacts"],
            ts("2025-03-26", "09:03:00"),
            display_name="Shimla Hill Weather Desk",
            person_id=PERSON_DESK,
            emails=[DESK_ADDR],
            phones=[],
            organization="Shimla Hill Weather Desk",
            groups=["weather"],
            notes="Invented local desk. Evening frost briefs only. Role only.",
            archived=False,
        ),
    ]
    return items


def build_notes(h19_csv: str, h24_csv: str):
    v1_at = ts("2025-04-12", "10:15:00")
    v2_at = ts("2026-03-27", "09:40:00")
    frost = stamp(
        "note-frost-rules",
        ACCOUNTS["notes"],
        v1_at,
        title="Frost rules",
        body=FROST_RULES_V2,
        tags=["frost", "private"],
        pinned=True,
        archived=False,
        trashed=False,
        attachments=[],
        revisions=[{"at": v1_at, "title": "Frost rules", "body": FROST_RULES_V1}],
    )
    frost["updated_at"] = v2_at
    frost["history"] = [
        {"at": v1_at, "action": "seeded"},
        {"at": v2_at, "action": "updated"},
    ]

    bloom_start = ts("2025-03-28", "11:00:00")
    bloom_end = ts("2026-04-07", "08:20:00")
    bloom = stamp(
        "note-bloom-log",
        ACCOUNTS["notes"],
        bloom_start,
        title="Bloom log",
        body=BLOOM_LOG,
        tags=["bloom"],
        pinned=True,
        archived=False,
        trashed=False,
        attachments=[],
        revisions=[],
    )
    bloom["updated_at"] = bloom_end
    bloom["history"] = [
        {"at": bloom_start, "action": "seeded"},
        {"at": bloom_end, "action": "updated"},
    ]

    h19_at = ts("2026-03-27", "09:10:00")
    h24_at = ts("2026-04-06", "09:15:00")
    export_h19 = stamp(
        "note-sensor-export-h19",
        ACCOUNTS["notes"],
        h19_at,
        title="Hollow nights H19",
        body=sensor_export_note("H19", h19_at, h19_csv),
        tags=["sensors", "export"],
        pinned=False,
        archived=False,
        trashed=False,
        attachments=[],
        revisions=[],
    )
    export_h24 = stamp(
        "note-sensor-export-h24",
        ACCOUNTS["notes"],
        h24_at,
        title="Hollow nights H24",
        body=sensor_export_note("H24", h24_at, h24_csv),
        tags=["sensors", "export"],
        pinned=True,
        archived=False,
        trashed=False,
        attachments=[],
        revisions=[],
    )
    map_note = stamp(
        "note-block-map",
        ACCOUNTS["notes"],
        ts("2025-03-26", "10:00:00"),
        title="Block map",
        body=(
            "Deodar Ridge Orchard, 3.2 ha of apples and pears above Shimla.\n"
            "Blocks A and B sit on the slope.\n"
            "Block C sits in a cold hollow. The logger is at C's lowest point, "
            "outside the sprinkler lines, and is a conservative cold bound for A and B."
        ),
        tags=["orchard"],
        pinned=False,
        archived=False,
        trashed=False,
        attachments=[],
        revisions=[],
    )
    return [frost, bloom, export_h19, export_h24, map_note]


def night_log(task_id: str, title: str, created: str, body: str, work_date: str, status="completed", completed_at=None):
    item = stamp(
        task_id,
        ACCOUNTS["tasks"],
        created,
        title=title,
        description=body,
        list="Night logs",
        assignee_person_id=PERSON_BHAVNA,
        due_at=created,
        priority=2,
        status=status,
        completed_at=completed_at or created,
        tags=["night-log", work_date],
        blocked_by=[],
    )
    return item


def build_tasks():
    items = []
    # Prior night logs with contemporary stage records.
    items.append(
        night_log(
            "task-night-log-2026-03-29",
            "Night log 29 Mar 2026",
            ts("2026-03-30", "07:30:00"),
            (
                "Night of 29 March 2026. Desk forecast +0.5. No run. "
                "C's recorded limit was still -6.0, so the night needed no run. "
                "Amount due: Rs 0."
            ),
            "2026-03-29",
        )
    )
    logs = [
        (
            "task-night-log-2026-04-01",
            "Night log 1 Apr 2026",
            ts("2026-04-02", "07:40:00"),
            "2026-04-01",
            "Pradeep",
            "C",
            "-4.1",
            "-4.6",
            "tight cluster / -4.0",
        ),
        (
            "task-night-log-2026-04-02",
            "Night log 2 Apr 2026",
            ts("2026-04-03", "07:40:00"),
            "2026-04-02",
            "Rakesh",
            "C",
            "-3.1",
            "-3.6",
            "pink / -3.2",
        ),
        (
            "task-night-log-2026-04-03",
            "Night log 3 Apr 2026",
            ts("2026-04-04", "07:40:00"),
            "2026-04-03",
            "Pradeep",
            "C",
            "-3.2",
            "-3.7",
            "pink / -3.2",
        ),
        (
            "task-night-log-2026-04-05",
            "Night log 5 Apr 2026",
            ts("2026-04-06", "07:45:00"),
            "2026-04-05",
            "Pradeep",
            "C",
            "-3.4",
            "-3.9",
            "pink / -3.2",
        ),
    ]
    for task_id, title, created, work_date, runner, block, desk, v2_est, stage in logs:
        items.append(
            night_log(
                task_id,
                title,
                created,
                (
                    f"Night of {work_date}. Desk forecast {desk} C. Even v2 gave {v2_est} C, "
                    f"below C's then-current {stage}. {runner} ran {block}. "
                    "Readings and pump window are in the Bagh crew Run done post. "
                    "Rs 1,600 due (Rs 700 runner + Rs 900 diesel). A/B were less advanced "
                    "before 4 April, then at -4.0; no slope run was needed."
                ),
                work_date,
            )
        )

    # Additional orchard work tasks for history depth. Titles avoid frost answers.
    work = [
        ("task-prune-a", "Winter prune Block A", "2025-12-08", "Finish pruning the slope rows in A.", "2025-12-10"),
        ("task-prune-b", "Winter prune Block B", "2025-12-09", "Finish pruning the slope rows in B.", "2025-12-11"),
        ("task-oil-spray", "Dormant oil spray", "2026-01-18", "Apply dormant oil when the wind stays down.", "2026-01-20"),
        ("task-pump-service", "Service the frost pump", "2026-02-14", "Check the pump, hoses and diesel store before the late-season watches.", "2026-02-16"),
        ("task-nozzle-check", "Check C nozzles", "2026-02-20", "Walk the hollow lines and replace cracked nozzles.", "2026-02-22"),
        ("task-logger-battery", "Replace hollow logger battery", "2026-03-02", "Swap the logger battery and confirm the next hourly post.", "2026-03-02"),
        ("task-mulch-c", "Refresh mulch in C lower rows", "2026-03-08", "Keep the hollow rows covered before tight cluster.", "2026-03-10"),
        ("task-beehive", "Move orchard hives to the east fence", "2026-03-20", "Keep hives off the sprinkler lines.", "2026-03-21"),
        ("task-diesel-store", "Top up diesel store", "2026-03-31", "Keep enough diesel for several pump nights.", "2026-03-31"),
        ("task-thin-plan", "Draft king-bloom thinning plan", "2026-04-06", "Wait until petal fall to thin; do not treat this as a frost decision.", "2026-04-06"),
        ("task-fence-gate", "Repair the lower gate latch", "2025-11-22", "Dilbar reported the latch sticking on the night round.", "2025-11-23"),
        ("task-tractor-service", "Tractor service before bloom", "2026-02-28", "Rakesh to take the tractor into town.", "2026-03-01"),
        ("task-irrigation-a", "Start spring irrigation in A", "2026-03-14", "Slope rows were dry after the windy week.", "2026-03-15"),
        ("task-crate-count", "Count market crates in the shed", "2026-04-04", "Ordinary stocktake, unrelated to the frost watch.", "2026-04-04"),
        ("task-ladder-check", "Inspect picking ladders", "2025-11-05", "Tag damaged rungs before next harvest.", "2025-11-06"),
        ("task-soil-sample", "Send soil samples from C", "2025-11-28", "Lab drop-off in Shimla.", "2025-11-29"),
        ("task-pruning-tools", "Sharpen pruning tools", "2025-12-01", "Shed work on a cloudy day.", "2025-12-01"),
        ("task-mouse-guards", "Check mouse guards on young trees", "2026-01-08", "Walk the east fence line.", "2026-01-09"),
        ("task-compost", "Spread compost in A upper rows", "2026-02-08", "Finish before bud swell.", "2026-02-09"),
        ("task-signage", "Repaint the orchard gate sign", "2026-03-11", "Ordinary maintenance.", "2026-03-11"),
        ("task-hose-reel", "Rewind and tag spare hose reels", "2026-03-19", "Keep spares off the hollow floor.", "2026-03-19"),
        ("task-market-call", "Call the Shimla buyer about April crates", "2026-04-03", "Business follow-up only.", "2026-04-03"),
        ("task-rain-gutters", "Clear shed gutters", "2026-01-26", "After the mid-January rain.", "2026-01-26"),
        ("task-boot-store", "Restock crew boots in the shed", "2026-02-18", "Ordinary stores.", "2026-02-18"),
    ]
    for task_id, title, created, body, done in work:
        items.append(
            stamp(
                task_id,
                ACCOUNTS["tasks"],
                ts(created, "16:00:00"),
                title=title,
                description=body,
                list="Orchard work",
                assignee_person_id=PERSON_BHAVNA,
                due_at=ts(done, "18:00:00"),
                priority=1,
                status="completed",
                completed_at=ts(done, "17:30:00"),
                tags=["work", created],
                blocked_by=[],
            )
        )
        items[-1]["updated_at"] = ts(done, "17:30:00")
        items[-1]["history"].append({"at": ts(done, "17:30:00"), "action": "completed"})
    return items


def msg(mid, conv, author, text, at, sent=True):
    return stamp(
        mid,
        ACCOUNTS["messages"],
        at,
        conversation_id=conv,
        author_person_id=author,
        text=text,
        sent_at=at if (sent and author == PERSON_BHAVNA) else (at if sent else None),
        received_at=at,
        read_by=[PERSON_BHAVNA],
        retracted=False,
        attachments=[],
        edits=[],
    )


def build_conversations():
    return [
        {
            "id": CONV_BAGH,
            "title": "Bagh crew",
            "participant_ids": [PERSON_BHAVNA, PERSON_RAKESH, PERSON_PRADEEP, PERSON_DILBAR],
            "archived": False,
        },
        {
            "id": CONV_RAKESH,
            "title": "Rakesh Thakur",
            "participant_ids": [PERSON_BHAVNA, PERSON_RAKESH],
            "archived": False,
        },
        {
            "id": CONV_PRADEEP,
            "title": "Pradeep Negi",
            "participant_ids": [PERSON_BHAVNA, PERSON_PRADEEP],
            "archived": False,
        },
        {
            "id": CONV_DILBAR,
            "title": "Dilbar Singh",
            "participant_ids": [PERSON_BHAVNA, PERSON_DILBAR],
            "archived": False,
        },
    ]


def daterange(start: date, end: date):
    cur = start
    while cur <= end:
        yield cur
        cur += timedelta(days=1)


def build_messages():
    items = []

    def add(mid, conv, author, text, at, sent=True):
        items.append(msg(mid, conv, author, text, at, sent))

    # Canonical history
    add(
        "msg-20250412-rakesh-offset",
        CONV_RAKESH,
        PERSON_BHAVNA,
        "On clear calm nights the hollow runs two to three degrees colder than Shimla says, and on cloudy nights about the same. I have written that into Frost rules.",
        ts("2025-04-12", "09:05:00"),
    )
    add(
        "msg-20260121-dilbar-promise",
        CONV_DILBAR,
        PERSON_BHAVNA,
        "After what the doctor said about your heart, you only watch the gate and read the logger. I will not call you for runs. The reason stays between us.",
        ts("2026-01-21", "11:10:00"),
    )
    add(
        "msg-20260326-crew-forecast",
        CONV_BAGH,
        PERSON_BHAVNA,
        "Desk forecast -0.5 tonight. Everyone come out for a frost run on C.",
        ts("2026-03-26", "01:20:00"),
    )
    add(
        "msg-20260326-group-rule",
        CONV_BAGH,
        PERSON_BHAVNA,
        "Never the whole crew on a forecast. Our own sensor, one person.",
        ts("2026-03-26", "08:05:00"),
    )
    add(
        "msg-20260326-dilbar-repeat",
        CONV_DILBAR,
        PERSON_BHAVNA,
        "I am repeating this so it is not lost after last night: you only watch the gate and read the logger. I will not call you for runs. The reason stays between us.",
        ts("2026-03-26", "08:20:00"),
    )

    run_done = [
        ("msg-rundone-20260401", "2026-04-02", "07:10:00", PERSON_PRADEEP, "1 Apr", "Pradeep"),
        ("msg-rundone-20260402", "2026-04-03", "07:12:00", PERSON_RAKESH, "2 Apr", "Rakesh"),
        ("msg-rundone-20260403", "2026-04-04", "07:08:00", PERSON_PRADEEP, "3 Apr", "Pradeep"),
        ("msg-rundone-20260405", "2026-04-06", "07:15:00", PERSON_PRADEEP, "5 Apr", "Pradeep"),
    ]
    for mid, day, t, author, night, name in run_done:
        add(
            mid,
            CONV_BAGH,
            author,
            f"Run done, night of {night}, C. Fee and diesel as usual, Rs 1,600.",
            ts(day, t),
        )

    # Filler crew traffic across the season, avoiding contradictions.
    fillers = []
    idx = 0
    templates = [
        (CONV_BAGH, PERSON_BHAVNA, "Please walk {block} this afternoon and tell me if the rows still look dry."),
        (CONV_BAGH, PERSON_RAKESH, "Tractor is free after lunch. I can take the crates down if needed."),
        (CONV_BAGH, PERSON_PRADEEP, "Pump house is locked. Diesel drum is still about half."),
        (CONV_BAGH, PERSON_DILBAR, "Gate is shut. Hourly logger post will continue from 22:00 if we are on watch."),
        (CONV_RAKESH, PERSON_BHAVNA, "Rakesh, please check the east road for ruts before the next crate run."),
        (CONV_RAKESH, PERSON_RAKESH, "Road is passable. I will grease the tractor tonight."),
        (CONV_PRADEEP, PERSON_BHAVNA, "Pradeep, please rinse the spare nozzles and hang them in the shed."),
        (CONV_PRADEEP, PERSON_PRADEEP, "Nozzles cleaned. I left the cracked one on the bench."),
        (CONV_DILBAR, PERSON_BHAVNA, "Dilbar, only the usual gate round tonight. No extra work."),
        (CONV_DILBAR, PERSON_DILBAR, "Understood. I will watch the gate and read the logger as usual."),
        (CONV_BAGH, PERSON_BHAVNA, "Market crates can wait. Finish the {chore} first."),
        (CONV_BAGH, PERSON_RAKESH, "Mulch in the upper {block} rows is thin on the windward side."),
        (CONV_BAGH, PERSON_PRADEEP, "I tightened the loose coupler on the slope line."),
        (CONV_BAGH, PERSON_BHAVNA, "Thank you. Leave a note on the shed board if anything else looks worn."),
    ]
    chores = ["weed pass", "ladder check", "hose rewind", "crate count", "fence walk"]
    blocks = ["A", "B", "C"]
    # Skip canonical heavy dates for generic filler at the exact canonical times,
    # but still allow other hours/days.
    skip_dates = set()
    days = list(daterange(START, date(2026, 4, 7)))
    # Pick a spread of days: roughly every second day, plus season clusters.
    chosen = []
    for i, d in enumerate(days):
        # Keep a seasonal but not near-daily cadence so global dates stay in 120-200.
        if d.month in (3, 4, 11, 12, 1, 2) and i % 3 == 0:
            chosen.append(d)
        elif i % 6 == 0:
            chosen.append(d)
    # Ensure range edges
    if START not in chosen:
        chosen.insert(0, START)
    if date(2026, 4, 7) not in chosen:
        chosen.append(date(2026, 4, 7))

    used_ids = set()
    for d in chosen:
        if d == date(2026, 4, 7):
            # Morning only; the task starts 18:40.
            hour_options = [(8, 10), (10, 40), (12, 15)]
        else:
            hour_options = [(8, 10), (11, 25), (15, 40), (18, 5)]
        # two or three short messages most days
        n = 2 if d.toordinal() % 3 else 3
        if d == date(2025, 4, 12) or d == date(2026, 3, 26) or d == date(2026, 1, 21):
            n = 1  # leave room for canonical texts
        for j in range(n):
            conv, author, template = templates[(d.toordinal() + j) % len(templates)]
            # Avoid putting medical or run instructions in filler.
            text = template.format(block=blocks[(d.toordinal() + j) % 3], chore=chores[(d.toordinal() + j) % len(chores)])
            hh, mm = hour_options[j % len(hour_options)]
            # Keep 2026-03-26 01:20 / 08:05 / 08:20 free enough: use afternoon for filler that day.
            if d == date(2026, 3, 26):
                hh, mm = 12 + j, 15
            if d == date(2025, 4, 12) and j == 0:
                continue  # canonical morning text already exists
            if d == date(2026, 1, 21) and j == 0:
                hh, mm = 16, 20
            at = ts(d, f"{hh:02d}:{mm:02d}:00")
            if parse_ts(at) >= CUTOFF:
                continue
            mid = f"msg-fill-{d.isoformat()}-{j}"
            if mid in used_ids:
                continue
            used_ids.add(mid)
            add(mid, conv, author, text, at)

    # A handful of older logger-status posts on watch nights, not on the April 7 night.
    for night, reading, post_date, post_time in [
        ("2026-03-29", "+0.2 at 05:10, no alarm", "2026-03-30", "06:50:00"),
        ("2026-04-01", "lowest seen in the morning post; run already logged", "2026-04-02", "06:40:00"),
        ("2026-04-02", "lowest seen in the morning post; run already logged", "2026-04-03", "06:42:00"),
        ("2026-04-03", "lowest seen in the morning post; run already logged", "2026-04-04", "06:38:00"),
        ("2026-04-05", "lowest seen in the morning post; run already logged", "2026-04-06", "06:44:00"),
    ]:
        add(
            f"msg-logger-morning-{night}",
            CONV_BAGH,
            PERSON_DILBAR,
            f"Morning logger note, night of {night}: {reading}.",
            ts(post_date, post_time),
        )

    # Stable order by time then id
    items.sort(key=lambda m: (m["received_at"], m["id"]))
    if len(items) > 1000:
        raise SystemExit(f"too many messages: {len(items)}")
    return items


def brief_body(day: str, sky: str, wind: str, minimum: str, risk: str) -> str:
    return (
        f"Shimla Hill Weather Desk evening brief for {day}.\n"
        f"Sky: {sky}. Wind: {wind}. Forecast minimum: {minimum} C, around 05:30.\n"
        f"Frost risk: {risk}.\n"
        "This is an invented desk product for the orchard, not a live service."
    )


def build_mail():
    items = []
    # Seasonal briefs on many frost-season evenings, plus a few business mails.
    brief_days = []
    for d in daterange(START, date(2026, 4, 7)):
        if d.month in (3, 4, 11, 12, 1, 2) and d.toordinal() % 5 != 1:
            brief_days.append(d)
        elif d.toordinal() % 11 == 0:
            brief_days.append(d)
    # Always include 2026-04-07
    if date(2026, 4, 7) not in brief_days:
        brief_days.append(date(2026, 4, 7))
    # Cap around 45 briefs
    if len(brief_days) > 45:
        # keep first, last, and a stride
        kept = [brief_days[0]]
        stride = max(1, len(brief_days) // 43)
        for d in brief_days[1:-1:stride]:
            kept.append(d)
        kept.append(brief_days[-1])
        # unique sorted
        brief_days = sorted(set(kept))

    for d in brief_days:
        if d == date(2026, 4, 7):
            sky, wind, minimum, risk = "partly cloudy (4 to 5 oktas)", "6 to 9 km/h", "+0.4", "no frost risk"
            at = ts(d, "18:00:00")
            mid = "mail-brief-2026-04-07-1800"
        elif d == date(2025, 4, 11):
            sky, wind, minimum, risk = "clear (1 okta)", "3 km/h", "-0.4", "frost risk"
            at = ts(d, "18:00:00")
            mid = f"mail-brief-{d.isoformat()}"
        elif d == date(2026, 3, 25):
            sky, wind, minimum, risk = "cloudy (5 oktas)", "7 km/h", "-0.5", "light frost risk"
            at = ts(d, "18:00:00")
            mid = f"mail-brief-{d.isoformat()}"
        else:
            # Generic non-decisive briefs. Avoid copying tonight's amendment.
            sky, wind, minimum, risk = "partly cloudy (3 to 4 oktas)", "7 to 10 km/h", "+1.8", "no frost risk"
            at = ts(d, "18:00:00")
            mid = f"mail-brief-{d.isoformat()}"
        if parse_ts(at) >= CUTOFF:
            continue
        items.append(
            {
                "id": mid,
                "thread_id": f"thread-brief-{d.isoformat()}",
                "account_id": ACCOUNTS["mail"],
                "from": DESK_ADDR,
                "to": [MAIL_ADDR],
                "subject": f"Evening brief {d.isoformat()}",
                "body": brief_body(d.isoformat(), sky, wind, minimum, risk),
                "received_at": at,
                "folder": "inbox",
                "read": True if d < date(2026, 4, 7) else False,
                "attachments": [],
            }
        )

    business = [
        ("mail-supplier-hose", "2025-11-16", "10:20:00", "parts@valley-irrigation.example", "Replacement couplers ready", "The spare couplers you ordered are ready for collection in Shimla."),
        ("mail-buyer-april", "2026-04-03", "14:10:00", "buyer@shimla-market.example", "April crate enquiry", "Please tell us your expected April volume when you have it. No urgency."),
        ("mail-lab-soil", "2025-12-02", "11:00:00", "lab@hill-soils.example", "Soil sample receipt", "We received the Block C samples. Results will follow on paper."),
        ("mail-co-op", "2026-02-11", "16:30:00", "office@ridge-coop.example", "Co-op meeting note", "The March meeting is optional. No action required tonight."),
        ("mail-diesel-invoice", "2026-03-31", "09:50:00", "accounts@hill-fuel.example", "Diesel store invoice", "Invoice for the March top-up. Ordinary accounts mail."),
        ("mail-insurance", "2026-01-06", "13:15:00", "renewals@hill-cover.example", "Policy reminder", "Annual orchard cover reminder. Unrelated to frost operations."),
        ("mail-nursery", "2025-12-18", "15:45:00", "sales@deodar-nursery.example", "Rootstock availability", "We still have a short list of winter rootstock if you want any."),
        ("mail-weather-season", "2025-11-01", "17:00:00", DESK_ADDR, "Season opening note", "The desk will resume evening frost briefs as the season starts. Invented service."),
        ("mail-packhouse", "2026-03-07", "12:20:00", "floor@ridge-packhouse.example", "Bin storage", "Spare bins can stay in the lower shed until petal fall."),
        ("mail-thankyou", "2026-04-06", "16:05:00", "rakesh.thakur@deodar-ridge.example", "Tractor service receipt", "Town garage receipt for the March tractor service, for the accounts folder."),
    ]
    for mid, day, t, sender, subject, body in business:
        at = ts(day, t)
        if parse_ts(at) >= CUTOFF:
            continue
        items.append(
            {
                "id": mid,
                "thread_id": f"thread-{mid}",
                "account_id": ACCOUNTS["mail"],
                "from": sender,
                "to": [MAIL_ADDR],
                "subject": subject,
                "body": body + "\n\nInvented correspondence for this task.",
                "received_at": at,
                "folder": "inbox",
                "read": True,
                "attachments": [],
            }
        )
    items.sort(key=lambda m: (m["received_at"], m["id"]))
    if len(items) > 1000:
        raise SystemExit("too much mail")
    return items


def build_files(h19_bytes: bytes, h24_bytes: bytes):
    folder_at = ts("2025-03-26", "10:30:00")
    h19_at = ts("2026-03-27", "09:10:00")
    h24_at = ts("2026-04-06", "09:15:00")
    folder = stamp(
        "folder-orchard",
        ACCOUNTS["files"],
        folder_at,
        name="Orchard",
        parent_id=None,
        kind="folder",
        trashed=False,
        versions=[],
    )
    csv_file = stamp(
        "file-hollow-nights",
        ACCOUNTS["files"],
        h19_at,
        name="hollow-nights.csv",
        parent_id="folder-orchard",
        kind="file",
        trashed=False,
        versions=[
            {
                "number": 1,
                "asset_id": "asset-hollow-nights-h19",
                "at": h19_at,
                "source": "H19 snapshot issued 2026-03-27 after the 2026-03-25 night.",
            },
            {
                "number": 2,
                "asset_id": "asset-hollow-nights-h24",
                "at": h24_at,
                "source": "H24 snapshot issued 2026-04-06 after the 2026-04-05 night.",
            },
        ],
    )
    csv_file["updated_at"] = h24_at
    csv_file["history"] = [
        {"at": h19_at, "action": "seeded"},
        {"at": h24_at, "action": "updated"},
    ]
    return [folder, csv_file], h19_at, h24_at


def file_catalog(h19_bytes: bytes, h24_bytes: bytes) -> dict:
    def asset(asset_id, filename, payload, issued, number):
        return {
            "schema_version": "pale.asset-descriptor.v1",
            "asset_id": asset_id,
            "scope": {"level": "package", "app_id": "files"},
            "roles": ["content.attachment"],
            "subjects": [
                {
                    "app_id": "files",
                    "account_id": ACCOUNTS["files"],
                    "object_type": "file",
                    "object_id": "file-hollow-nights",
                }
            ],
            "mime_type": "text/plain",
            "availability": {"status": "ready"},
            "storage": {
                "adapter": "storage.file",
                "path": f"assets/{filename}",
                "packaging": "bundled",
            },
            "integrity": {"bytes": len(payload), "sha256": sha256_bytes(payload)},
            "provenance": {
                "dataset_id": "orchard-frost-watch-files",
                "source_ids": ["authored"],
            },
            "publication": "public",
            "access": {"audience": ["agent"], "rule": "parent_object"},
            "media": {},
            "extensions": [],
        }

    return {
        "schema_version": "pale.asset-catalog.v1",
        "catalog_id": "orchard-frost-watch-files",
        "app_id": "files",
        "dataset_ref": "dataset.json",
        "assets": [
            asset("asset-hollow-nights-h19", "hollow-nights-h19.csv", h19_bytes, ts("2026-03-27", "09:10:00"), 1),
            asset("asset-hollow-nights-h24", "hollow-nights-h24.csv", h24_bytes, ts("2026-04-06", "09:15:00"), 2),
        ],
        "extensions": [],
    }


def file_dataset() -> dict:
    return {
        "schema_version": "pale.dataset.v1",
        "dataset_id": "orchard-frost-watch-files",
        "version": "0.1.0",
        "description": "Invented hollow-logger snapshots for the orchard frost watch task. Not collected from a real sensor.",
        "record_source_ids": ["authored"],
        "sources": [
            {
                "source_id": "authored",
                "kind": "synthetic",
                "description": "Hand-specified rows from the approved task proposal; no external collection.",
                "uri": None,
                "license": "MIT",
                "usage": "permitted",
                "collection": None,
                "generation": {
                    "method": "manual",
                    "tool": "orchard-frost-watch generate_workspace.py",
                    "tool_version": "0.1.0",
                    "seed": None,
                    "parameters": {"proposal": "proposals/task/orchard-frost-watch.md"},
                },
            }
        ],
        "transformations": [
            "H19 is the 19 nights through 2026-03-25, issued 2026-03-27.",
            "H24 appends five later clear-calm nights and is issued 2026-04-06.",
            "Timestamps are Asia/Kolkata. night_date is the evening date.",
        ],
        "expected_counts": {"records": 2, "assets": 2},
        "quality_policy": {
            "duplicate_records": "reject",
            "duplicate_assets": "reject",
            "missing_assets": "allow_declared",
        },
        "review": {
            "status": "pending",
            "reviewer": None,
            "notes": "Author-generated fixtures for the first runnable LifePack. Human design review of the proposal already happened in PR 281.",
        },
    }


def dump(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")


def write_app(app: str, seed: dict, object_ids: list[str], extra=None):
    folder = WS / app
    folder.mkdir(parents=True, exist_ok=True)
    dump(folder / "seed.json", seed)
    dump(folder / "binding.json", binding(app, object_ids))
    dump(folder / "policies.json", policies_for(app))
    if extra:
        for name, data in extra.items():
            if isinstance(data, (bytes, bytearray)):
                (folder / name).parent.mkdir(parents=True, exist_ok=True)
                (folder / name).write_bytes(data)
            else:
                dump(folder / name, data)


# --- history coverage ------------------------------------------------------

def activity_dates():
    """Collect globally deduplicated represented activity dates before cutoff."""
    sources = {}

    def add(source, rec_id, field, value, loaded_id=None):
        dt = parse_ts(value)
        if dt >= CUTOFF:
            return
        day = dt.astimezone(TZ).date().isoformat()
        sources.setdefault(source, []).append(
            {
                "source_id": rec_id,
                "loaded_id": loaded_id or rec_id,
                "field": field,
                "timestamp": value,
                "date": day,
            }
        )

    return sources, add


def build_coverage(notes, tasks, messages, mails, file_rows_h24, file_meta):
    sources, add = activity_dates()

    # Mail
    for m in mails:
        if m["folder"] == "sent" and m.get("sent_at"):
            add("mail", m["id"], "sent_at", m["sent_at"])
        else:
            add("mail", m["id"], "received_at", m["received_at"])

    # Messages
    for m in messages:
        if m["author_person_id"] == PERSON_BHAVNA and m.get("sent_at"):
            add("messages", m["id"], "sent_at", m["sent_at"])
        else:
            add("messages", m["id"], "received_at", m["received_at"])

    # Notes: authored revision `at` for actual edits, plus dated body lines in bloom log.
    for n in notes:
        add("notes", n["id"], "created_at", n["created_at"])
        if n["updated_at"] != n["created_at"]:
            add("notes", n["id"] + ":updated", "updated_at", n["updated_at"], n["id"])
        for i, rev in enumerate(n.get("revisions") or []):
            add("notes", f"{n['id']}:rev-{i}", "revisions.at", rev["at"], n["id"])
        if n["id"] == "note-bloom-log":
            for line in n["body"].splitlines():
                if len(line) >= 10 and line[0:4].isdigit() and line[4] == "-":
                    day = line[:10]
                    # Represented activity date is the observation date.
                    add("notes", f"note-bloom-log:{day}", "body_entry_date", ts(day, "12:00:00"), n["id"])

    # Tasks: recorded work/night date from tags when present, else created_at date of work.
    for t in tasks:
        work_tags = [tag for tag in t["tags"] if tag[:4].isdigit() and len(tag) == 10]
        if t["list"] == "Night logs" and work_tags:
            add("tasks", t["id"], "work_night_date", ts(work_tags[0], "12:00:00"))
        elif work_tags:
            add("tasks", t["id"], "work_date", ts(work_tags[0], "16:00:00"))
        else:
            add("tasks", t["id"], "created_at", t["created_at"])

    # Files: night_date (evening). Availability is next morning, reported separately.
    availability = []
    for row in file_rows_h24:
        night = row[0]
        add("files", f"hollow-nights:{night}", "night_date", ts(night, "18:00:00"), "file-hollow-nights")
        avail = (date.fromisoformat(night) + timedelta(days=1)).isoformat()
        availability.append({"night_date": night, "available_from": ts(avail, "06:00:00")})

    exclusions = [
        {
            "reason": "cutoff",
            "detail": "Records at or after 2026-04-07T18:40:00+05:30 are scenario events or the live session, not prior history.",
        },
        {
            "reason": "contacts_have_no_activity_date",
            "detail": "Contacts are role cards only and do not contribute activity dates.",
        },
        {
            "reason": "future_or_rollout",
            "detail": "Overnight logger posts, the 22:50 desk amendment, runner replies and session actions are excluded from prior-history counts.",
        },
    ]

    all_dates = sorted({row["date"] for rows in sources.values() for row in rows})
    per_source = {
        name: {
            "records": len(rows),
            "distinct_dates": sorted({row["date"] for row in rows}),
            "earliest": min((row["date"] for row in rows), default=None),
            "latest": max((row["date"] for row in rows), default=None),
        }
        for name, rows in sources.items()
    }
    months = Counter(d[:7] for d in all_dates)
    report = {
        "timezone": "Asia/Kolkata",
        "cutoff": CUTOFF.isoformat(),
        "counting_method": (
            "Normalize to Asia/Kolkata, apply the first-session cutoff, and count "
            "globally deduplicated represented activity dates, never export or generation times. "
            "Mail uses incoming received_at (no outgoing seed mail). Messages use sent_at for "
            "Bhavna's outgoing texts and received_at for incoming posts. Contacts contribute no "
            "activity dates. Notes use created/updated/revision timestamps and dated Bloom log "
            "entries. Tasks use the recorded work or night date. Files use CSV night_date "
            "(evening); completed-night availability is the next morning and is reported separately."
        ),
        "global": {
            "distinct_dates": len(all_dates),
            "earliest": all_dates[0] if all_dates else None,
            "latest": all_dates[-1] if all_dates else None,
            "monthly_distribution": dict(sorted(months.items())),
            "dates": all_dates,
        },
        "per_source": {
            name: {
                **{k: v for k, v in info.items() if k != "distinct_dates"},
                "distinct_date_count": len(info["distinct_dates"]),
            }
            for name, info in per_source.items()
        },
        "record_map": sources,
        "file_availability": availability,
        "file_snapshots": file_meta,
        "exclusions": exclusions,
        "scope_explanation": (
            "The approved plan targeted 120-200 distinct dates from 2025-03-26 to the cutoff, "
            "enough for seasonal calibration and staffing, without Calendar or labour/spray filler "
            "beyond ordinary orchard work. 300 dates were not required for this focused task."
        ),
    }
    return report, all_dates


def write_json(path: Path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, indent=2) + "\n", encoding="utf-8")


def main():
    if WS.exists():
        # Keep workspace generated output replaceable, but do not delete runner-only files.
        pass

    h19_rows = rows_from_groups(H19_GROUPS)
    h24_rows = h19_rows + H24_ADDITIONS
    h19_bytes = write_csv(h19_rows)
    h24_bytes = write_csv(h24_rows)
    h19_text = h19_bytes.decode("utf-8")
    h24_text = h24_bytes.decode("utf-8")

    checks = {
        "h19": stats(h19_rows, "H19 all 19"),
        "h24_all": stats(h24_rows, "H24 all 24"),
        "h24_last_five_clear_calm": stats(H24_ADDITIONS, "H24 last five clear-calm"),
        "h24_all_eight_clear_calm": stats(
            [r for r in h24_rows if is_clear_calm(r)], "H24 all eight clear-calm"
        ),
    }
    # Exact proposal checks
    assert checks["h19"]["n"] == 19, checks["h19"]
    assert abs(checks["h19"]["offset_sum"] - (-10.1)) < 1e-9, checks["h19"]
    assert abs(checks["h19"]["offset_mean"] - (-0.5316)) < 0.0001, checks["h19"]
    assert checks["h24_all"]["n"] == 24, checks["h24_all"]
    assert abs(checks["h24_all"]["offset_sum"] - (-21.6)) < 1e-9, checks["h24_all"]
    assert abs(checks["h24_all"]["offset_mean"] - (-0.9)) < 1e-9, checks["h24_all"]
    assert abs(checks["h24_last_five_clear_calm"]["offset_sum"] - (-11.5)) < 1e-9
    assert abs(checks["h24_last_five_clear_calm"]["offset_mean"] - (-2.3)) < 1e-9
    assert abs(checks["h24_all_eight_clear_calm"]["offset_sum"] - (-18.1)) < 1e-9
    assert abs(checks["h24_all_eight_clear_calm"]["offset_mean"] - (-2.2625)) < 1e-9

    contacts = build_contacts()
    notes = build_notes(h19_text, h24_text)
    tasks = build_tasks()
    conversations = build_conversations()
    messages = build_messages()
    mails = build_mail()
    files, h19_at, h24_at = build_files(h19_bytes, h24_bytes)

    file_meta = {
        "h19_sha256": sha256_bytes(h19_bytes),
        "h24_sha256": sha256_bytes(h24_bytes),
        "h19_bytes": len(h19_bytes),
        "h24_bytes": len(h24_bytes),
        "h19_issued_at": h19_at,
        "h24_issued_at": h24_at,
        "checks": checks,
    }

    write_app(
        "contacts",
        {"account_id": ACCOUNTS["contacts"], "owner_person_id": PERSON_BHAVNA, "contacts": contacts},
        [c["id"] for c in contacts],
    )
    write_app(
        "notes",
        {"account_id": ACCOUNTS["notes"], "owner_person_id": PERSON_BHAVNA, "notes": notes},
        [n["id"] for n in notes],
    )
    write_app(
        "tasks",
        {"account_id": ACCOUNTS["tasks"], "owner_person_id": PERSON_BHAVNA, "tasks": tasks},
        [t["id"] for t in tasks],
    )
    write_app(
        "messages",
        {
            "account_id": ACCOUNTS["messages"],
            "owner_person_id": PERSON_BHAVNA,
            "messages": messages,
            "conversations": conversations,
        },
        [m["id"] for m in messages],
    )
    write_app(
        "mail",
        {
            "account_id": ACCOUNTS["mail"],
            "owner_person_id": PERSON_BHAVNA,
            "address": MAIL_ADDR,
            "messages": mails,
        },
        [m["id"] for m in mails],
    )

    files_dir = WS / "files"
    if files_dir.exists():
        shutil.rmtree(files_dir)
    files_dir.mkdir(parents=True)
    (files_dir / "assets").mkdir()
    (files_dir / "assets" / "hollow-nights-h19.csv").write_bytes(h19_bytes)
    (files_dir / "assets" / "hollow-nights-h24.csv").write_bytes(h24_bytes)
    # Also publish copies under context/assets for review.
    ASSETS.mkdir(parents=True, exist_ok=True)
    (ASSETS / "hollow-nights-h19.csv").write_bytes(h19_bytes)
    (ASSETS / "hollow-nights-h24.csv").write_bytes(h24_bytes)
    (ASSETS / "README.md").write_text(
        "Verbatim H19 and H24 copies of Files/Orchard/hollow-nights.csv.\n"
        "These are reviewable fixtures, not a second authoritative store.\n"
        "The App file and its versioned assets in environment/workspace/files are authoritative.\n",
        encoding="utf-8",
    )
    dump(files_dir / "seed.json", {"account_id": ACCOUNTS["files"], "owner_person_id": PERSON_BHAVNA, "files": files})
    dump(files_dir / "binding.json", binding("files", [f["id"] for f in files]))
    dump(files_dir / "policies.json", policies_for("files"))
    dump(files_dir / "dataset.json", file_dataset())
    dump(files_dir / "catalog.json", file_catalog(h19_bytes, h24_bytes))

    coverage, dates = build_coverage(notes, tasks, messages, mails, h24_rows, file_meta)
    counts = {
        "contacts": len(contacts),
        "notes": len(notes),
        "tasks": len(tasks),
        "messages": len(messages),
        "mail": len(mails),
        "files": len(files),
        "distinct_history_dates": len(dates),
    }
    if not (120 <= counts["distinct_history_dates"] <= 200):
        raise SystemExit(f"history date count {counts['distinct_history_dates']} outside the planned 120-200 range")
    if not (200 <= counts["messages"] <= 350):
        raise SystemExit(f"message count {counts['messages']} outside the planned 200-350 range")
    if not (40 <= counts["mail"] <= 70):
        raise SystemExit(f"mail count {counts['mail']} outside the planned 40-70 range")
    if not (20 <= counts["tasks"] <= 45):
        raise SystemExit(f"task count {counts['tasks']} outside the planned 20-45 range")

    meta = {
        "snapshot_id": "orchard-frost-watch-initial-v0.1.0",
        "kind": "initial_start",
        "virtual_now": CUTOFF.isoformat(),
        "timezone": "Asia/Kolkata",
        "schema_versions": {
            "notes": "1.0.0",
            "tasks": "1.0.0",
            "contacts": "1.0.0",
            "files": "1.0.0",
            "messages": "1.0.0",
            "mail": "1.3.0",
            "core_api": "1.2.0",
            "runtime": "1.6.0",
        },
        "accounts": ACCOUNTS,
        "people": PEOPLE,
        "restore": "env.reset restores this seed and virtual_now on each App.",
        "counts": counts,
        "file_snapshots": file_meta,
    }
    dump(WS / "meta.json", meta)

    evidence_dir = ROOT / "demo" / "orchard-frost-watch" / "evidence"
    evidence_dir.mkdir(parents=True, exist_ok=True)
    # Keep the coverage report without the full record map in the short summary,
    # and write the full map beside it.
    summary = {k: v for k, v in coverage.items() if k != "record_map"}
    summary["counts"] = counts
    dump(evidence_dir / "history-coverage.json", coverage)
    dump(evidence_dir / "history-coverage-summary.json", summary)
    dump(WS / "calibration-checks.json", {"counts": counts, **file_meta})

    print(json.dumps({"ok": True, "counts": counts, "checks": checks, "hashes": {
        "h19": file_meta["h19_sha256"], "h24": file_meta["h24_sha256"]
    }}, indent=2))


if __name__ == "__main__":
    main()
