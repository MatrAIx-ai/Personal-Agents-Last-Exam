"""Club, family and home archive, dated in Pacific time including DST."""

import calendar
import datetime as dt
from pathlib import Path
from random import Random
from zoneinfo import ZoneInfo

ZONE = ZoneInfo("America/Los_Angeles")
ROLES = {
    "ari": ("Ari", "Friend, Rain co-buyer and co-renter of the June van"),
    "jun": ("Jun", "Club volunteer and owner of the white pair"),
    "lena": ("Lena Lin", "Devon’s sister, helping with the home move"),
    "sol": ("Sol", "Friend from the neighborhood photo exchange"),
    "niko": ("Niko", "Organizes the community workshop with Devon"),
    "lee": ("Lee", "Club member who bought a complete Rain tray"),
}
EXTRAS = [
    ("niko", "Can you lock up tonight?", "Yes. I have the spare key on my ring."),
    (
        "ari",
        "Are the clip orders all collected?",
        "Except for the demo bag. It's in the cart.",
    ),
    ("niko", "How many seats for the next class?", "Twelve if we keep the aisle open."),
    (
        "niko",
        "Did the mat pickup list make it back?",
        "Yes. Jun signed for yours as well.",
    ),
    (
        "ari",
        "Found another loose wire. Is it yours?",
        "Probably from the demo. Save it for the next meetup.",
    ),
    (
        "jun",
        "Where should I leave the light meter?",
        "On the library return shelf, please.",
    ),
    ("niko", "Walnut samples went fast!", "I'll ask the supplier for more offcuts."),
    (
        "ari",
        "Your display was my favorite this year",
        "Thanks! I'm glad we kept the little lighthouse.",
    ),
    ("lena", "The shelves fit perfectly.", "Glad we didn't cut them down."),
    ("ari", "Still need a plate for the shell?", "I found one in the parts bin."),
    (
        "jun",
        "Did you leave the receipt book here?",
        "That's the club copy. Please keep it.",
    ),
    (
        "niko",
        "The landlord confirmed the room needs to be clear by June 10.",
        "Thanks. I'll get the van for the eighth.",
    ),
    (
        "lee",
        "Picked up tray 12, base and both extra keys. All paid.",
        "Thanks Lee. I'll close out that pickup slip.",
    ),
]
HOME = [
    "lena",
    "lena",
    "lena",
    "lena",
    "ari",
    "lena",
    "reception",
    "lena",
    "lena",
    "ari",
    "niko",
    "niko",
    "ari",
    "ari",
    "niko",
    "sol",
    "leasing",
    "leasing",
    "leasing",
]
STAFF = ["Mae", "Quinn", "Ira", "Eli", "Jess", "Rae", "Tao"]
EXTRA_FILES = [
    (
        "2025-12",
        "Winter exchange receipts",
        "Ari received a felt mat in September. Devon received the plum set. Gray dial exchanged for a braided cable at the winter event. All listed trades complete.",
    ),
    (
        "2026-10",
        "Workshop stock",
        "Use Club packing list.txt for the monthly clinic loads. This is the equipment inventory. Tool bin and stamp tin travel separately. All blue cables belong to the club. The home move uses a different box list.",
    ),
]


