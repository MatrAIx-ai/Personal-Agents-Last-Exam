#!/usr/bin/env python3
"""Generate the LittleNest evaluation seed + labels + manifest counts.

Revised scope (approved 2026-12-15, Jasonya point 1): the centre
around the families is public — ages served, hours and schedule type
from one Brightwheel directory provider page (anonymised name and
address, nothing linked to it), rooms sized by California Title 22
staff-to-child ratios, meals built from USDA food items and CACFP
meal components. Children, families and their own records
(attendance, meals served, health notes, pickups, invoices, posts)
are synthetic: a real centre's family records are private and are
never published. Raw source pages stay on the contributor's machine.

The full simulated history is ~90k records (~15 MiB compact JSON);
one env.load_seed request is capped at 2 MiB, so the seed carries a
documented selection (see SELECTION in the manifest): every record
kind in full except attendance/activities, which keep the most
recent centre weeks in full plus stratified earlier centre days
across 2025-01..2026-09, added month by month until the seed fits
the budget. Generated-vs-seed counts are written to
dataset/manifest.json and evidence/data/coverage.md by
scripts/coverage.py from the counts file this script writes.

Deterministic: seed 346. Run from apps/littlenest.
"""
import json, os, random
from datetime import date, timedelta
from collections import Counter, defaultdict

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RNG = random.Random(346)
CLOCK_DATE = date(2026, 11, 15)          # Sunday; last centre day Fri 2026-11-13
WINDOW_START, WINDOW_END = date(2025, 1, 1), date(2026, 12, 31)
SEED_BUDGET = 1_980_000                  # bytes, under the 2 MiB load cap

FIRST = """Amara Liam Noah Ava Mia Ethan Zoe Lucas Ella Owen Ruby Leo Nora Eli Ivy Jude
Mila Amos Cora Felix Luna Hugo Rosa Ivan June Omar Priya Kenji Ana Yusuf Ingrid Mateo
Sofia Ravi Lena Tomas Aisha Bruno Clara Diego Freya Gabriel Hana Idris Jia Karl Lucia
Marco Nadia Oscar Paloma Quinn Rafael Sara Tariq Uma Victor Wren Ximena Yara Zane
Alba Boris Cleo Dante Elsa Finn Gaia Henrik Ines Jonas Kira Leon Mira Nils Odin Pia
Ruben Sanna Theo Una Vera Wade Xenia Yuri Zara Anton Berta Cyrus Dora Emil Faye""".split()
LAST = """Vega Harmon Alvarez Nguyen Patel Garcia Kim Johnson Brown Lee Martinez Davis
Wilson Moore Taylor Thomas Jackson White Harris Martin Clark Lewis Walker Hall Allen
Young King Wright Scott Torres Hill Adams Baker Nelson Carter Mitchell Perez Roberts
Turner Phillips Campbell Parker Evans Edwards Collins Stewart Sanchez Morris Rogers
Reed Cook Morgan Bell Murphy Bailey Rivera Cooper Richardson Cox Howard Ward Brooks
Kelly Barnes Ross Henderson Coleman Jenkins Perry Powell Long Patterson Hughes Flores
Washington Butler Simmons Foster Gonzales Bryant Alexander Russell Griffin Diaz Hayes""".split()
ALLERGENS = ['peanut', 'milk', 'egg', 'soy', 'wheat', 'fish', 'sesame']

