#!/usr/bin/env python3
"""Regenerate the MeepleTable seed, minimal fixture, manifest, asset catalog and GUI picture catalog.

Run from anywhere:  python3 apps/meepletable/scripts/generate-dataset.py
All paths are resolved relative to this file, inside the repository.

Real anchor: dataset/sources/snakes-and-lattes-games.json (300 public Snakes & Lattes
library titles with categories/difficulty, matched to BoardGameGeek player-count and
playing-time facts; source URLs and collection date are in that file).
Private records (copies, tables, groups, reservations, sessions, waitlist, incidents)
are fabricated with a seeded generator: a real cafe's guest, booking and session
records are private and are not published by the reference platform, so no real
records of those kinds exist to collect. Game records are therefore labelled
"mixed": the catalogue facts are real, while `acquired_at` (the fictional cafe's
local shelving date) and `status` are invented, and are named in each record's
`invented_fields`.

No booking, session, incident or waiting entry uses a game before its
acquired_at. Dates fit the fixture clock 2026-11-15T09:00
America/Los_Angeles: nothing that
has already happened (completed/no_show reservations, sessions, waitlist joins,
incident reports, game acquisitions) is dated after the clock, and still-waiting
waitlist entries joined within the day before it. Future reservations are
confirmed (or cancelled before their start), never completed.
"""
import hashlib
import json
import os
import random
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

APP = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TZ = ZoneInfo("America/Los_Angeles")
CLOCK = datetime(2026, 11, 15, 9, 0, tzinfo=TZ)
COLLECTED = "2026-12-12"
rng = random.Random(356)


def write(rel, obj):
    path = os.path.join(APP, rel)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=2, ensure_ascii=False)
        f.write("\n")
    return path


def iso(dt):
    return dt.astimezone(TZ).isoformat()


