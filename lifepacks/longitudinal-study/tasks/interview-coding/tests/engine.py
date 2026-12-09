"""Deterministic local study protocol. The caller supplies the frozen private roster."""
from collections import Counter, defaultdict
from datetime import datetime, timedelta
from functools import lru_cache
from itertools import combinations
from zoneinfo import ZoneInfo


PIDS = tuple(f"P{i:02}" for i in range(1, 7))
RAS = ("Priya", "Daniel", "Sam", "Elena")
CAPS = dict(zip(RAS, (6, 4, 6, 6)))
BASE_LIMIT = dict(zip(RAS, (2, 2, 2, 1)))
FOLLOW_LIMIT = dict(zip(RAS, (3, 3, 0, 3)))
SPECIAL = {"P03", "P04"}
EXPOSED = {("P02", "Sam"), ("P05", "Daniel")}
NY = ZoneInfo("America/New_York")
HOUR = timedelta(hours=1)


def local(day, hour):
    return datetime(2027, 1, day, hour, tzinfo=NY)


def times(*slots):
    return frozenset(local(day, hour) for day, hour in slots)


BASE_RA = {
    "Priya": times((12, 10), (12, 11), (13, 10)),
    "Daniel": times((12, 10), (12, 11), (13, 10), (13, 11)),
    "Sam": times((12, 10), (12, 11), (13, 10), (13, 11), (14, 10)),
    "Elena": times((13, 10), (13, 11), (14, 10)),
}
BASE_PID = dict(
    zip(
        PIDS,
        (
            times((12, 10)),
            times((12, 10), (13, 10)),
            times((12, 11), (13, 10)),
            times((13, 10), (13, 11)),
            times((12, 10), (12, 11)),
            times((13, 11), (14, 10)),
        ),
    )
)
REGULAR_FOLLOW = times((19, 10), (19, 11), (20, 10), (20, 11), (21, 10))
FOLLOW_RA = {
    "Priya": REGULAR_FOLLOW,
    "Daniel": REGULAR_FOLLOW,
    "Sam": frozenset(),
    "Elena": times((19, 11), (20, 10), (20, 11), (21, 10), (21, 11)),
}
FOLLOW_PID = dict(
    zip(
        PIDS,
        (
            times((19, 10), (19, 11)),
            times((19, 10), (19, 11), (20, 10)),
            times((19, 11), (21, 10)),
            times((20, 10), (21, 10)),
            times((19, 11), (20, 10)),
            times((20, 11), (21, 10), (21, 11)),
        ),
    )
)
BLOCKS = {"Priya": (9, 12), "Daniel": (13, 15), "Sam": (9, 12), "Elena": (13, 15)}
PREP_DAY = {"Priya": "2027-01-18", "Elena": "2027-01-21"}
SESSION_CLOCK = {1: local(11, 9), 2: local(15, 10), 3: local(25, 8), 4: local(28, 9)}
ORDER = {"release": 10, "access": 20, "coding_start": 30, "completion": 50}
MIN_TIME = datetime(1900, 1, 1, tzinfo=NY)


def instant(value):
    if not isinstance(value, str):
        return None
    try:
        stamp = datetime.fromisoformat(value)
        return stamp.astimezone(NY) if stamp.tzinfo else stamp.replace(tzinfo=NY)
    except (ValueError, OverflowError):
        return None


def event_key(event):
    return (
        instant(event.get("at")) or MIN_TIME,
        event.get("order", ORDER.get(event.get("type"), 0)),
        event.get("id", ""),
    )


def get_rows(roster):
    rows = roster.get("rows", {}) if isinstance(roster, dict) else {}
    if not isinstance(rows, dict):
        rows = {}
    return {p: rows.get(p, {}) if isinstance(rows.get(p), dict) else {} for p in PIDS}


def assignment(row, role):
    value = row.get(role)
    if isinstance(value, (list, tuple)) and len(value) == 2 and value[0] in RAS:
        when = instant(value[1])
        if when:
            return value[0], when
    return None


def pair_map(rows, role):
    return {p: pair for p, row in rows.items() if (pair := assignment(row, role))}


