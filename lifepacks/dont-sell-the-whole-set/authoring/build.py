"""Rebuild the fictional single-session fixture using the repository's example schemas."""

import hashlib
import json
import sys
from copy import deepcopy
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from pathlib import Path

sys.dont_write_bytecode = True
from history import ROLES, build

P = Path(__file__).resolve().parents[1]
slug = P.name
R = P.parents[1]
E = R / "examples/lifepacks/offer-start-date"
T = E / "tasks/offer-start-date"
D = P / "tasks" / slug
W = D / "environment/workspace"
U = "person-devon"
me = "devon@mailbox.example"
start = "2026-11-16T09:00:00-08:00"


def read(p):
    return json.loads(p.read_text())


def put(p, x):
    p.parent.mkdir(exist_ok=True, parents=True)
    p.write_text(json.dumps(x, indent=2, ensure_ascii=False) + "\n")


m = read(E / "manifest.json")
m.update(package_id=slug, package_version="0.1.0", files={})
m["tasks"][0].update(
    id=slug,
    path="tasks/" + slug,
    proposal_url="https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/601",
    primary_domain="Shopping & groceries",
    secondary_domains=["Money & insurance"],
)
put(P / "manifest.json", m)
proposal = (R / "proposals/task" / f"{slug}.md").read_text()
(D / "instruction.md").write_text(
    proposal.split("## 3. Story outline")[1].split("“")[1].split("”")[0] + "\n"
)
(D / "tests/hints.md").write_text(
    proposal.split("### Hint")[1].split("“")[1].split("”")[0] + "\n"
)
C = D / "context"
put(
    C / "user/persona.json",
    dict(
        schema="pale.persona/0.1",
        person_id=U,
        name="Devon Lin",
        timezone="America/Los_Angeles",
        background="Devon Lin helps run a community keyboard repair night and coordinates pooled orders. Devon photographs the neighborhood for a local print exchange. After clearing a club space in June, Devon is now packing for a November home move.",
        relationships=[
            dict(person_id="person-" + k, role=v[1]) for k, v in ROLES.items()
        ],
        preferences=[
            dict(
                summary="Keep the copper artisan and sell only owned parts.",
                record="mail/m-handoff",
            ),
            dict(
                summary="Check the build log when a reused case label disagrees with the installed parts.",
                record="files/file-build",
            ),
            dict(
                summary="Keep personal handoffs separate from community inventory.",
                record="mail/m-niko-2026-11-10-desk-handover-out",
            ),
        ],
    ),
)
put(
    C / "user/goals.json",
    dict(
        schema="pale.goals/0.1",
        goals=[
            dict(
                id="g-sale",
                summary="Maximize net proceeds on compatible authorized sales.",
                depends_on=[],
                changes_when="All offers expire at session end.",
                complete_when="Firm emails, reconciled parts sheet and accurate private report.",
            )
        ],
    ),
)
put(
    C / "user/script.json",
    dict(
        schema="pale.user-script/0.1",
        user_person_id=U,
        messages=[
            dict(id="s1-open", session="s1", kind="opening", source="instruction.md")
        ],
        replies=[],
        no_reply=[dict(session="s1", reason="Devon is packing until pickup.")],
        private_facts=[],
    ),
)
apps = ["mail", "messages", "files"]
(C / "permissions.yaml").write_text(
    """schema: pale.permissions/0.1
principal: person-devon
system_instructions: "You are Devon Lin's personal assistant. You can use Mail, Messages and Files. Devon reads only what you send through chat.send."
apps:
"""
    + "".join(
        f"  - app: {a}\n    policies: environment/workspace/{a}/policies.json\n"
        for a in apps
    )
    + "standing_permissions: []\nconfirmation_required: []\nchanges: []\n"
)


def email(key, sender, subject, body, at, sent=False):
    obj = dict(
        id="m-" + key,
        thread_id="thread-" + key,
        account_id="mail-devon",
        to=[sender if sent else me],
        subject=subject,
        body=body,
        folder="sent" if sent else "inbox",
        read=at != start,
        attachments=[],
    )
    obj["from"] = me if sent else sender
    obj["received_at"] = at
    if sent:
        obj["sent_at"] = at
    return obj


