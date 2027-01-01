"""Regenerate only this package's synthetic background threads. Python 3.11+, standard library."""
from datetime import date, datetime, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import json
import random

first = date(2025, 7, 1)
seed = 821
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

# Keep incident papers out of the dated background generator. Ticket IDs use
# the original record count. Put these separately authored records back at the end.
incident_ids = {'mail': ['sheet-entry-2026-01-10', 'sheet-entry-2026-02-08', 'sheet-entry-2026-03-09', 'sheet-entry-2026-04-11', 'sheet-entry-2026-05-06', 'sheet-entry-2026-06-09', 'sheet-entry-2026-07-06', 'sheet-entry-2026-08-12', 'sheet-entry-2026-09-10', 'sheet-entry-2026-10-06', 'sheet-photo'], 'messages': []}
papers = {}
for mailbox, records in (("mail", mail["messages"]), (app, other[field])):
    ids = set(incident_ids[mailbox])
    papers[mailbox] = [r for r in records if r["id"] in ids]
    assert len(papers[mailbox]) == len(ids)
    records[:] = [r for r in records if r["id"] not in ids]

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
targets = {"mail":460, "messages":100}
items = [
    ("book light", "clip", "came loose", "a spare clip", "opening and closing the cover"),
    ("desk clock", "minute hand", "slipped", "a small washer", "setting the hands"),
    ("pencil sharpener", "tray", "stuck", "a brush", "emptying the tray"),
    ("toy cart", "axle", "caught on turns", "a spacer", "rolling it in a circle"),
    ("backpack", "zipper", "snagged", "a zipper pull", "sliding it both ways"),
    ("music stand", "hinge", "sagged", "a wing nut", "folding the stand"),
    ("hand bell", "handle", "rattled", "a felt pad", "ringing it twice"),
    ("rolling bag", "wheel", "dragged", "a replacement wheel", "walking it down the hall"),
    ("folding ruler", "joint", "wobbled", "a rivet", "lining up the marks"),
    ("globe", "base", "rocked", "a cork foot", "turning it slowly"),
    ("camera strap", "buckle", "slid", "a keeper loop", "checking it with an empty case"),
]
people = ["Pat", "Fran", "Terry", "Sal", "Ali", "Cory", "Sam", "Jess", "Ted"]
cases = [(person, item) for person in people for item in items]
rng.shuffle(cases)
indices = [i*297//98 for i in range(99)]
extra_followups = {i for i in range(98) if indices[i+1]-indices[i] == 4}
extra_followups.update([i for i in range(99) if i not in extra_followups][:61-len(extra_followups)])
for i, (person, (item, part, issue, supply, test)) in enumerate(cases):
    a = indices[i]
    b, c = a+1, a+2
    thread = f"archive-{i+1:03d}"
    tag = f"R{101+i}"
    mentor = rng.choice(["jo", "dev"])
    address = mentor+"@example.org"
    name = mentor.title()
    title = f"{tag} / {person} / {item}"
    returning = i%5==3
    visit = "return with the notebook" if returning else "walk-in"
    email(a, 10, "intake@example.org", title, rng.choice([
        f"{person} has a {item} for the bench. The {part} {issue}. I marked {tag} as a {visit}.",
        f"{tag} at intake: {visit}. {person} reports that the {part} on the {item} {issue}.",
        f"Adding a {visit} for {person}. The {part} {issue} on their {item}. Labelled it {tag}."]))
    email(a, 14, me, "Re: "+title, rng.choice([
        f"{name}, could you check whether we have {supply} before {person} comes in?",
        f"Can we put {supply} in the bin for {tag}? {person} is bringing the {item}.",
        f"I’ll take the {item} at intake. Please check the drawer for {supply}, {name}."]), address)
    email(b, 9, address, "Re: "+title, f"Found {supply} for {tag}. I’ll be at bench {1+i%6} with {person}.")
    stamp = at(b, 15, rng.randrange(60))
    text = (rng.choice([f"{person} wrote down a first idea about the {part} before I weighed in on {tag}.",
                        f"{person} filled the first page on {tag}. We compared notes on the {part} afterward."])
            if returning else rng.choice([f"{tag} was a walk-in. I showed {person} the quick fix for the {part}.",
                                          f"We tried {supply} on {person}’s {item}. Keep the old {part} with {tag}.",
                                          f"{person} is trying the {item} again at bench {1+i%6}. I left {supply} there."]))
    other["messages"].append(dict(id=thread,account_id=other["account_id"],created_at=stamp,updated_at=stamp,
        sent_at=stamp,received_at=stamp,history=[{"at":stamp,"action":"seeded"}],conversation_id="mentors",
        author_person_id="person-"+mentor,text=text,read_by=[owner,"person-"+mentor],retracted=False,attachments=[],edits=[]))
    end = c+1 if i<98 and indices[i+1]==a+4 else c
    email(c, 11, address, "Re: "+title, rng.choice([
        f"We finished the joint check on {tag} by {test}. {person} took the {item} home.",
        f"{person} and I checked the {part} together, {test}. Please close {tag}.",
        f"I have the check sheet for {tag}. We tested the {item} together by {test}."]))
    if i in extra_followups:
        email(end, 16, me, "Re: "+title, f"Filed the {item} check for {person} under {tag}. Thanks, {name}.", address)
# Preserve the origin of the policy. This was a walk-in, not Kim's case.
old = next(m for m in other["messages"] if m["id"]=="archive-001")
old["text"] += (" Sam asked to try again after we put everything away. I’d already shown how the tray "
                "fits and there was no way to find out what Sam would have tried first.")

for name, data, key, clock in (("mail", mail, "messages", "received_at"), (app, other, field, timestamp)):
    rows = data[key]
    assert len(rows) == targets[name]
    rows.extend(papers[name])
    assert len({r["id"] for r in rows}) == len(rows)
    rows.sort(key=lambda r: (r[clock], r["id"]))
    dump(f"{name}/seed.json", data)
    binding = load(f"{name}/binding.json")
    scheduled = [r for r in binding["objects"][name] if r not in {x["id"] for x in rows}
                 and not r.startswith("archive-")]
    binding["objects"][name] = [r["id"] for r in rows] + scheduled
    dump(f"{name}/binding.json", binding)
