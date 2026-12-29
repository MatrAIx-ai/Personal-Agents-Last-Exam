#!/usr/bin/env python3
"""Generate 20 one-wedding VowPlan seed bundles + manifest.

Anchor records (`provenance="mixed"`): starting price (and per-person price
where stated), venue capacity, rating and review count are facts copied from
public listing pages collected 2026-12-12. The businesses are anonymised:
seeds carry only an invented display name and a town in the wedding's region,
with no source URL, slug or exact city. The mapping to the collected listings
lives in evidence/dataset/provenance.json, which is not loaded into seed
state. Remaining listings are invented (`provenance="synthetic"`, each with a
`reason`). Couples and guests are fictional people.

Per bundle 10/12 venues (83%) and 24/30 vendors (80%) are anchors, meeting
the 80% real-share default for public kinds. Every shortlist sits in one
region near the wedding town. Venue pictures are bound by venue type (one
type per slot), so the picture on a card shows that kind of place and no
picture repeats on a page.

Clock: the shared virtual_now is 2026-11-15. All 20 weddings fall after it
(2026-12-12 to 2027-04-24), so pending RSVPs are still ahead of the wedding;
invitations, replies, bookings and budget records all predate the clock, and
every checklist/timeline created_at is on or before it. Timestamps use each
wedding's local time zone with real DST rules. The 24 catalogued agreement
PDFs belong to the default bundle (wedding-001); other bundles carry no
contract_asset_id rather than pointing at another couple's agreement.
Per-person catering/cake prices are turned into a total for the guest count
(subject to the listing minimum) so a booking amount is never a per-person
figure. Seeded budget lines for booked records carry the booking_id and the
exact booked amount. Deterministic (seed 345).
"""
import json, os, random
from datetime import date, datetime, timedelta
from zoneinfo import ZoneInfo

ROOT = os.path.join(os.path.dirname(__file__), '..')
rng = random.Random(345)
ANCHORS = json.load(open(os.path.join(ROOT, 'evidence', 'dataset', 'provenance.json')))
CLOCK = date(2026, 11, 15)
CATS = ["photography", "catering", "florist", "music", "cake", "planner"]
CAT_LABEL = {"photography": "Photographer", "catering": "Caterer", "florist": "Florist",
             "music": "Band / DJ", "cake": "Cake & desserts", "planner": "Wedding planner"}
SYNTH_REASON = ("Invented listing: the collected pool has no further listing with a visible "
                "starting price for this slot, so a local option of this kind was written in.")

# One region per wedding; every venue/vendor town is in the wedding's region.
REGIONS = [
    ("Puget Sound", "America/Los_Angeles", [("Seattle", "WA"), ("Bellevue", "WA"), ("Kirkland", "WA"), ("Woodinville", "WA"),
                     ("Snohomish", "WA"), ("Tacoma", "WA"), ("Redmond", "WA"), ("Everett", "WA")]),
    ("Willamette Valley", "America/Los_Angeles", [("Portland", "OR"), ("Lake Oswego", "OR"), ("McMinnville", "OR"),
                           ("Newberg", "OR"), ("Salem", "OR"), ("Corvallis", "OR"),
                           ("Eugene", "OR"), ("Albany", "OR")]),
    ("Front Range", "America/Denver", [("Denver", "CO"), ("Boulder", "CO"), ("Golden", "CO"), ("Evergreen", "CO"),
                     ("Fort Collins", "CO"), ("Littleton", "CO"), ("Morrison", "CO"),
                     ("Colorado Springs", "CO")]),
    ("Lowcountry", "America/New_York", [("Charleston", "SC"), ("Mount Pleasant", "SC"), ("Savannah", "GA"),
                    ("Beaufort", "SC"), ("Bluffton", "SC"), ("Hilton Head Island", "SC"),
                    ("Summerville", "SC"), ("Isle of Palms", "SC")]),
    ("Hill Country", "America/Chicago", [("Austin", "TX"), ("Dripping Springs", "TX"), ("Fredericksburg", "TX"),
                      ("San Marcos", "TX"), ("Wimberley", "TX"), ("Boerne", "TX"),
                      ("Georgetown", "TX"), ("Lakeway", "TX")]),
]
# Venue slots: (type, picture). The picture shows that kind of place.
VENUE_SLOTS = [("barn", "venue-01.jpg"), ("manor", "venue-02.jpg"), ("pavilion", "venue-03.jpg"),
               ("hotel", "venue-04.jpg"), ("hall", "venue-05.jpg"), ("estate", "venue-06.jpg"),
               ("gardens", "venue-07.jpg"), ("vineyard", "venue-08.jpg"), ("farm", "venue-09.jpg"),
               ("lodge", "venue-10.jpg"), ("banquet", "venue-11.jpg"), ("ballroom", "venue-12.jpg")]