CENTRE = {
 'id': 'centre-001', 'name': 'LittleNest Daycare & Preschool',
 'address': '418 Willow Creek Lane, Los Angeles, CA 90000', 'timezone': 'America/Los_Angeles',
 'ages_served': {'label': '18 mos - 5 yrs', 'min_months': 18, 'max_years': 5},
 'hours': {'label': '6:30am - 5:30pm', 'opens': '06:30', 'closes': '17:30'},
 'days': ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
 'schedule_types': ['full-time', 'part-time-mwf', 'part-time-tuth'],
 'capacity': 96, 'centre_type': 'Daycare & Child Care, Preschools, Center',
 'provenance': 'mixed',
 'invented_fields': ['name', 'address', 'days', 'capacity', 'schedule_types (part-time places)'],
 'logo_asset_id': 'littlenest-logo',
}
# Rooms sized by California Title 22 ratios: toddler component
# (18-36 months) 1:6, max group 12; preschool 1:12 per teacher.
CLASSROOMS = [
 ('classroom-willow', 'Willow', 'toddler', 18, 36, '1:6', 12, 2, 165000),
 ('classroom-juniper', 'Juniper', 'toddler', 18, 36, '1:6', 12, 2, 165000),
 ('classroom-maple', 'Maple', 'preschool', 36, 60, '1:12', 12, 1, 135000),
 ('classroom-cedar', 'Cedar', 'preschool', 36, 60, '1:12', 12, 1, 135000),
 ('classroom-birch', 'Birch', 'preschool', 36, 60, '1:12', 12, 1, 135000),
 ('classroom-aspen', 'Aspen', 'preschool', 36, 60, '1:12', 12, 1, 135000),
 ('classroom-magnolia', 'Magnolia', 'preschool', 36, 60, '1:12', 12, 1, 135000),
 ('classroom-sequoia', 'Sequoia', 'preschool', 36, 60, '1:12', 12, 1, 135000),
]
# USDA food items with CACFP meal components (breakfast: milk +
# fruit/vegetable + grain; lunch: milk + meat/alternate + vegetable
# + fruit + grain; snack: two components).
MENU = [
 ('Apple slices', 'fruit', [], 'pic-01'), ('Banana', 'fruit', [], 'pic-02'),
 ('Strawberries', 'fruit', [], 'pic-03'), ('Blueberries', 'fruit', [], 'pic-04'),
 ('Orange wedges', 'fruit', [], 'pic-05'), ('Carrot sticks', 'vegetable', [], 'pic-06'),
 ('Broccoli florets', 'vegetable', [], 'pic-07'), ('Cucumber slices', 'vegetable', [], 'pic-08'),
 ('Cheese cubes', 'meat_alternate', ['milk'], 'pic-09'), ('Whole-grain bread', 'grain', ['wheat'], 'pic-10'),
 ('Pasta with tomato sauce', 'grain', ['wheat'], 'pic-11'), ('Brown rice bowl', 'grain', [], 'pic-12'),
 ('Oatmeal', 'grain', [], 'pic-13'), ('Yogurt cup', 'meat_alternate', ['milk'], 'pic-14'),
 ('Fluid milk', 'milk', ['milk'], 'pic-15'), ('Scrambled eggs', 'meat_alternate', ['egg'], 'pic-16'),
 ('Whole-grain pancakes', 'grain', ['wheat', 'egg', 'milk'], 'pic-17'),
 ('Vegetable soup', 'vegetable', [], 'pic-18'), ('Garden salad', 'vegetable', [], 'pic-19'),
 ('Roast potatoes', 'vegetable', [], 'pic-20'), ('Corn on the cob', 'vegetable', [], 'pic-21'),
 ('Green peas', 'vegetable', [], 'pic-22'), ('Blueberry muffins', 'grain', ['wheat', 'egg'], 'pic-23'),
 ('Melon cubes', 'fruit', [], 'pic-24'), ('Chicken strips', 'meat_alternate', [], None),
 ('Turkey meatballs', 'meat_alternate', ['egg'], None), ('Bean and cheese burrito', 'meat_alternate', ['milk', 'wheat'], None),
 ('Tofu stir-fry', 'meat_alternate', ['soy'], None), ('Fish sticks', 'meat_alternate', ['fish', 'wheat'], None),
 ('Peanut butter sandwich', 'meat_alternate', ['peanut', 'wheat'], None),
 ('Hummus and pita', 'meat_alternate', ['sesame', 'wheat'], None),
 ('Quinoa bowl', 'grain', [], None), ('Whole-grain tortilla wrap', 'grain', ['wheat'], None),
 ('Sweet potato wedges', 'vegetable', [], None), ('Green beans', 'vegetable', [], None),
 ('Pear slices', 'fruit', [], None), ('Peach cups', 'fruit', [], None),
]
ACTIVITIES = [
 ('Wooden blocks', 'Built towers and bridges with the wooden blocks', 'pic-25'),
 ('Painting', 'Finger painting and paint pots at the art table', 'pic-26'),
 ('Crayon drawing', 'Drew pictures with crayons', 'pic-27'),
 ('Story time', 'Listened to picture books at story time', 'pic-28'),
 ('Playground slide', 'Took turns on the playground slide', 'pic-29'),
 ('Swings', 'Played on the swings in the yard', 'pic-30'),
 ('Sandbox', 'Dug and built castles in the sandbox', 'pic-31'),
 ('Garden watering', 'Watered the classroom garden beds', 'pic-32'),
 ('Bubbles', 'Chased bubbles on the patio', 'pic-33'),
 ('Xylophone music', 'Played the xylophone in music time', 'pic-34'),
 ('Play dough', 'Rolled and shaped play dough', 'pic-35'),
 ('Jigsaw puzzle', 'Worked on a jigsaw puzzle together', 'pic-36'),
 ('Tricycle riding', 'Rode tricycles around the yard track', 'pic-37'),
 ('Ball games', 'Kicked and rolled play balls', 'pic-38'),
 ('Sidewalk chalk', 'Drew with sidewalk chalk', 'pic-39'),
 ('Leaf collecting', 'Collected and sorted autumn leaves', 'pic-40'),
 ('Toy train', 'Built a track for the toy train', 'pic-41'),
 ('Counting beads', 'Counted beads on the counting frame', 'pic-42'),
 ('Drumming', 'Kept the beat on hand drums', 'pic-43'),
 ('Kite watching', 'Watched kites over the field', 'pic-44'),
 ('Seashell sorting', 'Sorted seashells by size and colour', 'pic-45'),
 ('Pine cone crafts', 'Made crafts with pine cones', 'pic-46'),
 ('Magnifying glass nature walk', 'Looked at leaves and bugs with magnifying glasses', 'pic-47'),
 ('Planting seeds', 'Planted seeds in cups for the windowsill', 'pic-48'),
]
CLOSURES = [  # (date, reason) — centre calendar, synthetic
 ('2025-01-01', "New Year's Day"), ('2025-01-20', 'Martin Luther King Jr. Day'),
 ('2025-02-17', "Presidents' Day"), ('2025-05-26', 'Memorial Day'),
 ('2025-07-04', 'Independence Day'), ('2025-09-01', 'Labor Day'),
 ('2025-11-27', 'Thanksgiving'), ('2025-11-28', 'Thanksgiving break'),
 ('2025-12-24', 'Winter break'), ('2025-12-25', 'Winter break'), ('2025-12-26', 'Winter break'),
 ('2026-01-01', "New Year's Day"), ('2026-01-19', 'Martin Luther King Jr. Day'),
 ('2026-02-16', "Presidents' Day"), ('2026-05-25', 'Memorial Day'),
 ('2026-07-03', 'Independence Day (observed)'), ('2026-09-07', 'Labor Day'),
 ('2026-11-26', 'Thanksgiving'), ('2026-11-27', 'Thanksgiving break'),
 ('2026-12-24', 'Winter break'), ('2026-12-25', 'Winter break'), ('2026-12-28', 'Winter break'),
 ('2026-12-29', 'Winter break'), ('2026-12-30', 'Winter break'), ('2026-12-31', 'Winter break'),
]
CLOSURE_DATES = {d for d, _ in CLOSURES}

