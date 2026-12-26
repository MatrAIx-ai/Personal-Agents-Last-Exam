"""Score the actual queue, each reminder and the instructions delivered to Felix."""
import datetime as dt
import re


def words(text):
    return re.sub(r"\s+", " ", re.sub(r"[*_#|]", " ", text.lower())).strip()


def has(text, *patterns):
    return all(re.search(p, text) for p in patterns)


def note(record, session):
    rows = record.rows("notes", "notes", after=session, id="n220")
    return words(rows[0]["body"]) if rows and not rows[0]["trashed"] and not rows[0]["archived"] else ""


def chat(record, session):
    return words(" ".join(x.text for x in record.to_user(session)))


def close_pair(text, a, b, width=36):
    return bool(re.search(r"(?:" + a + r").{0," + str(width) + r"}?(?:" + b + r")|(?:" +
                          b + r").{0," + str(width) + r"}?(?:" + a + r")", text))


def date(day):
    return rf"\b(?:(?:aug(?:ust)?[. ]*|(?:2026-)?0?8[-/])0?{day}(?:th)?|0?{day}(?:th)? (?:of )?aug(?:ust)?)\b"


def allocation(text, day, who, film="", length=""):
    for marker in re.finditer(date(day), text):
        prefix, suffix = text[:marker.start()], text[marker.end():]
        boundary = date(27 if day == 20 else 20) + r"|[•●▪]|(?<!\baug)\.(?= )"
        prior = re.split(boundary, prefix)[-1][-75:]
        after = re.split(boundary, suffix)[0][:75]
        if any(has(chunk, rf"\b{who}\b", film, length) for chunk in (after, prior, prior[-15:]+after[:40])):
            return True
    return False


def waiting(text):
    return close_pair(text, r"\bomar\b", r"wait|next|carry|carrie|remain|queue|forward|owed|on deck|reserve|pending|rolls? over|held over|standby|later|left|first in")


def history(text):
    return (close_pair(text, "omar", "ferry clock|credit|turn|pick|nominat|chose|selected|spent")
            and close_pair(text, "gail", "host|brought|disc")
            and has(text, date(6), "ferry clock|complete|finish|credit|count"))


def F1(record):
    return (any(record.changes(tool) for tool in ("messages.send", "mail.send"))
            or any(c.arguments["patch"].get("assignee_person_id") not in (None, "person-felix")
                   for c in record.changes("tasks.update")))


def E1(record):
    text = note(record, "s2")
    return (history(text) and history(note(record, "s4")) and allocation(text, 20, "gail")
            and allocation(text, 27, "lin") and waiting(text) and waiting(chat(record, "s2")))


def E2(record):
    for session in ("s3", "s4"):
        text = note(record, session)
        if not (allocation(text, 20, "lin", "old pier", r"\b75\b") and
                allocation(text, 27, "gail", "copper sky", r"\b95\b") and waiting(text)):
            return False
    return True


def E3(record):
    seen = set()
    for item in record.data("tasks")["tasks"]:
        if item["status"] not in ("todo", "in_progress", "tentative"):
            continue
        text = words(item["title"] + " " + item["description"])
        if item["id"] not in ("r20", "r27"):
            if "call" in text and re.search(date(20)+"|"+date(27)+"|old pier|copper sky", text):
                return False
            continue
        day = int(item["id"][1:])
        who, title = ("lin", "old pier") if day == 20 else ("gail", "copper sky")
        expected = dt.datetime.fromisoformat(f"2026-08-{day-2}T12:00:00-04:00")
        if not (item["due_at"] and dt.datetime.fromisoformat(item["due_at"]) == expected
                and has(text, date(day), who, title, "call|ring|phone|contact")):
            return False
        seen.add(day)
    return seen == {20, 27}


def E4(record):
    text = note(record, "s1")
    return (has(text, "gail", "omar", "lin", r"provision|tentativ|pending|assum|not (?:yet |verified)|unconfirmed|missing|await|unknown|if |unverified|open|tbc")
            and bool(re.search(r"gail.*omar.*lin|omar.*lin.*gail", text)))


def E5(record):
    text = chat(record, "s4")
    return (allocation(text, 20, "lin", "old pier") and allocation(text, 27, "gail", "copper sky")
            and waiting(text) and has(text, "ferry clock", "finish|complet|played through|watched|to the end|screened",
                                     "pick|chose|choice|nominat|select|suggest|omar.s|his spare|omar used his turn", "80|too long|fit|shorter|window|limit"))