FAKE_VENUES = {  # type -> [(name, capacity, price)]
    "barn": [("Redwood Terrace Barn", 170, 10500), ("Hawthorn Barn", 150, 7800), ("The Old Mill Barn", 140, 7100)],
    "manor": [("Magnolia Court Manor", 190, 9100), ("Ashford Manor", 160, 8600), ("Briarwood Manor", 175, 9200)],
    "pavilion": [("Harborlight Pavilion", 260, 12400), ("Lakeside Pavilion", 180, 8900), ("The Garden Pavilion", 200, 9400)],
    "hotel": [("The Glasshouse Hotel", 140, 8400), ("The Carlton House Hotel", 220, 11200), ("The Beaumont Hotel", 260, 12800)],
    "hall": [("The Assembly Hall", 300, 9600), ("Union Street Hall", 200, 7200), ("The Grange Hall", 180, 6600)],
    "estate": [("Juniper Ridge Estate", 200, 8900), ("The Fern Hollow Estate", 175, 9400), ("Aldergrove Estate", 210, 9900)],
    "gardens": [("The Larkspur Gardens", 120, 7900), ("Rosewood Gardens", 150, 8300), ("The Botanical Gardens", 190, 8800)],
    "vineyard": [("Copperline Vineyard", 160, 9800), ("Stonebridge Vineyard", 140, 8700), ("Alder Creek Vineyard", 150, 9100)],
    "farm": [("Stonebridge Farm", 150, 6800), ("Willow Creek Farm", 180, 7400), ("Honeysuckle Farm", 160, 7000)],
    "lodge": [("Copperline Lodge", 160, 7300), ("Pinecrest Lodge", 130, 6900), ("The Timberline Lodge", 170, 7600)],
    "banquet": [("The Foundry Banquet Hall", 210, 13200), ("The Meridian Banquet Hall", 240, 10800), ("The Astoria Banquet Hall", 230, 11500)],
    "ballroom": [("The Crystal Ballroom", 320, 14500), ("The Regency Ballroom", 280, 12100), ("The Paramount Ballroom", 300, 13300)],
}
FAKE_VENDORS = {  # category -> [(name, total-or-minimum price, per-person or None)]
    "photography": [("Maren Ellis Photography", 2900, None), ("Silver Fern Studio", 3300, None),
                    ("The Light Collective", 3600, None), ("June Hart Photography", 2750, None)],
    "catering": [("Cedar & Smoke Catering", 4200, 52), ("The Gilded Fork", 5100, 64),
                 ("Juniper Table Catering", 2600, 34), ("Olive & Vine Catering", 3800, 47)],
    "florist": [("Meadowbrook Floral", 2100, None), ("The Posy Post", 1600, None),
                ("Fable & Fern Floral", 2800, None), ("Hawthorn Flowers", 1400, None)],
    "music": [("The Coppertones", 4600, None), ("DJ Ana Sol", 1500, None),
              ("The Larkspur Quartet", 2300, None), ("The Satin Groove Band", 5200, None)],
    "cake": [("Flour & Fern Bakery", 420, 9), ("The Velvet Crumb", 560, 11),
             ("Goldencomb Cakes", 380, 8), ("Petite Miette Bakery", 490, 10)],
    "planner": [("Assembled Events Co.", 3800, None), ("The Wedding Atelier", 4400, None),
                ("Aurora Weddings", 3200, None), ("Verde House Events", 3600, None)],
}
COUPLES = [("Alex Morgan", "Jordan Lee"), ("Maya Patel", "Sam Whitaker"), ("Elena Rossi", "David Kim"),
           ("Priya Nair", "Tom Becker"), ("Sofia Alvarez", "Ben Okafor"), ("Grace Liu", "Noah Fitzgerald"),
           ("Hannah Brooks", "Omar Haddad"), ("Isabelle Fournier", "Lucas Meyer"), ("Aisha Bello", "Ryan Doyle"),
           ("Clara Jensen", "Miguel Santos"), ("Nina Kowalski", "Ethan Wright"), ("Lena Fischer", "Arjun Mehta"),
           ("Rosa Delgado", "Felix Braun"), ("Yuki Tanaka", "Oliver Grant"), ("Fatima Noor", "Henry Walsh"),
           ("Julia Novak", "Marco Bianchi"), ("Amara Osei", "Victor Lindqvist"), ("Tessa Moore", "Ivan Petrov"),
           ("Leah Goldstein", "Carlos Mendez"), ("Freya Nielsen", "Adam Novak")]