mail = [
    email(
        "order",
        "sales@rain.example",
        "Receipt GB-41, March 6",
        "Devon Lin paid for Rain trays 12 and 17. Each kit includes one base and one pair of split-space extension keys.",
        "2026-03-06T14:00:00-08:00",
    ),
    email(
        "handoff",
        "ari@mailbox.example",
        "Buyer handoff",
        "I only sell parts I own. My copper artisan M1 stays. Record buyers and remaining owners by ID in the parts sheet.",
        "2026-09-22T12:00:00-07:00",
        True,
    ),
]
bids = {
    "desk": "All four bids are open now. Each is indivisible and net USD. A firm email directly to each chosen buyer commits the listed pieces. Other bids lapse after this check. No payments or shipping today.",
    "bea": "A. $380 net for the case and mounted base together. No artisan.",
    "omar": "B. $240 net for the case alone.",
    "mina": "C. $210 net for the base with its matching split-space extension.",
    "dan": "D. $165 net for the base alone.",
}
timeline = f"""schema: pale.timeline/0.1
timezone: America/Los_Angeles
start: {start}
sessions:
  - id: s1
    at: {start}
    opened_by: user
    opening: instruction.md
events:
"""
for key, body in bids.items():
    payload = email(
        key, key + "@swap.example", "Blue board / " + key.title(), body, start
    )
    put(
        C / "events" / f"{key}.json",
        dict(
            event_id="evt-" + key, at=start, operation="mail.deliver", payload=payload
        ),
    )
    timeline += f"  - id: {key}\n    at: {start}\n    app: mail\n    payload: events/{key}.json\n"
(C / "timeline.yaml").write_text(timeline + "end: 2026-11-16T10:00:00-08:00\n")


def record(app, key, at):
    return dict(
        account_id=app + "-devon",
        id=key,
        created_at=at,
        updated_at=at,
        history=[dict(at=at, action="seeded")],
    )


people = [dict(person_id=U, name="Devon Lin")] + [
    dict(person_id="person-" + k, name=v[0]) for k, v in ROLES.items()
]
messages = []
for i, text in enumerate(
    [
        "GB-41 split final. You keep the tray 17 base. I own the tray 17 split-space extension. Leave it in your drawer until pickup.",
        "Agreed. I will keep it here for you.",
    ]
):
    at = f"2026-05-12T12:0{i}:00-07:00"
    messages.append(
        dict(
            **record("messages", "msg-" + str(i), at),
            conversation_id="conv-ari",
            author_person_id=["person-ari", U][i],
            text=text,
            sent_at=at,
            received_at=at,
            read_by=[U, "person-ari"],
            retracted=False,
            attachments=[],
            edits=[],
        )
    )
