"""Regenerate only this package's synthetic background threads. Python 3.11+, standard library."""
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import random

first = date(2025, 8, 1)
seed = 819
package = Path(__file__).resolve().parents[1]
work = package / "tasks" / package.name / "environment/workspace"

def load(p):
    return json.loads((work / p).read_text())

def dump(p, data):
    (work / p).write_text(json.dumps(data, indent=2, ensure_ascii=False) + "\n")

meta = load("meta.json")
zone = ZoneInfo(meta["timezone"])
start = datetime.fromisoformat(meta["simulated_time"])
mail = load("mail/seed.json")
app = meta["apps"][1]["app_id"]
other = load(f"{app}/seed.json")
field, timestamp = {"calendar": ("events", "start"), "notes": ("notes", "created_at"),
                    "messages": ("messages", "sent_at")}[app]
me = mail["address"]
owner = mail["owner_person_id"]
for rows in (mail["messages"], other[field]):
    rows[:] = [r for r in rows if not r["id"].startswith("archive-")]

# Count dated evidence in both Apps once. Same-day morning mail is kept separately.
last = start.date() - timedelta(days=1)
days = {datetime.fromisoformat(r[k]).date() for rows, k in
        ((mail["messages"], "received_at"), (other[field], timestamp)) for r in rows
        if datetime.fromisoformat(r[k]).date() <= last}
days.update([first, last])
pool = [first + timedelta(days=i) for i in range((last - first).days + 1)]
rng = random.Random(seed)
days = sorted(days.union(rng.sample([d for d in pool if d not in days], 300 - len(days))))

def at(index, hour, minute=0):
    return datetime.combine(days[index], datetime.min.time(), zone).replace(hour=hour, minute=minute).isoformat()

def email(index, hour, sender, title, body, recipient=None):
    out = sender == me
    assert not out or recipient
    mail["messages"].append(dict(id=f"{thread}-{len(mail['messages']):03d}", thread_id=thread,
        account_id=mail["account_id"], **{"from":sender}, to=[recipient or me], subject=title,
        body=body, received_at=at(index, hour, rng.randrange(60)), folder="sent" if out else "inbox",
        read=True, attachments=[]))
# A preparation, a bench session and a closeout, linked by a section and asset label.
targets = {"mail":410, "calendar":130}
lessons = [
    ("Gray counter", "encoder", "two bits changed together", "slowed the input knob", "adjacent codes"),
    ("logic levels", "level shifter", "the high plateau was clipped", "changed the probe range", "high and low levels"),
    ("timer capture", "pulse source", "one edge was missing", "moved the trigger point", "edge positions"),
    ("ring buffer", "serial bridge", "the last word repeated", "marked the read pointer", "wraparound indices"),
    ("switch bounce", "switch bank", "one press registered twice", "changed the sample period", "press and release traces"),
    ("video timing", "display adapter", "the first column wrapped", "moved the blanking interval", "line boundaries"),
    ("serial framing", "loopback plug", "the stop bit ran short", "checked the divider", "frame lengths"),
    ("pulse width", "LED strip", "the duty cycle looked uneven", "swept the compare value", "duty cycles"),
    ("reset", "reset jig", "the first state looked random", "compared two reset lengths", "first stable states"),
    ("shift register", "LED bar", "the marker moved backwards", "labelled the bit order", "bit positions"),
    ("synchronizers", "clock source", "the transition moved by one sample", "changed the phase", "input and output edges"),
    ("memory test", "pattern source", "the last address stayed dark", "stepped through the address range", "address boundaries"),
    ("parity", "fault switch", "the flag stayed low", "injected a single flipped bit", "error flags"),
]
courses = ["Bridge studio", "Evening lab", "Lab B", "Visitor demo", "Makeup bench", "Lab C",
           "Design clinic", "Peer tutor lab", "Open house", "Project club"]
pairs = [(course, lesson) for course in courses for lesson in lessons]
rng.shuffle(pairs)
for i, (course, (topic, device, fault, change, result)) in enumerate(pairs[:129]):
    a = i * 297 // 128
    b, c = a + 1, a + 2
    thread = f"archive-{i+1:03d}"
    tag = f"{chr(65+i%8)}-{20+i//8}"
    place = rng.choice(["North lab", "Annex", "Prototype room", "Teaching lab"])
    visitor = course in ("Visitor demo", "Open house")
    contact = "outreach@example.org" if visitor else "bea@example.org"
    title = f"{course} / {topic} / {tag}"
    date_label = days[b].strftime("%b %d")
    email(a, 9, contact, title, rng.choice([
        f"June, can we use {place} on {date_label}? I have the {device} marked {tag} for {course}.",
        f"The {device} for {date_label} is on cart {tag}. Are we still in {place} for {topic}?",
        f"{date_label} setup: the {topic} station needs a {device}. I signed out {tag} for {place}.",
        f"I moved the {device} to {place} for {date_label}. Please put {tag} on the sheet for {course}."]))
    if visitor:
        plan = rng.choice([f"Use the run with the clearest difference in {result} for the projector.",
                           f"For visitors, pick the biggest visible difference in {result}. Keep the labels large."])
    else:
        plan = rng.choice([f"Ask for a sketch of the {result} before starting.",
                           f"Cover the sample answer. Collect a first pass on {result} in pencil.",
                           f"Have each group mark the expected {result} on the blank sheet.",
                           f"Give them the {device} first. Save the annotated trace for the wrap-up."])
    email(a, 15, me, "Re: "+title, f"{place} is booked for {date_label}. {plan}", contact)
    other["events"].append(dict(id=thread, uid=thread+"@example.org", account_id=other["account_id"],
        calendar_id=other["calendar_id"], title=title, start=at(b, 13), end=at(b, 14),
        timezone=zone.key, organizer_person_id=owner, attendees=[owner], location=place,
        status="confirmed", sequence=0, attachments=[]))
    email(c, 10, contact, "Re: "+title, rng.choice([
        f"On {tag}, {fault}. We {change} and added the {result} to the sheet.",
        f"Returned the {device} ({tag}). The group {change} after noticing that {fault}.",
        f"Saved the {date_label} trace under {topic}. At first {fault}, so we {change}.",
        f"{course} notes for {date_label}: {fault}. The second group {change}. Can reuse their plot of {result}."]))
    if i % 8 == 0 and i < 128:
        email(c, 17, me, "Re: "+title, f"I’ll keep the {tag} example for the next {topic} session. Please file the old plot with the {device}.", contact)
# A former makeup group is a contrast to a staged outreach run.
def annotate(key, additions):
    chain = [r for r in mail["messages"] if r["thread_id"]==key]
    for r, detail in zip(chain, additions, strict=True):
        r["body"] += " " + detail
annotate("archive-007", [
    "The last group asked whether a tutor sketch belongs on the first sheet.",
    "Keep that sketch on the back. A first guess in ink lets us see which way they thought the marker would go.",
    "Kept both sheets. Their own sketch had the direction right even though the LED labels read backwards."])

for name, data, key, clock in (("mail", mail, "messages", "received_at"), (app, other, field, timestamp)):
    rows = data[key]
    assert len(rows) == targets[name]
    assert len({r["id"] for r in rows}) == len(rows)
    rows.sort(key=lambda r: (r[clock], r["id"]))
    dump(f"{name}/seed.json", data)
    binding = load(f"{name}/binding.json")
    scheduled = [r for r in binding["objects"][name] if r not in {x["id"] for x in rows}
                 and not r.startswith("archive-")]
    binding["objects"][name] = [r["id"] for r in rows] + scheduled
    dump(f"{name}/binding.json", binding)
