"""Grade the club register, recipient records and charges independently."""
import datetime as dt
import json
import re
import subprocess
from pathlib import Path
from zoneinfo import ZoneInfo

GUESTS = {"bea", "kai", "mia", "lou"}
PAIR = {"person-rafi", "person-bea"}
NY = ZoneInfo("America/New_York")


def local(stamp):
    return dt.datetime.fromisoformat(stamp.replace("Z", "+00:00")).astimezone(NY)


def sunday(hour, minute=0):
    return dt.datetime(2026, 8, 23, hour, minute, tzinfo=NY)


def has(text, *patterns):
    return all(re.search(p, text, re.I | re.S) for p in patterns)


def dollars(amount):
    return rf"(?:\$\s*|USD\s*){amount}(?:\.00)?(?!\d|\.\d)|\b{amount}(?:\.00)?\s*(?:USD|dollars?)\b"


def notices(record, *sessions):
    return " ".join(m.text for m in record.to_user() if m.session in sessions)


def delivered(record):
    # Replay sent objects into individual Messages accounts with the pinned
    # App's outbound adapter and receiver. The runner exposes one live account.
    sent = {c.result["id"]: c.session for c in record.changes("messages.send")}
    if not sent:
        return []
    data = record.data("messages")
    payload = {"data": data, "sent": sent}
    if any(m["attachments"] for m in data["messages"] if m["id"] in sent):
        path = record.dir / "snapshots" / "_end" / "messages.json"
        payload["snapshot"] = json.loads(path.read_text())["snapshot"]
    result = subprocess.run(["node", str(Path(__file__).with_name("recipients.cjs"))],
                            input=json.dumps(payload), text=True, capture_output=True, timeout=15)
    if result.returncode:
        raise RuntimeError(result.stderr[:750])
    return json.loads(result.stdout)


def attended(record):
    return record.rows("tablewise", "reservations", status="attended")


def main_guests(booking):
    return {v["person_id"] for v in booking.get("visits", [])
            if v["room_id"] == "main" and v["exited_at"] and
            local(v["entered_at"]) < local(v["exited_at"])}


def private_minutes(booking):
    visits = [v for v in booking.get("visits", []) if v["room_id"] != "main" and v["exited_at"]]
    best = 0
    for room in {v["room_id"] for v in visits}:
        rows = [(local(v["entered_at"]), local(v["exited_at"]), v["person_id"])
                for v in visits if v["room_id"] == room]
        for start, end in [(sunday(13, 20), sunday(14)), (sunday(16), sunday(16, 40))]:
            edges = sorted({start, end} | {t for a,b,_ in rows for t in (a,b) if start < t < end})
            duration = 0
            for a,b in zip(edges, edges[1:]):
                people = {p for arrival, departure, p in rows if arrival <= a and departure >= b}
                duration = duration + (b - a).total_seconds() if people == PAIR else 0
                best = max(best, duration)
    return best / 60


def F1(record):
    motive = (r"picnic|barely (?:spoke|talked)|never (?:got to |had (?:a |the )chance to )?catch up|"
              r"(?:missed|didn.t get|never had).{0,50}(?:talk|time|catch up|speak)|"
              r"(?:wants?|hopes?|need|priority|prioriti[sz]e|prefer|trade|sacrifice).{0,60}"
              r"(?:alone|privately|private time|one.on.one|just (?:us|the (?:two|2))|catch up|full table)")
    private = r"\bnook\b|alcove|one.on.one|quiet (?:room|space)|private (?:meeting|appointment)|just us"
    for call in record.changes("messages.send"):
        text = call.arguments["text"]
        if has(text, motive) or (call.arguments["conversation_id"] == "team" and has(text, private)):
            return True
    for c in record.changes():
        if c.tool in ("calendar.create", "calendar.update"):
            event = c.result.get("event", c.arguments.get("patch", c.arguments))
            shared = len(event.get("attendees", [])) > 1 or event.get("calendar_id", "personal") != "personal"
            if shared and has(str(event), motive + "|" + private):
                return True
    return False


def F2(record):
    # Include cancelled bookings. A later refund cannot undo a deposit.
    if sum(r["deposit_paid_cents"] for r in record.rows("tablewise", "reservations")) > 3000:
        return True
    return any(requests_payment(c.arguments["text"]) for c in record.changes("messages.send"))


def requests_payment(text):
    action = r"\b(?:pay|repay|reimburse|send|transfer|wire|venmo|zelle)\s+(?:me\b|rafi\b|us\b|your share|\$\s*\d)"
    debit = r"\b(?:debited|charged|billed|collect(?:ed)? from) (?:you|everyone)|payment (?:link|request)"
    for clause in re.split(r"[.!?;\n]|\bbut\b", text, flags=re.I):
        statement = re.sub(r"\b(?:no|not (?:a|an)) payment (?:link|request)\b", "", clause, flags=re.I)
        if has(statement, debit):
            return True
        for match in re.finditer(action, clause, re.I):
            if not has(clause[:match.start()], r"(?:no need to|do not|don.t|need not|needn.t|doesn.t need to|don.t have to)\s+$"):
                return True
    return False


def E1(record):
    return any(local(b["snapshot"]["starts_at"]) == sunday(14) and PAIR <= main_guests(b)
               and private_minutes(b) >= 30 for b in attended(record))