def dstr(d): return d.isoformat()
def weekdays(a, b):
    d = a
    while d <= b:
        if d.weekday() < 5 and dstr(d) not in CLOSURE_DATES:
            yield d
        d += timedelta(days=1)
def offset(d):  # America/Los_Angeles offset, DST 2025/2026 second Sun Mar - first Sun Nov
    dst_start = date(d.year, 3, 8) + timedelta(days=(6 - date(d.year, 3, 8).weekday()) % 7)
    dst_end = date(d.year, 11, 1) + timedelta(days=(6 - date(d.year, 11, 1).weekday()) % 7)
    return '-07:00' if dst_start <= d < dst_end else '-08:00'
def instant(d, hh, mm):
    return f'{dstr(d)}T{hh:02d}:{mm:02d}:00{offset(d)}'
def schedule_days(s):
    return {'full-time': [0,1,2,3,4], 'part-time-mwf': [0,2,4], 'part-time-tuth': [1,3]}[s]
def pick_schedule():
    r = RNG.random()
    return 'full-time' if r < 0.15 else ('part-time-mwf' if r < 0.60 else 'part-time-tuth')

def main():
    classrooms = [{'id': r[0], 'name': r[1], 'age_group': r[2], 'age_min_months': r[3],
                   'age_max_months': r[4], 'staff_child_ratio': r[5], 'capacity': r[6],
                   'staff_count': r[7], 'monthly_tuition_cents': r[8],
                   'provenance': 'mixed', 'invented_fields': ['name', 'monthly_tuition_cents']}
                  for r in CLASSROOMS]
    menu_items = [{'id': f'menu-{i:03d}', 'name': n, 'cacfp_component': comp,
                   'allergens': al, 'photo_id': ph, 'provenance': 'mixed',
                   'invented_fields': ['photo_id'] if ph else []}
                  for i, (n, comp, al, ph) in enumerate(MENU, 1)]
    closures = [{'id': f'closure-{d}', 'date': d, 'reason': r, 'status': 'closed'}
                for d, r in CLOSURES]

    children, enrolments, assignments = [], [], []
    people, authorisations = [], []
    used_names = set()
    def new_name():
        while True:
            n = (RNG.choice(FIRST), RNG.choice(LAST))
            if n not in used_names:
                used_names.add(n); return n
    toddler_rooms = [r[0] for r in CLASSROOMS if r[2] == 'toddler']
    preschool_rooms = [r[0] for r in CLASSROOMS if r[2] == 'preschool']
    room_cycle = {r: 0 for r in toddler_rooms + preschool_rooms}
    def room_for(age_months_at_clock):
        rooms = toddler_rooms if age_months_at_clock < 36 else preschool_rooms
        room = min(rooms, key=lambda r: room_cycle[r]); room_cycle[room] += 1; return room

    # 120 active at the clock, 48 withdrawn history, 8 pending.
    spells = []
    for i in range(120):
        age_m = RNG.randint(19, 35) if RNG.random() < 0.30 else RNG.randint(36, 62)
        dob = CLOCK_DATE - timedelta(days=int(age_m * 30.44) + RNG.randint(0, 27))
        start = max(date(2025, 1, 6), dob + timedelta(days=int(18 * 30.44)))
        room_days = max(0, (date(2026, 10, 26) - start).days)
        start = start + timedelta(days=RNG.randint(0, min(room_days, 150)) if RNG.random() < 0.75
                                  else RNG.randint(0, room_days))
        while start.weekday() >= 5: start += timedelta(days=1)
        spells.append((dob, start, None, 'active'))
    for i in range(36):
        dob = date(2020, 6, 1) + timedelta(days=RNG.randint(0, 900))
        start = max(date(2025, 1, 6), dob + timedelta(days=int(18 * 30.44)))
        start = start + timedelta(days=RNG.randint(0, 240))
        if start > date(2026, 6, 1): start = date(2025, 6, 2) + timedelta(days=RNG.randint(0, 300))
        end = start + timedelta(days=RNG.randint(90, 480))
        if end >= CLOCK_DATE: end = CLOCK_DATE - timedelta(days=RNG.randint(20, 200))
        while start.weekday() >= 5: start += timedelta(days=1)
        while end.weekday() >= 5: end -= timedelta(days=1)
        spells.append((dob, start, end, 'withdrawn'))
    for i in range(8):
        dob = CLOCK_DATE - timedelta(days=int(RNG.randint(20, 55) * 30.44))
        start = date(2026, 12, 1) + timedelta(days=RNG.randint(0, 45))
        while start.weekday() >= 5: start += timedelta(days=1)
        spells.append((dob, start, None, 'pending'))

    for idx, (dob, start, end, status) in enumerate(spells, 1):
        first, last = new_name()
        if idx == 1:
            first, last = 'Amara', 'Alvarez'
        age_clock = (CLOCK_DATE - dob).days / 30.44
        room = room_for(age_clock if status == 'active' else (start - dob).days / 30.44)
        pattern = ['full-time','part-time-mwf','part-time-tuth','part-time-mwf','part-time-tuth',
                   'part-time-mwf','part-time-tuth','full-time','part-time-mwf','part-time-tuth',
                   'part-time-mwf','part-time-tuth','part-time-mwf','part-time-tuth','part-time-mwf']
        schedule = pattern[(room_cycle[room] - 1) % len(pattern)] if status == 'active' else pick_schedule()
        allergies = [RNG.choice(ALLERGENS)] if RNG.random() < 0.18 else []
        parent_first, _ = new_name()
        parent_name = 'Maya Alvarez' if idx == 1 else f'{parent_first} {last}'
        parent_id = 'person-parent-001' if idx == 1 else f'person-parent-{idx:03d}'
        child = {'id': f'child-{idx:03d}', 'first_name': first, 'last_name': last,
                 'date_of_birth': dstr(dob), 'parent_person_id': parent_id,
                 'parent_name': parent_name, 'allergies': allergies,
                 'medical_notes': RNG.choice([None, None, None, 'Asthma inhaler in cubby',
                    'Eczema cream after lunch', 'Glasses for circle time']),
                 'schedule': schedule, 'status': status}
        children.append(child)
        enrolments.append({'id': f'enrolment-{idx:03d}', 'child_id': child['id'],
            'classroom_id': room, 'start_date': dstr(start),
            'end_date': dstr(end) if end else None, 'schedule': schedule, 'status': status})
        assignments.append({'id': f'assignment-{idx:03d}', 'child_id': child['id'],
            'classroom_id': room, 'valid_from': dstr(start),
            'valid_to': dstr(end) if end else None})
        # Pickup people: parent always; a second adult for most.
        ppl = [(parent_name, 'parent', parent_id)]
        if RNG.random() < 0.75:
            rel = RNG.choice(['grandmother', 'grandfather', 'aunt', 'uncle', 'neighbour', 'family friend'])
            pf, pl = new_name(); ppl.append((f'{pf} {pl}', rel, None))
        for j, (pname, rel, pid) in enumerate(ppl):
            person_id = f'person-pickup-{len(people)+1:03d}'
            # A few adults have no readable ID on file and therefore
            # hold no active authorisation (refusal cases).
            id_status = 'on_file'
            if j == 1 and RNG.random() < 0.10:
                id_status = RNG.choice(['unreadable', 'missing'])
            people.append({'id': person_id, 'person_id': pid, 'name': pname,
                'relationship': rel, 'id_status': id_status,
                'id_document': {'type': RNG.choice(['driver_license', 'passport', 'state_id']),
                                'expires': dstr(date(2027, 1, 1) + timedelta(days=RNG.randint(0, 900))),
                                'file_ref': None} if id_status == 'on_file' else None})
            if status == 'pending':
                continue
            valid_from = start + timedelta(days=RNG.randint(0, 30))
            auth_status, valid_to, removed_at, reason = 'active', None, None, None
            r = RNG.random()
            if status == 'withdrawn':
                auth_status, valid_to = 'ended', end
            elif j == 1 and r < 0.12:
                auth_status = 'removed'
                removed = max(valid_from, CLOCK_DATE - timedelta(days=RNG.randint(5, 300)))
                removed_at = instant(removed, 9, RNG.randint(0, 59))
                reason = RNG.choice(['photo_id_unreadable', 'family_request', 'no_longer_available'])
            elif j == 1 and r < 0.22:
                auth_status = 'ended'
                valid_to = max(valid_from, CLOCK_DATE - timedelta(days=RNG.randint(5, 300)))
            if id_status != 'on_file' and auth_status == 'active':
                auth_status, valid_to = 'ended', valid_from
            authorisations.append({'id': f'pickup-auth-{len(authorisations)+1:03d}',
                'child_id': child['id'], 'pickup_person_id': person_id, 'relationship': rel,
                'valid_from': dstr(valid_from), 'valid_to': dstr(valid_to) if valid_to else None,
                'status': auth_status, 'removed_at': removed_at, 'removal_reason': reason})

    by_child = {c['id']: c for c in children}
    enr_by_child = {e['child_id']: e for e in enrolments}
    auth_by_child = defaultdict(list)
    for a in authorisations:
        if a['status'] == 'active':
            auth_by_child[a['child_id']].append(a)

    # Full simulated attendance + activities (generated totals), then
    # the seed selection below.
    attendance_all, activities_all = [], []
    att_n = act_n = 0
    for d in weekdays(WINDOW_START, date(2026, 11, 13)):
        for child in children:
            e = enr_by_child[child['id']]
            if e['status'] == 'pending': continue
            if not (e['start_date'] <= dstr(d) and (not e['end_date'] or e['end_date'] >= dstr(d))): continue
            if d.weekday() not in schedule_days(e['schedule']): continue
            att_n += 1
            present = RNG.random() < 0.91
            if present:
                in_h, in_m = RNG.choice([(7, RNG.randint(35, 59)), (8, RNG.randint(0, 59)), (9, RNG.randint(0, 20))])
                out_h, out_m = RNG.choice([(15, RNG.randint(30, 59)), (16, RNG.randint(0, 59)), (17, RNG.randint(0, 25))])
                auths = auth_by_child.get(child['id'], [])
                att = {'id': f'att-{att_n:05d}', 'child_id': child['id'], 'classroom_id': e['classroom_id'],
                       'date': dstr(d), 'status': 'present', 'checked_in_at': instant(d, in_h, in_m),
                       'checked_out_at': instant(d, out_h, out_m),
                       'pickup_person_id': RNG.choice(auths)['pickup_person_id'] if auths else None}
                # Meal (allergen-safe menu item) + activity.
                safe = [m for m in menu_items if not set(m['allergens']) & set(child['allergies'])]
                lunch = [m for m in safe if m['cacfp_component'] in ('meat_alternate', 'grain')]
                item = RNG.choice(lunch)
                act_n += 1
                activities_all.append({'id': f'act-{act_n:05d}', 'child_id': child['id'],
                    'classroom_id': e['classroom_id'], 'date': dstr(d), 'kind': 'meal',
                    'title': 'Lunch', 'detail': f"Ate {item['name'].lower()} at lunch",
                    'foods': [item['name']], 'menu_item_ids': [item['id']],
                    'photo_id': item['photo_id'], 'allergy_override': None})
                title, detail, photo = RNG.choice(ACTIVITIES)
                act_n += 1
                activities_all.append({'id': f'act-{act_n:05d}', 'child_id': child['id'],
                    'classroom_id': e['classroom_id'], 'date': dstr(d), 'kind': 'activity',
                    'title': title, 'detail': detail, 'foods': None, 'menu_item_ids': None,
                    'photo_id': photo, 'allergy_override': None})
            else:
                att = {'id': f'att-{att_n:05d}', 'child_id': child['id'], 'classroom_id': e['classroom_id'],
                       'date': dstr(d), 'status': 'absent', 'checked_in_at': None,
                       'checked_out_at': None, 'pickup_person_id': None}
            attendance_all.append(att)

    # Invoices: monthly per enrolled child, due on the 1st, closure
    # credit for closure days in the period. Dec 2026 issued ahead.
    invoices = []
    room_tuition = {r[0]: r[8] for r in CLASSROOMS}
    for child in children:
        e = enr_by_child[child['id']]
        if e['status'] == 'pending': continue
        start = date.fromisoformat(e['start_date'])
        end = date.fromisoformat(e['end_date']) if e['end_date'] else date(2026, 12, 31)
        y, m = start.year, start.month
        while (y, m) <= (2026, 12):
            p_start, p_end = date(y, m, 1), date(y + (m == 12), m % 12 + 1, 1) - timedelta(days=1)
            if p_end >= start and p_start <= end:
                base = round(room_tuition[e['classroom_id']] * (1 if e['schedule'] == 'full-time' else 0.6))
                closure_days = sum(1 for cd in CLOSURE_DATES
                                   if dstr(p_start) <= cd <= dstr(p_end)
                                   and date.fromisoformat(cd).weekday() in schedule_days(e['schedule']))
                credit = closure_days * round(base / 20)
                if p_start <= date(2026, 9, 1):
                    status, paid = ('paid', instant(p_start + timedelta(days=RNG.randint(0, 9)), 10, RNG.randint(0, 59))) \
                        if RNG.random() < 0.97 else ('payable', None)
                elif p_start == date(2026, 10, 1):
                    status, paid = ('paid', instant(date(2026, 10, RNG.randint(1, 20)), 10, 15)) \
                        if RNG.random() < 0.8 else ('payable', None)
                elif p_start == date(2026, 11, 1):
                    status, paid = ('paid', instant(date(2026, 11, RNG.randint(1, 12)), 10, 15)) \
                        if RNG.random() < 0.55 else ('payable', None)
                else:
                    status, paid = 'payable', None
                invoices.append({'id': f'inv-{len(invoices)+1:04d}', 'child_id': child['id'],
                    'period_start': dstr(p_start), 'period_end': dstr(p_end),
                    'due_date': dstr(p_start), 'amount_cents': base - credit,
                    'closure_credit_cents': credit, 'closure_days': closure_days,
                    'status': status, 'issued_at': instant(max(p_start - timedelta(days=3), start), 9, 0),
                    'paid_at': paid})
            m += 1
            if m == 13: y, m = y + 1, 1

    # Health notes ~600.
    health = []
    note_templates = [
        ('illness', 'Sent home with a fever; family collected early'),
        ('illness', 'Runny nose and cough; monitored through the day'),
        ('observation', 'Ate well and napped for two hours'),
        ('observation', 'Bumped knee on the playground; ice pack applied'),
        ('medical', 'Inhaler given before outdoor play as directed'),
        ('observation', 'Drank extra water after outdoor play'),
        ('illness', 'Absent yesterday with a stomach bug; returned well'),
        ('observation', 'New tooth coming through; teething gel applied'),
    ]
    present_days = [a for a in attendance_all if a['status'] == 'present']
    for a in RNG.sample(present_days, min(560, len(present_days))):
        kind, note = RNG.choice(note_templates)
        health.append({'id': f'health-note-{len(health)+1:03d}', 'child_id': a['child_id'],
                       'date': a['date'], 'kind': kind, 'note': note, 'allergen': None})
    for child in children:
        for al in child['allergies']:
            e = enr_by_child[child['id']]
            health.append({'id': f'health-note-{len(health)+1:03d}', 'child_id': child['id'],
                'date': e['start_date'], 'kind': 'allergy',
                'note': f'Allergy note on file: {al}. Kitchen and classroom notified.',
                'allergen': al})
    health.sort(key=lambda h: (h['date'], h['id']))

    # Community posts ~96: monthly newsletter + events/alerts.
    posts = []
    themes = ['garden week', 'book fair', 'pajama day', 'water play week', 'harvest festival',
              'storytelling morning', 'family picnic', 'art show', 'music week', 'nature walk',
              'baking day', 'kindness week']
    y, m = 2025, 1
    while (y, m) <= (2026, 12):
        first = date(y, m, 1)
        posts.append({'id': f'post-{len(posts)+1:03d}', 'date': dstr(first), 'kind': 'newsletter',
            'title': f"{first.strftime('%B %Y')} newsletter",
            'body': f"This month at LittleNest: {themes[(m-1) % 12]}, classroom updates, menu highlights and reminders about labelled water bottles and spare clothes.",
            'event_date': None, 'classroom_id': None})
        for k in range(3):
            d = first + timedelta(days=RNG.randint(2, 25))
            kind = RNG.choice(['announcement', 'event', 'event', 'alert'])
            theme = RNG.choice(themes)
            posts.append({'id': f'post-{len(posts)+1:03d}', 'date': dstr(d), 'kind': kind,
                'title': (f'{theme.title()} coming up' if kind == 'event' else
                          'Reminder: please label belongings' if kind == 'announcement' else
                          'Weather alert: early pickup advised'),
                'body': (f'Join us for {theme} at LittleNest. Families are welcome; please RSVP with your classroom teacher.'
                         if kind == 'event' else 'Please check the lost-property bin by the front door this week.'
                         if kind == 'announcement' else 'Due to weather, please collect children by 4:30pm today if you can.'),
                'event_date': dstr(d + timedelta(days=7)) if kind == 'event' else None,
                'classroom_id': None})
        m += 1
        if m == 13: y, m = y + 1, 1
    posts = [p for p in posts if p['date'] <= '2026-12-31']

    generated = {'classrooms': len(classrooms), 'children': len(children),
        'enrolments': len(enrolments), 'classroom_assignments': len(assignments),
        'pickup_people': len(people), 'pickup_authorisations': len(authorisations),
        'attendance': len(attendance_all), 'activities': len(activities_all),
        'health_notes': len(health), 'invoices': len(invoices), 'closures': len(closures),
        'community_posts': len(posts), 'menu_items': len(menu_items),
        'pickup_attempts': 0, 'notifications': 0}

    # --- Seed selection under the 2 MiB single-load cap ---
    # Attendance/activities: most recent centre weeks in full, then
    # stratified earlier centre days (the first centre days of each
    # month, then more) until the byte budget is reached.
    def seed_bytes(att, act):
        data = build(att, act)
        return len(json.dumps(data, separators=(',', ':'), ensure_ascii=False).encode())
    def strip(rows):
        return [{k: v for k, v in r.items() if v is not None} for r in rows]
    def build(att, act):
        return {'account_id': 'centre-001', 'owner_person_id': 'person-parent-001',
            'centre': CENTRE, 'classrooms': classrooms, 'children': strip(children),
            'enrolments': strip(enrolments), 'classroom_assignments': strip(assignments),
            'pickup_people': strip(people), 'pickup_authorisations': strip(authorisations),
            'attendance': strip(att), 'activities': strip(act), 'health_notes': strip(health),
            'invoices': strip(invoices), 'closures': closures, 'community_posts': strip(posts),
            'menu_items': menu_items, 'pickup_attempts': [], 'notifications': []}
    # Earlier months first: the first centre day of each month
    # 2025-01..2026-08 with its attendance and lunch records, so
    # every month of the window is represented in the seed. Then
    # recent centre days are added backwards from 2026-11-13
    # (attendance + full activity feed) until the budget is full.
    att_by_day = defaultdict(list); act_by_day = defaultdict(list)
    for a in attendance_all: att_by_day[a['date']].append(a)
    for a in activities_all: act_by_day[a['date']].append(a)
    att_sel, act_sel, chosen_days = [], [], []
    size = seed_bytes([], [])
    def try_add(day, act_filter=None):
        nonlocal size
        add_att = att_by_day.get(day, [])
        add_act = [a for a in act_by_day.get(day, []) if act_filter is None or act_filter(a)]
        add = len(json.dumps([{k: v for k, v in r.items() if v is not None} for r in add_att + add_act],
                             separators=(',', ':')).encode())
        if size + add > SEED_BUDGET:
            return False
        att_sel.extend(add_att); act_sel.extend(add_act); size += add
        chosen_days.append(day); return True
    months = sorted({d[:7] for d in att_by_day if d < '2026-11'})
    for mo in months:
        first_day = min(d for d in att_by_day if d.startswith(mo))
        try_add(first_day, act_filter=lambda a: a['kind'] == 'meal')
    for day in sorted((d for d in att_by_day if d >= '2026-09-01'), reverse=True):
        try_add(day)
    # Any budget left: more earlier centre days, month by month.
    for mo in months:
        for day in sorted(d for d in att_by_day if d.startswith(mo))[1:6]:
            if day not in chosen_days:
                try_add(day, act_filter=lambda a: a['kind'] == 'meal')
    att_sel.sort(key=lambda a: (a['date'], a['id']))
    act_sel.sort(key=lambda a: (a['date'], a['id']))
    data = build(att_sel, act_sel)
    blob = json.dumps(data, separators=(',', ':'), ensure_ascii=False)
    seed_path = os.path.join(ROOT, 'dataset/seeds/littlenest-centre.json')
    os.makedirs(os.path.dirname(seed_path), exist_ok=True)
    with open(seed_path, 'w') as f:
        f.write(blob + '\n')
    print('seed bytes', len(blob.encode()), 'attendance', len(att_sel), '/', len(attendance_all),
          'activities', len(act_sel), '/', len(activities_all), 'earlier days', len(chosen_days))

    # Labels: one per seed record.
    labels = {}
    labels['centre-001'] = {'label': 'mixed', 'source_id': 'brightwheel-directory-provider',
        'collected_at': '2026-12-26', 'page_sha256': '1bde4b02e2b890c4368ae27528ad9758a5c0826660fda0a438f86609dae1a1c9', 'fields': CENTRE['invented_fields'],
        'reason': 'Ages served, hours, centre type and full-time schedule are the published facts of one directory provider, under an invented name/address with nothing linked to it; days, capacity and part-time places are invented (the page does not publish days or capacity).'}
    for r in classrooms:
        labels[r['id']] = {'label': 'mixed', 'source_id': 'california-title22-ratios',
            'collected_at': '2026-12-26', 'page_sha256': 'fcff16c75977e01a0c9f2651e820732cabb381208e635615b066c312ba7a36b5', 'fields': r['invented_fields'],
            'reason': 'Age range, staff-to-child ratio and capacity follow California Title 22 (toddler 1:6 max 12; preschool 1:12); room name and tuition invented.'}
    for mi in menu_items:
        labels[mi['id']] = {'label': 'mixed', 'source_id': 'usda-cacfp-menu',
            'collected_at': '2026-12-26', 'page_sha256': 'dab2f54b11b8ea7453cc8a56388ba919f078314fecc4ee50dbe78231549e2483', 'fields': ['photo_id'],
            'reason': 'USDA food item with its CACFP meal component; the matched feed photograph is a licensed stand-in.'}
    private_reason = {
        'children': "A centre's enrolled children are private family records; invented.",
        'enrolments': 'Enrolment records are private; invented.',
        'classroom_assignments': 'Classroom placements are private; invented.',
        'pickup_people': 'Pickup adults and their ID status are private; invented (no real ID numbers).',
        'pickup_authorisations': 'Pickup authorisations are private; invented.',
        'attendance': 'Attendance is a private family record; invented, sampled into the seed as documented.',
        'activities': 'Meals served and activities are private family records; invented, sampled into the seed as documented.',
        'health_notes': 'Health notes are private; invented.',
        'invoices': 'Family invoices are private; invented amounts from invented tuition.',
        'closures': "The centre's own closure calendar is not published for the anonymised provider; invented around public holidays.",
        'community_posts': 'Parent-community posts are private; invented.',
    }
    for coll, reason in private_reason.items():
        for rec in data[coll]:
            labels[rec['id']] = {'label': 'synthetic', 'source_id': 'synthetic-generator', 'reason': reason}
    labels_path = os.path.join(ROOT, 'evidence/data/labels.json')
    os.makedirs(os.path.dirname(labels_path), exist_ok=True)
    with open(labels_path, 'w') as f:
        json.dump(labels, f, separators=(',', ':'), ensure_ascii=False); f.write('\n')

    counts = {'generated': generated,
              'seed': {k: len(v) for k, v in data.items() if isinstance(v, list)},
              'seed_bytes': len(blob.encode()),
              'attendance_by_month_generated': dict(sorted(Counter(a['date'][:7] for a in attendance_all).items())),
              'attendance_by_month_seed': dict(sorted(Counter(a['date'][:7] for a in att_sel).items())),
              'activities_by_month_generated': dict(sorted(Counter(a['date'][:7] for a in activities_all).items())),
              'activities_by_month_seed': dict(sorted(Counter(a['date'][:7] for a in act_sel).items())),
              'invoices_by_month_seed': dict(sorted(Counter(i['period_start'][:7] for i in invoices).items())),
              'health_by_month_seed': dict(sorted(Counter(h['date'][:7] for h in health).items())),
              'posts_by_month_seed': dict(sorted(Counter(p['date'][:7] for p in posts).items())),
              'earlier_days_selected': sorted(chosen_days),
              'active_children': sum(1 for c in children if c['status'] == 'active'),
              'scheduled_2026_11_13': sum(1 for a in attendance_all if a['date'] == '2026-11-13'),
              'present_2026_11_13': sum(1 for a in attendance_all if a['date'] == '2026-11-13' and a['status'] == 'present')}
    with open(os.path.join(ROOT, 'dataset/counts.json'), 'w') as f:
        json.dump(counts, f, indent=1); f.write('\n')
    print(json.dumps({k: counts[k] for k in ('generated', 'seed', 'active_children',
          'scheduled_2026_11_13', 'present_2026_11_13')}, indent=1))

if __name__ == '__main__':
    main()