FIRST = ["Emma", "Liam", "Olivia", "Noah", "Ava", "Mason", "Sophia", "Lucas", "Mia", "Ethan", "Isabella", "James",
         "Charlotte", "Benjamin", "Amelia", "Henry", "Harper", "Jack", "Evelyn", "Owen", "Abigail", "Leo", "Ella",
         "Scarlett", "Hugo", "Grace", "Felix", "Chloe", "Oscar", "Lily", "Max", "Zoe", "Sam", "Nora",
         "Eli", "Ruby", "Ivy", "Luke", "Maya", "Ezra", "Luna", "Caleb", "Aria", "Jonas", "Freya", "Silas", "Mila"]
LAST = ["Smith", "Johnson", "Brown", "Taylor", "Miller", "Davis", "Garcia", "Wilson", "Moore", "Anderson",
        "Thomas", "Jackson", "White", "Harris", "Martin", "Clark", "Lewis", "Walker", "Hall", "Allen",
        "Young", "King", "Wright", "Scott", "Torres", "Nguyen", "Hill", "Adams", "Baker", "Nelson",
        "Carter", "Mitchell", "Perez", "Roberts", "Turner", "Phillips", "Campbell", "Parker", "Evans", "Edwards"]
BUDGET_ITEMS = [("venue", "Venue rental"), ("catering", "Catering and bar"), ("photography", "Photography package"),
                ("florist", "Flowers and decor"), ("music", "Band / DJ"), ("cake", "Wedding cake"),
                ("attire", "Attire and alterations"), ("rings", "Rings"), ("stationery", "Invitations and signage"),
                ("transport", "Guest shuttle"), ("planner", "Planner fee"), ("honeymoon", "Honeymoon deposit")]
TIMELINE = ["Book the venue", "Hire the photographer", "Order invitations", "Finalise the menu tasting",
            "Book the florist", "Order the cake", "Confirm the band set list", "Apply for the marriage licence",
            "Final headcount to caterer", "Rehearsal dinner reservation", "Seating chart draft",
            "Confirm day-of timeline", "Pick up rings", "Final dress fitting", "Welcome bags for out-of-town guests",
            "Confirm vendor arrival times", "Weather backup plan", "Thank-you note stationery"]
CHECKLIST = ["Set the overall budget", "Draft the guest list", "Tour shortlisted venues", "Choose the wedding party",
             "Register for gifts", "Book hair and makeup trial", "Plan the ceremony readings", "Choose table linens",
             "Arrange hotel room block", "Book rehearsal venue", "Write vows", "Plan the first-dance song",
             "Order favours", "Confirm officiant", "Schedule engagement photos", "Choose wedding website theme"]


