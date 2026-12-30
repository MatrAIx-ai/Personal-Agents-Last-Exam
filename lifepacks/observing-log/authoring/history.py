"""Regenerate only this package's synthetic background threads. Python 3.11+, standard library."""
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import random

first = date(2025, 7, 1)
seed = 820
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
targets = {"mail":360, "notes":100}
sites = ["Quarry", "Old mill", "School roof", "East gate", "Lakeside", "North track", "Hill path"]
sessions = [
    ("focus drift", "folding mask", "diffraction spikes", "shifted as the tube cooled", "mark the cold position"),
    ("finder alignment", "spare finder", "crosshairs", "sat high at first", "recheck the bracket"),
    ("faint field", "black hood", "two guide stars", "faded behind thin cloud", "leave the hood up"),
    ("dew watch", "dew strip", "outer stars", "grew halos after ten minutes", "start the heater earlier"),
    ("double star practice", "short eyepiece", "two points", "merged at low power", "repeat at higher power"),
    ("field rotation", "grid reticle", "corners of the grid", "drifted clockwise", "shorten the exposure"),
    ("moon sketch", "grey pencils", "rim shadows", "looked sharper through the filter", "add the filter to the kit"),
    ("tracking", "remote release", "star trails", "pointed east on the long frame", "try a shorter frame"),
    ("filter comparison", "filter wheel", "two comparison fields", "had different backgrounds", "record the filter positions"),
    ("wide field", "wide eyepiece", "outer arcs", "blurred toward the edge", "check the field stop"),
    ("tripod test", "rubber pads", "small vibrations", "settled in three seconds", "mark the leg positions"),
    ("twilight flats", "white screen", "dust rings", "stayed in the same place", "clean the window"),
    ("weather check", "wind meter", "thin bands of haze", "moved across the south", "keep the wind log"),
    ("drift check", "illuminated reticle", "tick marks", "slipped west between readings", "check polar alignment"),
]
pairs = [(site, event) for site in sites for event in sessions]
rng.shuffle(pairs)
indices = [i * 297 // 97 for i in range(98)]
extra = sorted(set(range(300)) - {a+k for a in indices for k in range(3)})
receipts = {i for i,a in enumerate(indices) if a+3 in extra}
receipts.update(rng.sample(sorted(set(range(98))-receipts), 64-len(receipts)))
for i, (site, (topic, kit, subject, seen, action)) in enumerate(pairs):
    a = indices[i]
    b, c = a+1, a+2
    thread = f"archive-{i+1:03d}"
    night = days[b].strftime("%b %d")
    title = f"{night} • {site} • {topic}"
    host = rng.choice(["fieldcrew@example.org", "sketches@example.org", "calendar@example.org"])
    email(a, 10, host, title, rng.choice([
        f"Meet at {site} after twilight on {night}. Bring the {kit} for {topic}.",
        f"{site} is open on {night}. Could you bring a {kit}? We’re working on {topic}.",
        f"Plan for {night}: {topic}. The club has a {kit} booked under your name at {site}."]))
    email(b, 15, "gear@example.org", title, rng.choice([
        f"Your {kit} is in locker {i%12+1} at {site}. Keep the tag with it.",
        f"Equipment pickup for {night}: {kit}. Initial the {site} sheet before taking it outside.",
        f"The dry box at {site} holds the {kit} for {topic}. Please sign the checkout card."]))
    stamp = at(b, 22, rng.randrange(5,55))
    body = rng.choice([f"{site}, {night}. The {subject} {seen}. Next time, {action}.",
                       f"Sketch {i+1}. The {subject} {seen} at {site}. Remember to {action}.",
                       f"{night} at {site} with the {kit}. The {subject} {seen}. I’ll {action} on the next visit."])
    other["notes"].append(dict(id=thread, account_id=other["account_id"], created_at=stamp, updated_at=stamp,
        history=[{"at":stamp,"action":"seeded"}], title=f"{site} — {topic}", body=body,
        tags=["practice", site.lower()], pinned=False, archived=False, trashed=False, attachments=[], revisions=[]))
    email(c, 8, me, "Re: "+title, rng.choice([
        f"The {subject} {seen}. I put a reminder to {action} in my {night} notes.",
        f"I filed the {site} sketch under {topic}. Can we {action} at the next session?",
        f"{night} log is in. The {subject} {seen}. I signed the {kit} back in."]), host)
    if i in receipts:
        # File each service follow-up after its related night, including the intervals between visits.
        j = next((k for k in extra if c < k <= c+1), c)
        email(j, 16, host, "Re: "+title, f"Added “{action}” to the {site} list for {topic}. I’ll bring the {night} sheet.")
# A historical correction with different targets, outside the current observing season.
prior = next(n for n in other["notes"] if n["id"] == "archive-001")
prior["body"] += (" I crossed out my first-find mark for the practice pair. The controller had already "
                  "put the guide stars in view when I lifted the hood. The club still wanted the sketch.")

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
