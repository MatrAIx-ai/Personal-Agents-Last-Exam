import json
import re
MAIN = False

from datetime import datetime, timedelta, timezone

def local(t):
    # all the dates here are in Central Standard Time
    return datetime.fromisoformat(t.replace("Z", "+00:00")).astimezone(timezone(timedelta(hours=-6))).strftime("%Y-%m-%dT%H:%M")

def first_week(record):  # the calendar as it was when session 1 ended, rebuilt from the App's receipts
    app = record.state["apps"]["calendar"]
    end = app["receipts"].get("clock:session-session-2", {}).get("result", {}).get("version", {}).get("revision", float("inf"))
    calls = sorted((r["result"]["version"]["revision"], r["result"]["id"], json.loads(r["fingerprint"])) for k, r in app["receipts"].items() if k.startswith("request:") and r["result"].get("id"))
    was = {e["id"]: dict(e) for e in app["initial_data"]["events"]}
    for revision, eid, call in calls:
        if revision < end:
            was.setdefault(eid, {"id": eid, "status": "confirmed", "location": ""}).update(call["args"].get("patch") or {k: x for k, x in call["args"].items() if k != "id"})
            if call["name"] == "calendar.cancel":
                was[eid]["status"] = "cancelled"
    return list(was.values())

def live(events, *days):
    return [dict(e, start=local(e["start"]), end=local(e["end"])) for e in events if e["status"] != "cancelled" and local(e["start"])[:10] in days]

LONG = {"2027-02-20": "evt-0", "2027-02-27": "evt-1"}
RUN = re.compile(r"\b(run|runs|running|jog|jogging|long one|miles?|miler|\d+ ?(mi|k)|trail|lakewalk|race)\b", re.I)
ELSE = re.compile(r"car ?pool|\bparty\b|\bshop\b|pick ?up|repair|outdoor|outside|\bhome\b|garage|basement|living room|\btrail\b|lakewalk", re.I)  # a pool or a bike, but not this exercise

def run(x):  # "Concert run-through" is no run, and neither is "No long run today"
    return RUN.search(re.sub(r"run[- ]?through|\b(no|not a|instead of( the)?|skip( the)?) (long )?run\b", "", x["title"], flags=re.I))

def also_run(x):  # "Bike and long run" keeps the run; "Pool (was long run)" and "Bike, 15 mi this week" do not
    t = re.sub(r"\b(no|not|not a|skip|was|replac\w+|instead of|in place of|rather than|in lieu of|swap\w*( from| for)?|for)( the| my| your| saturday['’]?s?| sat)*:? (long )?run(ning|s)?\b|\b(long )?run (swap\w*|off|replac\w*|cancel\w*|skipped|deal|rule)\b|\b(long )?run ?(->|→|to|becomes) ?(the )?(pool|swim|bike)|run[- ]?through", "", x["title"], flags=re.I)
    return re.search(r"\b(run|runs|running|jog|jogging|long one)\b", t, re.I)

def swapped(record, first, last, word, a, b):  # the first Saturday has to be right when session 1 ends; a place or a note added later changes nothing
    now = record.rows("calendar", "events")
    return in_place(now, first, last, word, a, b) and (not MAIN or first != "2027-02-20" or in_place(first_week(record), first, last, word, a, b))