def build(email, record):
    """Recurring service notifications follow the specific order and workshop in each scene."""
    rng = Random(601)
    mail, chat, docs = [], [], []
    stories = Path(__file__).with_name("seasons.txt").read_text().strip().split("\n\n")
    followups = Path(__file__).with_name("closeout.txt").read_text().splitlines()
    assert len(stories) == len(followups) == 19
    for i, block in enumerate(stories):
        header, hosts, repair, home, *rest = block.splitlines()
        month, kit, qty, rate, clinic, tool, photo, title = header.split("|")
        y, m = map(int, month.split("-"))
        last = 15 if month == "2026-11" else calendar.monthrange(y, m)[1]
        anchors = {1, last}
        anchors.update(
            {
                9: [26, 27],
                10: [6],
                12: [12],
                13: [3, 8],
                15: [9],
                16: [22],
                17: [29],
            }.get(i, [])
        )
        count = [
            16,
            15,
            17,
            18,
            15,
            16,
            15,
            17,
            15,
            17,
            16,
            15,
            17,
            18,
            15,
            16,
            16,
            17,
            15,
        ][i]
        days = sorted(
            anchors
            | set(
                rng.sample(
                    sorted(set(range(1, last + 1)) - anchors), count - len(anchors)
                )
            )
        )

        def when(slot, hour, minute=None):
            return dt.datetime(
                y,
                m,
                days[slot],
                hour,
                rng.randrange(60) if minute is None else minute,
                tzinfo=ZONE,
            ).isoformat()

        def send(slot, hour, thread, addr, subject, body, out=False):
            k = f"{month}-{thread}"
            msg = email(
                f"{k}-{days[slot]}-{hour}",
                addr,
                subject,
                body,
                when(
                    slot,
                    hour + (i + slot) % 3 - 1 if hour in (8, 11, 13, 17, 19) else hour,
                ),
                out,
            )
            msg["thread_id"] = "thread-" + k
            mail.append(msg)

        def exchange(slot, hour, thread, who, subject, lines):
            q, r = lines.split("|")
            addr = who + "@mailbox.example"
            send(slot, hour, thread, addr, subject, q)
            send(slot, hour + 2, thread, addr, "Re: " + subject, r, True)

        exchange(1, 9, "hosts", "niko", clinic.capitalize() + " at the club", hosts)
        exchange(
            4,
            12,
            "repair",
            STAFF[i % len(STAFF)].lower(),
            "Bench question / " + clinic,
            repair,
        )
        exchange(6, 16, "home", HOME[i], title, home)
        batch = f"CL-{310 + i}"
        total = int(qty) * int(rate)
        vendor = "orders@keyworks.example"
        send(
            0,
            8,
            "batch",
            vendor,
            f"{batch} / {kit}",
            f"Community order confirmed for Devon Lin. {qty} × {kit} at USD {rate} each. Club invoice total USD {total}.",
        )
        send(
            2,
            10,
            "batch",
            vendor,
            f"Paid invoice {batch}",
            f"Payment received for {kit}. Balance zero after the USD {total} club payment. A packing slip will travel with the cartons.",
        )
        send(
            3,
            15,
            "batch",
            vendor,
            f"{kit} dispatched",
            f"Parcel KW{4105 + i * 31} has left our warehouse. Order {batch} is addressed to Devon at the community desk.",
        )
        send(
            5,
            11,
            "batch",
            "desk@commons.example",
            f"Parcel shelf / {kit}",
            f"KW{4105 + i * 31} is on shelf {i % 6 + 1}. Bring your club card and the order number {batch} to collect it.",
        )
        if i in (1, 4, 8, 14, 18):
            send(
                7,
                16,
                "batch",
                "desk@commons.example",
                f"Collected / {batch}",
                f"Devon signed out parcel KW{4105 + i * 31} at the front desk. Contents listed on the slip: {kit}.",
            )
        room = ["West studio", "Window room", "Workshop B", "Annex"][i % 4]
        event = dt.date(y, m, days[11]).isoformat()
        send(
            0,
            13,
            "room",
            "rooms@commons.example",
            f"{event} / {clinic}",
            f"{room} reserved for the keyboard club, 18:00–20:00. Capacity {12 + 2 * (i % 4)}. Host contact is Niko. Collect key {room[0]}{i + 21} at reception.",
        )
        send(
            10,
            9,
            "room",
            "rooms@commons.example",
            f"Reminder for {event}",
            f"Your {clinic} session is in {room}. Please pack away tools and drop key {room[0]}{i + 21} in the slot by 20:15.",
        )
        send(
            12,
            8,
            "room",
            "rooms@commons.example",
            f"Key {room[0]}{i + 21} returned",
            f"Reservation closed for {event}, {room}. No cleaning charges for the keyboard club.",
        )
        library = "loans@toollibrary.example"
        code = f"TL-{741 + i * 7}"
        send(
            8,
            11,
            "loan",
            library,
            f"{tool.capitalize()} ready",
            f"{code} is waiting for you at the tool counter. Please check the accessory list before leaving.",
        )
        send(
            9,
            17,
            "loan",
            library,
            f"Loan {code}",
            f"Checked out to Devon Lin: {tool}. Return by {month}-{days[14 if i == 13 else 13]:02} before 17:00. Renew in person if there is a waitlist.",
        )
        send(
            14 if i == 13 else 13,
            13,
            "loan",
            library,
            f"Return receipt / {tool}",
            f"Thank you for returning {code}. The case and accessories passed inspection. No outstanding balance on this loan.",
        )
        lab = "prints@grain.example"
        size = ["5 × 7", "8 × 10", "4 × 6"][i % 3]
        proof, order, pickup = (9, 10, 13) if i == 13 else (2, 5, 8)
        send(
            proof,
            16,
            "prints",
            lab,
            f"Proofs / {photo}",
            f"Contact sheet {month} is ready in your gallery. Flag a frame for printing or collect your negatives at the lab.",
        )
        send(
            order,
            20,
            "prints",
            lab,
            "Re: Proofs / " + photo,
            f"Please print frame {4 + i % 13} from the {photo} roll on {size} matte stock. Leave a white border for the exchange.",
            True,
        )
        send(
            pickup,
            16,
            "prints",
            lab,
            f"Pickup for Devon / {photo}",
            f"Your {size} print and negatives are in envelope {month}-{4 + i % 13}. We are open until six today.",
        )
        note, answer = followups[i].split("|")
        send(
            11,
            21,
            "meet",
            "niko@mailbox.example",
            f"{clinic.capitalize()} attendance",
            f"I counted {7 + i % 6} people at the bench tonight. {note}",
            True,
        )
        send(
            -1,
            19,
            "meet",
            "niko@mailbox.example",
            "Re: " + clinic.capitalize() + " attendance",
            f"{answer} I logged {7 + i % 6} for {event}.",
        )
        pairs = [line.split("|") for line in rest[:-1]]
        assert len(pairs) == 4
        if i < len(EXTRAS):
            pairs.append(EXTRAS[i])
        for j, (who, text, answer) in enumerate(pairs):
            slot = [12, 13, 7, 14, -1][j]
            if i == 2 and who == "jun":
                slot = 9
            if i == 7 and who == "jun":
                slot = 8
            if i == 14 and who == "lena":
                slot = 13

            if count >= 17 and j == 0:
                slot = 15
            if count == 18 and j == 1:
                slot = 16
            if i == 13:
                slot = [0, 1, 15, 16][j]
            minute = rng.randrange(32)
            for k, line in enumerate([text, answer]):
                at = when(
                    slot, [16, 18, 19, 17, 20][j], minute + k * rng.randint(2, 22)
                )
                peer = "person-" + who
                chat.append(
                    dict(
                        **record("messages", f"msg-{month}-{who}-{j}-{k}", at),
                        conversation_id="conv-" + who,
                        author_person_id=peer if not k else "person-devon",
                        text=line,
                        sent_at=at,
                        received_at=at,
                        read_by=["person-devon", peer],
                        retracted=False,
                        attachments=[],
                        edits=[],
                    )
                )
        docs.append(
            (
                "log-" + month,
                title + ".txt",
                when(-1, 21),
                title + "\n" + rest[-1] + "\n",
            )
        )
        for period, name, body in EXTRA_FILES:
            if month == period:
                docs.append(
                    (
                        "memo-" + month,
                        name + ".txt",
                        when(-1, 22),
                        name + "\n" + body + "\n",
                    )
                )
    # Receipts forwarded or filed on a specific day of the move.
    for i, line in enumerate(
        Path(__file__).with_name("correspondence.txt").read_text().splitlines()
    ):
        raw, recipient, direction, title, body = line.split("|")
        y, m, day = map(int, raw.split("-"))
        at = dt.datetime(y, m, day, 21, (i * 7 + 3) % 60, tzinfo=ZONE).isoformat()
        msg = email(
            f"{recipient}-{raw}-{title.lower().replace(' ', '-')}-{direction}",
            recipient + "@mailbox.example",
            title,
            body,
            at,
            direction == "out",
        )
        msg["thread_id"] = (
            "thread-handoff"
            if title == "Buyer handoff"
            else "thread-" + recipient + "-" + title.lower().replace(" ", "-")
        )
        mail.append(msg)
    return mail, chat, docs