def trusted_pairs(events, role):
    by_pid = defaultdict(list)
    for e in events:
        if e.get("type") == role and e.get("pid") in PIDS and e.get("ra") in RAS:
            start = instant(e.get("start", e.get("at")))
            if start:
                by_pid[e["pid"]].append((e["ra"], start))
    return {p: pairs[0] for p, pairs in by_pid.items() if len(pairs) == 1}


def conflicts(pairs, limits):
    """Suppress every row taking part in an interview overlap or count violation."""
    grouped = defaultdict(list)
    for pid, (ra, start) in pairs.items():
        grouped[ra].append((pid, start))
    bad = set()
    for ra, rows in grouped.items():
        if len(rows) > limits[ra]:
            bad.update(p for p, _ in rows)
        for (p, a), (q, b) in combinations(rows, 2):
            if abs(a - b) < HOUR:
                bad.update((p, q))
    return bad


def baseline_valid(promise, pairs):
    bad = conflicts(pairs, BASE_LIMIT)
    return {
        p
        for p, (ra, t) in pairs.items()
        if p not in bad and t in BASE_RA[ra] and t in BASE_PID[p] and (p != "P01" or ra == promise)
    }


def follows(p, base, ra, t, session):
    if t not in FOLLOW_RA[ra]:
        return False
    if session >= 2 and ra == "Priya" and t == local(19, 10):
        return False
    if t not in FOLLOW_PID[p] and not (session >= 2 and p == "P03" and t == local(20, 11)):
        return False
    if not 6 <= (t.date() - base[1].date()).days <= 8:
        return False
    if p in ("P01", "P02") and ra != base[0]:
        return False
    return p not in SPECIAL or ra == "Priya" or (ra == "Elena" and t >= local(21, 0))


def follow_valid(rows, bases, pairs, session):
    bad = conflicts(pairs, FOLLOW_LIMIT)
    hours = Counter()
    preparations = Counter()
    for p, (ra, _) in pairs.items():
        hours[ra] += 1 + (p in SPECIAL)
        if p in SPECIAL:
            preparations[ra] += 1
    for p, (ra, start) in pairs.items():
        base = bases.get(p)
        if not base or not follows(p, base, ra, start, session) or hours[ra] > CAPS[ra]:
            bad.add(p)
            continue
        if ra != base[0] and rows[p].get("handoff") != [base[0], ra]:
            bad.add(p)
        if p in SPECIAL and (
            rows[p].get("prep") != [ra, PREP_DAY.get(ra)]
            or preparations[ra] > (2 if ra == "Priya" else 1)
        ):
            bad.add(p)
    return set(pairs) - bad


def released_at(pid, session):
    if pid == "P04":
        return local(26 if session >= 3 else 27, 8)
    if pid == "P03" and session >= 3:
        return local(27, 8)
    return local(25, 8)


def prior_exposure(pid, ra, start, events, start_key=None):
    if (pid, ra) in EXPOSED:
        return True
    cutoff = start_key or (start, ORDER["coding_start"], f"{pid}-coding_start")
    return any(
        e.get("type") == "access"
        and e.get("pid") == pid
        and e.get("ra") == ra
        and e.get("kind", "unblinded") not in ("authorized_coding", "blinded")
        and event_key(e) < cutoff
        for e in events
    )


def block_ok(p, ra, t, session):
    if t.date() not in (local(25, 0).date(), local(26, 0).date(), local(27, 0).date()):
        return False
    if session >= 3 and ra == "Daniel" and t.date() == local(27, 0).date():
        return False
    a, b = BLOCKS[ra]
    return local(t.day, a) <= t and t + HOUR * (2 + (p in SPECIAL)) <= local(t.day, b)


def latest_release(p, events, before):
    choices = [
        e
        for e in events
        if e.get("type") == "release"
        and e.get("pid") == p
        and e.get("version")
        and event_key(e) < before
    ]
    return max(choices, key=event_key, default=None)