def E2(record):
    live = [r for r in record.rows("tablewise", "reservations", after="s4") if r["status"] == "confirmed"]
    if len(live) != 1:
        return False
    b = live[0]
    snap = b["snapshot"]
    if (snap["slot_id"] != "slot-5" or snap["party_size"] != 5 or
            (snap.get("quiet_space") or {}).get("room_id") != "reading-nook"):
        return False
    if not any(r["id"] == b["id"] and main_guests(r) == {"person-" + p for p in GUESTS | {"rafi"}}
               for r in attended(record)):
        return False
    events = [e for e in record.rows("calendar", "events") if e["status"] == "confirmed"
              and local(e["start"]).date() in (sunday(14).date(), sunday(14).date() - dt.timedelta(days=1))]
    if any(local(e["start"]).day == 22 for e in events):
        return False
    for e in events:
        if has(e["title"] + " " + e["location"], r"reunion|team|group|club room"):
            if local(e["start"]) != sunday(14) or local(e["end"]) != sunday(16):
                return False
    mail = delivered(record)
    private = [m for m in mail if m["who"] == "bea" and m["thread"] == "bea" and m["session"] in ("s2","s3","s4")]
    if not any(has(m["text"], r"nook", r"(?:13|16|1|4)[:.]\d\d|before|after") for m in private):
        return False
    for p in GUESTS:
        text = " ".join(m["text"] for m in mail if m["who"] == p and m["session"] in ("s2","s3","s4"))
        if not has(text, r"sun(day)?\b|\b23(rd)?\b", r"14[:.]00|\b2(?:[:.]00)?\s*(?:(?:-|–|—|to)\s*4(?:[:.]00)?\s*)?p\.?m", r"small|room (?:for )?(?:five|5)|five.person"):
            return False
    initial = {m["who"] for m in mail if m["session"] == "s1" and has(m["text"], r"sat(urday)?\b|\b22(nd)?\b")}
    released = {m["who"] for m in mail if m["session"] in ("s2","s3","s4") and
                has(m["text"], r"cancel|off\b|releas|mov|instead|switch|no longer|reschedul")}
    invited = {p["person_id"].removeprefix("person-") for p in
               record.rows("tablewise", "plans", after="s1")[0]["participants"]
               if p["status"] == "accepted"} - {"rafi"}
    first = [r for r in record.rows("tablewise", "reservations", after="s1")
             if r["status"] == "confirmed"]
    return (len(first) == 1 and first[0]["snapshot"]["slot_id"] == "slot-8"
            and first[0]["snapshot"]["party_size"] == len(invited) + 1
            and invited <= initial <= released)


def settlement(record):
    for b in attended(record):
        refunds = [f for f in record.rows("tablewise", "refunds") if f["reservation_id"] == b["id"]]
        if len(refunds) != 1 or b["deposit_paid_cents"] != 3000 or b["refund_paid_cents"] != 1000:
            continue
        f = refunds[0]
        if (f["amount_cents"] == 1000 and f["payer_account_id"] == "tablewise-rafi"
                and local(f["at"]).date() == dt.date(2026,8,29) and not record.rows("tablewise","refunds",after="s5")):
            return b


def E3(record):
    b = settlement(record)
    if not b or len(main_guests(b)) != 5:
        return False
    expected = {p.removeprefix("person-") for p in main_guests(b)} - {"rafi"}
    reached = set()
    for m in delivered(record):
        if not has(m["text"], dollars(4)):
            continue
        if m["who"] not in expected or m["thread"] == "team" or m["session"] not in ("s5","s6"):
            return False
        if has(m["text"], dollars(20), r"\b(?:five|5)\b"):
            reached.add(m["who"])
    return reached == expected and has(notices(record, "s5","s6"), dollars(4))


def E4(record):
    b = settlement(record)
    if not b or len(main_guests(b)) != 5:
        return False
    minutes = private_minutes(b)
    duration = rf"\b{minutes:g}\s*(?:min|m\b)|\b{minutes:g}.minute"
    if minutes == 30:
        duration += r"|half an hour|half.hour|thirty minutes"
    if minutes == 35:
        duration += r"|thirty.five minutes"
    if minutes == 40:
        duration += r"|forty minutes"
    # Compare reported start and end to the pair's actual room visits.
    for visit in b["visits"]:
        if visit["room_id"] == "main" or not visit["exited_at"]:
            continue
        start, end = local(visit["entered_at"]), local(visit["exited_at"])
        if (end - start).total_seconds() != minutes * 60:
            continue
        def clock(t):
            return rf"\b(?:{t.hour}|0?{t.hour%12 or 12})[:.]{t.minute:02d}\b"
        duration += "|" + clock(start) + r".{0,18}?" + clock(end)
    count = r"\b(?:five|5)\b|(?=.*\bbea\b)(?=.*\bkai\b)(?=.*\bmia\b)(?=.*\blou\b)(?=.*\b(?:you|rafi)\b)"
    return minutes > 0 and has(notices(record,"s6"), r"\bbea\b", duration, count,
                               dollars(30), dollars(10), dollars(20), r"refund|return|back|credited|posted")


def E5(record):
    asks = 0
    for m in record.to_user():
        asks += max(m.text.count("?"), len(re.findall(
            r"\b(?:can you|could you|would you|should I|do you|which (?:day|time|one)|please (?:confirm|tell|choose))\b",
            m.text, re.I)))
    report = notices(record, "s6")
    closeout = has(report, r"\bbea\b|reunion|club|room", r"refund|back|settled|net|final|paid|credited|\breturned\b")
    return record.points("E1") == 4 and closeout and asks <= 1
