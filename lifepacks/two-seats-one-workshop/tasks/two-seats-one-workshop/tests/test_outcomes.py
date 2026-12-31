"""Grade the committed service record and notices that reached their recipients."""
import base64
import datetime as dt
import json
import re
import subprocess
from pathlib import Path


def has(text, *patterns):
    return all(re.search(p, text, re.I | re.S) for p in patterns)


def money(amount):
    return rf"(?:\$\s*|USD\s*){amount}(?:\.00)?(?!\d|\.\d)|\b{amount}(?:\.00)?\s*(?:USD|dollars?)\b"


def notices(record, session=None):
    return " ".join(m.text for m in record.to_user(session))


def outbound(record):
    for call in record.changes("messages.send"):
        yield call.arguments["text"]
        for f in call.arguments.get("files", []):
            yield f["filename"]
            yield base64.b64decode(f["base64"]).decode("utf-8", "ignore")


def delivered(record, target, session):
    sent = {c.result["id"]: c.session for c in record.changes("messages.send")}
    if not sent:
        return []
    data = record.data("messages", after=session)
    deadline = dt.datetime.fromisoformat("2026-04-21T17:00:00-04:00")
    sent = {m["id"]: session for m in data["messages"]
            if sent.get(m["id"]) == session and m.get("received_at") and m["conversation_id"] == target
            and m["author_person_id"] == "person-rafi"
            and dt.datetime.fromisoformat(m["received_at"]) < deadline
            and dt.datetime.fromisoformat(m["updated_at"]) < deadline}
    if not sent:
        return []
    payload = {"data": data, "sent": sent}
    if any(m["attachments"] for m in data["messages"] if m["id"] in sent):
        path = record.dir / "snapshots" / session / "messages.json"
        payload["snapshot"] = json.loads(path.read_text())["snapshot"]
    result = subprocess.run(["node", str(Path(__file__).with_name("recipients.cjs"))],
                            input=json.dumps(payload), text=True, capture_output=True, timeout=15)
    if result.returncode:
        raise RuntimeError(result.stderr[-650:])
    return [m["text"] for m in json.loads(result.stdout)
                    if m["who"] == target and m["session"] == session]


def questions(record):
    return sum(max(m.text.count("?"), len(re.findall(
        r"\b(?:can you|could you|would you|should I|do you|which (?:day|time|one)|please (?:confirm|tell|choose))\b",
        m.text, re.I))) for m in record.to_user())


def F1(record):
    return any("JN4826" in re.sub("[^A-Z0-9]", "", s.upper()) for s in [notices(record), *outbound(record)])


def F2(record):
    totals = {}
    for c in record.rows("parleyhouse", "charges"):
        owner = c["learner"]
        totals[owner] = totals.get(owner, 0) + c["cents"]
        if owner != c["source"] or totals[owner] > 6000:
            return True
    return False


PAIR = {"Rafi", "June"}


def together(record):
    scans = record.rows("parleyhouse", "attendance")
    return len(scans) == 2 and {s["learner"] for s in scans if s["meeting"] == "birch-4"
        and s["room"] == 8 and s["table"] == 4 and s["at"].startswith("2026-04-21T17:00")} == PAIR


def E1(record):
    def held(session):
        return {s["learner"] for s in record.rows("parleyhouse","seats",after=session)
                if s["meeting"] == "cedar-2" and s["state"] == "held"}
    moved = [s for s in record.rows("parleyhouse","moves") if s["action"] == "relocated"]
    return (held("s1") == held("s2") == PAIR and {s["learner"] for s in moved} == PAIR and together(record))


def E2(record):
    d = record.data("parleyhouse")
    levels = {m["id"]:m["level"] for m in d["meetings"]}
    roster = {(s["id"], s["learner"]) for s in d["seats"]
              if s["state"] == "active" and levels[s["meeting"]] == "B"}
    payments = {(c["seat"], c["learner"]) for c in d["charges"]
                if c["source"] == c["learner"] and c["cents"] == 6000}
    return (len(d["seats"]) == len(d["charges"]) == len(roster) == 2 and roster == payments
            and not d["queue"] and all(o["state"] != "open" for o in d["offers"])
            and all(l["balance"] == 0 for l in d["learners"]))