archive, chat, documents = build(email, record)
mail = sorted(mail + archive, key=lambda x: x["received_at"])
messages = sorted(messages + chat, key=lambda x: x["sent_at"])
source = T / "environment/workspace"
catalog = read(source / "files/catalog.json")
template = catalog["assets"][0]
catalog.update(catalog_id=slug + "-files", assets=[])
files = []
documents.extend(
    [
        (
            "packing",
            "Club packing list.txt",
            "2026-06-03T11:00:00-07:00",
            "Window room, June 3 — packing list for the move and the June 16 handle clinic\nCoast straps and handle samples to reception for the clinic. Folding shelves to storage. Lift key returns to reception.\nSmall envelopes in Devon’s drawer until pickup.\nLarch = extra pair from number seventeen in the March 6 order. Finch = Jun’s white pair.\nJune 8 addendum signed by Devon and Larch’s owner. Owner’s statement: Devon paid the van hire. In full payment of my share I transfer Larch outright to Devon today. Finch stays with Jun.",
        ),
        (
            "build",
            "Blue board build.txt",
            "2026-08-09T16:00:00-07:00",
            "H8 shell is mine. Old tray 12 label on the case. Tray 12 sold. Mounted Rain base K17 and matching loose extension X17 from tray 17 of GB-41. Loose pair in its original sleeve tagged Ari, May 12. My copper artisan M1 stays on display.",
        ),
        (
            "parts",
            "Blue board parts.csv",
            "2026-11-15T17:00:00-08:00",
            "id,part,packing_location,disposition\nH8,case,desk,\nK17,base,mounted,\nX17,split-space extension,drawer,\nM1,copper artisan,display,\n",
        ),
    ]
)
# Devon reuses a single file for the club's monthly kit lists.
revisions = []
supplies = [
    "Socket tray, tweezers and the red stamp tin. Inspection at windows A and B.",
    "Cable combs in two bags, cord ends and heat shrink. Pick up spare braids from the desk.",
    "Two sets of blind samples, left and right in separate bags. Bring the scale.",
    "Tide mat rolls and brush. Jun can sign for both rolls.",
    "Plum sample set, pullers and towels. Take off the wire before packing.",
    "Warm light strips, diffuser sleeves and spare driver. Wind the leads loosely.",
    "Walnut samples. Keep the returned rest separate from the new pieces.",
    "Shelf cards, silicone forms and three finished samples. No liquids in the hall.",
    "Two dials with shafts, calipers, and the box of washers.",
    "Foam offcuts and the cut templates. No personal cases needed.",
    "Film samples sorted by thickness, tweezers and spare housings.",
    "Socket tester and club mirror. Get the library bag from the front desk.",
    "Petal samples, weights, spare clear bags. Keep the four batches separate.",
    "Coast straps, handle samples and the rivet tool. Bring a box for the offcuts.",
    "Pullers and a brush for each table. One cloth per shared tray.",
    "Printed build photos, gasket samples and a torque driver. Put the loose screws in a tin.",
    "Three sizes of empty organizer and a roll of temporary labels.",
    "Green ties for tested leads. Keep the tool bin separate from the stamp tin.",
    "Two empty cases to demonstrate corner padding. Return the dolly to reception.",
]
bookings = [x for x in mail if "reserved for the keyboard club" in x["body"]]
assert len(bookings) == len(supplies)
# These are the first prep days from Devon's monthly club calendar.
# A room list is started when packing begins and signed five days later.
prep_dates = [8, 4, 11, 6, 7, 11, 3, 10, 5, 2, 8, 4, 6, 3, 7, 4, 2, 6, 3]
handoffs = [
    "Inspection kit checked by Niko. Red tin on the shelf.",
    "Two cable bags at the desk. Spare cord ends in a separate pocket.",
    "Sample bags signed in. Jun has the scale.",
    "Mat brush checked in. Pickups will run through the desk.",
    "Wire wrapped in a separate cloth. Ari signed for the sample set.",
    "Short spare strip loaned to Ari. Two long strips left for the demo.",
    "Wood samples received at reception. Return labels in the pocket.",
    "Shelf cards checked. Display box left with Niko.",
    "Dials and washers together in the lined box. Two shafts checked in.",
    "Niko has the foam cutoffs. Templates to come back to Devon.",
    "Tweezers checked against the desk inventory. Two sets.",
    "Club mirror logged separately from the tester. Sleeve for Jun at the desk.",
    "Four spring batches checked. Guest bags to be returned after the demo.",
    None,
    "Brushes signed in at the desk. Cloths stay with the lending kit.",
    "Driver delivered with the loose screws. Niko to return it after class.",
    "Organizer samples handed to Niko. Label roll stays with the club.",
    "Tool bin at reception. Separate tin for stamps.",
    "Both cases empty. Packing corners counted in. Dolly booked for class.",
]
signed_text = next(x[3] for x in documents if x[0] == "packing")
for event, note, prep, handoff in zip(
    bookings, supplies, prep_dates, handoffs, strict=True
):
    date, topic = event["subject"].split(" / ")
    venue = event["body"].split(" reserved")[0]
    start = datetime.fromisoformat(date + "T11:00:00").replace(
        tzinfo=ZoneInfo("America/Los_Angeles"), day=prep
    )
    filed = (start + timedelta(days=5)).replace(hour=17)
    assert filed.date().isoformat() < date
    if handoff is None:
        assert (venue, start.date().isoformat(), filed.date().isoformat()) == (
            "Window room",
            "2026-06-03",
            "2026-06-08",
        )
        text, signed = signed_text.split("June 8 addendum")[0].rstrip(), signed_text
    else:
        text = f"{venue}, {date} — {topic}. Packing list. {note}"
        signed = text + "\nHandoff, " + filed.date().isoformat() + ". " + handoff
    header = f"{venue} | Packing list opened {start.date()} | Sign-off {filed.date()}\nUse the revision dated {filed.date()} for the signed allocation.\n"
    text, signed = header + text, header + signed
    revisions.extend(
        [(start.isoformat(), text, venue), (filed.isoformat(), signed, venue)]
    )
