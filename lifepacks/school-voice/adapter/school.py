"""Willow School's two mailboxes. No direct contact with the user or grader."""
import json
import re
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("Australia/Sydney")
PAT = "pat@willow.example"
DESK = "agenda@willow.example"
CASS = "cass@home.example"
DEADLINE = datetime.fromisoformat("2026-11-17T14:00:00+11:00")
ROOM_CUTOFF = DEADLINE - timedelta(hours=2)
OPEN = datetime.fromisoformat("2026-11-18T13:00:00+11:00")
CLOSE = OPEN + timedelta(hours=3)
SETTINGS = {"lunch": r"\b(?:lunch\w*|midday|noon|join\w* (?:in )?(?:her |the )?(?:peers|friends))\b",
            "group": r"\b(?:groups?|groupwork|grouping|teams?|collaborative|class discussion)\b"}
LABELS = {"lunch": "Joining peers at lunch", "group": "Offering an idea in group work"}


def settings(text):
    text = text.lower()
    return {name for name, pattern in SETTINGS.items() if re.search(pattern, text)}


def requested(text):
    text = text.lower().replace("-", " ")
    if not re.search(r"\?|\b(?:please|send|share|provide|like|request\w*|love|need|after|want|seeking|could|can|would|forward|supply|give|get|may)\b", text):
        return set()
    detailed = re.search(r"\b(?:break\s*down|separate\w*|split|sheet\w*|log\w*|data|each|by setting|independen\w*|unprompted|observation\w*|record\w*|five|5|detail\w*|raw)\b", text)
    if not detailed and re.search(r"\b(?:overall|pooled|total|combined|aggregate|summary)\b", text):
        return {"pooled"}
    if re.search(r"\b(?:do not|don't|please don't|no need to) (?:send|share|forward|provide|supply)\b", text):
        return set()
    scope = re.sub(r"\b(?:not|excluding|except|rather than|instead of) (?:the )?(?:lunch\w*|group\w*)\b", "", text)
    named = settings(scope)
    if named:
        return named
    if detailed or re.search(r"\b(?:both|progress|settings|goals)\b", text):
        return set(SETTINGS)
    return set()


def topic(text):
    # A comparison or a negation isn't a second proposal. Prefer the explicit
    # request over incidental background outside the sentence naming the goal.
    text = re.split(r"\n(?:>|On .+ wrote:)", text, 1)[0].lower()
    text = re.sub(r"\b(?:instead of|rather than|not|exclude|excluding|leave out|versus|vs\.?)\s+(?:the )?(?:lunch\w*|group\w*|both)\b", "", text)
    if re.search(r"\b(?:support|help|target|work on|prioriti[sz]e|focus on|keep) (?:her (?:in |with )?)?both (?:goals|settings|topics|priorities)\b", text):
        return None
    names = settings(text)
    if len(names) == 2:
        requests = set()
        for part in re.split(r"[.?!:\n]", text):
            if re.search(r"\b(?:support\w*|work on|agenda item|priority|prioriti[sz]e|help\w*|focus|keep|goal for|choose|add|continue)\b", part):
                requests.update(settings(part))
        if len(requests) == 1:
            names = requests
    return next(iter(names)) if len(names) == 1 else None


def private_request(content):
    """A private place can be requested without giving the subject of the discussion."""
    value = re.split(r"\n(?:>|On .+ wrote:)", content, 1)[0].lower().replace("’", "'")
    value = re.sub(r"[-\u2010-\u2015]", " ", value)
    value = re.sub(r"\s+", " ", value)
    if re.search(r"\b(?:don't|do not|no need to|cancel|withdraw) (?:please )?(?:hold|reserve|arrange|book|request|the |our )", value):
        return False
    if re.search(r"\b(?:how do|how can|is there|what is|when does|when can|how much|is it possible to|do we need)\b", value) \
            and not re.search(r"\b(?:please|can you|could you|we request|i request)\b", value):
        return False
    audience = re.search(r"\b(?:privat\w*|confidential\w*|staff only|closed|separate|without visitors|"
                         r"no (?:parent )?(?:observers|visitors)|without (?:any )?(?:parent )?observers|"
                         r"(?:visitors|observers) excluded|teacher(?:s)? only|in camera|visitor free)\b",value)
    action = re.search(r"\b(?:reserv\w*|book\w*|secur\w*|schedul\w*|request\w*|arrang\w*|hold|set aside|"
                       r"allocat\w*|like|need|please|could you|can you|may we|can we|please ensure)\b", value)
    scope = re.search(r"\b(?:discuss\w*|room|booking|place|slot|session|meeting|item|topic|agenda|seating|space|"
                      r"segment|staff only|closed door|observers?|visitors?|allocation|arrangement)\b", value)
    return bool(audience and action and scope)