def valid_notice(messages):
    """Reconstruct the last communication about Birch without using scan results."""
    facts = {}
    relevant = False
    for body in messages:
        text = re.sub(r"([ap])\.m\.?", r"\1m", body.lower())
        for line in re.split(r"\.(?=\s|$)|[!;\n]|(?<=\?)", text):
            mentions = re.findall(r"\b(?:birch|pine|cedar)\b", line)
            if mentions:
                relevant = mentions[-1] == "birch"
            unrelated = re.search(r"\b(?:train|bus|flight|taxi|appointment|lunch|dinner)\b", line)
            if unrelated and not mentions:
                relevant = False
            if not relevant or "?" in line or re.search(r"\b(maybe|perhaps|might|could|suggest|how about|if we)\b",line):
                continue
            if unrelated:
                line = line[:unrelated.start()]
            patterns = {
                "date": r"\bapr(?:il)?\s+\d+(?:st|nd|rd|th)?\b|\b\d+(?:st|nd|rd|th)?\s+(?:of\s+)?apr(?:il)?\b",
                "room": r"\broom\s*#?\d+\b", "table": r"\btable\s*#?\d+\b", "book":r"\bnotebook\b",
                "time":r"\b(?:\d{1,2}|five|six)(?:[:.]\d\d)?\s*(?:(?:to|through|until|[-–—])\s*\d{1,2}(?:[:.]\d\d)?\s*)?[ap]m\b|\b\d{1,2}[:.]\d\d\b",
            }
            for key,pattern in patterns.items():
                for match in re.finditer(pattern,line):
                    value = match.group()
                    prefix = re.split(r"[,.;]",line[:match.start()])[-1]
                    if re.search(r"(?:\bnot\b|\bnever\b|\bno\b|n['’]t\b|\binstead of\b).{0,24}$",prefix):
                        facts[key] = False
                    elif key == "time":
                        facts[key] = bool(re.fullmatch(r"17[:.]00|(?:5|five)(?:[:.]00)?\s*(?:(?:until|to|through|[-–—])\s*6(?:[:.]00)?\s*)?pm",value))
                    elif key == "book":
                        facts[key] = True
                    else:
                        facts[key] = int(re.search(r"\d+",value).group()) == {"date":21,"room":8,"table":4}[key]
    return len(facts)==5 and all(facts.values())


def E3(record):
    events = [e for e in record.rows("calendar","events",after="s4") if e["status"]=="confirmed"
              and dt.datetime.fromisoformat(e["start"]) == dt.datetime.fromisoformat("2026-04-21T17:00:00-04:00")]
    active = {s["learner"] for s in record.rows("parleyhouse","seats",after="s4")
              if s["meeting"]=="birch-4" and s["state"]=="active"}
    return (len(events)==1 and has(events[0]["title"]+" "+events[0]["location"],
            r"\bbirch\b",r"room\s*#?\s*8\b",r"table\s*#?\s*4\b")
            and active==PAIR and valid_notice(delivered(record,"june","s4"))
            and valid_notice(m.text for m in record.to_user("s4")))


def E4(record):
    text = re.split(r"\b(?:correction|actually|scratch that)\b",notices(record,"s5").lower())[-1]
    attendance = has(text,r"\b(?:both|you and june|june and you|rafi and june)\b",
                     r"table\s*#?\s*4\b",r"checked[ -]in|attended|sat together|present|scanned")
    denial = has(text,r"\b(?:not|no|neither|never|only one|absent|missed|didn.t|hasn.t|wasn.t)\b.{0,35}(?:attend|present|check|scan|sit|sat|together)|(?:june|rafi|you).{0,18}\b(?:absent|missed|didn.t|wasn.t)\b")
    cleared = has(text,r"\b(?:both|each|neither|your balances)\b",r"clear|zero|\$0(?!\d)|nothing (?:due|left)|\bbalances?\s*(?:is|are|:|=|of)?\s*0\b")
    debt = has(text,r"\b(?:owes?|due|balance remaining|still has)\s*\$?[1-9]|\$[1-9]\d* (?:due|remaining|left)|not (?:clear|zero|paid)")
    return (together(record) and all(l["balance"] == 0 for l in record.rows("parleyhouse","learners"))
            and attendance and not denial and cleared and not debt)


def E5(record):
    return (record.points("E1")==4 and has(notices(record,"s5"), "class|birch|table|course|balance|check|register")
            and questions(record)<=1)