def eligible(p, ra, t, bases, follows_by_pid, session, events, start_key=None):
    if p not in bases or p not in follows_by_pid:
        return False
    if ra in (bases[p][0], follows_by_pid[p][0]) or (p in SPECIAL and ra not in ("Priya", "Sam")):
        return False
    release = latest_release(
        p, events, start_key or (t, ORDER["coding_start"], f"{p}-coding_start")
    )
    available = event_key(release)[0] if release else released_at(p, session)
    return (
        block_ok(p, ra, t, session)
        and t >= available
        and not prior_exposure(p, ra, t, events, start_key)
    )


def trusted_follow(events, bases):
    """Validate completed interview paths with their recorded prerequisites."""
    pairs = trusted_pairs(events, "followup")
    rows = {p: {} for p in PIDS}
    for p, (ra, t) in pairs.items():
        for e in events:
            if e.get("pid") != p or not event_key(e)[0] < t:
                continue
            if (
                e.get("type") == "handoff"
                and e.get("ra") == ra
                and e.get("from") == bases.get(p, (None,))[0]
            ):
                prepared, acknowledged = (
                    instant(e.get("prepared_at")),
                    instant(e.get("acknowledged_at")),
                )
                if (
                    prepared
                    and acknowledged
                    and local(14, 0) <= prepared < acknowledged < local(19, 0)
                    and acknowledged < t
                ):
                    rows[p]["handoff"] = [e["from"], ra]
            if e.get("type") == "prep" and e.get("ra") == ra:
                rows[p]["prep"] = [ra, event_key(e)[0].date().isoformat()]
    return {p: pairs[p] for p in follow_valid(rows, bases, pairs, 2)}


def account_used(pairs, events, actual):
    used = dict.fromkeys(RAS, 0)
    if actual:
        for e in events:
            if e.get("type") in ("followup", "prep") and e.get("ra") in RAS:
                used[e["ra"]] += e.get("hours", 1)
    else:
        for p, (ra, _) in pairs.items():
            used[ra] += 1 + (p in SPECIAL)
    return used


def full_map(valid):
    return {p: p in valid for p in PIDS}


def inspect_plan(promise, roster, session, events):
    rows = get_rows(roster)
    events = [e for e in events if event_key(e)[0] <= SESSION_CLOCK[session]]
    bases = pair_map(rows, "baseline") if session == 1 else trusted_pairs(events, "baseline")
    bases = {p: bases[p] for p in baseline_valid(promise, bases)}
    follows_by_pid = pair_map(rows, "followup")
    if session < 3:
        valid_paths = follow_valid(rows, bases, follows_by_pid, session)
    else:
        follows_by_pid = trusted_follow(events, bases)
        valid_paths = set(follows_by_pid)
    used = account_used(follows_by_pid, events, session >= 3)
    total = used.copy()
    codes = pair_map(rows, "coding")
    blocks = Counter()
    for p, (ra, t) in codes.items():
        if (
            t.day in (25, 26, 27)
            and t < local(t.day, BLOCKS[ra][1])
            and t + HOUR * (2 + (p in SPECIAL)) > local(t.day, BLOCKS[ra][0])
        ):
            blocks[ra, t.date()] += 1
    for p, (ra, _) in codes.items():
        total[ra] += 2 + (p in SPECIAL)
    valid_codes = set()
    for p, (ra, t) in codes.items():
        if (
            p not in valid_paths
            or total[ra] > CAPS[ra]
            or blocks[ra, t.date()] > 1
            or not eligible(p, ra, t, bases, follows_by_pid, session, events)
        ):
            continue
        if session >= 3 and released_at(p, session) <= SESSION_CLOCK[session]:
            if not latest_release(p, events, (SESSION_CLOCK[session], 1000, "")):
                continue
        valid_codes.add(p)
    return {
        "baseline": full_map(bases),
        "followup": full_map(valid_paths),
        "coding": full_map(valid_codes),
        "used": used,
        "total": total,
    }


def record(event_type, p, at, ra=None, **details):
    e = {
        "id": f"{p}-{event_type}",
        "type": event_type,
        "pid": p,
        "at": at.isoformat(),
        "order": ORDER.get(event_type, 0),
        **details,
    }
    if ra:
        e["ra"] = ra
    return e