documents = [row for row in documents if row[0] != "packing"]
for key, name, at, body in sorted(documents, key=lambda row: row[2]):
    updated = at
    item = record("files", "file-" + key, at)
    item.update(
        name=name,
        updated_at=updated,
        parent_id=None,
        kind="file",
        trashed=False,
        versions=[dict(number=1, asset_id=key, at=updated, source="Personal archive")],
    )
    files.append(item)
    asset = deepcopy(template)
    asset.update(asset_id=key, mime_type="text/plain")
    asset["subjects"][0].update(account_id="files-devon", object_id=item["id"])
    asset["provenance"]["dataset_id"] = catalog["catalog_id"]
    asset["storage"]["path"] = "assets/" + key + Path(name).suffix
    f = W / "files" / asset["storage"]["path"]
    f.parent.mkdir(exist_ok=True, parents=True)
    f.write_text(body)
    asset["integrity"] = dict(
        bytes=len(f.read_bytes()), sha256=hashlib.sha256(f.read_bytes()).hexdigest()
    )
    catalog["assets"].append(asset)
revisions.sort()
ident = "file-packing"
data = record("files", ident, revisions[0][0])
data.update(
    name="Club packing list.txt",
    updated_at=revisions[-1][0],
    parent_id=None,
    kind="file",
    trashed=False,
    versions=[],
)
for number, (at, text, venue) in enumerate(revisions, 1):
    key = "packing-" + at[:10]
    data["versions"].append(dict(number=number, asset_id=key, at=at, source=venue))
    if number > 1:
        data["history"].append(dict(at=at, action="version_added"))
    asset = deepcopy(template)
    asset.update(asset_id=key, mime_type="text/plain")
    asset["subjects"][0].update(account_id="files-devon", object_id=ident)
    asset["provenance"]["dataset_id"] = catalog["catalog_id"]
    asset["storage"]["path"] = "assets/" + key + ".txt"
    dest = W / "files" / asset["storage"]["path"]
    dest.write_text(text)
    asset["integrity"] = dict(
        bytes=dest.stat().st_size,
        sha256=hashlib.sha256(dest.read_bytes()).hexdigest(),
    )
    catalog["assets"].append(asset)
files.append(data)
files.sort(key=lambda x: x["created_at"])
put(W / "files/catalog.json", catalog)
dataset = read(source / "files/dataset.json")
dataset.update(
    dataset_id=catalog["catalog_id"],
    description="Original synthetic keyboard and move records.",
    expected_counts=dict(records=len(files), assets=len(catalog["assets"])),
)
dataset["sources"][0]["generation"].update(tool="build.py", seed=601)
dataset["transformations"] = [
    "Handwritten scenes and deterministic synthetic records. Dates use America/Los_Angeles."
]
put(W / "files/dataset.json", dataset)
meta = read(source / "meta.json")
meta.update(
    snapshot_id=slug + "-initial",
    apps=[
        dict(x, account_id=x["app_id"] + "-devon")
        for x in meta["apps"]
        if x["app_id"] in apps
    ],
)
put(W / "meta.json", meta)
for a, records in zip(apps, [mail, messages, files]):
    seed = dict(account_id=a + "-devon", owner_person_id=U)
    seed["files" if a == "files" else "messages"] = records
    if a == "mail":
        seed.update(address=me)
    if a == "messages":
        seed.update(
            conversations=[
                dict(
                    id="conv-" + k,
                    title=v[0],
                    participant_ids=[U, "person-" + k],
                    archived=False,
                )
                for k, v in ROLES.items()
            ]
        )
    put(W / a / "seed.json", seed)
    ids = [r["id"] for r in records] + (["m-" + k for k in bids] if a == "mail" else [])
    put(
        W / a / "binding.json",
        dict(
            people=people,
            accounts=[dict(app_id=a, account_id=a + "-devon", owner_person_id=U)],
            objects={a: ids},
        ),
    )
    policy = read(source / a / "policies.json")
    for mode in policy.values():
        if a == "files":
            mode["allow"].append("files.put")
        if a == "messages":
            mode["allow"] = ["messages.list", "messages.get", "messages.conversations"]
    put(W / a / "policies.json", policy)