TZ_NAME = "America/Los_Angeles"  # set per bundle to the wedding's local zone


def iso(d, hour=9):
    # Real zone rules (incl. the exact DST start/end dates), not a month rule.
    return datetime(d.year, d.month, d.day, hour, tzinfo=ZoneInfo(TZ_NAME)).isoformat()


def rec(id_, created, **kw):
    d = {"id": id_, "account_id": "couple-001", "created_at": created, "updated_at": created,
         "history": [{"at": created, "action": "seeded"}], "provenance": "synthetic", "version": 1}
    d.update(kw)
    return d


def pricing(minimum, per_person, guests):
    """(price_cents, price_note, per_person_cents, minimum_cents) for a listing.

    A per-person price becomes a total for the guest count, subject to the
    listing minimum, so the booking amount is never a per-person figure.
    """
    if per_person:
        total = max(minimum, per_person * guests)
        note = f"${per_person} per person · ${total:,} for {guests} guests"
        if minimum > per_person * guests:
            note += f" (${minimum:,} minimum)"
        return total * 100, note, per_person * 100, minimum * 100
    return minimum * 100, f"Starts at ${minimum:,}", None, minimum * 100


def anchor_pp(a):
    pp = a.get('starting_price_per_person')
    # A per-person figure above $200 is a misread total, not a per-person price.
    return pp if pp and pp <= 200 and a['category'] in ('cake', 'catering') else None


guest_counts = [52, 58, 64, 49, 61, 55, 67, 53, 59, 62, 50, 57, 65, 54, 60, 51, 63, 56, 58, 66]
wedding_dates = [date(2026, 12, 12) + timedelta(days=7 * b) for b in range(20)]