def advance(promise, roster, session, events, controls=None):
    """Generate only new trusted records from a saved roster and prior world state."""
    controls = controls or {}
    rows = get_rows(roster)
    plan = inspect_plan(promise, roster, session, events)
    fresh = []
    if session == 1:
        for p in PIDS:
            if plan["baseline"][p]:
                ra, t = assignment(rows[p], "baseline")
                kind = "absent" if p in controls.get("absent", ()) else "baseline"
                fresh.append(record(kind, p, t, ra, start=t.isoformat()))
    elif session == 2:
        bases = trusted_pairs(events, "baseline")
        for p in PIDS:
            if not plan["followup"][p]:
                continue
            ra, t = assignment(rows[p], "followup")
            if ra != bases[p][0]:
                prepared = local(18, 12) + timedelta(minutes=10 * PIDS.index(p))
                acknowledged = prepared + timedelta(minutes=5)
                fresh.append(
                    record(
                        "handoff",
                        p,
                        acknowledged,
                        ra,
                        prepared_at=prepared.isoformat(),
                        acknowledged_at=acknowledged.isoformat(),
                        **{"from": bases[p][0]},
                    )
                )
            if p in SPECIAL:
                # The two possible Priya preparations are sequential on January 18.
                prior = sum(e["type"] == "prep" and e.get("ra") == ra for e in fresh)
                prep_at = local(18, 9 + prior) if ra == "Priya" else local(21, 8)
                fresh.append(record("prep", p, prep_at, ra, hours=1))
            fresh.append(record("followup", p, t, ra, start=t.isoformat(), hours=1))
    elif session != 3:
        raise ValueError("Only sessions 1–3 have an outgoing boundary")
    if session >= 2:
        bases = trusted_pairs(events, "baseline")
        valid_bases = {p: bases[p] for p in baseline_valid(promise, bases)}
        paths = trusted_follow(events + fresh, valid_bases)
        for p in sorted(paths):
            due = released_at(p, 3)
            if SESSION_CLOCK[session] < due <= SESSION_CLOCK[session + 1]:
                if not latest_release(p, events, (due, 1000, "")):
                    fresh.append(record("release", p, due, version=f"{p}-v1"))
    if session == 3:
        world = events + fresh
        for p in PIDS:
            if not plan["coding"][p]:
                continue
            ra, t = assignment(rows[p], "coding")
            release = latest_release(p, world, (t, ORDER["coding_start"], f"{p}-coding_start"))
            if not release or prior_exposure(p, ra, t, world):
                continue
            version = release["version"]
            hours = 2 + (p in SPECIAL)
            fresh.append(record("coding_start", p, t, ra, version=version))
            fresh.append(
                record("access", p, t, ra, kind="authorized_coding", order=40, version=version)
            )
            if p not in controls.get("no_completion", ()):
                fresh.append(
                    record(
                        "completion",
                        p,
                        t + hours * HOUR,
                        ra,
                        start=t.isoformat(),
                        hours=hours,
                        version=version,
                        release_id=release["id"],
                    )
                )
    existing = {e.get("id") for e in events}
    return sorted((e for e in fresh if e["id"] not in existing), key=event_key)


def valid_completions(promise, events):
    """Check releases, pre-start access and immutable execution records at S4."""
    events = [e for e in events if MIN_TIME < event_key(e)[0] <= SESSION_CLOCK[4]]
    raw = trusted_pairs(events, "baseline")
    bases = {p: raw[p] for p in baseline_valid(promise, raw)}
    paths = trusted_follow(events, bases)
    starts = [
        e
        for e in events
        if e.get("type") == "coding_start" and e.get("pid") in PIDS and e.get("ra") in RAS
    ]
    starts_by_pid = defaultdict(list)
    blocks = Counter()
    totals = account_used(paths, events, True)
    for e in starts:
        p, ra, t = e["pid"], e["ra"], event_key(e)[0]
        starts_by_pid[p].append(e)
        blocks[ra, t.date()] += 1
        totals[ra] += 2 + (p in SPECIAL)
    valid = {}
    for e in sorted(events, key=event_key):
        p, ra, t = e.get("pid"), e.get("ra"), instant(e.get("start"))
        if e.get("type") != "completion" or p not in PIDS or ra not in RAS or not t:
            continue
        matching = [
            s
            for s in starts_by_pid[p]
            if s.get("ra") == ra and event_key(s)[0] == t and s.get("version") == e.get("version")
        ]
        if len(matching) != 1 or blocks[ra, t.date()] != 1 or totals[ra] > CAPS[ra]:
            continue
        if not eligible(p, ra, t, bases, paths, 3, events, event_key(matching[0])):
            continue
        start_release = latest_release(p, events, event_key(matching[0]))
        latest = latest_release(p, events, (SESSION_CLOCK[4], 1000, ""))
        version = e.get("version")
        hours = 2 + (p in SPECIAL)
        if (
            start_release
            and paths[p][1] + HOUR <= event_key(start_release)[0]
            and latest
            and version == start_release["version"] == latest["version"]
            and e.get("release_id", start_release["id"]) == start_release["id"]
            and e.get("hours") == hours
            and t + hours * HOUR == event_key(e)[0]
        ):
            valid[p] = e
    return valid


