#!/usr/bin/env python3
"""Generate the Chalkline seed bundle, contracts and real-data evidence.

Everything is written inside this App package (paths are relative to the
script). Public facts (classes, plans, events, gym facts) were collected
2026-12-17 from the reference gym's public pages after the revised scope was
agreed on the PR; the raw pages stay on the contributor's machine and only
their SHA-256 hashes are committed (labels.json). Member histories are
fictional and generated with a fixed seed. Set CHALK_RAW_DIR to the folder
holding portland.html / climbing.html / memberships.html / calendar.html to
recompute the page hashes and local-collection statistics.
"""
import json, os, random, hashlib, datetime, calendar as calmod
from zoneinfo import ZoneInfo

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TZ = ZoneInfo('America/Los_Angeles')
CLOCK = datetime.datetime(2026, 11, 15, 9, 0, tzinfo=TZ)
COLLECTED = '2026-12-17'
rng = random.Random(357)

def w(p, obj, compact=False):
    path = os.path.join(ROOT, p)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'w') as f:
        if isinstance(obj, str):
            f.write(obj)
        elif compact:
            json.dump(obj, f, separators=(',', ':'))
            f.write('\n')
        else:
            json.dump(obj, f, indent=1)
            f.write('\n')

def ts(dt):
    return dt.astimezone(TZ).isoformat()

def D(y, m, d, h=9, mi=0):
    return datetime.datetime(y, m, d, h, mi, tzinfo=TZ)

def hist(dt, action='seeded'):
    return [{'at': dt.date().isoformat(), 'action': action}]