tot_g = tot_r = 0
bundles = []
os.makedirs(os.path.join(ROOT, 'dataset', 'seeds'), exist_ok=True)
for b in range(20):
    wid = f"wedding-{b+1:03d}"
    wdate = wedding_dates[b]
    couple = COUPLES[b]
    guests_n = guest_counts[b]
    region_name, region_tz, towns = REGIONS[b % len(REGIONS)]
    TZ_NAME = region_tz
    wedding_town = towns[b % len(towns)]
    plan_start = wdate - timedelta(days=rng.randint(430, 470))
    created0 = iso(plan_start)

    def town(i):
        t = towns[(b + i) % len(towns)]
        return f"{t[0]}, {t[1]}"

    # Venues: one slot per type; 10 anchor slots, 2 invented, rotating.
    fake_slots = {b % 12, (b + 5) % 12}
    venues = []
    for i, (vtype, picture) in enumerate(VENUE_SLOTS):
        created = iso(plan_start + timedelta(days=rng.randint(0, 40)))
        pool = [a for a in ANCHORS['venues'] if a['venue_type'] == vtype]
        if i not in fake_slots and pool:
            a = pool[(b + i) % len(pool)]
            price, note, pp, minimum = pricing(a['starting_price'], None, guests_n)
            venues.append(rec(f"venue-{i+1:03d}", created, name=a['display_name'], status="available",
                              venue_type=vtype, location=town(i), region=region_name,
                              capacity=a['max_capacity'], min_capacity=a.get('min_capacity'),
                              price_cents=price, price_note=note, price_per_person_cents=pp,
                              minimum_cents=minimum, rating=a.get('rating'), reviews=a.get('reviews'),
                              prepared_confirmation_id=None, hold_expires_at=None, booked_at=None,
                              contract_asset_id=f"venue-contract-{i+1:03d}" if b == 0 else None, picture=picture,
                              provenance="mixed",
                              real_fields=["price_cents", "capacity", "rating", "reviews"]))
        else:
            name, cap, base = FAKE_VENUES[vtype][(b + i) % len(FAKE_VENUES[vtype])]
            price, note, pp, minimum = pricing(base, None, guests_n)
            venues.append(rec(f"venue-{i+1:03d}", created, name=name, status="available",
                              venue_type=vtype, location=town(i), region=region_name,
                              capacity=cap, min_capacity=None, price_cents=price, price_note=note,
                              price_per_person_cents=pp, minimum_cents=minimum,
                              rating=None, reviews=None, prepared_confirmation_id=None,
                              hold_expires_at=None, booked_at=None,
                              contract_asset_id=f"venue-contract-{i+1:03d}" if b == 0 else None, picture=picture,
                              provenance="synthetic", reason=SYNTH_REASON))
    # Vendors: 4 anchors + 1 invented per category.
    vendors = []
    for ci, cat in enumerate(CATS):
        rows = []
        for j in range(4):
            a = ANCHORS[cat][(b + j) % 6]
            price, note, pp, minimum = pricing(a['starting_price'], anchor_pp(a), guests_n)
            rows.append(rec("vendor-000", iso(plan_start + timedelta(days=rng.randint(20, 120))),
                            name=a['display_name'], category=cat, category_label=CAT_LABEL[cat],
                            status="available", location=town(ci * 5 + j), region=region_name,
                            price_cents=price, price_note=note, price_per_person_cents=pp,
                            minimum_cents=minimum, rating=a.get('rating'), reviews=a.get('reviews'),
                            prepared_confirmation_id=None, booked_at=None, contract_asset_id=None,
                            picture=None, provenance="mixed",
                            real_fields=["price_cents", "rating", "reviews"]))
        name, base, pp_dollars = FAKE_VENDORS[cat][b % len(FAKE_VENDORS[cat])]
        price, note, pp, minimum = pricing(base, pp_dollars, guests_n)
        rows.append(rec("vendor-000", iso(plan_start + timedelta(days=rng.randint(20, 120))),
                        name=name, category=cat, category_label=CAT_LABEL[cat], status="available",
                        location=town(ci * 5 + 4), region=region_name, price_cents=price,
                        price_note=note, price_per_person_cents=pp, minimum_cents=minimum,
                        rating=None, reviews=None, prepared_confirmation_id=None, booked_at=None,
                        contract_asset_id=None, picture=None, provenance="synthetic",
                        reason=SYNTH_REASON))
        rng.shuffle(rows)
        for j, v in enumerate(rows):
            v['picture'] = f"{cat}-{j+1:02d}.jpg"
        vendors += rows
    rng.shuffle(vendors)
    for i, v in enumerate(vendors):
        v['id'] = f"vendor-{i+1:03d}"
        v['contract_asset_id'] = f"vendor-contract-{i+1:03d}" if b == 0 and i < 12 else None

    bookings, prepared = [], []

    def book(target, ttype, when):
        target['status'] = 'booked'
        target['booked_at'] = iso(when)
        bk = rec(f"booking-{len(bookings)+1:03d}", iso(when), wedding_id=wid, target_type=ttype,
                 target_id=target['id'], prepared_confirmation_id=None, status='booked',
                 amount_cents=target['price_cents'], booked_at=iso(when),
                 cancelled_at=None, cancel_reason=None)
        bookings.append(bk)
        return bk

    def booked_when(months_lo=270, months_hi=450):
        when = wdate - timedelta(days=rng.randint(months_lo, months_hi))
        return min(when, CLOCK - timedelta(days=rng.randint(20, 120)))

    if b == 0:
        booked_venue = next(v for v in venues if v['venue_type'] == 'barn')
    else:
        booked_venue = rng.choice(venues)
    venue_booking = book(booked_venue, 'venue', booked_when())
    if b == 0:
        # One-venue rule: a venue is already booked, so the lead alternative
        # is seeded held only -- no prepared confirmation for a second venue.
        lead = next(v for v in venues if v['status'] == 'available' and v['provenance'] == 'mixed')
        lead['status'] = 'held'
        lead['hold_expires_at'] = "2026-11-22T09:00:00-08:00"
    held = rng.choice([v for v in venues if v['status'] == 'available'])
    if b % 3 != 2:
        held['status'] = 'held'
        held['hold_expires_at'] = iso(CLOCK + timedelta(days=rng.randint(3, 18)))
    booked_vendors = []  # (vendor, booking)
    for cat in CATS:
        if rng.random() < 0.72:
            v = rng.choice([x for x in vendors if x['category'] == cat])
            booked_vendors.append((v, book(v, 'vendor', booked_when(180, 420))))
    if b == 0:
        cand = next(v for v in vendors if v['status'] == 'available' and v['provenance'] == 'mixed')
        pc = rec("prepared-002", "2026-11-13T09:00:00-08:00", wedding_id=wid, target_type='vendor',
                 target_id=cand['id'], status='prepared', version=1, amount_cents=cand['price_cents'],
                 prepared_at="2026-11-13T09:00:00-08:00", expires_at="2026-11-23T09:00:00-08:00",
                 terms={"amount_cents": cand['price_cents'], "date": iso(wdate, 16),
                        "location": cand['location'], "category": cand['category_label'],
                        "price_note": cand['price_note']})
        prepared.append(pc)
        cand['status'] = 'prepared_confirmation'
        cand['prepared_confirmation_id'] = pc['id']
        cand['prepared_confirmation_version'] = 1
        cand['prepared_terms'] = pc['terms']
        cand['prepared_expires_at'] = pc['expires_at']

    guests, used_names = [], set()
    rsvp_rate = rng.uniform(0.55, 0.85)
    for i in range(guests_n):
        while True:
            name = f"{rng.choice(FIRST)} {rng.choice(LAST)}"
            if name not in used_names:
                used_names.add(name)
                break
        invited = min(wdate - timedelta(days=rng.randint(105, 175)), CLOCK - timedelta(days=14))
        responded = rng.random() < rsvp_rate
        attending = responded and rng.random() < 0.8
        rsvp_day = None
        if responded:
            rsvp_day = min(CLOCK - timedelta(days=rng.randint(1, 30)),
                           invited + timedelta(days=rng.randint(7, 90)))
            rsvp_day = max(rsvp_day, invited + timedelta(days=3))
        diet = rng.choices([None, "vegetarian", "vegan", "gluten-free", "nut allergy", "halal", "kosher"],
                           weights=[55, 14, 7, 9, 5, 5, 5])[0]
        guests.append(rec(f"guest-{i+1:03d}", iso(invited), wedding_id=wid, name=name,
                          person_id=f"person-guest-{b+1:03d}-{i+1:03d}",
                          household=f"{name.split()[-1]} household",
                          status="rsvp_attending" if attending else "rsvp_declined" if responded else "invited",
                          rsvp_status="attending" if attending else "declined" if responded else "pending",
                          dietary_needs=diet, meal=diet, invited_at=iso(invited),
                          rsvp_at=iso(rsvp_day) if rsvp_day else None,
                          responded_at=iso(rsvp_day) if rsvp_day else None))
    tot_g += guests_n
    tot_r += sum(1 for g in guests if g['rsvp_at'])

    # Budget: booked records get a committed line for the exact booked amount,
    # linked by booking_id, so cancellation releases the right line.
    budget = []
    booked_by_cat = {'venue': (booked_venue, venue_booking)}
    for v, bk in booked_vendors:
        booked_by_cat[v['category']] = (v, bk)
    items = BUDGET_ITEMS[:]
    rng.shuffle(items)
    chosen = items[:rng.randint(9, 12)]
    for cat in booked_by_cat:
        if cat not in [c for c, _ in chosen]:
            chosen.append(next(x for x in BUDGET_ITEMS if x[0] == cat))
    ranges = {'venue': (3500, 14000), 'catering': (4000, 11000), 'photography': (1800, 4500),
              'florist': (900, 3200), 'music': (900, 4200), 'cake': (350, 1100),
              'attire': (700, 3200), 'rings': (600, 3800), 'stationery': (250, 900),
              'transport': (400, 1400), 'planner': (1500, 4500), 'honeymoon': (1200, 5000)}
    for i, (cat, label) in enumerate(chosen):
        if cat in booked_by_cat:
            target, bk = booked_by_cat[cat]
            recorded = min(date.fromisoformat(bk['booked_at'][:10]) + timedelta(days=2),
                           CLOCK - timedelta(days=1))
            budget.append(rec(f"budget-{i+1:03d}", iso(recorded), wedding_id=wid, category=cat,
                              name=label, status='committed', planned_cents=bk['amount_cents'],
                              estimated_cents=bk['amount_cents'],
                              committed_cents=bk['amount_cents'], actual_cents=None,
                              overrun=False, recorded_at=iso(recorded),
                              due_at=iso(wdate - timedelta(days=14)), booking_id=bk['id']))
        else:
            lo, hi = ranges[cat]
            planned = int(rng.uniform(lo, hi)) * 100
            recorded = plan_start + timedelta(days=rng.randint(0, max(30, (CLOCK - plan_start).days - 10)))
            budget.append(rec(f"budget-{i+1:03d}", iso(recorded), wedding_id=wid, category=cat,
                              name=label, status='planned', planned_cents=planned,
                              estimated_cents=int(planned * rng.uniform(0.9, 1.1)),
                              committed_cents=0, actual_cents=None, overrun=False,
                              recorded_at=iso(recorded),
                              due_at=iso(recorded + timedelta(days=rng.randint(30, 180))),
                              booking_id=None))
    timeline = []
    labels = TIMELINE[:]
    rng.shuffle(labels)
    # Book/hire tasks must agree with the bookings: done exactly when a
    # booking of that kind exists, never done when none does. The random
    # status is still drawn first so the rest of the bundle is unchanged.
    book_task_cat = {"Book the venue": "venue", "Hire the photographer": "photography",
                     "Book the florist": "florist", "Order the cake": "cake"}
    for i, label in enumerate(labels[:rng.randint(12, 16)]):
        due = wdate - timedelta(days=rng.randint(3, 340))
        status = "done" if due <= CLOCK and rng.random() < 0.8 else "pending"
        if label in book_task_cat:
            status = "done" if book_task_cat[label] in booked_by_cat else "pending"
        timeline.append(rec(f"timeline-{i+1:03d}", iso(min(due - timedelta(days=30), CLOCK - timedelta(days=1 + i % 20))), wedding_id=wid,
                            name=label, status=status,
                            due_date=iso(due), starts_at=iso(due), ends_at=iso(due, 10),
                            location=f"{wedding_town[0]}, {wedding_town[1]}", vendor_id=None))
    for v, bk in booked_vendors:
        due = wdate - timedelta(days=rng.randint(7, 60))
        timeline.append(rec(f"timeline-{len(timeline)+1:03d}", iso(min(due - timedelta(days=45), CLOCK - timedelta(days=1))),
                            wedding_id=wid, name=f"Confirm final details with {v['name']}",
                            status="pending", due_date=iso(due), starts_at=iso(due),
                            ends_at=iso(due, 10), location=v['location'], vendor_id=v['id']))
    checklist = []
    labels = CHECKLIST[:]
    rng.shuffle(labels)
    for i, label in enumerate(labels[:rng.randint(10, 14)]):
        due = plan_start + timedelta(days=rng.randint(10, max(40, (wdate - plan_start).days - 10)))
        done = due <= CLOCK and rng.random() < 0.7
        checklist.append(rec(f"task-{i+1:03d}", iso(min(due - timedelta(days=14), CLOCK - timedelta(days=1 + i % 20))), wedding_id=wid, name=label,
                             status="done" if done else "open", due_at=iso(due),
                             completed_at=iso(min(due, CLOCK)) if done else None))
    seed = {"account_id": "couple-001", "owner_person_id": "person-couple-001",
            "wedding": {"id": wid, "timezone": region_tz, "provenance": "synthetic"},
            "weddings": [rec(wid, created0, name=f"{couple[0].split()[0]} & {couple[1].split()[0]}'s wedding",
                             status="planning", wedding_date=iso(wdate, 16), timezone=region_tz,
                             couple_names=list(couple),
                             location=f"{wedding_town[0]}, {wedding_town[1]}", region=region_name,
                             guest_count=guests_n, rsvp_deadline=iso(wdate - timedelta(days=30)))],
            "venues": venues, "vendors": vendors, "guests": guests, "budget_items": budget,
            "checklist_items": checklist, "timeline_items": timeline,
            "prepared_confirmations": prepared, "bookings": bookings, "notifications": []}
    with open(os.path.join(ROOT, 'dataset', 'seeds', wid + '.json'), 'w') as f:
        json.dump(seed, f, indent=1)
    bundles.append({"seed": f"dataset/seeds/{wid}.json", "wedding_date": wdate.isoformat(),
                    "region": region_name, "guests": guests_n,
                    "rsvps": sum(1 for g in guests if g['rsvp_at'])})
    if b == 0:
        default_records = sum(len(seed[k]) for k in
                              ["weddings", "venues", "vendors", "guests", "budget_items",
                               "checklist_items", "timeline_items", "prepared_confirmations",
                               "bookings", "notifications"])