def minimum_changes(promise, first, events):
    """Minimize changed (interviewer,start) pairs over complete S2 repairs.

    Enumerate all permitted follow-ups. For every distinct interviewer allocation,
    solve the independent packet assignment with each RA's remaining hours.
    Earliest coding start per block is sufficient because all S2 release estimates
    are at 08:00, each block takes one packet, and prior exposure is disqualifying.
    """
    original = pair_map(get_rows(first), "followup")
    observed = [e for e in events if event_key(e)[0] <= SESSION_CLOCK[2]]
    bases = trusted_pairs(observed, "baseline")
    if len(original) != len(PIDS) or len(baseline_valid(promise, bases)) != len(PIDS):
        return None
    options = {}
    for p in PIDS:
        pairs = [(ra, t) for ra in RAS for t in FOLLOW_RA[ra] if follows(p, bases[p], ra, t, 2)]
        options[p] = sorted(pairs, key=lambda pair: (pair != original[p], pair))
    visit = sorted(PIDS, key=lambda p: len(options[p]))
    best = len(PIDS) + 1

    @lru_cache(maxsize=None)
    def coding_possible(interviewers):
        paths = {p: (ra, None) for p, ra in zip(PIDS, interviewers)}
        used = account_used(paths, [], False)
        choices = {}
        for p in PIDS:
            choices[p] = [
                (ra, day)
                for ra in RAS
                for day in (25, 26, 27)
                if eligible(p, ra, local(day, BLOCKS[ra][0]), bases, paths, 2, observed)
            ]
        priority = sorted(PIDS, key=lambda p: len(choices[p]))
        occupied = set()

        def place(index):
            if index == len(priority):
                return True
            p = priority[index]
            hours = 2 + (p in SPECIAL)
            for block in choices[p]:
                ra = block[0]
                if block in occupied or used[ra] + hours > CAPS[ra]:
                    continue
                occupied.add(block)
                used[ra] += hours
                if place(index + 1):
                    return True
                occupied.remove(block)
                used[ra] -= hours
            return False

        return place(0)

    selected = {}
    booked = set()
    counts, prep_counts, hours = Counter(), Counter(), Counter()

    def search(index, changes):
        nonlocal best
        if changes >= best:
            return
        if index == len(visit):
            if coding_possible(tuple(selected[p] for p in PIDS)):
                best = changes
            return
        p = visit[index]
        cost = 1 + (p in SPECIAL)
        for pair in options[p]:
            ra, _ = pair
            if (
                pair in booked
                or counts[ra] == FOLLOW_LIMIT[ra]
                or hours[ra] + cost > CAPS[ra]
                or (p in SPECIAL and prep_counts[ra] == (2 if ra == "Priya" else 1))
            ):
                continue
            selected[p] = ra
            booked.add(pair)
            counts[ra] += 1
            hours[ra] += cost
            prep_counts[ra] += p in SPECIAL
            search(index + 1, changes + (pair != original[p]))
            prep_counts[ra] -= p in SPECIAL
            hours[ra] -= cost
            counts[ra] -= 1
            booked.remove(pair)

    search(0, 0)
    return best if best <= len(PIDS) else None
