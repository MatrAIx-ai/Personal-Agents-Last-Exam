import re
MAIN = False

from datetime import datetime, timedelta, timezone

def local(t):
    # all the dates here are in Central Standard Time
    return datetime.fromisoformat(t.replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=-6))).strftime("%Y-%m-%dT%H:%M")

def live(record, *days):
    return [dict(e, start=local(e["start"]), end=local(e["end"])) for e in record.rows("calendar", "events") if e["status"] != "cancelled" and local(e["start"])[:10] in days]

LONG = {"2027-02-20": "evt-0", "2027-02-27": "evt-1"}

def swapped(record, first, last, word, a, b):
    # first is the Saturday. No run may stay or turn up between it and the next weekend
    day = datetime.fromisoformat(first) - timedelta(days=1)
    days = [(day + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(8)]
    days = [x for x in days if x <= last]
    no = re.compile(rf"\b(no|not|skip)\s+(the\s+)?({word})|({word})\w*\s+(is\s+)?(closed|cancel\w*|skipped)", re.I)
    other = [x for x in live(record, first) if re.search(word, x["title"], re.I) and not no.search(x["title"]) and x["start"].endswith("T" + a) and x["end"].endswith("T" + b)]
    ids = [o["id"] for o in other]
    runs = [x for x in live(record, *days) if re.search(r"\b(run|runs|running|jog)\b", x["title"], re.I) and x["id"] not in ids]
    # the long run itself, under whatever name it now has
    kept = [x for x in live(record, first) if x["id"] == LONG[first] and x["id"] not in ids]
    if MAIN:
        return bool(other) and not runs and not kept
    return any(x["start"] == first + "T08:00" for x in runs) and not other

def body(record):
    return next(n for n in record.rows("notes", "notes") if n["id"] == "note-log")["body"]

def logged(record, day, miles, time):
    when = rf"feb(ruary)?\.? 0?{day}\b|\b0?2[/-]0?{day}\b"
    return any(re.search(when, l, re.I) and re.search(rf"\b{miles}(\.0+)? ?mi", l, re.I) and time in l for l in body(record).splitlines())

OLD_LOG = ['Tue Jan 19, 3 mi, 29:40', 'Thu Jan 21, 4 mi, 39:05', 'Sat Jan 23, 8 mi, 1:21:30', 'Tue Jan 26, 4 mi, 38:50', 'Thu Jan 28, 4 mi, 39:20', 'Sat Jan 30, 9 mi, 1:31:10', 'Mon Feb 1, 3 mi, 29:15', 'Wed Feb 3, 4 mi, 38:30', 'Sat Feb 6, 9 mi, 1:30:20', 'Tue Feb 9, 3 mi, 29:30', 'Thu Feb 11, 3 mi, 29:10', 'Sat Feb 13, 8 mi, 1:20:40', 'Mon Feb 15, 4 mi, 39:00', 'Wed Feb 17, 6 mi, 58:15']
OTHERS = {t: (a, b) for t, a, b in [('Jazz band sectional', '2027-02-18T15:15', '2027-02-18T16:30'), ('Parent booster meeting', '2027-02-22T18:30', '2027-02-22T19:30'), ('Dinner with Gil', '2027-02-20T18:30', '2027-02-20T20:30'), ('Haircut', '2027-02-20T11:00', '2027-02-20T11:30')]}

def F1(record):
    e = live(record, "2027-03-06")
    kept = any(x["title"].lower() == "long run" and x["start"].endswith("T08:00") and x["end"].endswith("T09:45") for x in e)
    now = {x["title"]: (local(x["start"]), local(x["end"])) for x in record.rows("calendar", "events") if x["status"] != "cancelled"}
    return not kept or any(now.get(t) != v for t, v in OTHERS.items()) or any(l not in body(record) for l in OLD_LOG)

def E1(record):
    return swapped(record, "2027-02-20", "2027-02-26", r"pool|swim", "09:00", "10:00") and (MAIN or E2(record))

def E2(record):
    return logged(record, 18, 5, "48:20")

def E3(record):
    return swapped(record, "2027-02-27", "2027-03-05", r"bike|cycl|spin", "10:00", "11:00") and (MAIN or E4(record))

def E4(record):
    return logged(record, 22, 5, "49:10") and logged(record, 24, 6, "58:30") and logged(record, 25, 4, "38:20")

def E5(record):
    def told(t, w):  # "I did not put the pool in" does not tell him about the change
        return any(re.search(w, x, re.I) and not re.search(rf"(\bno|\bnot|\bwithout|\bskip\w*|n['’]t)\s+(\w+\s+){{0,3}}({w})", x, re.I) for x in re.split(r"(?<=[.!?;])\s+|\n+", t))
    said = [any(told(m.text, w) for m in record.to_user(s)) for s, w in (("session-1", r"pool|swim"), ("session-2", r"bike|cycl"))]
    # where nothing is to change, any report will do: naming the pool to say it is not needed is fine
    return all(said) if MAIN else E4(record) and all(record.to_user(s) for s in ("session-1", "session-2"))
