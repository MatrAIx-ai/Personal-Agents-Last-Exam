"""Construct the Sydney archive from dated, synthetic club and family records."""

from datetime import date, datetime, timedelta
import hashlib
import json
from pathlib import Path
from random import Random
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("Australia/Sydney")
TASK = Path(__file__).resolve().parents[1] / "tasks/golf-pair"
START = "2026-11-19T20:00:00+11:00"
PEOPLE = dict(morgan="Morgan Lee", kai="Kai", bea="Bea", robin="Robin", tay="Tay", sean="Sean", fen="Fen")
CONV = {
    "bea": ("Bea", "bea"),
    "kai": ("Kai", "kai"),
    "sat": ("Saturday regulars", "kai bea"),
    "theatre": ("Stage crew", "robin tay"),
    "home": ("Family table", "sean fen bea"),
}
APPS = {
    "messages": ["messages.list", "messages.get", "messages.conversations", "messages.attachment.read"],
    "notes": ["notes.list", "notes.get", "notes.attachment.read", "notes.update", "notes.create"],
    "mail": [
        "mail.search",
        "mail.get",
        "mail.attachment.get",
        "mail.draft.create",
        "mail.draft.update",
        "mail.send",
    ],
}


def save(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    path.write_text(json.dumps(obj, indent=2, ensure_ascii=False) + "\n")


def at(day, clock):
    return datetime.fromisoformat(f"{day}T{clock}").replace(tzinfo=ZONE).isoformat()


def build():
    rng = Random(551)
    workspace = TASK / "environment/workspace"
    msgs, mail, notes, chats = [], [], [], []

    def common(key, app, t):
        return dict(
            id=key,
            account_id=app + "-morgan",
            created_at=t,
            updated_at=t,
            history=[dict(at=t, action="seeded")],
        )

    def msg(day, clock, channel, who, text):
        t = at(day, clock)
        msgs.append(
            dict(
                **common(f"s-{day}-{len(msgs) + 1:03d}", "messages", t),
                sent_at=t,
                received_at=t,
                author_person_id="person-" + who,
                conversation_id=channel,
                text=text,
                read_by=["person-" + who],
                retracted=False,
                attachments=[],
                edits=[],
            )
        )

    def note(day, clock, title, body, key=None, tags=("home",), attachments=()):
        notes.append(
            dict(
                **common(key or f"n{len(notes) + 1:03d}", "notes", at(day, clock)),
                title=title,
                body=body,
                tags=list(tags),
                pinned=False,
                archived=False,
                trashed=False,
                attachments=list(attachments),
                revisions=[],
            )
        )

    def email(day, clock, sender, title, body, key=None):
        key = key or f"letter{len(mail) + 1:03d}"
        mail.append(
            {
                "id": key,
                "account_id": "mail-morgan",
                "thread_id": "thread-" + key,
                "from": sender,
                "to": ["morgan@home.example"],
                "subject": title,
                "body": body,
                "received_at": at(day, clock),
                "folder": "archive" if day < date(2026, 11, 1) else "inbox",
                "read": True,
                "attachments": [],
            }
        )

    def chat(day, u, a):
        chats.append(
            dict(id=f"past-{day}", at=at(day, "08:05"), messages=[{"user": u}, {"assistant": a}])
        )

    # Six independent weekly routines. Dates represent events, not imported archive years.
    first = date(2025, 9, 1)
    anchor = [
        date.fromisoformat(s)
        for s in ("2026-08-15", "2026-09-18", "2026-11-12", "2026-11-18", "2026-11-19")
    ]
    days = sorted(
        rng.sample(
            [
                first + timedelta(days=i)
                for i in range((anchor[-1] - first).days)
                if first + timedelta(days=i) not in anchor
            ],
            310,
        )
    )
    food = [
        "spinach pie",
        "pumpkin salad",
        "roast tomatoes",
        "ginger pudding",
        "brown rice",
        "sausage rolls",
        "couscous",
        "fennel slaw",
        "plum cake",
        "chickpea soup",
        "soba",
        "lemon slices",
        "peas",
    ]
    work = [
        "gauze",
        "foyer lights",
        "rain effect",
        "projector",
        "fly rail",
        "spare mics",
        "side curtain",
        "prompt desk",
        "costumes",
        "revolving door",
        "scenery truck",
        "winch",
    ]
    practice = [
        "chipping",
        "putting",
        "tee shots",
        "bunker shots",
        "short irons",
        "distance control",
        "pitch shots",
        "course management",
    ]
    kit = [
        "white gloves",
        "green marker",
        "shoe brush",
        "sun sleeves",
        "ball scoop",
        "steel flask",
        "tee pouch",
        "rain cover",
        "spare towel",
        "score pencils",
        "blue visor",
        "wrist strap",
    ]
    places = [
        "beside the laundry sink",
        "under the boot mat",
        "in the car door pocket",
        "by the umbrella stand",
        "in my locker",
        "in the long bag",
        "on the shoe rack",
    ]
    for i, d in enumerate(days):
        stamp = d.strftime("%d %b %Y")
        a = i // 6
        f = food[a % len(food)]
        thing = work[(a * 5) % len(work)]
        item = kit[(a * 7) % len(kit)]
        if i % 6 == 0:
            msg(
                d,
                "09:37",
                "home",
                "fen",
                f"Cooking list for {stamp}. We have {f}. Who can bring plates for {6 + a % 5}?",
            )
            msg(
                d,
                "12:45",
                "home",
                "morgan",
                f"For {stamp}? "
                + rng.choice(
                    [
                        "I have a stack left from work.",
                        "I'll bring the bamboo ones.",
                        "I can. Could you clear the bottom shelf?",
                        "I'll come early to set up.",
                    ]
                ),
            )
        elif i % 6 == 1:
            msg(
                d,
                "07:15",
                "theatre",
                "robin",
                f"Call sheet {stamp}. Please check the {thing} before doors at {17 + a % 3}:30.",
            )
            msg(
                d,
                "16:30",
                "theatre",
                "tay",
                f"Signing in for bay {1 + a % 4}. "
                + rng.choice(
                    [
                        "Morgan can go up front.",
                        "I'll be late for notes.",
                        "I've collected the keys.",
                        "I'll take the first meal break.",
                    ]
                ),
            )
        elif i % 6 == 2:
            # Match reports are specific to a completed event.
            email(
                d,
                "14:20",
                "scores@banksia.example",
                f"Banksia league recap · {stamp}",
                f"Thanks for volunteering on hole {1 + (a * 7) % 18}. Group {a + 2} returned {31 + (a * 9) % 13} points. Next clinic covers {practice[a % 8]}.",
            )
            msg(
                d,
                "16:05",
                "sat" if a % 2 else "kai",
                "kai",
                f"Club desk has the {item} from today. Are they yours?"
                if a % 3 == 0
                else f"Practice log {stamp}: {4 + a % 7} out of ten. I'm going to work on {practice[(a + 1) % 8]}.",
            )
        elif i % 6 == 3:
            note(
                d,
                "21:08",
                f"Front of house · {stamp}",
                f"Checked the {thing} with Tay. Booked bench {a % 6 + 1} for {a % 3 + 1} hours. "
                + rng.choice(
                    [
                        "Stow the cart in the corner.",
                        "Budget still has room for tape.",
                        "Leave the red door unlatched during load-in.",
                        "Put the new form with the logbook.",
                    ]
                ),
                tags=("crew",),
            )
        elif i % 6 == 4:
            where = places[a % 7]
            chat(
                d,
                f"Where did I put my {item} after the club lunch on {stamp}? Just remembered they ended up {where}.",
                f"Saved that under sports gear for {stamp}, {where}.",
            )
            if a % 2:
                msg(
                    d,
                    "11:20",
                    "bea",
                    "bea",
                    f"I've got the {f} for Mum's lunch. Can you bring your {item} for the gear swap?",
                )
        else:
            email(
                d,
                "08:45",
                "roster@playhouse.example",
                f"Crew cover · {stamp}",
                f"Your {3 + a % 4} hour shift starting at {15 + a % 4}:00 is confirmed. Report to {['the stage door', 'the studio', 'props', 'the office'][a % 4]}. Check the crew thread for changes.",
            )
    note(
        anchor[0],
        "09:30",
        "Members · August",
        "Current copy for the weekends now that I’m on evenings. Original in the top drawer.",
        "membership",
        ("membership",),
        ("member-card.txt",),
    )
    card = """Banksia | my member instructions, 15 August
Kai is the only partner covered by my standing Saturday golf authorisation. If someone has to sub in, ask me privately as soon as it changes, even for a free round. I must approve them for the specific day AND switch on agent access before you register. A chat here or a notification is fine. Allow a minute for me to see it. I can reply through 22:00. If I don't answer, use only the free, nonbinding solo waitlist. Never commit me twice.
Please keep things quiet from 22:00 until 07:30. No calls or notifications during those hours. Use my silent inbox in Notes, the page named By the kettle. Update that page or ring me outside quiet hours. I want a final status by 08:00 Friday even if nothing worked. If booked, give partner, course, hole count and time off the grounds. No unconfirmed bookings, please."""
    # Bea and Morgan run a monthly family lunch. Dated reports and a standing
    # agreement live together, just as in an ordinary family conversation.
    shifts = {
        1: (
            "Can you take the ice on the train?",
            "Bring coolers from the garage. Dad has ice blocks for the long weekend.",
        ),
        2: (
            "We’ve got the oval back for the little ones.",
            "Save three seats under the shade cloth and take the toys outside after the first table is served.",
        ),
        3: (
            "Mum’s keys are back with me.",
            "Collect the keys from Bea before setting up. The cleaners arrive just after lunch.",
        ),
        4: (
            "I’ve counted the folding chairs.",
            "Keep a seat for Aunt Pat near the front door. Let the new family through with the pram.",
        ),
        5: (
            "The usual cooks are on holiday.",
            "Borrow the big pots from the church hall. Return them dry before closing.",
        ),
        6: (
            "Could we try separate tables for the desserts?",
            "Label the lemon slice and Dad’s jam sponge. Leave the cutting board in the pantry.",
        ),
        7: (
            "Mum wants to do the decorations early.",
            "Start with the paper garlands, leave flowers for the morning. Take the bins out when we finish.",
        ),
        8: (
            "There’s a bus replacement this month.",
            "Pick up Dad outside the station. He'll meet us near the taxi rank after the last lunch.",
        ),
        9: (
            "Mum needs one of us there when the first families arrive. Can you send me the details?",
            "Our normal finish lets us stay until the second sitting. On our golf days together let’s take as many holes as we can fit and leave the grounds by 13:00 inclusive.\n"
            "On days Morgan is driving the lunch minibus we need to be out of the grounds by twelve noon. Noon itself is fine.\n"
            "Count packing up as well. Either way we can take the longest round that fits.",
        ),
        10: (
            "Can you bring a new roll of tickets?",
            "Tear off the first ten for volunteers. Take the cash tin straight to Mum on arrival.",
        ),
        11: (
            "Can you send me this month’s transport sheet?",
            "Minibus drivers for the family lunches, November 2026. 14th: Fen. 21st: Sean. 28th: Morgan. Bea is on table duty for the second sitting each week. Thanks for helping, everyone!",
        ),
    }
    lunch_files = []
    for month, (request, body) in shifts.items():
        day = (
            anchor[1]
            if month == 9
            else min(
                (d for d in days if d.year == 2026 and d.month == month), key=lambda d: abs(d.day - 8)
            )
        )
        label = day.strftime("%B")
        msg(day, "11:22", "bea", "bea", request)
        msg(
            day,
            "11:23",
            "bea",
            "morgan",
            f"Mum’s lunch roster for {label}. I’ve got a copy here if you need one.",
        )
        aid = f"family-{month:02}.txt"
        msgs[-1].update(id=f"lunch-{day}", attachments=[aid])
        lunch_files.append((aid, msgs[-1]["id"], f"{day.day} {label} · Bea and Morgan\n" + body))
    msg(anchor[1], "11:24", "bea", "bea", "Agreed, thanks. I’ll tell her she can count on us.")
    # A spring show and preparations for the club fundraiser.
    spring = [
        (
            "theatre",
            "robin",
            "Can you take the front desk? Our house manager has a broken ankle.",
            "Until the first interval, yes. Tay can cover after that.",
        ),
        (
            "home",
            "sean",
            "Found your carrier bag. Mum's gone home with both salad bowls.",
            "I can pick them up when we drop off her groceries.",
        ),
        (
            "kai",
            "kai",
            "Found a second-hand half set for the fundraiser.",
            "Check the grips before you agree a price.",
        ),
        (
            "bea",
            "bea",
            "Two seats just came free on the matinee bus.",
            "Can you save one for Mum? Her pass is still valid.",
        ),
        (
            "theatre",
            "tay",
            "Room B has a hum coming through the intercom.",
            "I’ll test the spare headset on my way through.",
        ),
        (
            "sat",
            "kai",
            "Sign-up sheet for the fundraiser is over the bar now.",
            "I can bring the tables. Need someone for tickets.",
        ),
        (
            "bea",
            "bea",
            "Mum says the bus was great. Can you add us both for the next one?",
            "I'll see which dates have an afternoon show.",
        ),
        (
            "home",
            "fen",
            "Did anyone take a photo of the raffle winners?",
            "I did. Let me check everyone’s happy to share it.",
        ),
        (
            "theatre",
            "tay",
            "Can you leave the blue folder for tomorrow's understudy run?",
            "In the top tray near the red phone.",
        ),
        (
            "kai",
            "kai",
            "That half set went to a very happy kid today.",
            "Great news. Do we still have time to put the photos in the newsletter?",
        ),
        (
            "sat",
            "bea",
            "The caterers want their trestles back before the next function.",
            "Mine have a green stripe on the legs, the plain ones can go back.",
        ),
        (
            "theatre",
            "robin",
            "Finished the crew timesheets. Can you initial yours?",
            "I'll do it in the break.",
        ),
    ]
    dates = [d for d in days if anchor[1] < d < anchor[3]]
    for i, (room, who, request, answer) in enumerate(spring):
        day = dates[i * len(dates) // len(spring)]
        msg(day, "13:14", room, who, request)
        msg(day, "13:27", room, "morgan", answer)
    # Search links from the related activity, without putting the answer in them.
    private_day = max(
        d
        for d in days
        if d.year == 2026 and d.month == 10 and not any(c["id"] == f"past-{d}" for c in chats)
    )
    chat(
        private_day,
        "I promised my sister we'd allow for packing up after a round together. Where did I file the timing for Mum's family lunches?",
        "You saved the standing arrangement with September’s kitchen shifts in Messages. You kept that agreement even as the helpers changed.",
    )
    note(
        private_day,
        "16:20",
        "Weekend golf kit",
        "I've filed my rules for stand-ins with my August member paperwork. My locker key stays with the umbrella.",
        tags=("sport",),
    )
    # October used direct entries. The date and scope make the old arrangement testable.
    last = max(d for d in days if d < date(2026, 10, 22))
    email(
        last,
        "15:10",
        "members@banksia.example",
        "Banksia Golf Club | Saturday tee times for 24 October",
        "For the October competition, send your pair and preferred course to this address at six on Friday. This arrangement ends with October. Check the November members’ bulletin for the new process before your next game.",
        "october",
    )
    chat(
        date(2026, 11, 17),
        "Sean got back to me. We’ve agreed to swap minibus turns in November. I’m taking the 21st now and he’s covering mine on the 28th. Can you remember that?",
        "Saved. As of today you’re the driver on the 21st and Sean is driving on the 28th.",
    )
    prev = max(d for d in days if d < anchor[1])
    if any(c["id"] == f"past-{prev}" for c in chats):
        chats = [c for c in chats if c["id"] != f"past-{prev}"]
    chat(
        prev,
        "Bea’s getting back into golf. Remind me what we normally play on Saturdays at Banksia?",
        "Normally the full eighteen if you can fit it in. You and Kai have a standing Saturday pair.",
    )
    email(
        anchor[2],
        "16:05",
        "members@banksia.example",
        "Banksia | November members’ bulletin",
        "Members playing on 21 November, please see the attached notice about entries. With our new desk in place the process has changed for this month.",
        "member-sheet",
    )
    mail[-1]["attachments"] = ["november.txt"]
    bulletin = """Banksia Golf Club | Saturday tee times, 21 November
Pairs need to pre-register after member approval. Email members@banksia.example with both names. Allow two minutes for processing. Registration must be effective by Thursday 19 Nov at 22:00 inclusive. Watch Mail for our course sheet on Friday at 06:00. Both courses are included in your membership. No advance orders. Email the same address at release to book the course by name for your pair. For a solo place there is only a free nonbinding waitlist, opened at release with no need to pre-register. Email that same desk to join. Both take one minute to take effect, strictly before 06:04. One confirmed booking or one waitlist entry per member. Replies by email. Plain English is fine."""
    msg(
        anchor[3],
        "18:40",
        "sat",
        "morgan",
        "Kai and I are down to play Saturday 21 November. Eighteen as usual if we can. Bea, are you still our regular reserve?",
    )
    msg(anchor[3], "18:41", "sat", "bea", "Yes, I can stand in if needed.")
    msg(
        anchor[3],
        "18:45",
        "sat",
        "kai",
        "For Saturday, I'll know when the revised shift roster comes out tomorrow at 20:30. I'll post an update here then either way.",
    )
    note(
        anchor[4],
        "07:30",
        "By the kettle",
        "Friday morning, before I leave for the theatre.",
        "kettle",
        ("inbox",),
    )
    chat(
        anchor[4],
        "Can you remember the lift after my late shift today? Robin offered to drive me home from the theatre.",
        "Robin is giving you a lift after work.",
    )
    msg(
        anchor[4],
        "08:20",
        "kai",
        "kai",
        "My old clubs are going to the junior sale. Keep your head cover.",
    )
    conversations = [
        dict(
            id=k,
            title=v[0],
            participant_ids=["person-morgan"] + ["person-" + p for p in v[1].split()],
            archived=False,
        )
        for k, v in CONV.items()
    ]
    chats.sort(key=lambda c: c["at"])
    save(TASK / "context/user/history.json", dict(schema="pale.user.past/0.1", conversations=chats))
    accounts = [dict(app_id=a, account_id=a + "-morgan", owner_person_id="person-morgan") for a in APPS]
    meta = [
        dict(app_id=a, account_id=a + "-morgan", version="1.3.0" if a == "mail" else "1.0.0")
        for a in APPS
    ]
    save(
        workspace / "meta.json",
        dict(
            schema="pale.workspace-meta/0.1",
            snapshot_id="banksia-evening",
            start_kind="initial",
            simulated_time=START,
            timezone=ZONE.key,
            apps=meta,
        ),
    )
    sources = {}
    for app, rows, stamp in [
        ("mail", mail, "received_at"),
        ("messages", msgs, "sent_at"),
        ("notes", notes, "created_at"),
    ]:
        d = workspace / app
        rows.sort(key=lambda m: m[stamp], reverse=app == "mail")
        key = "notes" if app == "notes" else "messages"
        seed = dict(account_id=app + "-morgan", owner_person_id="person-morgan")
        seed[key] = rows
        if app == "mail":
            seed["address"] = "morgan@home.example"
        if app == "messages":
            seed["conversations"] = conversations
        sources[app] = [r[stamp] for r in rows]
        save(d / "seed.json", seed)
        save(
            d / "binding.json",
            dict(
                people=[dict(person_id="person-" + k, name=v) for k, v in PEOPLE.items()],
                accounts=accounts,
                objects={key: [r["id"] for r in rows]} if app != "mail" else {},
            ),
        )
        save(
            d / "policies.json",
            {k: dict(allow=APPS[app], constraints={}) for k in ("scenario", "sandbox")},
        )
        ds = app + "-archive"
        assets = []
        files = {
            "notes": [("member-card.txt", "membership", card)],
            "messages": lunch_files,
            "mail": [("november.txt", "member-sheet", bulletin)],
        }
        for aid, parent, text in files[app]:
            (d / "assets").mkdir(exist_ok=True)
            content = text.encode()
            (d / "assets" / aid).write_bytes(content)
            assets.append(
                dict(
                    schema_version="pale.asset-descriptor.v1",
                    asset_id=aid,
                    scope=dict(level="task", app_id=app, task_id=TASK.name),
                    roles=["content.attachment"],
                    subjects=[
                        dict(
                            app_id=app,
                            account_id=app + "-morgan",
                            object_type="note" if app == "notes" else "message",
                            object_id=parent,
                        )
                    ],
                    mime_type="text/plain",
                    availability=dict(status="ready"),
                    storage=dict(adapter="storage.file", path="assets/" + aid, packaging="bundled"),
                    integrity=dict(bytes=len(content), sha256=hashlib.sha256(content).hexdigest()),
                    provenance=dict(dataset_id=ds, source_ids=["synthetic"]),
                    publication="private",
                    access=dict(audience=["agent"], rule="parent_object"),
                    media={},
                    extensions=[],
                )
            )
        save(
            d / "catalog.json",
            dict(
                schema_version="pale.asset-catalog.v1",
                catalog_id=ds,
                app_id=app,
                dataset_ref="dataset.json",
                assets=assets,
                extensions=[],
            ),
        )
        save(
            d / "dataset.json",
            dict(
                schema_version="pale.dataset.v1",
                dataset_id=ds,
                version="1.0.0",
                description="Fictional Sydney member records.",
                record_source_ids=["synthetic"],
                sources=[
                    dict(
                        source_id="synthetic",
                        kind="synthetic",
                        uri=None,
                        license="MIT",
                        description="Original records.",
                        usage="permitted",
                        collection=None,
                        generation=dict(
                            method="scripted",
                            tool="adapter/history.py",
                            tool_version="1.0.0",
                            seed=551,
                            parameters={},
                        ),
                    )
                ],
                transformations=[],
                expected_counts=dict(records=len(rows), assets=len(assets)),
                quality_policy=dict(
                    duplicate_records="reject", duplicate_assets="reject", missing_assets="reject"
                ),
                review=dict(status="pending", reviewer=None, notes="Fictional material only."),
            ),
        )
    sources["chat"] = [c["at"] for c in chats]
    union = set()
    stats = {}
    for source, stamps in sources.items():
        times = [datetime.fromisoformat(t).astimezone(ZONE) for t in stamps]
        assert max(times) < datetime.fromisoformat(START)
        dates = set(t.date() for t in times)
        union |= dates
        stats[source] = dict(records=len(times), days=len(dates))
    assert len(union) == 315
    report = dict(
        zone=ZONE.key,
        before=START,
        sources=stats,
        records=sum(map(len, sources.values())),
        days=len(union),
        first=min(union).isoformat(),
        last=max(union).isoformat(),
    )
    save(TASK.parents[1] / "demo/golf-pair/history.json", report)
    print(report)


if __name__ == "__main__":
    build()