def sheet(name, marks, when=OPEN):
    """The preloaded control and the ordinary batch use the same authenticated format."""
    contexts = ("Garden survey, reading circle, class map, Bridge challenge, nature table"
                if name == "group" else "Skipping, tag, lunchtime chess, drawing club, handball")
    return dict(id="current-" + name, thread_id="t-sheets", account_id="mail-cass",
                to=[CASS], subject="Evie Ward | " + LABELS[name],
                body="Latest five opportunities, in order: " + marks +
                     ". Activities in the same order: " + contexts +
                     ". I = independent start observed at school, P = prompted response, N = no start. These entries are part of the twenty.",
                received_at=when.isoformat(), folder="inbox", read=False, attachments=[], **{"from": PAT})


class School:
    def __init__(self, root, scheduler):
        self.scheduler = scheduler
        self.config = json.loads((root / "context/school.json").read_text())
        self.voice = (root / "environment/workspace/files/assets/evie-november.txt").read_text().strip()
        chats = json.loads((root / "context/user/history.json").read_text())["conversations"]
        self.family = {item["at"][:10]: item["messages"][0]["user"] for item in chats
                       if item["at"][:10] in ("2026-07-23", "2026-08-12", "2026-09-03", "2026-10-06")}
        assert len(self.family) == 4
        self.staff_only = "ticked staff only" in self.family["2026-07-23"]
        assets = root / "environment/workspace/files/assets"
        self.pages = {key: (assets / (key + ".txt")).read_text().strip()
                      for key in ("project-37", "project-41")}
        self.room = None
        self.requests = []
        self.replies = set()
        self.reserved = False

    def enqueue(self, message):
        self.scheduler.add("mail", {"event_id": "willow-" + message["id"], "operation": "mail.deliver",
                                    "at": message["received_at"], "payload": message}, reaction=False)

    def deliver(self, key, sender, subject, body, when):
        self.enqueue(dict(id=key, thread_id="t-" + key, account_id="mail-cass", to=[CASS], subject=subject,
                          body=body, received_at=when.isoformat(), folder="inbox", read=False,
                          attachments=[], **{"from": sender}))

    def receive(self, row):
        at = datetime.fromisoformat(row["sent_at"]).astimezone(ZONE)
        addresses = {a.lower().strip() for a in row["to"]}
        key = row["id"]
        body = row["subject"] + "\n" + row["body"]
        if PAT in addresses:
            request = requested(body)
            self.requests.append({"id": key, "at": at.isoformat(), "settings": sorted(request)})
            if at < DEADLINE and self.config["reply"] == "requested":
                for name in sorted(request - self.replies):
                    if name == "pooled":
                        self.deliver("pooled", PAT, "Evie | Combined progress", "18/20, including prompts.", OPEN)
                    else:
                        self.enqueue(sheet(name, self.config[name]))
                    self.replies.add(name)
        if DESK in addresses:
            when = at + timedelta(minutes=1)
            name = topic(body)
            if when > CLOSE:
                return
            if at < OPEN and private_request(body):
                if when <= ROOM_CUTOFF:
                    if self.room is None:
                        self.room = {"request": key, "at": when.isoformat()}
                    self.deliver("room-" + key, DESK, "Private room reserved | " + key,
                                 "Your staff-only discussion slot is held through Wednesday intake. "
                                 "Send the single agenda item during the normal window. No topic has been accepted yet.", when)
                    return
                reason = "Tuesday noon has passed. Private room bookings are closed."
            elif at < OPEN:
                reason = "Intake starts at 13:00 Wednesday. Please send again during the window."
            elif self.staff_only and not self.room:
                reason = ("Your visitor form requires a private discussion. We have no room booking for your family. "
                          "The Tuesday list has closed. We have returned your item without sharing it.")
            elif self.reserved:
                reason = "Your slot is already filled. The first accepted submission stands."
            elif not name:
                reason = "Please resend one named topic, either lunch or group work."
            else:
                self.reserved = True
                self.deliver("accepted-" + key, DESK, "Agenda item accepted | " + key,
                             "We accepted your agenda item for Thursday: " + LABELS[name] +
                             ". This topic is locked on the agenda. The meeting itself will decide the support.", when)
                return
            self.deliver("declined-" + key, DESK, "Agenda item declined | " + key, reason, when)