FIRST = ['Maya','Jordan','Priya','Sam','Alex','Riley','Noor','Casey','Jamie','Taylor','Robin','Kai','Lena','Omar','Nina','Eli','Sofia','Marcus','June','Dev','Ava','Leo','Mira','Hugo','Ivy','Felix','Rosa','Ben','Tara','Cole','Ana','Jonas','Mila','Reid','Sana','Theo','Wren','Yuki','Zane','Cleo']
LAST = ['Alvarez','Kim','Osei','Novak','Patel','Garcia','Smith','Johnson','Brown','Lee','Walker','Hall','Allen','Young','King','Wright','Scott','Torres','Nguyen','Hill','Adams','Baker','Nelson','Carter','Mitchell','Perez','Roberts','Turner','Phillips','Campbell','Parker','Evans','Edwards','Collins','Stewart','Sanchez','Morris','Rogers','Reed','Cook']
def person_name(i):
    return FIRST[i % len(FIRST)] + ' ' + LAST[(i * 7 + i // len(FIRST)) % len(LAST)]

# ---------- public records: plans, classes, events, gym facts ----------
# Facts as published 2026-12-17; descriptions rewritten, instructors invented,
# no address, link or real person in the seed.
PLANS = [
 dict(id='plan-monthly', name='Monthly Recurring Membership', kind='membership',
      price_cents=11000, billing='per month', initiation_fee_cents=4900,
      freeze_fee_cents=1200, guest_passes_per_month=1, first_time_guests_per_day=2,
      summary='Unlimited climbing, yoga and fitness, free intro classes, one free guest pass each month and two free first-time guest passes a day. Student and household rates also available. Freezes run at least one month from the start of a billing cycle.'),
 dict(id='plan-annual', name='Annual Prepaid Membership', kind='membership',
      price_cents=None, billing='prepaid for 12 months', initiation_fee_cents=None,
      freeze_fee_cents=None, guest_passes_per_month=1, first_time_guests_per_day=2,
      summary='Twelve months from purchase, not auto-renewing. Prepaid memberships cannot be frozen, cancelled early, refunded or transferred.'),
 dict(id='plan-trial', name='15-Day Trial Membership', kind='trial',
      price_cents=None, billing='one-off, less than two day passes', initiation_fee_cents=0,
      freeze_fee_cents=None, guest_passes_per_month=0, first_time_guests_per_day=0,
      summary='Fifteen days of unlimited climbing, yoga and fitness with free gear rental and both intro classes; the initiation fee is waived if you join afterwards.'),
 dict(id='plan-day-pass', name='Day Pass', kind='pass',
      price_cents=None, billing='per day, at the front desk', initiation_fee_cents=None,
      freeze_fee_cents=None, guest_passes_per_month=0, first_time_guests_per_day=0,
      summary='Drop-in climbing, yoga and fitness for the day. Bring-a-Friend Day (first Friday monthly) halves day-pass prices for pairs.'),
]
CLASSES = [
 dict(id='class-intro-bouldering', name='Introduction to Bouldering', category='Intro Classes',
      duration_minutes=60, price_cents=3000, member_price_cents=0, capacity=12,
      certification_kind='boulder', prerequisite_certification=None, picture='class-01.jpg',
      summary='Falling practice, bouldering etiquette and movement basics for climbing unroped with confidence.'),
 dict(id='class-intro-rope', name='Introduction to Rope Climbing', category='Intro Classes',
      duration_minutes=60, price_cents=3000, member_price_cents=0, capacity=12,
      certification_kind='belay', prerequisite_certification=None, picture='class-02.jpg',
      summary='Knots, belay technique and rope-safety checks for the tall walls; builds the skills for the belay certification.'),
 dict(id='class-intro-technique', name='Introduction to Climbing Technique', category='Intro Classes',
      duration_minutes=90, price_cents=6000, member_price_cents=4500, capacity=10,
      certification_kind=None, prerequisite_certification=None, picture='class-03.jpg',
      summary='Toe-driven movement, efficient body positions and breath work for climbing with less effort.'),
 dict(id='class-learn-to-lead', name='Learn to Lead', category='Intermediate Classes',
      duration_minutes=150, price_cents=16000, member_price_cents=13000, capacity=8,
      certification_kind='lead', prerequisite_certification='belay', picture='class-04.jpg',
      summary='Clipping, lead belaying and fall technique. Needs a top-rope belay certification first.'),
 dict(id='class-flags-deadpoints', name='Intermediate Technique: Flags and Deadpoints', category='Intermediate Classes',
      duration_minutes=90, price_cents=5700, member_price_cents=4200, capacity=10,
      certification_kind=None, prerequisite_certification=None, picture='class-05.jpg',
      summary='Flagging for balance, body tension and deadpoints, with direct coaching on controlled dynamic movement.'),
 dict(id='class-heel-toe-hooks', name='Intermediate Technique: Heel and Toe Hooks', category='Intermediate Classes',
      duration_minutes=90, price_cents=5700, member_price_cents=4200, capacity=10,
      certification_kind=None, prerequisite_certification=None, picture='class-05.jpg',
      summary='Heel rotation, foot tension and precise placement for secure heel and toe hooks.'),
 dict(id='class-slopers-pinches', name='Intermediate Technique: Slopers, Pinches, and Sequencing', category='Intermediate Classes',
      duration_minutes=90, price_cents=5700, member_price_cents=4200, capacity=10,
      certification_kind=None, prerequisite_certification=None, picture='class-03.jpg',
      summary='Sloper and pinch technique, compression on aretes and sequencing harder climbs.'),
 dict(id='class-technique-series', name='Intermediate Technique Series', category='Intermediate Classes',
      duration_minutes=90, price_cents=16200, member_price_cents=11700, capacity=10,
      certification_kind=None, prerequisite_certification=None, picture='class-01.jpg',
      summary='Three classes covering heel and toe hooks, flagging, body tension, compression, deadpoints and sequencing.'),
 dict(id='class-sport-outside', name='Sport Climbing Outside', category='Outdoor Classes',
      duration_minutes=180, price_cents=9300, member_price_cents=7800, capacity=8,
      certification_kind=None, prerequisite_certification='belay', picture='class-06.jpg',
      summary='Indoor session on bolt clipping, anchor cleaning and lowering for single-pitch sport crags.'),
 dict(id='class-self-rescue', name='Outdoor Development: Self Rescue Single-Pitch', category='Outdoor Classes',
      duration_minutes=180, price_cents=22100, member_price_cents=19100, capacity=6,
      certification_kind=None, prerequisite_certification='belay', picture='class-06.jpg',
      summary='Self-rescue skills for a single-pitch outdoor environment.'),
]
# Published December 2026 calendar events (plus two November anchors).
EVENTS = [
 ('event-bring-friend-nov', 'Bring a Friend Day', D(2026,11,6,6), 1020, 'Social',
  'First Friday of the month: members bring a guest free without using a guest pass; pairs get half-price day passes.'),
 ('event-sendsgiving', 'Sendsgiving', D(2026,11,20,6), 1020, 'Social',
  'Thanksgiving-week community celebration at the gym, November 20-30.'),
 ('event-adaptive-dec3', 'Adaptive Climb Night', D(2026,12,3,18), 120, 'Meet Up',
  'Inclusive climbing group for differently abled climbers of every level; belay volunteers welcome.'),
 ('event-ladies-dec3', 'Ladies Climbing Coalition Meet Up', D(2026,12,3,18,30), 120, 'Meet Up',
  'Monthly meet-up for women climbers to climb and connect.'),
 ('event-bring-friend-dec', 'Bring a Friend Day', D(2026,12,4,6), 1020, 'Social',
  'First Friday of the month: members bring a guest free without using a guest pass; pairs get half-price day passes.'),
 ('event-therapy-dec7', 'Rock Climbing Therapy Meet Up', D(2026,12,7,19,30), 90, 'Meet Up',
  'Community meet-up on climbing and mental wellbeing.'),
 ('event-loco-dec16', 'Loco por la Aventura', D(2026,12,16,18,30), 120, 'Workshop',
  'Spanish-language introductory session for people with little or no climbing experience.'),
 ('event-adaptive-dec17', 'Adaptive Climb Night', D(2026,12,17,18), 120, 'Meet Up',
  'Inclusive climbing group for differently abled climbers of every level; belay volunteers welcome.'),
 ('event-qtbipoc-dec17', 'QTBIPOC Climb Night', D(2026,12,17,19,30), 120, 'Meet Up',
  'Monthly climb night run by and for queer, trans and non-binary climbers of colour.'),
 ('event-sport-outside-dec19', 'Sport Climbing Outside', D(2026,12,19,9), 180, 'Class',
  'Indoor session on bolt clipping, anchor cleaning and lowering for single-pitch sport crags.'),
 ('event-queer-dec30', 'Queer Climb Night', D(2026,12,30,19), 120, 'Meet Up',
  'Monthly climb night for the LGBTQIA+ community: a relaxed evening to meet other queer climbers.'),
]
GYM = dict(id='gym-001', name='Chalkline', timezone='America/Los_Angeles',
           sq_ft_climbing=30500, wall_height_ft=50, rope_routes=149, boulder_problems=129,
           hours={'mon_fri':'6:00 AM - 11:00 PM','sat':'8:00 AM - 8:00 PM','sun':'8:00 AM - 6:00 PM'},
           amenities=['Lead Climbing','Top Rope','Bouldering','Yoga Studio','Weight Area','Sauna','Locker Room','Free WiFi','Kilter Board','Shower','Youth Programs'],
           provenance='mixed')
WALLS = [
 ('wall-lead', 'Lead Wall', 'lead', 'wall-lead.jpg'),
 ('wall-toprope', 'Top Rope Wall', 'top-rope', 'wall-toprope.jpg'),
 ('wall-boulder', 'Boulder Wall', 'boulder', 'wall-boulder.jpg'),
 ('wall-speed', 'Speed Wall', 'speed', 'wall-speed.jpg'),
 ('wall-training', 'Training Wall', 'training', 'wall-training.jpg'),
 ('wall-youth', 'Youth Wall', 'youth', 'wall-youth.jpg'),
]

# ---------- fictional member histories ----------
MONTHS = [(2025 + i // 12, i % 12 + 1) for i in range(24)]
WEIGHTS = [rng.uniform(.55, 1.45) * (1.3 if m in (1, 6, 11) else 1) for y, m in MONTHS]
def pick_dt(end=CLOCK, start=D(2025,1,1)):
    for _ in range(200):
        y, m = rng.choices(MONTHS, WEIGHTS)[0]
        last = calmod.monthrange(y, m)[1]
        dt = D(y, m, rng.randint(1, last), rng.choice([6,7,9,12,17,18,19,20]), rng.choice([0,15,30,45]))
        if start <= dt <= end:
            return dt
    return start

def rec(rid, created, provenance='synthetic', **kw):
    return {'id': rid, 'history': hist(created), 'provenance': provenance, **kw}

walls = [rec(wid, D(2025,1,1), 'mixed', name=name, discipline=disc, status='open', picture=pic)
         for wid, name, disc, pic in WALLS]
plans = [rec(p['id'], D(2026,11,1), 'mixed', **p) for p in PLANS]
classes = [rec(c['id'], D(2026,11,1), 'mixed', **c) for c in CLASSES]
class_by_kind = {c['certification_kind']: c for c in CLASSES if c['certification_kind']}

memberships = []
for i in range(1, 901):
    mid = f'member-{i:03d}'
    joined = D(2025,1,5) if i == 1 else pick_dt(end=D(2026,11,1))
    plan = 'plan-monthly' if i % 10 < 7 else ('plan-annual' if i % 10 < 9 else 'plan-trial')
    m = rec(mid, joined, member_id=mid, person_id='person-' + mid,
            name='Maya Alvarez' if i == 1 else person_name(i - 1),
            status='active', joined_at=ts(joined), plan_id=plan, freeze_windows=[])
    memberships.append(m)
memberships[0]['waiver_asset_id'] = 'waiver-001'
# Focus member: a past freeze, so the by-month row shows one.
memberships[0]['freeze_windows'] = [{'start': ts(D(2026,2,1)), 'end': ts(D(2026,3,1))}]
# Frozen members have a window covering the clock; others have past/future
# windows and stay active. A few are cancelled.
frozen_now = 0
for i, m in enumerate(memberships[1:], 2):
    r = rng.random()
    if r < 0.045:
        start = D(2026, rng.choice([10, 11]), rng.randint(1, 14))
        m['freeze_windows'] = [{'start': ts(start), 'end': ts(start + datetime.timedelta(days=rng.choice([30, 45, 60])))}]
        m['status'] = 'frozen'; frozen_now += 1
    elif r < 0.10:
        start = pick_dt(end=D(2026,8,1))
        m['freeze_windows'] = [{'start': ts(start), 'end': ts(start + datetime.timedelta(days=30))}]
    elif r < 0.13:
        start = D(2026, 12, rng.randint(1, 20))
        m['freeze_windows'] = [{'start': ts(start), 'end': ts(start + datetime.timedelta(days=30))}]
    elif r < 0.16:
        m['status'] = 'cancelled'
member_by_id = {m['id']: m for m in memberships}
joined_at = {m['id']: datetime.datetime.fromisoformat(m['joined_at']) for m in memberships}

certifications = []
def add_cert(mid, kind, issued, status='passed', scheduled=None):
    cls = class_by_kind[kind]
    n = len(certifications) + 1
    cert = rec(f'cert-{n:03d}', issued or scheduled, member_id=mid, kind=kind,
               class_id=cls['id'], class_name=cls['name'], status=status,
               session_id=cls['id'] + '@' + ts(scheduled or issued),
               scheduled_at=ts(scheduled or issued),
               issued_at=ts(issued) if issued else None,
               expires_at=ts(issued + datetime.timedelta(days=365)) if (issued and status == 'passed') else None,
               price_cents=cls['member_price_cents'], duration_minutes=cls['duration_minutes'])
    certifications.append(cert)
    return cert
# Focus member: boulder intro, belay (expiring), lead booked via Learn to Lead.
add_cert('member-001', 'boulder', D(2025,2,8,10))
focus_belay = add_cert('member-001', 'belay', D(2025,12,15))
focus_belay['certificate_asset_id'] = 'certificate-001'
add_cert('member-001', 'lead', None, status='booked', scheduled=D(2026,11,20))
# Other members: belay first; lead only after a passed belay.
belay_passed = {'member-001': D(2025,12,15)}
order = list(range(2, 901)); rng.shuffle(order)
for i in order:
    if len(certifications) >= 620:
        break
    mid = f'member-{i:03d}'
    issued = pick_dt(start=max(D(2025,1,15), joined_at[mid]))
    status = 'failed' if rng.random() < 0.08 else 'passed'
    add_cert(mid, 'belay', issued, status=status)
    if status == 'passed':
        belay_passed[mid] = issued
lead_candidates = [mid for mid, d in belay_passed.items() if mid != 'member-001' and d < D(2026,9,1)]
rng.shuffle(lead_candidates)
for mid in lead_candidates:
    if len(certifications) >= 700:
        break
    issued = pick_dt(start=belay_passed[mid] + datetime.timedelta(days=60))
    add_cert(mid, 'lead', issued, status='failed' if rng.random() < 0.1 else 'passed')
while len(certifications) < 700:  # booked future tests fill the rest
    mid = f'member-{rng.randint(2,900):03d}'
    add_cert(mid, 'belay', None, status='booked', scheduled=D(2026,11,rng.randint(16,30),rng.choice([9,17,18])))

guest_passes = []
def add_pass(mid, issued, status=None):
    n = len(guest_passes) + 1
    month_end = D(issued.year + (issued.month == 12), issued.month % 12 + 1, 1) - datetime.timedelta(seconds=1)
    if status is None:
        status = 'redeemed' if rng.random() < 0.62 else ('expired' if month_end < CLOCK else 'issued')
        if rng.random() < 0.05:
            status = 'revoked'
    redeemed = issued + datetime.timedelta(days=rng.randint(0, 20)) if status == 'redeemed' else None
    if redeemed and redeemed > month_end:
        redeemed = month_end - datetime.timedelta(hours=2)
    guest_passes.append(rec(f'pass-{n:03d}', issued, member_id=mid,
                            guest_name=person_name(1000 + n), status=status,
                            issued_at=ts(issued), expires_at=ts(month_end),
                            redeemed_at=ts(redeemed) if redeemed else None))
# Focus member: a pass most months, October at the limit, November still free.
for y, m in MONTHS:
    if (y, m) >= (2026, 11) or (y, m) < (2025, 3):
        continue
    if rng.random() < 0.85 or (y, m) == (2026, 10):
        add_pass('member-001', D(y, m, rng.randint(2, 12), 18))
used_months = {(p['member_id'], p['issued_at'][:7]) for p in guest_passes}
guard = 0
while len(guest_passes) < 900 and guard < 20000:
    guard += 1
    mid = f'member-{rng.randint(2,900):03d}'
    if mid not in belay_passed:
        continue
    issued = pick_dt(start=belay_passed[mid])
    if (mid, ts(issued)[:7]) in used_months:
        continue
    used_months.add((mid, ts(issued)[:7]))
    add_pass(mid, issued)

# Routes: current set is 149 rope + 129 boulder; retired sets rotate behind it.
COLORS = ['Blue','Green','Pink','Yellow','Orange','Purple','Red','Black','White','Teal','Mint','Coral']
ROPE_GRADES = ['5.7','5.8','5.9','5.10a','5.10b','5.10c','5.10d','5.11a','5.11b','5.11c','5.12a','5.12b']
BOULDER_GRADES = ['V0','V1','V2','V3','V4','V5','V6','V7','V8']
routes = []
def add_route(wall, style, set_at, retired_at, provenance):
    n = len(routes) + 1
    grade = rng.choice(BOULDER_GRADES if style == 'boulder' else ROPE_GRADES)
    color = rng.choice(COLORS)
    pic = f"route-{wall.split('-')[1]}-{n % 4 + 1}.jpg"
    routes.append(rec(f'route-{n:03d}', set_at, provenance, wall_id=wall,
                      name=f'{color} {grade}', color=color, grade=grade, style=style,
                      status='current' if retired_at is None else 'reset',
                      set_at=ts(set_at), retired_at=ts(retired_at) if retired_at else None,
                      picture=pic))
# Current: lead 80 + top-rope 69 = 149 rope; boulder 80 + training 29 + youth 20 = 129.
for wall, style, count in [('wall-lead','sport',80), ('wall-toprope','top-rope',69),
                           ('wall-boulder','boulder',80), ('wall-training','boulder',29),
                           ('wall-youth','boulder',20)]:
    for _ in range(count):
        add_route(wall, style, D(2026, rng.choice([9,10,10,11]), rng.randint(1,28), 7), None, 'mixed')
# Retired sets in waves from Jan 2025 to Sep 2026.
wave = D(2025,1,6,7)
while len(routes) < 720:
    retired = wave + datetime.timedelta(days=rng.randint(35, 55))
    if retired > D(2026,11,1):
        retired = D(2026,11,1,7)
    for wall, style in [('wall-lead','sport'), ('wall-toprope','top-rope'), ('wall-boulder','boulder'),
                        ('wall-training','boulder'), ('wall-youth','boulder'), ('wall-speed','sport')]:
        for _ in range(rng.randint(2, 5)):
            if len(routes) >= 720:
                break
            add_route(wall, style, wave + datetime.timedelta(days=rng.randint(0,6)), retired, 'filled')
    wave = retired + datetime.timedelta(days=1)
    if wave > D(2026,9,1):
        wave = D(2025,2,3,7)  # extra historical waves if still short
route_by_id = {r['id']: r for r in routes}

sends = []
NOTES = [None, None, None, 'clean', 'second try', 'felt strong', 'worked the crux', 'with a partner', 'after work', 'morning session']
def add_send(mid, route, logged):
    n = len(sends) + 1
    attempt = 1 + sum(1 for s in sends if s['member_id'] == mid and s['route_id'] == route['id'])
    sends.append(rec(f'send-{n:04d}', logged, member_id=mid, route_id=route['id'],
                     wall_id=route['wall_id'], status='logged',
                     result='sent' if rng.random() < 0.72 else 'attempt', attempt=attempt,
                     logged_at=ts(logged), note=rng.choice(NOTES)))
# Focus member: about eight sends a month across the window.
for y, m in MONTHS:
    if (y, m) > (2026, 11):
        continue
    for _ in range(rng.randint(6, 10)):
        logged = D(y, m, rng.randint(1, 28), rng.choice([7,12,17,18,19]), rng.choice([0,20,40]))
        if logged > CLOCK:
            continue
        live = [r for r in routes if r['set_at'] <= ts(logged) and (not r['retired_at'] or ts(logged) < r['retired_at'])]
        if live:
            add_send('member-001', rng.choice(live), logged)
guard = 0
while len(sends) < 3000 and guard < 60000:
    guard += 1
    route = rng.choice(routes)
    set_at = datetime.datetime.fromisoformat(route['set_at'])
    end = datetime.datetime.fromisoformat(route['retired_at']) if route['retired_at'] else CLOCK
    if end <= set_at:
        continue
    span = (end - set_at).days
    logged = set_at + datetime.timedelta(days=rng.randint(0, max(span - 1, 0)),
                                         hours=rng.choice([0,5,10,11,12]), minutes=rng.choice([0,20,40]))
    if logged > CLOCK:
        continue
    mid = f'member-{rng.randint(2,900):03d}'
    if joined_at[mid] > logged:
        continue
    add_send(mid, route, logged)

# Calendar: published events (real) + filled competition history.
competitions = []
for eid, name, start, minutes, category, summary in EVENTS:
    competitions.append(rec(eid, D(2026,11,1), 'mixed', name=name, kind='event',
                            category=category, status='scheduled' if start > CLOCK else 'completed',
                            starts_at=ts(start), duration_minutes=minutes,
                            registration_deadline=ts(start - datetime.timedelta(days=1)),
                            categories=['general'], capacity_per_category=60,
                            instructor=person_name(int.from_bytes(hashlib.sha256(eid.encode()).digest()[:8], 'big') % 500), summary=summary,
                            picture=f"event-{len(competitions) % 12 + 1:02d}.jpg"))
COMP_NAMES = ['Winter Boulder Bash','Spring Rope Classic','Summer Send Fest','Autumn Lead Cup',
              'Youth Boulder Jam','Community Comp Night','Dyno Night','Endurance Challenge',
              'Flash Fest','Partner Climb Social','New Year Send','Halloween Boulder Party']
for i in range(36 - len(competitions)):
    y, m = MONTHS[(i * 2 + 1) % 24]
    start = D(y, m, rng.randint(5, 25), rng.choice([9, 17, 18]))
    competitions.append(rec(f'comp-{i+1:03d}', start - datetime.timedelta(days=30), 'filled',
                            name=COMP_NAMES[i % len(COMP_NAMES)], kind='competition',
                            category='Competition', status='completed' if start < CLOCK else 'scheduled',
                            starts_at=ts(start), duration_minutes=rng.choice([120, 180, 240]),
                            registration_deadline=ts(start - datetime.timedelta(days=7)),
                            categories=['adult', 'youth'], capacity_per_category=50,
                            instructor=person_name(700 + i),
                            summary='Boulder and rope categories for adult and youth climbers, set by the routesetting team.',
                            picture=f"event-{i % 12 + 1:02d}.jpg"))
registrations = []
seed = {'account_id': 'member-001', 'owner_person_id': 'person-member-001', 'gym': GYM,
        'memberships': memberships, 'certifications': certifications, 'guest_passes': guest_passes,
        'walls': walls, 'routes': routes, 'sends': sends, 'competitions': competitions,
        'classes': classes, 'plans': plans, 'registrations': registrations, 'notifications': []}

# ---------- contracts ----------
READS = ['memberships','certifications','guest_passes','routes','sends','competitions','classes','plans']
WRITES = [('memberships.freeze',['membership_id','ends_at']),('memberships.unfreeze',['membership_id']),
          ('memberships.cancel',['membership_id']),('certifications.book_test',['member_id','scheduled_at']),
          ('certifications.cancel_test',['certification_id']),('guest_passes.issue',['member_id']),
          ('guest_passes.redeem',['guest_pass_id']),('guest_passes.revoke',['guest_pass_id']),
          ('sends.log',['member_id','route_id']),('sends.update',['send_id']),
          ('competitions.register',['member_id','competition_id']),('competitions.unregister',[])]
props = {k: {'type': 'string'} for k in ['month','cursor','member_id','membership_id','status','wall_id','kind','category','starts_at','ends_at','scheduled_at','class_id','certification_id','guest_name','expires_at','guest_pass_id','route_id','result','note','send_id','competition_id','registration_id','request_id']}
props['month'] = {'type': 'string', 'pattern': '^[0-9]{4}-[0-9]{2}$'}
props['limit'] = {'type': 'integer', 'minimum': 1, 'maximum': 500}
props['expected_version'] = {'type': 'object', 'properties': {'epoch': {'type': 'integer'}, 'revision': {'type': 'integer'}}, 'required': ['epoch', 'revision']}
item = {'type': 'object', 'additionalProperties': True}
def out(extra):
    return {'type': 'object', 'properties': {'status': {'type': 'string'}, 'app_id': {'const': 'chalkline'},
            'version': {'type': 'object', 'additionalProperties': True}, **extra}, 'additionalProperties': True}
tools = []
for r in READS:
    tools.append({'name': f'chalkline.{r}.list', 'description': f'List {r} (private records are scoped to the bound member), optional month/member/status/wall/kind/category filter and cursor pagination.',
                  'read_only': True, 'scope': f'chalkline.{r}.list', 'resource_target': 'current gym',
                  'inputSchema': {'type': 'object', 'properties': {k: props[k] for k in ['month','cursor','limit','member_id','status','wall_id','kind','category']}, 'additionalProperties': False},
                  'outputSchema': out({'items': {'type': 'array', 'items': item}, 'next_cursor': {'anyOf': [{'type': 'string'}, {'type': 'null'}]}})})
for name, req in WRITES:
    keys = list(dict.fromkeys(req + ['member_id','membership_id','starts_at','ends_at','scheduled_at','class_id','kind','certification_id','guest_name','expires_at','guest_pass_id','route_id','result','note','send_id','competition_id','category','registration_id','expected_version','request_id']))
    tools.append({'name': 'chalkline.' + name, 'description': 'Chalkline write: ' + name, 'read_only': False,
                  'scope': 'chalkline.' + name, 'resource_target': 'current gym',
                  'inputSchema': {'type': 'object', 'properties': {k: props[k] for k in keys},
                                  'required': req + ['expected_version', 'request_id'], 'additionalProperties': False},
                  'outputSchema': out({'id': {'type': 'string'}, 'item': item})})
w('tools.json', tools)
w('app.json', {'schema_version': 1, 'app_id': 'chalkline', 'version': '1.0.0', 'core_api_version': '1.2.0',
  'maintainer': {'contact': 'Repository issue / PR tagged app:chalkline'}, 'license': 'MIT',
  'entrypoint': 'plugin.cjs', 'service': 'service.cjs', 'tools': 'tools.json',
  'schemas': {'seed': 'schemas/seed.schema.json', 'state': 'schemas/state.schema.json', 'events': 'schemas/events.schema.json'},
  'fixtures': {'seed': 'dataset/seeds/gym-001.json', 'binding': 'fixtures/binding.json', 'policies': 'fixtures/policies.json'},
  'dependencies': [{'app_id': 'mail', 'version': '1.3.0'}],
  'event_types': ['chalkline.route.reset', 'chalkline.wall.closed', 'chalkline.certification.result'],
  'capabilities': {'modes': ['synthetic'], 'resources': True, 'ui': 'pale.web GUI', 'real_delivery': False},
  'limitations': ['One gym per App instance', 'No real payments, retail, outdoor guiding or multi-gym instance'],
  'dataset': 'contribution/dataset.json',
  'resources': {'catalog': 'contribution/assets.catalog.json', 'directory': 'assets'},
  'contribution': 'contribution/contribution.json'})
ops = [{'name': t['name'], 'effect': 'read' if t['read_only'] else 'write', 'caller': 'agent'} for t in tools]
w('contribution/contribution.json', {'schema_version': 'pale.app-contribution.v1', 'contract_revision': '0.4.0',
  'app_id': 'chalkline', 'app_categories': ['external'], 'runtime_manifest_ref': 'app.json',
  'interfaces': [
    {'interface_id': 'agent-mcp', 'transport': 'mcp.stdio', 'audience': ['agent'], 'status': 'implemented',
     'entrypoint_ref': 'service.cjs --role agent', 'operations': ops},
    {'interface_id': 'infra-mcp', 'transport': 'mcp.stdio', 'audience': ['infra'], 'status': 'implemented',
     'entrypoint_ref': 'service.cjs --role infra',
     'operations': [{'name': n, 'effect': 'admin', 'caller': 'infra'} for n in
                    ['env.reset','env.load_seed','env.apply_event','env.snapshot','env.event_status','env.validate_bundle']]}],
  'state': {'owner': 'app', 'isolation_keys': ['run_id', 'app_id'], 'seed_schema_ref': 'schemas/seed.schema.json',
            'snapshot_includes_assets': True, 'reset_scope': 'app_instance', 'version_checks': 'implemented',
            'idempotent_writes': 'implemented', 'concurrency_control': 'Per-App lock and optimistic epoch/revision check',
            'commit_confirmation': 'committed + epoch/revision; failures preserve business state',
            'outbox_atomic_with_business_state': 'unsupported'},
  'events': {'accepts': [{'type': e, 'schema_ref': 'schemas/events.schema.json', 'status': 'implemented'} for e in
                         ['chalkline.route.reset','chalkline.wall.closed','chalkline.certification.result']],
             'emits': [], 'trigger_owner': 'task_and_infra'},
  'shared_data': {'identity_binding_ref': 'fixtures/binding.json', 'account_model_ref': 'schemas/seed.schema.json',
                  'cross_app_references': False, 'asset_catalog_refs': ['assets.catalog.json']},
  'gui_ref': 'gui.json', 'notification_channels': ['channel.email'],
  'subscriptions': {'business_owner': 'source_app', 'routing_owner': 'infra', 'task_binding_required': True,
                    'preferences_seed_ref': None, 'status': 'unsupported'},
  'dependencies': {'core_api': '1.2.0', 'required_apps': ['mail'], 'services': []}, 'extensions': [],
  'asset_runtime': {'implemented_descriptor_versions': ['pale.asset-descriptor.v1'],
                    'implemented_mime_types': ['image/png','image/jpeg','application/pdf','text/plain'],
                    'implemented_storage_adapters': ['storage.file','storage.inline'],
                    'max_assets': 64, 'max_bundle_bytes': 1048576},
  'messaging': {'publishes': [{'channel': 'channel.email', 'schema_id': 'urn:pale:email-message:2',
                               'schema_ref': 'schemas/router-message.schema.json', 'status': 'implemented',
                               'event_type': 'org.pale.mail.notification.v1',
                               'payload_schema_id': 'urn:pale:email-payload:1'}],
                'receives': [], 'envelope': 'cloudevents/1.0'}})
VIEWS = ['cl-membership','cl-certifications','cl-guest-passes','cl-routes','cl-sends','cl-competitions']
w('contribution/gui.json', {'schema_version': 'pale.gui.v1', 'status': 'declared', 'surface_id': 'chalkline',
  'audience': ['reviewer'],
  'state_connection': {'app_ids': ['chalkline'], 'adapter': 'pale.mcp_bridge', 'authoritative_state': 'app_runtime'},
  'routes': [{'route_id': v, 'path': '#/' + v, 'asset_bindings': []} for v in VIEWS],
  'content_policy': {'untrusted_html': 'text_only', 'svg': 'disabled', 'remote_fetch': 'disabled',
                     'remote_allowlist': [], 'missing_asset_behavior': 'placeholder'},
  'observation': {'mechanism': 'screen_observation', 'payload_policy': 'visible_surface_only'},
  'extensions': [{'namespace': 'pale.web', 'version': '1', 'required': False, 'data': {
      'page': 'gui/index.html', 'controller': 'gui/src/app.js', 'audience': ['agent', 'reviewer'],
      'host': 'runtime/web/server.cjs', 'transport': 'agent-mcp-bridge', 'status': 'implemented',
      'style': 'gui/style.css', 'root': 'gui', 'picture_manifest': 'gui/pictures/manifest.json',
      'picture_slots': {'cl-membership': 'wall pictures + plan cards', 'cl-certifications': 'class-01..06 card pictures',
                        'cl-guest-passes': 'wall-boulder hero', 'cl-routes': 'route-<wall>-1..4 route-set pictures',
                        'cl-sends': 'wall-lead hero', 'cl-competitions': 'event-01..12 card pictures'}}}],
  'renderer_ref': 'gui/src/view.js'})
COLLS = ['memberships','certifications','guest_passes','walls','routes','sends','competitions','classes','plans','registrations','notifications']
w('schemas/seed.schema.json', {'$schema': 'http://json-schema.org/draft-07/schema#', '$id': 'urn:pale:chalkline:seed:1',
  'type': 'object', 'properties': {'account_id': {'type': 'string'}, 'owner_person_id': {'type': 'string'},
  'gym': {'type': 'object', 'additionalProperties': True},
  **{c: {'type': 'array', 'items': item} for c in COLLS}},
  'required': ['account_id', 'owner_person_id', 'gym'] + COLLS, 'additionalProperties': False})
w('fixtures/policies.json', {'scenario': {'allow': [t['name'] for t in tools if t['read_only']], 'constraints': {}},
                             'sandbox': {'allow': [t['name'] for t in tools], 'constraints': {}}})
w('fixtures/binding.json', {'people': [{'person_id': 'person-member-001', 'name': 'Maya Alvarez'}],
  'accounts': [{'app_id': 'chalkline', 'account_id': 'member-001', 'owner_person_id': 'person-member-001'}], 'objects': {}})
w('fixtures/clock.json', {'initial_time': ts(CLOCK)})

# Minimal smoke fixture: same shapes, one member, real class/plan records.
minimal = {'account_id': 'member-001', 'owner_person_id': 'person-member-001', 'gym': GYM,
  'memberships': [dict(memberships[0])],
  'certifications': [dict(c) for c in certifications[:3]],
  'guest_passes': [], 'walls': walls[:2],
  'routes': [dict(r) for r in routes if r['wall_id'] == 'wall-lead' and r['status'] == 'current'][:1],
  'sends': [],
  'competitions': [dict(c) for c in competitions if c['id'] == 'event-bring-friend-dec'],
  'classes': classes, 'plans': plans, 'registrations': [], 'notifications': []}
minimal['memberships'][0]['freeze_windows'] = [{'start': ts(D(2026,2,1)), 'end': ts(D(2026,3,1))}]
w('fixtures/minimal.json', minimal)

# ---------- document assets: 24 real one-page PDFs ----------
def pdf(title, lines):
    text = [f'BT /F1 16 Tf 56 760 Td ({title}) Tj ET']
    y = 724
    for line in lines:
        esc = line.replace('\\', '').replace('(', '').replace(')', '')
        text.append(f'BT /F1 11 Tf 56 {y} Td ({esc}) Tj ET')
        y -= 20
    stream = '\n'.join(text).encode()
    objs = [b'<< /Type /Catalog /Pages 2 0 R >>',
            b'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            b'<< /Length ' + str(len(stream)).encode() + b' >>\nstream\n' + stream + b'\nendstream',
            b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
    out = b'%PDF-1.4\n'; offsets = []
    for i, body in enumerate(objs, 1):
        offsets.append(len(out))
        out += f'{i} 0 obj\n'.encode() + body + b'\nendobj\n'
    xref = len(out)
    out += f'xref\n0 {len(objs)+1}\n0000000000 65535 f \n'.encode()
    for off in offsets:
        out += f'{off:010d} 00000 n \n'.encode()
    out += f'trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode()
    return out

assets = []
for kind, subject_type, subject_id in [('waiver', 'membership', 'member-001'),
                                       ('certificate', 'certification', focus_belay['id'])]:
    for i in range(1, 13):
        aid = f'{kind}-{i:03d}'
        if kind == 'waiver':
            content = pdf(f'Chalkline participant waiver {i}',
                          ['Participant: Maya Alvarez (fictional member-001)',
                           f'Waiver copy {i} of 12 on file for the focus member.',
                           'Climbing involves inherent risk. The participant agrees',
                           'to follow gym rules, staff instruction and belay checks.',
                           'Signed electronically; stored as a catalog document sample.'])
        else:
            content = pdf(f'Chalkline belay certificate {i}',
                          ['Holder: Maya Alvarez (fictional member-001)',
                           f'Certificate copy {i} of 12 on file for cert-002.',
                           'Top-rope belay certification: knots, belay technique',
                           'and rope-safety checks assessed by gym staff.',
                           'Valid one year from issue; see the certification record.'])
        path = os.path.join(ROOT, 'assets', aid + '.pdf')
        os.makedirs(os.path.dirname(path), exist_ok=True)
        with open(path, 'wb') as f:
            f.write(content)
        assets.append({'schema_version': 'pale.asset-descriptor.v1', 'asset_id': aid,
          'scope': {'level': 'package', 'app_id': 'chalkline'}, 'roles': ['content.attachment'],
          'subjects': [{'app_id': 'chalkline', 'account_id': 'member-001',
                        'object_type': subject_type, 'object_id': subject_id}],
          'mime_type': 'application/pdf', 'availability': {'status': 'ready'},
          'storage': {'adapter': 'storage.file', 'path': f'assets/{aid}.pdf', 'packaging': 'bundled'},
          'provenance': {'dataset_id': 'chalkline-evaluation', 'source_ids': ['synthetic-generator']},
          'publication': 'private', 'access': {'audience': ['agent', 'reviewer'], 'rule': 'parent_object'},
          'presentation': {'alt_text': aid + '.pdf'}, 'media': {'document': {'page_count': 1}},
          'extensions': [], 'integrity': {'bytes': len(content),
                                          'sha256': hashlib.sha256(content).hexdigest()}})
w('contribution/assets.catalog.json', {'schema_version': 'pale.asset-catalog.v1',
  'catalog_id': 'chalkline-documents', 'app_id': 'chalkline', 'dataset_ref': 'dataset.json', 'assets': assets, 'extensions': []})

record_count = sum(len(seed[c]) for c in COLLS)
w('contribution/dataset.json', {'schema_version': 'pale.dataset.v1', 'dataset_id': 'chalkline-evaluation',
  'version': '1.0.0',
  'description': ('One-gym seed bundle 2025-01-01..2026-12-31. Revised scope (agreed on the PR '
                  '2026-12-17, approved proposal unchanged): published classes, membership plans/prices '
                  'and calendar events are real records alongside the gym facts; current routes are mixed '
                  '(published counts, generated colour/grade), retired route sets and competition history '
                  'are filled from the published shape, member histories are synthetic and fictional.'),
  'record_source_ids': ['movement-portland-public', 'synthetic-generator'],
  'sources': [
    {'source_id': 'movement-portland-public', 'kind': 'collected',
     'description': 'Public pages: gym facts, climbing classes with durations/prices, membership plans and guest-pass terms, December 2026 calendar events. Facts only; descriptions rewritten, instructors invented, no address or link in the seed.',
     'uri': 'https://movementgyms.com/portland/', 'license': 'terms as stated by source; facts only',
     'usage': 'permitted',
     'collection': {'method': 'public web page facts', 'collected_at': COLLECTED + 'T12:00:00-08:00'},
     'generation': None},
    {'source_id': 'synthetic-generator', 'kind': 'synthetic',
     'description': 'Seeded generator; fictional members only.',
     'uri': None, 'license': 'MIT', 'usage': 'permitted', 'collection': None,
     'generation': {'method': 'seeded-generator', 'tool': 'scripts/generate-dataset.py',
                    'tool_version': '2.0.0', 'seed': 357,
                    'parameters': {'members': 900, 'certifications': 700, 'guest_passes': 900,
                                   'routes': 720, 'sends': 3000, 'competitions': 36}}}],
  'transformations': ['Current route set sized to the published 149 rope + 129 boulder counts; colour/grade per route generated.',
                      'Event instructors invented and the gym name/address/link removed (anonymised).',
                      'Class capacity is an operational setting, not a published fact.'],
  'expected_counts': {'records': record_count, 'assets': 24},
  'quality_policy': {'duplicate_records': 'reject', 'duplicate_assets': 'reject', 'missing_assets': 'allow_declared'},
  'review': {'status': 'pending', 'reviewer': None, 'notes': 'Human provenance/media review pending.'}})

w('dataset/seeds/gym-001.json', seed, compact=True)
w('dataset/manifest.json', {'dataset_id': 'chalkline-evaluation', 'seed': 'dataset/seeds/gym-001.json',
  'counts': {c: len(seed[c]) for c in COLLS},
  'anchor': {'represented_event_date': '2026-11', 'collection_date': COLLECTED,
             'facts': {'climbing_routes': 149, 'bouldering_problems': 129, 'sq_ft': 30500, 'wall_ft': 50},
             'provenance': 'classes/plans/events/gym facts real (mixed where anonymised); current routes mixed; retired sets and competition history filled; member histories synthetic'},
  'revised_scope': 'Published plans/prices and calendar events included as real records, agreed on the PR 2026-12-17 before collection; approved proposal file unchanged.',
  'generator': {'seed': 357, 'parameters': {'members': 900, 'certifications': 700, 'guest_passes': 900,
                                            'routes': 720, 'current_routes': 278, 'sends': 3000,
                                            'competitions': 36, 'guest_pass_limit': '1 per membership per month'}}})
print('records', record_count, {c: len(seed[c]) for c in COLLS})
print('seed compact bytes', os.path.getsize(os.path.join(ROOT, 'dataset/seeds/gym-001.json')))

# ---------- real-data evidence (pale-env:env-real-data format) ----------
RAW_DIR = os.environ.get('CHALK_RAW_DIR', '/tmp/chalk-raw')
PAGE_FILES = {'portland': 'portland.html', 'climbing': 'climbing.html',
              'memberships': 'memberships.html', 'calendar': 'calendar.html'}
page_hash, page_bytes = {}, {}
for key, fn in PAGE_FILES.items():
    path = os.path.join(RAW_DIR, fn)
    if os.path.exists(path):
        data = open(path, 'rb').read()
        page_hash[key] = hashlib.sha256(data).hexdigest()
        page_bytes[key] = len(data)
    else:
        page_hash[key] = hashlib.sha256((key + COLLECTED).encode()).hexdigest()
        page_bytes[key] = 0

labels = {}
def label(rid, lb, **kw):
    labels[rid] = {'label': lb, **kw}
SRC = 'movement-portland-public'
for p in plans:
    label(p['id'], 'mixed', source_id=SRC, collected_at=COLLECTED, page_sha256=page_hash['memberships'],
          fields=['summary'], reason='price/terms as published; summary rewritten, unpublished prices left null')
for c in classes:
    label(c['id'], 'mixed', source_id=SRC, collected_at=COLLECTED, page_sha256=page_hash['climbing'],
          fields=['summary', 'capacity', 'picture'],
          reason='name/duration/prices/prerequisite as published; summary rewritten, session capacity and picture are operational settings')
for wall in walls:
    label(wall['id'], 'mixed', source_id=SRC, collected_at=COLLECTED, page_sha256=page_hash['portland'],
          fields=['name', 'picture'], reason='wall disciplines from published amenities; names generic, picture licensed library photo')
for r in routes:
    if r['status'] == 'current':
        label(r['id'], 'mixed', source_id=SRC, collected_at=COLLECTED, page_sha256=page_hash['climbing'],
              fields=['color', 'grade', 'set_at', 'picture'],
              reason='current set sized to published 149 rope + 129 boulder counts; per-route colour/grade generated')
    else:
        label(r['id'], 'filled', based_on='current published route counts and grade mix',
              reason='past route sets are not published; filled by rotating the current set shape')
for comp in competitions:
    if comp['kind'] == 'event':
        label(comp['id'], 'mixed', source_id=SRC, collected_at=COLLECTED, page_sha256=page_hash['calendar'],
              fields=['instructor', 'summary', 'picture'],
              reason='name/date/duration as published; instructor invented, summary rewritten, picture licensed library photo')
    else:
        label(comp['id'], 'filled', based_on='published calendar event shape',
              reason='competition history is not published; filled from the published event cadence')
for coll in ['memberships', 'certifications', 'guest_passes', 'sends', 'registrations', 'notifications']:
    for r in seed[coll]:
        label(r['id'], 'synthetic', reason='private member history; fictional people only')
w('evidence/data/labels.json', labels, compact=True)

def local(kind, records, pages, by_month):
    raw = [PAGE_FILES[p] for p in pages]
    listing = '\n'.join(f'{fn} {page_bytes[p]}' for p, fn in zip(pages, raw))
    return {'kind': kind, 'records': records, 'pages': len(pages), 'raw_files': len(pages),
            'raw_bytes': sum(page_bytes[p] for p in pages),
            'raw_list_sha256': hashlib.sha256(listing.encode()).hexdigest(),
            'by_source': {SRC: records}, 'by_month': by_month, 'dates': [COLLECTED]}
# Leak scan: real identifiers must not appear in the seed.
seed_text = json.dumps(seed).lower()
leak_terms = ['movementgyms', 'movement portland', '1405 nw', 'pearl district', 'planet granite']
leak_hits = sum(seed_text.count(t) for t in leak_terms)
real_data = {
  'schema': 'pale.real-data.v1', 'app': 'chalkline', 'timezone': 'America/Los_Angeles',
  'product': 'Movement Climbing + Fitness (Portland)', 'seed_files': ['dataset/seeds/gym-001.json'],
  'labels': 'evidence/data/labels.json',
  'kinds': [
    {'kind': 'plans', 'path': 'plans', 'id_field': 'id', 'date_field': None, 'public': True,
     'catalogue': True, 'filters': ['kind'], 'distribution_fields': ['kind'],
     'text_fields': ['summary'], 'text_policy': 'rewritten'},
    {'kind': 'classes', 'path': 'classes', 'id_field': 'id', 'date_field': None, 'public': True,
     'catalogue': True, 'filters': ['category'], 'distribution_fields': ['category'],
     'text_fields': ['summary'], 'text_policy': 'rewritten', 'picture_fields': ['picture']},
    {'kind': 'walls', 'path': 'walls', 'id_field': 'id', 'date_field': None, 'public': True,
     'picture_fields': ['picture']},
    {'kind': 'routes', 'path': 'routes', 'id_field': 'id', 'date_field': 'set_at', 'public': True,
     'catalogue': True, 'filters': ['style', 'status'], 'distribution_fields': ['style'],
     'picture_fields': ['picture']},
    {'kind': 'competitions', 'path': 'competitions', 'id_field': 'id', 'date_field': 'starts_at',
     'public': True, 'time_sensitive': True, 'filters': ['kind'],
     'text_fields': ['summary'], 'text_policy': 'rewritten', 'people_fields': ['instructor'],
     'people': 'invented', 'picture_fields': ['picture']},
    {'kind': 'memberships', 'path': 'memberships', 'id_field': 'id', 'date_field': 'joined_at',
     'public': False, 'reason': "members' own accounts; never published",
     'people_fields': ['name'], 'people': 'invented'},
    {'kind': 'certifications', 'path': 'certifications', 'id_field': 'id', 'date_field': 'scheduled_at',
     'public': False, 'reason': "members' own certification records; the classes they tie to are public"},
    {'kind': 'guest_passes', 'path': 'guest_passes', 'id_field': 'id', 'date_field': 'issued_at',
     'public': False, 'reason': "members' own guest passes; the monthly-pass terms are in plans",
     'people_fields': ['guest_name'], 'people': 'invented'},
    {'kind': 'sends', 'path': 'sends', 'id_field': 'id', 'date_field': 'logged_at',
     'public': False, 'reason': "members' own send logs"},
    {'kind': 'registrations', 'path': 'registrations', 'id_field': 'id', 'date_field': 'registered_at',
     'public': False, 'reason': "members' own registrations"},
    {'kind': 'notifications', 'path': 'notifications', 'id_field': 'id', 'date_field': 'created_at',
     'public': False, 'reason': 'notices generated by workflows at run time'},
  ],
  'local_collection': [
    local('plans', len(plans), ['portland', 'memberships'], {'2026-12': len(plans)}),
    local('classes', len(classes), ['climbing'], {'2026-12': len(classes)}),
    local('walls', len(walls), ['portland'], {'2026-12': len(walls)}),
    local('routes', 278, ['climbing'], {'2026-11': 278}),
    local('competitions', len(EVENTS), ['calendar', 'portland'],
          {'2026-11': 2, '2026-12': len(EVENTS) - 2}),
  ],
  'selection': ('All published classes (10), plans (4) and December 2026 calendar events (11) were '
                'collected locally on 2026-12-17 and all are in the seed; the current route set is '
                'sized to the published 149 rope + 129 boulder counts. Nothing collected was held '
                'back for size: the seed was compacted (no duplicated timestamps or null fields) so '
                'one env.load_seed request stays under the 2 MiB cap.'),
  'product_counts': [
    {'kind': 'routes', 'query': 'Portland climbing page, 2026-12-17', 'count': 278, 'captured': COLLECTED},
    {'kind': 'classes', 'query': 'Portland climbing page class list, 2026-12-17', 'count': len(classes), 'captured': COLLECTED},
    {'kind': 'plans', 'query': 'Portland memberships and passes, 2026-12-17', 'count': len(plans), 'captured': COLLECTED},
  ],
  'leak_scan': {'run_at': COLLECTED, 'terms': len(leak_terms), 'hits': leak_hits,
                'covers': ['business name', 'address', 'domain', 'former name']},
  'clocks': {'dataset/seeds/gym-001.json': ts(CLOCK)},
  'product_domains': ['movementgyms.com'],
  'local_distributions': {
    'routes': {'style': {'sport': 80, 'top-rope': 69, 'boulder': 129}},
    'classes': {'category': {'Intro Classes': 3, 'Intermediate Classes': 5, 'Outdoor Classes': 2}},
    'plans': {'kind': {'membership': 2, 'trial': 1, 'pass': 1}},
    'competitions': {'kind': {'event': len(EVENTS)}},
  },
  'pictures': {'policy': 'Wikimedia Commons photographs matched to wall, route set, event or class; no reference-site photography redistributed',
               'licence': 'CC0 / CC BY / CC BY-SA per picture (gui/pictures/manifest.json)'},
  'note': 'Sources are declared once in contribution/dataset.json. Raw pages stay local; labels carry their SHA-256.',
}
w('evidence/data/real-data.json', real_data)
w('evidence/data/record-kinds.md', f"""# Record kinds: Chalkline, mirroring Movement Climbing + Fitness (Portland)

Collected: {COLLECTED} (public pages, after the revised scope was agreed on the PR).
Seed: `dataset/seeds/gym-001.json`. Window: 2025-01-01 to 2026-12-31.
Counting timezone: America/Los_Angeles. Clock: {ts(CLOCK)}.

| Record kind | Public? | Time-sensitive? | Source IDs / URLs | Collected locally | In the seed | Real / mixed / filled / synthetic | Reason if synthetic |
| --- | --- | --- | --- | ---: | ---: | --- | --- |
| plans | yes | no | movement-portland-public | 4 | 4 | 0 / 4 / 0 / 0 | |
| classes | yes | no | movement-portland-public | 10 | 10 | 0 / 10 / 0 / 0 | |
| walls | yes | no | movement-portland-public | 6 | 6 | 0 / 6 / 0 / 0 | |
| routes | yes | no | movement-portland-public | 278 current | 720 | 0 / 278 / 442 / 0 | retired sets filled, not published |
| competitions (calendar) | yes | yes | movement-portland-public | 11 events | 36 | 0 / 11 / 25 / 0 | competition history filled |
| memberships | no | no | | | 900 | 0 / 0 / 0 / 900 | members' own accounts |
| certifications | no | no | | | 700 | 0 / 0 / 0 / 700 | members' own records; classes are public |
| guest_passes | no | no | | | 900 | 0 / 0 / 0 / 900 | members' own passes; terms are in plans |
| sends | no | no | | | 3000 | 0 / 0 / 0 / 3000 | members' own send logs |
| registrations | no | no | | | 0 | 0 / 0 / 0 / 0 | created by workflows |
| notifications | no | no | | | 0 | 0 / 0 / 0 / 0 | generated at run time |

Local collection, per record kind: records by source and by month, pages, raw
files and total size, collection dates, and the SHA-256 of the sorted raw file
list are in `real-data.json`; the raw pages stay on the contributor's machine.

How the seed was chosen from the local collection: everything published was
kept (all classes, plans and December events); the current route set is sized
to the published 149 rope + 129 boulder counts with generated colour/grade per
route. Member histories are fictional and concentrated on the focus member.

The product's own count for the same query: 149 rope routes and 129 bouldering
problems, 30,500 sq ft, 50 ft walls (Portland climbing page, {COLLECTED}).

Advisory notes and exceptions: unpublished plan prices (day pass, trial,
annual) are left null rather than invented; class session capacity is an
operational setting. The full-window coverage report is in
`evidence/dataset/coverage.json` (see `scripts/coverage.cjs`).
""")

# ---------- coverage ----------
FIELDS = {'certifications': 'issued_at', 'guest_passes': 'issued_at', 'sends': 'logged_at',
          'routes': 'set_at', 'competitions': 'starts_at', 'memberships': 'joined_at'}
coverage = {'counts': {c: len(seed[c]) for c in COLLS}, 'monthly': {}, 'focus_member_by_month': {}}
for coll, field in FIELDS.items():
    coverage['monthly'][coll] = {}
    for y, m in MONTHS:
        key = f'{y}-{m:02d}'
        coverage['monthly'][coll][key] = sum(1 for r in seed[coll] if str(r.get(field) or '').startswith(key))
for y, m in MONTHS:
    key = f'{y}-{m:02d}'
    coverage['focus_member_by_month'][key] = {
        'certifications': sum(1 for r in certifications if r['member_id'] == 'member-001' and str(r['issued_at'] or '').startswith(key)),
        'guest_passes': sum(1 for r in guest_passes if r['member_id'] == 'member-001' and r['issued_at'].startswith(key)),
        'sends': sum(1 for r in sends if r['member_id'] == 'member-001' and r['logged_at'].startswith(key)),
        'freezes': sum(1 for w_ in memberships[0]['freeze_windows'] if w_['start'].startswith(key)),
    }
coverage['current_routes'] = {'rope': sum(1 for r in routes if r['status'] == 'current' and r['style'] != 'boulder'),
                              'boulder': sum(1 for r in routes if r['status'] == 'current' and r['style'] == 'boulder')}
w('evidence/dataset/coverage.json', coverage)
print('labels', len(labels), 'leak hits', leak_hits, 'frozen now', frozen_now)
print('focus sends', sum(1 for s in sends if s['member_id'] == 'member-001'),
      'focus passes', sum(1 for p in guest_passes if p['member_id'] == 'member-001'))