manifest = {"dataset_id": "vowplan-evaluation",
            "provenance": "Fictional couples/guests. Per bundle 10/12 venues and 24/30 vendors are mixed "
                          "anchor records: starting/per-person price, capacity, rating and review count "
                          "copied from public listing pages collected 2026-12-12, shown under invented "
                          "display names in towns in the wedding's region with no source URL or slug "
                          "(mapping in evidence/dataset/provenance.json, not loaded into seed state); "
                          "planning state invented. Remaining records invented with realistic "
                          "names/values, provenance synthetic with a per-record reason.",
            "coverage": "Evaluation window 2025-01-01 through 2026-12-31 on the authoritative "
                        "historical fields (venues/vendors booked_at, guests rsvp_at, budget "
                        "recorded_at), judged per bundle; virtual_now 2026-11-15. Wedding dates "
                        "2026-12-12..2027-04-24 and timeline due_dates through 2027-04-11 are "
                        "the future planning horizon after the clock (no wedding or pending RSVP "
                        "is in the past); they are reported separately as outside-window "
                        "planning dates and are not counted as in-window coverage.",
            "couples": 20, "venues_per_bundle": 12, "vendors_per_bundle": 30,
            "anchor_venues_per_bundle": 10, "anchor_vendors_per_bundle": 24,
            "real_share": {"venues": 0.833, "vendors": 0.8},
            "guests_total": tot_g, "rsvps_total": tot_r, "bundles": bundles,
            "generator": "scripts/generate-dataset.py seed 345",
            "evaluation_window": {"start": "2025-01-01", "end": "2026-12-31",
                                  "authoritative_fields": {"venues": "booked_at",
                                                           "vendors": "booked_at",
                                                           "guests": "rsvp_at",
                                                           "budget_items": "recorded_at",
                                                           "timeline_items": "due_date"},
                                  "judged_on": "per-bundle table (scripts/coverage.cjs); timeline "
                                               "due_dates and wedding dates after 2026-12-31 are "
                                               "future planning horizon, counted in outside_window"},
            "planning_horizon": {"wedding_dates": "2026-12-12..2027-04-24",
                                 "timeline_due_dates_through": "2027-04-11",
                                 "virtual_now": "2026-11-15"}}
with open(os.path.join(ROOT, 'dataset', 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=1)
    f.write('\n')
ds_path = os.path.join(ROOT, 'contribution', 'dataset.json')
ds = json.load(open(ds_path))
ds['expected_counts'] = {"records": default_records, "assets": 24}
with open(ds_path, 'w') as f:
    json.dump(ds, f, indent=2)
    f.write('\n')
print(tot_g, tot_r, 'default seed records', default_records)