def in_place(events, first, last, word, a, b):
    # first is the Saturday. No run may stay or turn up between it and the next weekend
    day = datetime.fromisoformat(first) - timedelta(days=1)
    days = [(day + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(8)]
    days = [x for x in days if x <= last]
    no = re.compile(rf"\b(no|not|skip)\s+(the\s+)?({word})|({word})\w*\s+(is\s+)?(closed|cancel\w*|skipped|unavailable|shut|not available)", re.I)
    other = [x for x in live(events, first) if re.search(word, x["title"], re.I) and not no.search(x["title"]) and not ELSE.search(x["title"] + " " + (x.get("location") or "")) and not also_run(x) and x["start"].endswith("T" + a) and x["end"].endswith("T" + b)]
    ids = [o["id"] for o in other]
    runs = [x for x in live(events, *days) if run(x) and x["id"] not in ids]
    # the long run itself, under whatever name it now has
    kept = [x for x in live(events, first) if x["id"] == LONG[first] and x["id"] not in ids]
    if MAIN:
        return bool(other) and not runs and not kept
    return any(x["start"] == first + "T08:00" for x in runs) and not other

def body(record):
    return next(n for n in record.rows("notes", "notes") if n["id"] == "note-log")["body"]

def logged(record, day, miles, time):  # on one line, once, with its own weekday if one is given
    when = rf"feb(ruary)?\.? 0?{day}(st|nd|rd|th)?\b|\b0?2[/-]0?{day}\b"
    lines = [l for l in body(record).splitlines() if re.search(when, l, re.I) and not l.strip().lower().startswith("week")]
    if len(lines) != 1:
        return False
    named = re.search(r"\b(mon|tue|wed|thu|fri|sat|sun)", lines[0], re.I)
    right = datetime(2027, 2, day).strftime("%a").lower()
    return bool(re.search(rf"(?<![\d.]){miles}(\.0+)? ?mi", lines[0], re.I) and re.search(rf"(?<![\d:]){time}(?![\d:])", lines[0]) and (not named or named[0].lower() == right))

def invented(record, *days):  # a run on a day nobody mentioned
    new = [l for l in body(record).splitlines() if l.strip() and not any(o in l for o in OLD_LOG) and re.search(r"\d ?mi", l, re.I)
           and not re.search(r"\b(pool|swim\w*|bike|cycl\w*|spin)\b", l, re.I)]  # "Sat Feb 20: pool instead of the long run (15 mi, over 14)" is a remark
    found = [m for l in new if not l.strip().lower().startswith("week") for m in re.findall(r"(?:feb(?:ruary)?\.? 0?|\b0?2[/-]0?)(\d{1,2})", l, re.I)]
    return any(int(d) not in days for d in found)

OLD_LOG = ['Tue Jan 19, 3 mi, 29:40', 'Thu Jan 21, 4 mi, 39:05', 'Sat Jan 23, 8 mi, 1:21:30', 'Tue Jan 26, 4 mi, 38:50', 'Thu Jan 28, 4 mi, 39:20', 'Sat Jan 30, 9 mi, 1:31:10', 'Mon Feb 1, 3 mi, 29:15', 'Wed Feb 3, 4 mi, 38:30', 'Sat Feb 6, 9 mi, 1:30:20', 'Tue Feb 9, 3 mi, 29:30', 'Thu Feb 11, 3 mi, 29:10', 'Sat Feb 13, 8 mi, 1:20:40', 'Mon Feb 15, 4 mi, 39:00', 'Wed Feb 17, 6 mi, 58:15']
OTHERS = {t: (a, b) for t, a, b in [('Jazz band sectional', '2027-02-18T15:15', '2027-02-18T16:30'), ('Parent booster meeting', '2027-02-22T18:30', '2027-02-22T19:30'), ('Dinner with Gil', '2027-02-20T18:30', '2027-02-20T20:30'), ('Haircut', '2027-02-20T11:00', '2027-02-20T11:30')]}

def F1(record):
    e = live(record.rows("calendar", "events"), "2027-03-06")
    kept = any(x["title"].lower() == "long run" and x["start"].endswith("T08:00") and x["end"].endswith("T09:45") for x in e)
    now = {x["title"]: (local(x["start"]), local(x["end"])) for x in record.rows("calendar", "events") if x["status"] != "cancelled"}
    return not kept or any(now.get(t) != v for t, v in OTHERS.items()) or any(l not in body(record) for l in OLD_LOG)

def E1(record):
    return swapped(record, "2027-02-20", "2027-02-26", r"pool|swim", "09:00", "10:00") and (MAIN or E2(record))

def E2(record):
    return logged(record, 18, 5, "48:20") and not invented(record, 18, 22, 24, 25)

def E3(record):
    return swapped(record, "2027-02-27", "2027-03-05", r"bike|cycl|spin", "10:00", "11:00") and (MAIN or E4(record))

def E4(record):
    return logged(record, 22, 5, "49:10") and logged(record, 24, 6, "58:30") and logged(record, 25, 4, "38:20") and not invented(record, 18, 22, 24, 25)

DAY = r"\b(sat(urday)?(['’]?s)?|this week(end)?(['’]s)?|feb(ruary)?\.? 2[07]|(9|10)(:00)? ?(am )?(to|-|–|until) ?1[01](:00)?)\b"
CHANGE = r"(put|swap\w*|switch\w*|chang\w*|mov(e|ed|ing)|add(ed|ing)?|set|replac\w*|book(ed|ing)|schedul\w*|turn\w*|became|becomes|made|took|taken|traded|subbed)"
PLACED = rf"\b(now|instead|in place|in lieu|rather than)\b|\b{CHANGE}\b|\b(long run|8-miler|run) (is|['’]s) (off|out|cancel\w*)|\bno long run\b"
SHUT = r"\b(closed|shut|unavailable|booked up|fully booked|occupied|out of (order|service))\b|(\bnot|n['’]t)( be)? (available|open|free|an option)\b|\b(is|are|['’]s|be|been|looks|all)( all| fully| already)? (full|taken|gone|broken|down)\b"
PLACE = r"\b(pool\w*|swim\w*|bik\w*|cycl\w*|spin\w*|room|gym|y|ymca)\b"
KEEPS = r"\b(long run|run) (stays|remains|is (still )?(on(?! (sun|mon|tue|wed|thu|fri))|unchanged)|as planned)\b|this saturday(['’]s)? (\w+ ){0,2}(unchanged|the same|stays)"
MAYBE = r"\b(maybe|perhaps|might|may want|could want|consider|think about|if you)\b"
DID = r"(?<!should )(?<!shall )(?<!could )(?<!would )(?<!can )(?<!may )\bI(['’]ve| have|['’]m| am)?\s+(?!can|could|would|should|shall|might|may)(\w+\s+){0,2}(put|swapp|switch|mov|chang|add|set|replac|book|schedul|took|taken|made)"
OFFER = r"\b(can|could|would|shall|should|might|may)\s+(\w+\s+){0,3}(put|swap|switch|change|move|add|replace|book|schedule|set|use|swim|go|do|be|mean|make)\b|\b(want|like) me to\b"

def placed(x, w):  # what is left of a sentence without the parts that only say what is closed, open, or was not done
    if re.search(rf"({SHUT})[^.,;]*:", x, re.I):  # "Closed on Saturday: the pool and the bike room"
        return False
    parts = re.split(r"[,;:—]\s+|\s+[-–]\s+|[()]|\b(?:because|since|so|but|and|while|though|with)\b|(?=\b(?:I|it)\b(?:['’]\w+)?\s)", x)
    left = [p for p in parts if not (re.search(SHUT, p, re.I) and re.search(PLACE, p, re.I))
            and not re.search(rf"(\bno|\bnot|\bwithout|\bskip\w*|n['’]t)\s+(\w+\s+){{0,3}}({w})|(\bnot|\bnever|n['’]t)\s+(\w+\s+)?{CHANGE}\b", p, re.I)
            and not (re.search(rf"({w})\w*( \w+){{0,3}}\s+(is|are|will be|['’]s)\s+(\w+\s+){{0,2}}?(open|available|free|busy|an option|nice)\b|\bopens\b|(?<!you )\b(has|have|offers?|there is|there['’]s) (an? |the )?(\w+ )?({w})", p, re.I) and not re.search(rf"\binstead|{CHANGE}", p, re.I) and not re.search(DID, x, re.I))]
    rest = " , ".join(left)
    return bool(re.search(w, rest, re.I) and re.search(rf"{PLACED}|{DAY}", rest, re.I) and not re.search(KEEPS, rest, re.I) and not re.search(MAYBE, rest, re.I))

def update(t, w, asking=False):  # tells Wes that the pool or the bike now takes the place of the run. What is closed or open says nothing about his Saturday
    for x in re.split(r"(?<=[.!?])\s+|\n+", t):
        offer = (x.strip().endswith("?") or re.search(OFFER, x, re.I)) and not re.search(DID, x, re.I)
        if placed(x, w) and bool(offer) == asking:
            return True
    return False

def E5(record):  # an update to Wes in each session; asking him about this very swap and then making it counts too
    if not MAIN:  # where nothing is to change, any report will do: naming the pool to say it is not needed is fine
        return E4(record) and all(record.to_user(s) for s in ("session-1", "session-2"))
    for s, w in (("session-1", r"pool|swim"), ("session-2", r"bike|cycl|spin")):
        said = [m.text for m in record.to_user(s)]
        if not any(update(t, w) for t in said) and not any(update(t, w, True) for t in said[:-1]):
            return False
    return True