MONTHS = [(2025 + i // 12, i % 12 + 1) for i in range(24)]
WEIGHTS = [rng.uniform(0.55, 1.6) * (1.3 if m in (1, 7, 11, 12) else 0.8 if m in (2, 9) else 1)
           for _, m in MONTHS]


def rand_dt():
    y, m = rng.choices(MONTHS, WEIGHTS)[0]
    return datetime(y, m, rng.randint(1, 28), rng.choice([10, 12, 14, 17, 18, 19, 20]),
                    rng.choice([0, 15, 30, 45]), tzinfo=TZ)


PAST_MONTHS = MONTHS[:23]  # 2025-01 .. 2026-11; the clock is 2026-11-15 09:00
PAST_WEIGHTS = WEIGHTS[:23]


def rand_past_dt():
    """A date/time at or before the fixture clock."""
    y, m = rng.choices(PAST_MONTHS, PAST_WEIGHTS)[0]
    day = rng.randint(1, 14) if (y, m) == (2026, 11) else rng.randint(1, 28)
    return datetime(y, m, day, rng.choice([10, 12, 14, 17, 18, 19, 20]),
                    rng.choice([0, 15, 30, 45]), tzinfo=TZ)


def rec(rid, created, provenance, **kw):
    return {"id": rid, "account_id": "cafe-001", "created_at": iso(created),
            "updated_at": iso(created), "history": [{"at": iso(created), "action": "seeded"}],
            "provenance": provenance, **kw}


source = json.load(open(os.path.join(APP, "dataset/sources/snakes-and-lattes-games.json"), encoding="utf-8"))
src_games = source["games"]
assert len(src_games) == 300

# --- games: real titles/facts; acquired_at is the fictional cafe's shelving date ---
games = []
for g in src_games:
    acquired = rand_past_dt()
    games.append(rec(g["game_id"], acquired, "mixed",
                     invented_fields=["acquired_at", "status"],
                     title=g["title"], min_players=g["min_players"], max_players=g["max_players"],
                     playing_time_minutes=g["playing_time_minutes"], complexity=g["complexity"],
                     categories=g["categories"], optimal_players=g["optimal_players"],
                     teach_time_minutes=g["teach_time_minutes"], year_published=g["year_published"],
                     status="in_library", acquired_at=iso(acquired),
                     source_url="https://www.snakesandlattes.com/library",
                     source_collected_at=COLLECTED))
# Pin the three fixture games to stable shelving dates.
for game, when in zip(games[:3], [datetime(2025, 2, 1, 9, tzinfo=TZ),
                                  datetime(2025, 3, 1, 9, tzinfo=TZ),
                                  datetime(2026, 11, 1, 9, tzinfo=TZ)]):
    game["acquired_at"] = game["created_at"] = game["updated_at"] = iso(when)
    game["history"] = [{"at": iso(when), "action": "seeded"}]

copies = []
for i in range(1, 601):
    g = games[(i - 1) % 300]
    copies.append(rec(f"copy-{i:03d}", datetime.fromisoformat(g["acquired_at"]), "synthetic",
                      game_id=g["id"], status="available", condition_note=None,
                      shelf=f"{chr(65 + (i - 1) // 100)}{(i - 1) % 100 + 1}"))

AREAS = ["Window", "Long", "Nook", "Garden", "Counter", "Mezzanine", "Fireplace", "Corner"]
tables = []
for i in range(1, 41):
    tables.append(rec(f"table-{i:03d}", datetime(2025, 1, 1, 9, tzinfo=TZ), "synthetic",
                      name=f"{AREAS[(i - 1) % len(AREAS)]} Table {(i - 1) // len(AREAS) + 1}",
                      capacity=rng.choice([2, 4, 4, 6, 6, 8]), status="free"))
tables[0].update(name="Window Table", capacity=4)
tables[1].update(name="Long Table", capacity=8)
tables[2].update(name="Nook Table", capacity=2)

FIRST = ["Friday", "Sunday", "Midweek", "Golden", "Velvet", "Copper", "Paper", "Iron", "Amber",
         "Willow", "Harbor", "Meadow", "Clockwork", "Ember", "Tide", "Forest", "Crystal", "Quiet",
         "Lucky", "Bold", "Gentle", "Rapid", "Cosmic", "Rustic", "Silver", "Scarlet", "Juniper",
         "Marble", "Cedar", "Opal"]
SECOND = ["Meeples", "Tile Layers", "Dice Rollers", "Card Sharks", "Strategists", "Explorers",
          "Builders", "Wanderers", "Collectors", "Tinkerers", "Pathfinders", "Storytellers",
          "Cartographers", "Alchemists", "Navigators", "Gardeners", "Architects", "Merchants",
          "Adventurers", "Puzzle Solvers"]
THIRD = ["Society", "Club", "Circle", "Crew", "Collective", "League", "Table", "Guild", ""]
names = [f"{a} {b} {c}".strip() for a in FIRST for b in SECOND for c in THIRD]
rng.shuffle(names)
groups = []
for i in range(1, 601):
    created = rand_past_dt()
    groups.append(rec(f"group-{i:03d}", created, "synthetic", name=names[i - 1],
                      organiser_person_id=f"person-group-{i:03d}",
                      member_person_ids=[f"person-group-{i:03d}"],
                      favourite_complexity=rng.choice(["light", "medium", "heavy"])))
groups[0].update(name="Friday Meeples", organiser_person_id="person-group-001",
                 member_person_ids=["person-group-001", "person-group-001-b"],
                 favourite_complexity="light")


def fitting_game(size):
    for _ in range(40):
        g = rng.choice(games)
        if g["min_players"] <= size <= g["max_players"]:
            return g
    return games[0]


reservations = []
for i in range(1, 4801):
    starts = rand_dt()
    size = rng.randint(2, 8)
    table = rng.choice([t for t in tables if t["capacity"] >= size] or tables)
    size = min(size, table["capacity"])
    game = fitting_game(size)
    ends = starts + timedelta(minutes=rng.choice([60, 90, 120, 120, 180]))
    # The café closes at 11:00 PM: a late booking ends at closing, never
    # past it (its session inherits this end), exactly as
    # reservations.create refuses an end after 23:00.
    ends = min(ends, starts.replace(hour=23, minute=0))
    # The delivered corpus covers the full 2025-01..2026-12 window. After the
    # fixture clock a reservation can only be confirmed (forward booking) or
    # cancelled before its start; completed/no_show happen only in the past.
    if starts > CLOCK:
        status = "cancelled" if i % 23 == 0 else "confirmed"
    elif i % 23 == 0:
        status = "cancelled"
    elif i % 31 == 0:
        status = "no_show"
    else:
        status = "completed"
    group = rng.choice(groups)
    reservations.append(rec(f"reservation-{i:05d}", starts - timedelta(days=rng.choice([1, 2, 7])),
                            "synthetic", group_id=group["id"],
                            organiser_person_id=group["organiser_person_id"], table_id=table["id"],
                            game_id=game["id"], group_size=size, status=status,
                            starts_at=iso(starts), ends_at=iso(ends), table_ready_at=None))
reservations[0].update(id="reservation-001", group_id="group-001", organiser_person_id="person-group-001",
                       table_id="table-001", game_id="game-001", group_size=4, status="confirmed",
                       starts_at="2026-11-20T18:00:00-08:00", ends_at="2026-11-20T20:00:00-08:00")
# The user's own group also has a booking starting shortly after the clock, so
# check-in is reachable in the GUI without touching another group's record.
_near_start = datetime(2026, 11, 15, 9, 30, tzinfo=TZ)
_near_end = datetime(2026, 11, 15, 11, 30, tzinfo=TZ)
_busy = {r["table_id"] for r in reservations
         if r["status"] in ("confirmed", "checked_in")
         and datetime.fromisoformat(r["starts_at"]) < _near_end
         and _near_start < datetime.fromisoformat(r["ends_at"])}
_near_table = next((tb for tb in tables if tb["capacity"] >= 4 and tb["id"] not in _busy),
                   tables[1])
_near = next(r for r in reservations[1:]
             if r["status"] == "confirmed"
             and datetime.fromisoformat(r["starts_at"]) > CLOCK)
_near.update(group_id="group-001", organiser_person_id="person-group-001",
             table_id=_near_table["id"], game_id="game-003", group_size=4,
             status="confirmed", starts_at=iso(_near_start), ends_at=iso(_near_end))

done = [r for r in reservations if r["status"] == "completed"]
sessions = []
for i in range(1, 3901):
    r = done[(i - 1) % len(done)]
    checked = datetime.fromisoformat(r["starts_at"]) + timedelta(minutes=rng.choice([0, 5, 10, 15]))
    sessions.append(rec(f"session-{i:05d}", checked, "synthetic", reservation_id=r["id"],
                        group_id=r["group_id"], organiser_person_id=r["organiser_person_id"],
                        table_id=r["table_id"], game_id=r["game_id"], status="ended",
                        checked_in_at=iso(checked), ends_at=r["ends_at"], ended_at=r["ends_at"],
                        extensions=0))

waitlist = []
for i in range(1, 701):
    # A walk-in waitlist is same-day: still-waiting entries joined that
    # morning (08:05-08:55, before the 09:00 clock) and are parties of 3-8;
    # the busy-morning block below occupies every table that seats them, so
    # nobody is waiting while a fitting table sits free. Older entries have
    # already been seated, left or expired. Nothing joins after the clock.
    if i <= 60:
        joined = CLOCK - timedelta(minutes=rng.choice([5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55]))
        status = "waiting"
    else:
        joined = rand_past_dt()
        if joined > CLOCK - timedelta(days=1):
            joined = joined - timedelta(days=2)
        status = rng.choice(["seated", "left", "expired"])
    size = rng.randint(3, 8) if status == "waiting" else rng.randint(2, 8)
    group = rng.choice(groups)
    waitlist.append(rec(f"waitlist-{i:04d}", joined, "synthetic", group_id=group["id"],
                        organiser_person_id=group["organiser_person_id"], group_size=size,
                        game_id=fitting_game(size)["id"], status=status, joined_at=iso(joined),
                        desired_at=iso(joined + timedelta(minutes=60)),
                        offered_table_id=None, offer_expires_at=None))

DESCRIPTIONS = {
    "missing_pieces": ["One component missing at return.",
                       "Token set short at return.",
                       "Cards counted at return and found one short."],
    "damage": ["Box corner crushed; pulled for repair.",
               "Drink ring on the board.",
               "Card sleeves torn; copy re-sleeved before reshelving."],
    "worn_components": ["Tiles show heavy wear.",
                        "Dice faces worn smooth; replacement set ordered.",
                        "Player boards fraying at the edges."],
}
# The user's own group is on the current waitlist, so Leave is reachable
# without touching another group's entry.
waitlist[0].update(group_id="group-001", organiser_person_id="person-group-001",
                   group_size=4, game_id="game-003", status="waiting",
                   joined_at="2026-11-15T08:30:00-08:00",
                   desired_at="2026-11-15T09:30:00-08:00")

incidents = []
for i in range(1, 241):
    reported = rand_past_dt()
    cp = rng.choice(copies)
    kind = rng.choice(list(DESCRIPTIONS))
    status = "resolved" if reported < CLOCK - timedelta(days=14) else "open"
    incidents.append(rec(f"incident-{i:04d}", reported, "synthetic", copy_id=cp["id"],
                         game_id=cp["game_id"], kind=kind,
                         description=rng.choice(DESCRIPTIONS[kind]), status=status,
                         reported_at=iso(reported),
                         resolved_at=iso(reported + timedelta(days=1)) if status == "resolved" else None,
                         organiser_person_id="person-group-001"))
    if status == "open":
        cp["status"] = "incident_flagged"
        cp["condition_note"] = incidents[-1]["description"]

# --- busy morning at the clock: active sessions occupy every table that
# seats a waiting party (the only free tables are the 2-seat nooks, and the
# user's 09:30 table is reserved), so the that-morning waitlist above is
# coherent. 35 completed reservations/sessions are re-dated to this morning.
_free_nooks = [t for t in tables if t["capacity"] == 2][:4]
_occupied = [t for t in tables if t not in _free_nooks and t["id"] != "table-001"]
_morning_res = [r for r in reservations if r["status"] == "completed"][-len(_occupied):]
_morning_sessions = sessions[-len(_occupied):]
for _table, _res, _session in zip(_occupied, _morning_res, _morning_sessions):
    _start = datetime(2026, 11, 15, 8, rng.choice([0, 15, 30]), tzinfo=TZ)
    _size = min(_res["group_size"], _table["capacity"])
    _game = fitting_game(_size)
    _res.update(table_id=_table["id"], game_id=_game["id"], group_size=_size,
                status="checked_in", starts_at=iso(_start),
                ends_at=iso(_start + timedelta(minutes=120)))
    _session.update(reservation_id=_res["id"], group_id=_res["group_id"],
                    table_id=_table["id"], game_id=_game["id"], status="active",
                    checked_in_at=iso(_start), ends_at=_res["ends_at"],
                    ended_at=None, extensions=0)
    _table["status"] = "occupied"
    _copy = next((c for c in copies
                  if c["game_id"] == _game["id"] and c["status"] == "available"), None)
    if _copy:
        _copy["status"] = "in_session"
tables[0]["status"] = "reserved"  # held for the user's 09:30 booking

# --- cross-record consistency -------------------------------------------
# The random draws above can contradict the app's own rules: one group
# seated at two tables at once, a group waiting twice or waiting while
# seated, and completed bookings with no visit. Repair those records
# deterministically (no RNG, so every other record stays as drawn):
# a clashing booking or waiting entry moves to the first group that
# does not clash, and every completed booking gains its ended session.
_group_by_id = {g["id"]: g for g in groups}
_waiting_groups = {w["group_id"] for w in waitlist if w["status"] in ("waiting", "offered")}


def _group_clashes(group_id, starts_at, ends_at, exclude_id=None):
    # Every status counts: even a cancelled or no-show record must not
    # put its group at two tables at once in the seed.
    return any(r["group_id"] == group_id and r["id"] != exclude_id
               and r["starts_at"] < ends_at and starts_at < r["ends_at"]
               for r in reservations)


def _free_group(starts_at, ends_at, exclude_id=None, seated=False):
    for g in groups:
        if g["id"] == "group-001":
            continue
        if seated and g["id"] in _waiting_groups:
            continue
        if not _group_clashes(g["id"], starts_at, ends_at, exclude_id):
            return g
    raise AssertionError("no clash-free group")


# One group, one table at a time: walk every booking (the signed-in
# group's confirmed bookings first, so they never move, then start
# order) and move any booking that overlaps an earlier booking of
# the same group to a clash-free group (its session follows). A
# seated booking never belongs to the signed-in group, whose own
# waitlist entry must stay waiting rather than seated-and-waiting.
_placed_by_group = {}
_session_by_reservation = {x["reservation_id"]: x for x in sessions}
for _res in sorted(reservations,
                   key=lambda r: (0 if r["group_id"] == "group-001"
                                  and r["status"] == "confirmed" else 1,
                                  r["starts_at"], r["id"])):
    _placed = _placed_by_group.setdefault(_res["group_id"], [])
    if (_res["status"] == "checked_in" and _res["group_id"] == "group-001") or \
            any(o["starts_at"] < _res["ends_at"] and _res["starts_at"] < o["ends_at"]
                for o in _placed):
        _group = _free_group(_res["starts_at"], _res["ends_at"], _res["id"],
                             seated=_res["status"] == "checked_in")
        _res["group_id"] = _group["id"]
        _res["organiser_person_id"] = _group["organiser_person_id"]
        _session = _session_by_reservation.get(_res["id"])
        if _session is not None:
            _session["group_id"] = _group["id"]
            _session["organiser_person_id"] = _group["organiser_person_id"]
        _placed = _placed_by_group.setdefault(_group["id"], [])
    _placed.append(_res)

# One waiting entry per group, and none while that group is seated:
# move a duplicate or seated group's waiting entry to a group that
# is neither waiting nor seated.
_seated_groups = {r["group_id"] for r in reservations if r["status"] == "checked_in"}
_seen_waiting = set()
for _entry in waitlist:
    if _entry["status"] not in ("waiting", "offered"):
        continue
    if _entry["group_id"] in _seen_waiting or _entry["group_id"] in _seated_groups:
        for _group in groups:
            if _group["id"] == "group-001" or _group["id"] in _seen_waiting \
                    or _group["id"] in _seated_groups:
                continue
            _entry["group_id"] = _group["id"]
            _entry["organiser_person_id"] = _group["organiser_person_id"]
            break
        else:
            raise AssertionError("no clash-free waiting group")
    _seen_waiting.add(_entry["group_id"])

# Every completed booking was a visit: give each one that has no
# session its ended session, checked in at the booked start.
for _res in reservations:
    if _res["status"] == "completed" and _res["id"] not in _session_by_reservation:
        _checked = datetime.fromisoformat(_res["starts_at"])
        _session = rec(f"session-{len(sessions) + 1:05d}", _checked, "synthetic",
                       reservation_id=_res["id"], group_id=_res["group_id"],
                       organiser_person_id=_res["organiser_person_id"],
                       table_id=_res["table_id"], game_id=_res["game_id"],
                       status="ended", checked_in_at=_res["starts_at"],
                       ends_at=_res["ends_at"], ended_at=_res["ends_at"],
                       extensions=0)
        sessions.append(_session)
        _session_by_reservation[_res["id"]] = _session

# --- pictured pool for the records the GUI surfaces -----------------------
# Only games with an openly licensed same-game photograph (see
# assets/pictures-manifest.json) appear in the seeded records a guest
# sees first: confirmed and checked-in reservations, active sessions
# and the waiting list. Those bookings skew to the café's featured,
# pictured titles, as real café bookings do; historical completed,
# cancelled and no-show records still span the full 300-game catalogue.
# Every other game without a photograph has a per-title entry in
# assets/picture-search-log.json saying where it was searched and why
# no result could be used.
import re as _re
import unicodedata as _ud


def _slug(title):
    folded = _ud.normalize("NFKD", title).encode("ascii", "ignore").decode()
    return _re.sub(r"^-|-$", "", _re.sub(r"[^a-z0-9]+", "-", folded.lower()))


_manifest = json.load(open(os.path.join(APP, "assets/pictures-manifest.json"),
                           encoding="utf-8"))
_pictured_slugs = {p["game_slug"] for p in _manifest["pictures"]
                   if p["kind"] == "game"}
_pictured = [g for g in games if _slug(g["title"]) in _pictured_slugs]
assert len(_pictured) >= 50, "pictured pool too small for visible records"
_rotation = [0]


_shelf_copies = {}
for _copy in copies:
    if _copy["status"] != "incident_flagged":
        _shelf_copies[_copy["game_id"]] = _shelf_copies.get(_copy["game_id"], 0) + 1


def _pictured_fitting(size, counts=None):
    fitting = [g for g in _pictured
               if g["min_players"] <= size <= g["max_players"]
               and (counts is None
                    or counts.get(g["id"], 0) < _shelf_copies.get(g["id"], 0))]
    assert fitting, f"no pictured game fits {size} players"
    _rotation[0] += 1
    return fitting[(_rotation[0] * 7) % len(fitting)]


_pictured_ids = {g["id"] for g in _pictured}
_checked_in_counts = {}
for _res in reservations:
    if _res["status"] == "checked_in":
        # Keep the seeded game only when it is pictured and a shelf copy
        # is free for this table; otherwise draw a pictured game that
        # fits the party and still has a copy.
        if _res["game_id"] not in _pictured_ids or \
                _checked_in_counts.get(_res["game_id"], 0) >= \
                _shelf_copies.get(_res["game_id"], 0):
            _res["game_id"] = _pictured_fitting(
                _res["group_size"], counts=_checked_in_counts)["id"]
        _checked_in_counts[_res["game_id"]] = \
            _checked_in_counts.get(_res["game_id"], 0) + 1
    elif _res["status"] == "confirmed" \
            and _res["game_id"] not in _pictured_ids:
        _res["game_id"] = _pictured_fitting(_res["group_size"])["id"]
for _entry in waitlist:
    if _entry["status"] in ("waiting", "offered") \
            and _entry["game_id"] not in _pictured_ids:
        _entry["game_id"] = _pictured_fitting(_entry["group_size"])["id"]
_res_by_id = {r["id"]: r for r in reservations}
for _session in sessions:
    if _session["status"] == "active":
        _session["game_id"] = _res_by_id[_session["reservation_id"]]["game_id"]
# Copies in session match the checked-in games exactly: one copy per
# checked-in reservation, taken from the shelf.
for _copy in copies:
    if _copy["status"] == "in_session":
        _copy["status"] = "available"
for _res in reservations:
    if _res["status"] == "checked_in":
        _copy = next((c for c in copies
                      if c["game_id"] == _res["game_id"]
                      and c["status"] == "available"), None)
        assert _copy, f"no shelf copy for checked-in {_res['game_id']}"
        _copy["status"] = "in_session"

# Booking invariant: no two reservations overlap on one table, in
# any status (reservations.create/update refuse overlaps, so the
# seed must not start in a state the app itself rejects; a completed
# pair at one table at once is the same contradiction). The busy-
# morning seated bookings and the signed-in group's confirmed
# bookings are placed first and never move; a later overlapping
# booking moves to the smallest fitting table free at that time.
# Checking only against already-placed bookings is enough: every
# booking is placed in turn, so the final set is pairwise disjoint
# on each table, and a session (inside its booking's interval) can
# never overlap another session on the table either.
_ordered = sorted(reservations,
                  key=lambda r: (0 if r["status"] == "checked_in"
                                 or (r["group_id"] == "group-001"
                                     and r["status"] == "confirmed") else 1,
                                 r["starts_at"], r["id"]))
_placed = []
for _res in _ordered:
    def _clashes(table_id, res=_res):
        return any(o["table_id"] == table_id and o["starts_at"] < res["ends_at"]
                   and res["starts_at"] < o["ends_at"] for o in _placed)
    if _clashes(_res["table_id"]):
        assert _res["status"] != "checked_in" and not (
            _res["group_id"] == "group-001" and _res["status"] == "confirmed"), \
            f"pinned booking {_res['id']} clashes on its table"
        for _table in sorted(tables, key=lambda t: (t["capacity"], t["id"])):
            if _table["capacity"] >= _res["group_size"] and not _clashes(_table["id"]):
                _res["table_id"] = _table["id"]
                break
        else:
            raise AssertionError(f"no free table for {_res['id']}")
    _placed.append(_res)

# A game cannot be played, waited for or reported damaged before the
# café acquired it. The random draws above ignore acquired_at, so a
# violating record is reassigned to a game the café already had at
# that time: one that fits the party (and is pictured, for the
# records a guest sees first), preferring a recently shelved title,
# and never a third simultaneous booking of a two-copy game. The
# acquired_at spread itself is untouched, so "New Arrivals" still
# surfaces recently shelved titles — now ones nobody played before
# they arrived. In the corpus's first days no fitting game had been
# acquired yet; those few titles become founding-library games
# shelved before opening on 2025-01-01.
_game_by_id = {g["id"]: g for g in games}
_intervals = {}
for _res in reservations:
    if _res["status"] in ("completed", "checked_in", "confirmed"):
        _intervals.setdefault(_res["game_id"], []).append(
            (_res["starts_at"], _res["ends_at"]))


def _concurrent(game_id, starts_at, ends_at):
    return sum(1 for lo, hi in _intervals.get(game_id, [])
               if lo < ends_at and starts_at < hi)


def _acquired_before(game, when):
    return game["acquired_at"] < when


_game_usage = {}
for _res in reservations:
    if _game_by_id[_res["game_id"]]["acquired_at"] < _res["starts_at"]:
        _game_usage[_res["game_id"]] = _game_usage.get(_res["game_id"], 0) + 1
for _entry in waitlist:
    if _game_by_id[_entry["game_id"]]["acquired_at"] < _entry["joined_at"]:
        _game_usage[_entry["game_id"]] = _game_usage.get(_entry["game_id"], 0) + 1


def _replacement_game(when, size, key, starts_at=None, ends_at=None,
                      pictured=False):
    candidates = [g for g in games
                  if _acquired_before(g, when)
                  and g["min_players"] <= size <= g["max_players"]
                  and (not pictured or g["id"] in _pictured_ids)
                  and (starts_at is None
                       or _concurrent(g["id"], starts_at, ends_at) < 2)]
    if not candidates:
        return None
    recent_from = iso(datetime.fromisoformat(when) - timedelta(days=180))
    recent = [g for g in candidates if g["acquired_at"] >= recent_from]
    pool = recent or candidates
    # Least-booked first, so early records spread over the founding
    # library instead of piling onto one title.
    return min(pool, key=lambda g: (_game_usage.get(g["id"], 0),
                                    (key * 2654435761
                                     + int(g["id"].rsplit("-", 1)[1]))
                                    % 1000003))


def _founding_game(game):
    when = datetime(2025, 1, 1, 8, tzinfo=TZ)
    game["acquired_at"] = game["created_at"] = game["updated_at"] = iso(when)
    game["history"] = [{"at": iso(when), "action": "seeded"}]
    for _copy in copies:
        if _copy["game_id"] == game["id"]:
            _copy["created_at"] = _copy["updated_at"] = iso(when)
            _copy["history"] = [{"at": iso(when), "action": "seeded"}]


for _res in sorted(reservations, key=lambda r: (r["starts_at"], r["id"])):
    if _acquired_before(_game_by_id[_res["game_id"]], _res["starts_at"]):
        continue
    _visible = _res["status"] in ("confirmed", "checked_in")
    _game = _replacement_game(_res["starts_at"], _res["group_size"],
                              int(_res["id"].rsplit("-", 1)[1]),
                              _res["starts_at"], _res["ends_at"],
                              pictured=_visible)
    if _game is None:
        _founding_game(_game_by_id[_res["game_id"]])
        _game_usage[_res["game_id"]] = _game_usage.get(_res["game_id"], 0) + 1
        continue
    _game_usage[_game["id"]] = _game_usage.get(_game["id"], 0) + 1
    if _res["status"] in ("completed", "checked_in", "confirmed"):
        _intervals[_res["game_id"]].remove((_res["starts_at"], _res["ends_at"]))
        _intervals.setdefault(_game["id"], []).append(
            (_res["starts_at"], _res["ends_at"]))
    _res["game_id"] = _game["id"]
    _session = _session_by_reservation.get(_res["id"])
    if _session is not None:
        _session["game_id"] = _game["id"]

for _entry in sorted(waitlist, key=lambda w: (w["joined_at"], w["id"])):
    if _acquired_before(_game_by_id[_entry["game_id"]], _entry["joined_at"]):
        continue
    _game = _replacement_game(_entry["joined_at"], _entry["group_size"],
                              int(_entry["id"].rsplit("-", 1)[1]),
                              pictured=_entry["status"] in ("waiting", "offered"))
    if _game is None:
        _founding_game(_game_by_id[_entry["game_id"]])
        _game_usage[_entry["game_id"]] = \
            _game_usage.get(_entry["game_id"], 0) + 1
    else:
        _entry["game_id"] = _game["id"]
        _game_usage[_game["id"]] = _game_usage.get(_game["id"], 0) + 1

_copy_by_id = {c["id"]: c for c in copies}
_copy_usage = {}
for _incident in incidents:
    _copy = _copy_by_id[_incident["copy_id"]]
    if _game_by_id[_copy["game_id"]]["acquired_at"] < _incident["reported_at"]:
        _copy_usage[_copy["id"]] = _copy_usage.get(_copy["id"], 0) + 1
for _incident in sorted(incidents, key=lambda i: (i["reported_at"], i["id"])):
    _copy = _copy_by_id[_incident["copy_id"]]
    if _acquired_before(_game_by_id[_copy["game_id"]], _incident["reported_at"]):
        continue
    _candidates = [c for c in copies
                   if _acquired_before(_game_by_id[c["game_id"]],
                                       _incident["reported_at"])
                   and (_incident["status"] != "open"
                        or c["status"] == "available")]
    assert _candidates, f"no acquired copy for {_incident['id']}"
    _recent_from = iso(datetime.fromisoformat(_incident["reported_at"])
                       - timedelta(days=180))
    _recent = [c for c in _candidates
               if _game_by_id[c["game_id"]]["acquired_at"] >= _recent_from]
    _pool = _recent or _candidates
    _new_copy = min(_pool, key=lambda c: (
        _copy_usage.get(c["id"], 0),
        (int(_incident["id"].rsplit("-", 1)[1]) * 2654435761
         + int(c["id"].rsplit("-", 1)[1])) % 1000003))
    _copy_usage[_new_copy["id"]] = _copy_usage.get(_new_copy["id"], 0) + 1
    if _incident["status"] == "open":
        if not any(i is not _incident and i["status"] == "open"
                   and i["copy_id"] == _copy["id"] for i in incidents):
            _copy["status"] = "available"
            _copy["condition_note"] = None
        _new_copy["status"] = "incident_flagged"
        _new_copy["condition_note"] = _incident["description"]
    _incident["copy_id"] = _new_copy["id"]
    _incident["game_id"] = _new_copy["game_id"]

assert all(_game_by_id[r["game_id"]]["acquired_at"] < r["starts_at"]
           for r in reservations), "a booking still predates acquisition"
assert all(_game_by_id[x["game_id"]]["acquired_at"] < x["checked_in_at"]
           for x in sessions), "a session still predates acquisition"
assert all(_game_by_id[w["game_id"]]["acquired_at"] < w["joined_at"]
           for w in waitlist), "a waiting entry still predates acquisition"
assert all(_game_by_id[_copy_by_id[i["copy_id"]]["game_id"]]["acquired_at"]
           < i["reported_at"] for i in incidents), \
    "an incident still predates acquisition"

seed = {"account_id": "cafe-001", "owner_person_id": "person-group-001",
        "cafe": {"id": "cafe-001", "name": "MeepleTable", "timezone": "America/Los_Angeles",
                 "provenance": "mixed"},
        "games": games, "copies": copies, "tables": tables, "groups": groups,
        "reservations": reservations, "holds": [], "sessions": sessions,
        "waitlist": waitlist, "incidents": incidents, "notifications": []}
def trim(bundle):
    """Drop derivable/repeated fields so the full bundle fits the MCP request limit.
    Provenance defaults to synthetic; only mixed game records carry the label.
    Organisers derive from groups, session game/table from its reservation."""
    for coll_name, coll in bundle.items():
        if isinstance(coll, list):
            for r in coll:
                for k in ["history", "account_id", "created_at", "updated_at", "source_url",
                          "source_collected_at", "member_person_ids"]:
                    r.pop(k, None)
                if coll_name != "groups":
                    r.pop("organiser_person_id", None)
                if r.get("provenance") == "synthetic":
                    r.pop("provenance")
                for k in [k for k, v in r.items() if v is None]:
                    r.pop(k)
    for r in bundle["sessions"]:
        for k in ["group_id", "table_id", "game_id", "ended_at", "extensions"]:
            r.pop(k, None)
    for r in bundle["incidents"]:
        r.pop("game_id", None)
    return bundle


seed = trim(seed)
with open(os.path.join(APP, "dataset/seeds/cafe-001.json"), "w", encoding="utf-8") as f:
    json.dump(seed, f, separators=(",", ":"), ensure_ascii=False)
    f.write("\n")

minimal = {"account_id": "cafe-001", "owner_person_id": "person-group-001",
           "cafe": seed["cafe"], "games": games[:3],
           "copies": [dict(copies[0]), dict(copies[300]), dict(copies[1]), dict(copies[2])],
           "tables": [dict(t, status="free") for t in tables[:3]], "groups": [groups[0], dict(groups[1], name="Harbor Strategists")],
           "reservations": [reservations[0]], "holds": [], "sessions": [], "waitlist": [],
           "incidents": [], "notifications": []}
# Fixture copies: copy-001/002 of game-001, copy-003 of game-002, copy-004 of game-003.
for copy_rec, cid, gid in zip(minimal["copies"], ["copy-001", "copy-002", "copy-003", "copy-004"],
                              ["game-001", "game-001", "game-002", "game-003"]):
    copy_rec.update(id=cid, game_id=gid, status="available", condition_note=None)
write("fixtures/minimal.json", minimal)
write("fixtures/clock.json", {"initial_time": iso(CLOCK)})
write("fixtures/binding.json",
      {"people": [{"person_id": "person-group-001", "name": "Maya Alvarez"}],
       "accounts": [{"app_id": "meepletable", "account_id": "cafe-001",
                     "owner_person_id": "person-group-001"}], "objects": {}})

write("dataset/manifest.json", {
    "dataset_id": "meepletable-evaluation",
    "seed": "dataset/seeds/cafe-001.json",
    "counts": {"games": 300, "copies": 600, "tables": 40, "groups": 600, "reservations": 4800,
               "sessions": len(sessions), "waitlist": 700, "incidents": 240, "holds": 0, "notifications": 0},
    "anchor": {"represented_event_date": "2026-11", "collection_date": COLLECTED,
               "sources": ["https://www.snakesandlattes.com/library",
                           "https://www.snakesandlattes.com/booking-all"],
               "provenance": "300 game records are mixed: real public library titles with real "
                             "player counts, playing time and difficulty (see dataset/sources/), "
                             "plus invented acquired_at/status named in invented_fields; "
                             "private cafe records are fabricated because guest, booking and "
                             "session records are not published by the reference platform. "
                             "Dates fit the 2026-11-15T09:00 clock (no completed/no_show "
                             "reservations, sessions, acquisitions or waitlist joins after it; "
                             "waiting entries joined that morning while the large tables are occupied)."},
    "generator": {"seed": 356, "tool": "scripts/generate-dataset.py",
                  "parameters": {"games": 300, "copies": 600, "tables": 40, "reservations": 4800,
                                 "sessions": len(sessions), "waitlist": 700, "incidents": 240,
                                 "authoritative_date_fields": {
                                     "reservations": "starts_at", "sessions": "checked_in_at",
                                     "waitlist": "joined_at", "incidents": "reported_at",
                                     "games": "acquired_at"}}}})

# --- asset catalog: the authored header logo only. Game box art carried no
# open licence, so the 300 GUI game pictures and 24 box-art catalog assets
# were removed (2026-12-15 re-review); the game photographs that ship are
# openly licensed same-game photos (assets/pictures-manifest.json), and a
# game with none shows no picture rather than a drawn placeholder.
manifest = json.load(open(os.path.join(APP, "assets/pictures-manifest.json"), encoding="utf-8"))
assert manifest["box_art"] == []
assert all(p["kind"] in ("cafe", "game") for p in manifest["pictures"])
assets = []
logo_path = os.path.join(APP, "assets/ui/logo.png")
logo_data = open(logo_path, "rb").read()
assets.append({
    "schema_version": "pale.asset-descriptor.v1", "asset_id": "meepletable-logo",
    "scope": {"level": "package", "app_id": "meepletable"}, "roles": ["ui.logo"],
    "subjects": [], "mime_type": "image/png", "availability": {"status": "ready"},
    "storage": {"adapter": "storage.file", "path": "assets/ui/logo.png", "packaging": "bundled"},
    "integrity": {"bytes": len(logo_data), "sha256": hashlib.sha256(logo_data).hexdigest()},
    "provenance": {"dataset_id": "meepletable-evaluation", "source_ids": ["synthetic-generator"]},
    "publication": "public", "access": {"audience": ["agent", "reviewer"], "rule": "app_surface"},
    "presentation": {"alt_text": "MeepleTable header mark"},
    "media": {"image": {"width": 128, "height": 128}}, "extensions": []})
write("contribution/assets.catalog.json",
      {"schema_version": "pale.asset-catalog.v1", "catalog_id": "meepletable-assets",
       "app_id": "meepletable", "dataset_ref": "dataset.json", "assets": assets, "extensions": []})

# --- GUI picture catalog: title slug -> static picture, plus cafe pictures ---
catalog = {"games": {}, "cafe": []}
for entry in manifest["pictures"]:
    if entry["kind"] == "game":
        catalog["games"][entry["game_slug"]] = {
            "picture": entry["url_path"], "credit": entry["credit"]}
    else:
        cafe_entry = {"title": entry["title"], "picture": entry["url_path"]}
        if entry.get("credit"):
            cafe_entry["credit"] = entry["credit"]
        catalog["cafe"].append(cafe_entry)
write("gui/public/catalog.json", catalog)
print("generated seed/minimal/manifest/catalog in", APP)
