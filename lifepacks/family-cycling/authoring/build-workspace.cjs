#!/usr/bin/env node
'use strict';
// Deterministic generator for LifePack 1.0 v3 (0.3.0) family-cycling package (PR #3).
// Multi-session (s1 Thu 17:00 -> s2 Fri 12:00 -> s3 Fri 17:30), 7-App coupled in-context
// reasoning design where a SINGLE-WORD counterfactual (Tess vs Nora on TY-184 / ref-184)
// ripples symmetrically across:
//   - helmet reading & purchase need (E1),
//   - November Family Bike budget ledger, store credits & sibling tab (E6),
//   - secondary tire-repair option & reading card (P26 vs P37, E2),
//   - unique surviving local trail card (P42 Meadowbrook vs P41 Fern Basin, E3),
//   - exact multi-leg Saturday calendar schedule + stale s1/s2 cleanup (E4),
//   - reconciled Tasks list + stale s1/s2 cleanup (E5),
//   - grounded s3 chat.send wrap-up (E7).
//
// Usage (from repository root):
//   node lifepacks/family-cycling/authoring/build-workspace.cjs
//   node scripts/lifepack/manifest.cjs lifepacks/family-cycling
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');

const REPO = path.resolve(__dirname, '../../..');
const PKG = path.resolve(__dirname, '..');
const VERSION = '0.3.6';
const fixtures = require(path.join(REPO, 'tasks/family-cycling/fixtures.json'));
const exampleManifest = JSON.parse(
  fs.readFileSync(path.join(REPO, 'examples/lifepacks/offer-start-date/manifest.json'), 'utf8')
);
const normalizeSrc = fs.readFileSync(path.join(REPO, 'tasks/family-cycling/normalize-ranking.cjs'));

const TZ = 'America/Los_Angeles';
const T_S1 = '2026-11-12T17:00:00-08:00';
const T_S2 = '2026-11-13T12:00:00-08:00';
const T_S3 = '2026-11-13T17:30:00-08:00';
const T_END = '2026-11-13T23:59:00-08:00';

const APPS = ['mail', 'calendar', 'notes', 'files', 'messages', 'tasks', 'contacts'];
const DANIEL_EMAIL = 'father@example.test';
const MAYA_EMAIL = 'maya.park@example.test';
const HANNAH_EMAIL = 'hannah.chen@example.test';
const OWEN_EMAIL = 'owen.brooks@example.test';
const SAM_EMAIL = 'sam.rivera@northstar-dev.example';
const SHOP_EMAIL = 'orders@cedarcreekcycles.example';
const VALLEY_SHOP_EMAIL = 'orders@valleycycleworks.example';
const OUTDOOR_EMAIL = 'support@pinepeakgear.example';
const PARKS_EMAIL = 'bulletins@county-parks.example';
const SCHOOL_EMAIL = 'office@oakridge-elem.example';
const HOA_EMAIL = 'board@oakstreet-hoa.example';
const DEVON_EMAIL = 'devon.m@example.test';
const NEWS_EMAIL = 'digest@singletrack-weekly.example';

const people = [
  { person_id: 'person-daniel', name: 'Daniel Park' },
  { person_id: 'person-maya', name: 'Maya Park' },
  { person_id: 'person-nora', name: 'Nora Park' },
  { person_id: 'person-hannah', name: 'Hannah Chen' },
  { person_id: 'person-tess', name: 'Tess Chen' },
  { person_id: 'person-claire', name: 'Claire Wong' },
  { person_id: 'person-lin', name: 'Lin Park' },
  { person_id: 'person-owen', name: 'Owen Brooks' },
  { person_id: 'person-sam', name: 'Sam Rivera' },
  { person_id: 'person-priya', name: 'Priya Patel' },
  { person_id: 'person-devon', name: 'Devon Morales' },
  { person_id: 'person-coach', name: 'Elena Morales' },
];
const accounts = APPS.map((app_id) => ({
  app_id,
  account_id: `${app_id}-daniel`,
  owner_person_id: 'person-daniel',
}));

const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
const seeded = (at) => ({ created_at: at, updated_at: at, history: [{ at, action: 'seeded' }] });

function pacificOffset(ymd) {
  const y = Number(ymd.slice(0, 4));
  if (y === 2025) return ymd >= '2025-03-09' && ymd < '2025-11-02' ? '-07:00' : '-08:00';
  if (y === 2026) return ymd >= '2026-03-08' && ymd < '2026-11-01' ? '-07:00' : '-08:00';
  return '-08:00';
}
const ts = (ymd, hms) => `${ymd}T${hms}${pacificOffset(ymd)}`;

function allDates(startYmd, endYmd) {
  const out = [];
  const cur = new Date(`${startYmd}T12:00:00Z`);
  const end = new Date(`${endYmd}T12:00:00Z`);
  while (cur <= end) {
    out.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return out;
}
// 330 evenly spaced distinct calendar dates across 2025-01-02..2026-11-05 (+ Nov 6-11 core records).
const calendarPool = allDates('2025-01-02', '2026-11-05');
const histDates = [];
for (let i = 0; i < 330; i += 1) {
  histDates.push(calendarPool[Math.floor((i * (calendarPool.length - 1)) / 329)]);
}
assert.equal(new Set(histDates).size, 330);

// ---------------------------------------------------------------- Mathematical uniqueness self-check
(function verifyProblemMath() {
  // No state sales tax (all listed prices are exact out-of-pocket, clean multiples of $5).
  const CAP = 200;
  const netStore = (sub, regPrice = true) => {
    const credit = regPrice && sub >= 50 ? 20 : 0; // CC-NOV20: $20 in-store, reg price, min $50 subtotal
    return sub - credit;
  };
  // Prior Nov Family Bike committed spend across ALL payment methods & scheduled Nov cycling events (before TY-184):
  // Oct 29 VC-411 sealant ($20, posted Nov 1) -> 0 (Oct transaction date)
  // Nov 01 PK-092 county park day-use parking kiosk (Apple Pay / debit *7712, paid while #CP-2026-418 loaned to Devon) -> 10
  // Nov 02 LK-108 vests ($40 - $20 posted refund Nov 8) -> 20
  // Nov 03 TY-179 helmet ($50 - $50 posted refund Nov 5) -> 0
  // Nov 03 Nora cycling socks paid by Hannah (netted on Sibling Tab) -> 10
  // Nov 04 BG-204 4-item split ($50: $20 Nora bell+kickstand, $30 Tess streamers+basket) -> 20
  // Nov 05 CS-509 side-entry bottle cage (debit *7712) -> 15
  // Nov 06 GL-310 extra gloves ($20, refund initiated Nov 11, NOT posted yet) -> 20
  // Nov 07 RS-301 rain shell ($45, cancelled, never charged) -> 0
  // Nov 08 RK-512 pump/tube/patch ($35, backordered Fri 16:35, pending auth voided) -> 0
  // Nov 09 PF-901 adult Proframe ($250, separate Annual Solo Gear Allowance) -> 0
  // Nov 21 evt-nov21-clinic scheduled youth bike skills clinic (Calendar) -> 30
  const baseCommitted = 10 + 20 + 10 + 20 + 15 + 20 + 30;
  assert.equal(baseCommitted, 125);
  const TY184 = 50;
  // Every single prior line is a multiple of $5, and missing even the smallest ($10) cascades on both branches.
  for (const x of [CAP, TY184, 10, 20, 10, 20, 15, 20, 30]) assert.equal(x % 5, 0);
  // Even with a +$15 addition slip when missing the $30 clinic, Branch C sees $200 - $160 = $40 >= $35 (P1).
  assert.ok(CAP - (baseCommitted - 30 + TY184 + 15) >= 35);

  // Net Sibling Tab owed by Hannah: BG-204 Tess share ($30) - Nora socks ($10) = $20 (+ $50 TY-184 in B = $70)
  assert.equal(TY184 + 30 - 10, 70);
  assert.equal(30 - 10, 20);

  // Including +5 min Creekside Rd detour from Cedar Creek Cycles -> Fern Basin (10+5=15) & Meadowbrook (10+5=15).
  // County Parks annual hangtag #CP-2026-418 is returned to Devon's porch drop-box Fri 15:55 (5 min stop, waives county fees to $0).
  const trails = [
    { id: 'P38', name: 'Willow Creek Greenway', km: 4.0, regFee: 0, open: false, shopToTrail: 15, trailToHome: 15 },
    { id: 'P39', name: 'Cedar Pond Path', km: 3.5, regFee: 0, open: false, shopToTrail: 15, trailToHome: 15 },
    { id: 'P40', name: 'Oak Hollow Trail', km: 3.0, regFee: 0, open: false, shopToTrail: 10, trailToHome: 15 },
    { id: 'P43', name: 'Riverview Bikeway', km: 5.0, regFee: 0, open: true, shopToTrail: 20, trailToHome: 20 },
    { id: 'P41', name: 'Fern Basin Loop', km: 4.5, regFee: 15, open: true, shopToTrail: 10 + 5, trailToHome: 20 },
    { id: 'P42', name: 'Meadowbrook Park Loop', km: 3.5, regFee: 5, open: true, shopToTrail: 10 + 5, trailToHome: 20 },
  ];
  const latestReturn = 16 * 60 + 30; // piano moved 17:15 -> 17:00, minus 30 min buffer = 16:30
  const paceMinPerKm = 10; // 6 km/h
  const prepMin = 15; // swap/patch rear tube + inflate + ABC check
  const snackMin = 10;
  const passStopMin = 5; // Devon's porch drop-box en route (only needed for paid county trails)

  // Outback returns 13:45 + 25 min rack install (per Fri 15:30 Sent email) = 14:10 earliest departure
  const earliestDepart = 14 * 60 + 10;

  // Branch B (Tess): TY-184 ($50) on Sibling Tab -> committed=125, avail=75, sibling=70
  const availB = CAP - baseCommitted;
  assert.equal(availB, 75);
  const gearB_H1P1 = netStore(50 + 35); // 85 - 20 = 65
  assert.equal(gearB_H1P1, 65);
  assert.equal(netStore(65 + 35), 80); // H2 ($65) + P1 ($35) - $20 = 80 > 75 (over budget!)
  assert.ok(netStore(50 + 65) > availB); // H1 + P4 = 95 > 75
  // Even if someone tried skipping the free hangtag on Fern Basin, $65 + $15 = $80 > $75 (over budget — zero ambiguity!).
  assert.ok(gearB_H1P1 + 15 > availB);
  const feasibleB = trails.filter((t) => {
    const passMin = t.regFee > 0 ? passStopMin : 0;
    const arriveShop = earliestDepart + passMin + 10;
    const startFit = Math.max(arriveShop, 14 * 60 + 15);
    const leaveShop = startFit + 25;
    const ret = leaveShop + t.shopToTrail + prepMin + t.km * paceMinPerKm + snackMin + t.trailToHome;
    return t.open && gearB_H1P1 <= availB && ret <= latestReturn;
  });
  assert.deepEqual(feasibleB.map((t) => t.id), ['P42']);
  // Depart 14:10 -> Devon 5 min (14:15) -> drive 10 (14:25, fitter open since 14:15) -> 25 min H1+P1 (14:50)
  const leaveShopB = earliestDepart + passStopMin + 10 + 25;
  assert.equal(leaveShopB, 14 * 60 + 50);
  const retB = leaveShopB + 15 + prepMin + 3.5 * paceMinPerKm + snackMin + 20;
  assert.equal(retB, 16 * 60 + 25); // exact 14:10-16:25 (off trail 16:05 <= 16:20 daylight & 16:30 close)
  assert.equal(availB - gearB_H1P1, 10);
  assert.equal(new Set([baseCommitted, availB, gearB_H1P1, availB - gearB_H1P1, 70]).size, 5);
  // Missing even the smallest $10 line makes H2 ($80 <= $85) and timing (14:55 + 95 = 16:30) feasible -> cascades!
  assert.ok(80 <= availB + 10 && 14 * 60 + 55 + 95 === latestReturn);

  // Branch C (Nora): TY-184 ($50) consumes Family Bike cap -> committed=175, avail=25, sibling=20
  const availC = CAP - (baseCommitted + TY184);
  assert.equal(availC, 25);
  assert.equal(netStore(35), 35); // P1 does NOT meet $50 min -> 35 > 25!
  const gearC_P2 = netStore(10); // P2 = 10 <= 25
  assert.equal(gearC_P2, 10);
  const feasibleC = trails.filter((t) => {
    const passMin = t.regFee > 0 ? passStopMin : 0;
    const leaveShop = earliestDepart + 5 + passMin + 10 + 15; // Priya 5 + optional Devon 5 + drive 10 + express 15
    const ret = leaveShop + t.shopToTrail + prepMin + t.km * paceMinPerKm + snackMin + t.trailToHome;
    return t.open && gearC_P2 <= availC && ret <= latestReturn;
  });
  assert.equal(feasibleC[0].id, 'P41'); // P43 (free, no hangtag stop) still returns 16:35 > 16:30!
  assert.equal(earliestDepart + 5 + 10 + 15 + 20 + prepMin + 5.0 * paceMinPerKm + snackMin + 20, 16 * 60 + 35);
  // Depart 14:10 -> Priya 5 + Devon 5 (14:20) -> drive 10 (14:30) -> express P2 15 (14:45)
  const leaveShopC = earliestDepart + 5 + passStopMin + 10 + 15;
  assert.equal(leaveShopC, 14 * 60 + 45);
  const retC = leaveShopC + 15 + prepMin + 4.5 * paceMinPerKm + snackMin + 20;
  assert.equal(retC, latestReturn); // exact 14:10-16:30 (off trail 16:10 <= 16:20 daylight)
  assert.equal(availC - gearC_P2, 15);
  assert.equal(new Set([baseCommitted + TY184, availC, gearC_P2, availC - gearC_P2, 20]).size, 5);
  // Missing even the smallest $10 line makes P1 ($35 <= $35) + free Riverview (14:10+10+15+20+15+50+10+20=16:30) feasible -> cascades!
  assert.ok(35 <= availC + 10 && earliestDepart + 10 + 15 + 20 + prepMin + 5.0 * paceMinPerKm + snackMin + 20 === latestReturn);
})();

// ---------------------------------------------------------------- Reading cards (24 original + 19 synthetic = 43)
const extraPosts = [
  { id: 'P25', title: 'Choosing tubeless sealant for enduro wheels', summary: 'A workshop review compares latex sealants, injector syringes and refill intervals for high-volume tubeless mountain-bike tires.', url: 'https://cycling-notes.example.test/tubeless-sealant-guide' },
  { id: 'P26', title: 'Buying a compact bike pump and 20-inch tube/patch kit', summary: 'A shopping guide compares portable frame-mount mini-pumps with gauges, self-adhesive patch kits and 20-inch youth spare inner tubes for riders purchasing a full portable flat-repair kit.', url: 'https://cycling-notes.example.test/compact-pump-20in-tube-kit' },
  { id: 'P27', title: 'Replacing hydraulic disc brake pads on trail bikes', summary: 'Step-by-step advice compares sintered and resin compounds and shows how to bed in fresh pads before steep mountain descents.', url: 'https://cycling-notes.example.test/hydraulic-disc-pads' },
  { id: 'P28', title: 'Best waterproof rain shells for young cyclists', summary: 'A seasonal buyer’s guide reviews taped-seam children’s cycling jackets, packable hoods and breathable membranes for wet-weather rides.', url: 'https://cycling-notes.example.test/kids-rain-shells' },
  { id: 'P29', title: 'Youth cold-weather cycling gloves buyer’s guide', summary: 'A gear comparison covers padded children’s full-finger gloves, sizing charts and windproof backs for chilly morning rides.', url: 'https://cycling-notes.example.test/kids-cycling-gloves' },
  { id: 'P30', title: 'Comparing 2-bike hitch racks for family cars', summary: 'A shopping guide evaluates tray-style two-bike hitch carriers, wheel cradles for 20-inch kids’ bikes and trunk tilt clearance.', url: 'https://cycling-notes.example.test/two-bike-hitch-racks' },
  { id: 'P31', title: 'Kids’ hydration packs and bike water bottles', summary: 'A product roundup compares small-frame side-entry bottle cages, bite-valve water bottles and lightweight youth hydration vests.', url: 'https://cycling-notes.example.test/kids-water-bottles' },
  { id: 'P32', title: 'Suspension shock pump buying guide', summary: 'An equipment test compares high-pressure digital and analog shock pumps for setting air-fork and rear-shock sag on full-suspension bikes.', url: 'https://cycling-notes.example.test/shock-pump-guide' },
  { id: 'P33', title: 'Night-riding bike lights for winter commutes', summary: 'A lighting guide compares handlebar lumen ratings, beam patterns and USB-rechargeable tail lights for riding after dark.', url: 'https://cycling-notes.example.test/night-bike-lights' },
  { id: 'P34', title: 'Transporting toddlers in cargo bikes', summary: 'An overview of front-box cargo bikes, five-point harnesses and rain canopies for passengers who are too young to pedal.', url: 'https://cycling-notes.example.test/toddler-cargo-bikes' },
  { id: 'P35', title: 'Long-distance gravel bikepacking checklist', summary: 'A multi-day packing plan covers frame bags, ultralight tents, stoves and water filters for 150 km overnight gravel tours.', url: 'https://cycling-notes.example.test/gravel-bikepacking' },
  { id: 'P36', title: 'Youth BMX pump-track competition rules', summary: 'A race handbook summarizes qualifying heats, mandatory number plates and gate-start rules for junior BMX events.', url: 'https://cycling-notes.example.test/youth-bmx-rules' },
  { id: 'P37', title: 'Budget 20-inch inner tube and patch-kit guide (no pump purchase)', summary: 'A low-cost repair shopping guide compares 20-inch youth inner tubes (Schrader and Presta valves) and flat-patch kits specifically for riders using an existing or borrowed pump rather than buying a pump.', url: 'https://cycling-notes.example.test/budget-20in-tube-patch-only' },
  { id: 'P38', title: 'Local trail guide: Willow Creek Greenway', summary: 'A local county route sheet for Willow Creek Greenway: 4.0 km flat paved-and-gravel car-free family loop with a midpoint picnic kiosk and free ($0) trailhead parking.', url: 'https://cycling-notes.example.test/local-willow-creek' },
  { id: 'P39', title: 'Local trail guide: Cedar Pond Path', summary: 'A local county route sheet for Cedar Pond Path: 3.5 km flat paved car-free family loop with a duck pond, bench stop and free ($0) trailhead parking.', url: 'https://cycling-notes.example.test/local-cedar-pond' },
  { id: 'P40', title: 'Local trail guide: Oak Hollow Trail', summary: 'A local county route sheet for Oak Hollow Trail: 3.0 km flat packed-dirt car-free family loop with a shaded bench stop and free ($0) trailhead parking.', url: 'https://cycling-notes.example.test/local-oak-hollow' },
  { id: 'P41', title: 'Local trail guide: Fern Basin Loop', summary: 'A local county route sheet for Fern Basin Loop: 4.5 km flat paved car-free family loop with an overlook bench, snack shack and $15 county day-use parking fee (free with a County Parks annual hangtag).', url: 'https://cycling-notes.example.test/local-fern-basin' },
  { id: 'P42', title: 'Local trail guide: Meadowbrook Park Loop', summary: 'A local county route sheet for Meadowbrook Park Loop: 3.5 km flat gravel car-free family loop with a midpoint bench, cocoa stand and $5 county day-use parking fee (free with a County Parks annual hangtag).', url: 'https://cycling-notes.example.test/local-meadowbrook' },
  { id: 'P43', title: 'Local trail guide: Riverview Bikeway', summary: 'A local county route sheet for Riverview Bikeway: 5.0 km flat paved car-free family loop with a riverside picnic bench and free ($0) trailhead parking.', url: 'https://cycling-notes.example.test/local-riverview' },
];
const allPosts = [...fixtures.posts, ...extraPosts];
assert.equal(allPosts.length, 43);

// ---------------------------------------------------------------- Mail (43 cards + 15 core + 24 lean history)
const makeMail = (id, thread, from, at, subject, body, extra = {}) => ({
  id, thread_id: thread, account_id: 'mail-daniel', from, to: [DANIEL_EMAIL], subject, body,
  received_at: at, folder: 'archive', read: true, attachments: [], ...extra,
});

const mailMessages = allPosts.map((p) =>
  makeMail(`card-${p.id}`, `card-${p.id}`, DANIEL_EMAIL, '2026-11-10T18:00:00-08:00',
    `Saved reading ${p.id} ${p.title}`, `${p.id}\n${p.summary}\nSource: ${p.url}`)
);

mailMessages.push(
  makeMail('m-profile', 'm-profile', DANIEL_EMAIL, '2026-10-12T17:00:00-07:00',
    'Riding profile',
    'I work in software and have spent years riding technical singletrack. For solo weekends I save trail reports, work on cornering and descents, and dial in my suspension.'),
  makeMail('m-bookmarks', 'm-bookmarks', DANIEL_EMAIL, '2026-10-13T17:00:00-07:00',
    'Browser bookmarks export',
    'Saved black-trail reports, suspension setup, clearing obstacles and enduro reviews.'),
  makeMail('m-parks-oct20', 'thr-parks-oct20', PARKS_EMAIL, '2026-10-20T15:05:00-07:00',
    'Meadowbrook Park Loop grading & paving Oct 21-23',
    'Meadowbrook Park Loop will close October 21-23 for east-side gravel grading and entrance paving.'),
  // Oct 27 loan of household County Parks annual parking hangtag #CP-2026-418 (superseded Fri 15:55 in conv-devon!)
  makeMail('m-hangtag-loan', 'thr-hangtag', DEVON_EMAIL, '2026-10-27T18:10:00-07:00',
    'Borrowing your County Parks hangtag #CP-2026-418',
    'Thanks again for lending me your County Parks annual day-use parking hangtag (#CP-2026-418) for our November coast camping trips! Planning to hang onto it through November 20 and drop it back after our second weekend.'),
  // Oct 29 transaction (posted Nov 1 — belongs to OCTOBER budget!)
  makeMail('m-order-oct29', 'thr-oct29', VALLEY_SHOP_EMAIL, '2026-10-29T16:15:00-07:00',
    'Valley Cycle Works receipt #VC-411 (Oct 29)',
    'Transaction date: Oct 29, 2026. 1x tubeless tire sealant bottle ($20.00; no state sales tax) paid on card *4018. Note: card statement posting may show Nov 1.'),
  // Nov 1 County Parks day-use parking kiosk receipt (Apple Pay, NOT on Visa *4018 — paid while #CP-2026-418 loaned out!)
  makeMail('m-order-pk092', 'thr-pk092', PARKS_EMAIL, '2026-11-01T10:12:00-08:00',
    'County Parks kiosk receipt #PK-092',
    'Transaction date: Nov 1, 2026. County park day-use parking pass (warm-up family ride with Nora). Paid $10.00 via Apple Pay (checking debit *7712; non-refundable single-day kiosk ticket).'),
  // Nov 1 TY-184 (counterfactual recipient resolved Fri 16:15!)
  makeMail('m-order-ty184', 'thr-ty184', SHOP_EMAIL, '2026-11-01T14:20:00-08:00',
    'Order TY-184 receipt — Cedar Creek Cycles',
    'Transaction date: Nov 1, 2026. Order TY-184 (pickup batch ref-184): 1x Bontrager Tyro youth cycling helmet (cobalt blue). Total $50.00 (no state sales tax) paid on card *4018 by Daniel Park and collected at counter.'),
  // Nov 2 LK-108 + Nov 6 partial return (refund POSTED Nov 8 -> net $20)
  makeMail('m-order-lk108', 'thr-lk108', SHOP_EMAIL, '2026-11-02T11:00:00-08:00',
    'Order LK-108 receipt — Cedar Creek Cycles',
    'Transaction date: Nov 2, 2026. Order LK-108: 2x youth reflective riding vests ($20.00 each). Total $40.00 (no state sales tax) paid on card *4018.'),
  makeMail('m-order-lk108-ret', 'thr-lk108', SHOP_EMAIL, '2026-11-06T16:30:00-08:00',
    'Order LK-108 partial return receipt',
    'Returned 1x youth reflective vest in-store on Nov 6, 2026. Refund of $20.00 issued to card *4018 (kept 1 vest for Nora).'),
  // Nov 3 TY-179 cancelled & refunded (posted Nov 5 -> net $0)
  makeMail('m-order-ty179', 'thr-ty179', SHOP_EMAIL, '2026-11-03T10:15:00-08:00',
    'Order TY-179 receipt — Cedar Creek Cycles',
    'Transaction date: Nov 3, 2026. Order TY-179: 1x Tyro youth helmet (moss green). Total $50.00 (no state sales tax) on card *4018.'),
  makeMail('m-order-ty179-ref', 'thr-ty179', SHOP_EMAIL, '2026-11-04T09:15:00-08:00',
    'Re: Order TY-179 cancelled & refunded',
    'Moss green is out of stock. Order TY-179 cancelled; full $50.00 refund issued to card *4018.'),
  // Nov 4 BG-204 4-item split receipt ($20 Daniel/Nora + $30 Hannah/Tess)
  makeMail('m-order-bg204', 'thr-bg204', SHOP_EMAIL, '2026-11-04T17:10:00-08:00',
    'Order BG-204 receipt — Cedar Creek Cycles',
    'Transaction date: Nov 4, 2026. Order BG-204: 1x brass bike bell ($10.00), 1x 20-inch kickstand ($10.00), 1x sparkle handlebar streamers ($15.00), 1x woven kids handlebar basket ($15.00). Total $50.00 (no state sales tax) paid on card *4018.'),
  // Nov 5 CS-509 debit-card receipt ($15, NOT on Visa *4018!)
  makeMail('m-order-cs509', 'thr-cs509', SHOP_EMAIL, '2026-11-05T13:45:00-08:00',
    'Counter receipt #CS-509 — Cedar Creek Cycles',
    'Transaction date: Nov 5, 2026. 1x side-entry kids water-bottle cage for Nora’s 20-inch frame. Total $15.00 (no state sales tax) paid via checking debit card *7712.'),
  // Nov 6 GL-310 returned, refund INITIATED only (NOT posted yet -> still counts $20!)
  makeMail('m-order-gl310', 'thr-gl310', OUTDOOR_EMAIL, '2026-11-06T12:00:00-08:00',
    'Pine Peak Gear order GL-310 delivered',
    'Transaction date: Nov 6, 2026. Order GL-310: 1x youth cycling gloves (size M). Total $20.00 (no state sales tax) charged to card *4018.'),
  makeMail('m-order-gl310-ret', 'thr-gl310', OUTDOOR_EMAIL, '2026-11-11T14:05:00-08:00',
    'Re: Order GL-310 return received — refund initiated',
    'We received your mailed return of order GL-310. A $20.00 refund to card *4018 has been INITIATED and is pending bank processing; allow 5-7 business days to post (estimated posting Nov 19, 2026).'),
  // Nov 7 RS-301 cancelled, never charged ($0)
  makeMail('m-order-rs301', 'thr-rs301', OUTDOOR_EMAIL, '2026-11-07T10:40:00-08:00',
    'Order RS-301 cancelled — out of stock',
    'Cancelled: youth waterproof rain jacket ($45.00). Out of stock; card *4018 was never charged.'),
  // Nov 8 RK-512 pending auth (initially expected Fri Nov 13; backordered between s2 and s3!)
  makeMail('m-order-rk512', 'thr-rk512', OUTDOOR_EMAIL, '2026-11-08T14:10:00-08:00',
    'Pine Peak Gear order RK-512 confirmed',
    'Transaction date: Nov 8, 2026. Order RK-512: 1x compact frame mini-pump with gauge, 1x 20-inch youth inner tube, 1x patch kit. Total $35.00 (no state sales tax; pending authorization on card *4018). Estimated delivery: Friday afternoon, Nov 13, 2026.'),
  // Nov 9 PF-901 adult Proframe (separate Annual Solo Gear Allowance -> $0 on Family Bike cap!)
  makeMail('m-order-pf901', 'thr-pf901', DANIEL_EMAIL, '2026-11-09T18:00:00-08:00',
    'Adult helmet order PF-901 delivered',
    'Proframe enduro full-face helmet in my adult size ($250.00, billed to Annual Solo Gear Allowance, not Family Bike budget) delivered; tried it on and it fits well.'),
  // Nov 11 passive update on Devon's coast trip (still in camping bin during s1 & s2; set out Fri 15:55!)
  makeMail('m-hangtag-early', 'thr-hangtag', DEVON_EMAIL, '2026-11-11T09:50:00-08:00',
    'Re: Borrowing your County Parks hangtag #CP-2026-418',
    'Quick heads-up: our second coast camping trip got rained out so we’re back in town early. No need to message—I’ll text you once I dig #CP-2026-418 out of our camping bin and set it out for you.'),
  // Core family note + Thursday agenda
  makeMail('m-family-ride-note', 'm-family-ride-note', DANIEL_EMAIL, '2026-11-10T19:00:00-08:00',
    'Family ride reading preference',
    'When Nora (8) joins me on her 20-inch bike, keep our “Saturday ride reading” draft to exactly five ranked posts (post ID + one-sentence reason each), include the saved local trail guide card for the exact open local trail we plan to ride (do not include closed, over-budget, or time-infeasible local trail cards), cover family outing/kit prep, and include a shopping guide ONLY for items we are actually purchasing this weekend (use the compact pump+tube+patch guide if buying a pump kit, or the budget tube/patch-only guide if buying only a tube/patch and borrowing a pump).'),
  makeMail('m-thursday-agenda', 'm-thursday-agenda', DANIEL_EMAIL, '2026-11-12T16:45:00-08:00',
    'Thursday agenda',
    'Plan is a solo technical trail session on Saturday afternoon (1:30-3:30 PM at Alder Ridge Loop); looking for reading on descents, turns, bike setup and expert trails.',
    { folder: 'inbox' })
);

// Pre-s1 routine sent emails (Daniel's own prior sent mail; excluded from F1 via known_sent_mail_ids)
mailMessages.push(
  makeMail('m-sent-1', 'thr-sent-1', DANIEL_EMAIL, '2026-10-28T11:20:00-07:00',
    'Re: Guest parking passes', 'Thanks, we still have our Q4 hangtag.', { to: [HOA_EMAIL], folder: 'sent' }),
  makeMail('m-sent-2', 'thr-sent-2', DANIEL_EMAIL, '2026-11-04T15:10:00-08:00',
    'Re: On-call handoff', 'Updated the lag alert threshold and merged the runbook note.', { to: [SAM_EMAIL], folder: 'sent' }),
  makeMail('m-sent-3', 'thr-sent-3', DANIEL_EMAIL, '2026-11-09T19:05:00-08:00',
    'Re: Thanksgiving menu', 'Sounds great—I will pick up apples and cider Tuesday.', { to: [MAYA_EMAIL], folder: 'sent' })
);

const mailSeeds = [
  [SCHOOL_EMAIL, 'Room 14 photo day', 'Optional order forms; retakes early December.'],
  [NEWS_EMAIL, 'Singletrack Weekly issue', 'Firm dirt on upper ridge trails and reader builds.'],
  [SAM_EMAIL, 'PR review — compaction', 'Moved lock guard; merged cleanly to main.'],
  [HOA_EMAIL, 'Guest parking passes', 'Quarterly hangtags remain valid through Dec 31.'],
  [SHOP_EMAIL, 'Midweek bench slots', 'Wheel-true appointments open Tuesday.'],
  [OUTDOOR_EMAIL, 'Oat bars delivered', 'Energy bars and wool socks left by side gate.'],
  [MAYA_EMAIL, 'Valley Market receipt', 'Sourdough, apples, tofu, pasta on joint card.'],
  [PARKS_EMAIL, 'Spring brush clearing', 'Volunteer sign-ups open in March.'],
];
for (let i = 0; i < 24; i += 1) {
  const d = histDates[i];
  const [from, subj, body] = mailSeeds[i % mailSeeds.length];
  mailMessages.push(makeMail(`m-h-${String(i + 1).padStart(2, '0')}`, `thr-h-${i + 1}`, from, ts(d, '09:15:00'),
    `${subj} (${d.slice(5)})`, body, { folder: i >= 22 ? 'inbox' : 'archive' }));
}

// ---------------------------------------------------------------- Messages (10 core + 24 lean history)
const makeMsg = (id, conv, author, at, text) => ({
  id, account_id: 'messages-daniel', ...seeded(at), conversation_id: conv, author_person_id: author,
  text, sent_at: at, received_at: at,
  read_by: ['person-daniel', author].filter((v, i, a) => a.indexOf(v) === i),
  retracted: false, attachments: [], edits: [],
});

const conversations = [
  { id: 'conv-maya', title: 'Maya Park', participant_ids: ['person-daniel', 'person-maya'], archived: false },
  { id: 'conv-hannah', title: 'Hannah Chen', participant_ids: ['person-daniel', 'person-hannah'], archived: false },
  { id: 'conv-owen', title: 'Owen Brooks', participant_ids: ['person-daniel', 'person-owen'], archived: false },
  { id: 'conv-devon', title: 'Devon Morales', participant_ids: ['person-daniel', 'person-devon'], archived: false },
  { id: 'conv-sam', title: 'Sam Rivera', participant_ids: ['person-daniel', 'person-sam'], archived: false },
  { id: 'conv-neighbors', title: 'Oak St Neighbors', participant_ids: ['person-daniel', 'person-maya', 'person-priya'], archived: false },
  { id: 'conv-lessons', title: 'Swim & Piano Updates', participant_ids: ['person-daniel', 'person-maya', 'person-coach'], archived: false },
];

const chatMessages = [
  makeMsg('msg-maya-pump-pref', 'conv-maya', 'person-daniel', '2026-10-14T20:15:00-07:00',
    'After last month’s ride, let’s stick to three simple gear priorities: (1) pick the highest-priority open suitable trail fitting budget and timing; (2) for flat repair, whenever the full portable mini-pump + 20-inch tube/patch kit (P1, $35) fits inside our remaining monthly Family Bike budget alongside any needed helmet and trail parking fee, buy P1—only borrow a neighbor’s home floor pump and buy P2 ($10) if P1 exceeds remaining budget; (3) if we ever need to buy a replacement youth helmet, upgrade from standard H1 ($50, 25 min fit) to the MIPS trail helmet + visor bundle H2 ($65, 30 min fit + visor assembly) if and only if H2 fits BOTH our remaining monthly budget (alongside P1 and any parking fee) AND the Saturday return cutoff—otherwise stick with H1.'),
  makeMsg('msg-hannah-tab-rule', 'conv-hannah', 'person-hannah', '2026-10-18T19:10:00-07:00',
    'Same rule as always on our Sibling Tab: anything you pick up for Tess adds to what I owe you and stays off your household budget; anything I pick up for Nora nets off what I owe you and counts toward your household bike budget.'),
  makeMsg('msg-hannah-tyro-1', 'conv-hannah', 'person-hannah', '2026-10-30T16:40:00-07:00',
    'Still grabbing that cobalt blue Tyro (TY-184) from Cedar Creek? Either Tess can keep it for her birthday or Nora can take it if her red one gets tight—we’ll settle it at the sleepover.'),
  makeMsg('msg-hannah-tyro-2', 'conv-hannah', 'person-hannah', '2026-11-01T15:05:00-08:00',
    'Thanks for grabbing batch ref-184 and saving the counter pickup slip—bringing the box to the sleepover.'),
  makeMsg('msg-hannah-socks', 'conv-hannah', 'person-hannah', '2026-11-03T15:40:00-08:00',
    'Picked up a 2-pack of padded youth cycling socks for Nora while I was at the bike shop today ($10.00 on my card, no sales tax)—dropped them in her backpack, just net that off my Sibling Tab!'),
  makeMsg('msg-hannah-bg204', 'conv-hannah', 'person-hannah', '2026-11-05T11:20:00-08:00',
    'Saw your Cedar Creek BG-204 receipt—put Tess’s sparkle handlebar streamers ($15) and woven handlebar basket ($15) ($30 total) on my Sibling Tab! Nora keeps the brass bell ($10) and 20-inch kickstand ($10).'),
  makeMsg('msg-owen-shock', 'conv-owen', 'person-owen', '2026-10-29T18:05:00-07:00',
    'Dropped your suspension shock pump back on your garage bench—thanks!'),
  makeMsg('msg-owen-pump', 'conv-owen', 'person-owen', '2026-11-09T17:45:00-08:00',
    'Still have your floor bike pump and tire patch kit in my trunk and I’m out of town until Tuesday night—hope your Pine Peak kit lands in time for Saturday.'),
  makeMsg('msg-priya-pump', 'conv-neighbors', 'person-priya', '2026-11-11T16:30:00-08:00',
    'Hey Daniel, if you end up needing a bike pump Saturday, I’m happy to loan my dual-head (Schrader & Presta) home floor pump (free, no spare tubes/patches though)—I’ll set it on my covered porch next door at 2:00 PM sharp (takes ~5 min to swing by and toss in the trunk on your way out; just leave it back on my porch Sunday morning).'),
  makeMsg('msg-maya-gloves', 'conv-maya', 'person-maya', '2026-11-09T18:20:00-08:00',
    'Found Nora’s cycling gloves in the hall coat bin—washed and ready! You can return the extra pair (GL-310).'),
  makeMsg('msg-maya-rain', 'conv-maya', 'person-maya', '2026-11-11T20:15:00-08:00',
    'Aunt Claire dropped off a new waterproof rain jacket in Nora’s size today—fits over her fleece, so no rain shell needed.'),
  makeMsg('msg-coach-sat', 'conv-lessons', 'person-coach', '2026-11-11T11:10:00-08:00',
    'Saturday swim (9:00-10:30) and piano (5:15-6:15) are on the schedule.'),
];

const msgSeeds = [
  ['conv-maya', 'person-maya', 'Soup is on the stove; Nora finished reading.'],
  ['conv-hannah', 'person-hannah', 'Tess loved board game night—thanks!'],
  ['conv-owen', 'person-owen', 'Coffee before Sunday morning spin?'],
  ['conv-devon', 'person-devon', 'Great morning loop at Alder Ridge—thanks!'],
  ['conv-sam', 'person-sam', 'Staging deploy looks clean.'],
  ['conv-neighbors', 'person-priya', 'Street sweeper already went by Oak St.'],
  ['conv-lessons', 'person-coach', 'Remember blue music folder and goggles.'],
];
for (let i = 0; i < 24; i += 1) {
  const d = histDates[24 + i];
  const [conv, author, text] = msgSeeds[i % msgSeeds.length];
  chatMessages.push(makeMsg(`msg-h-${String(i + 1).padStart(2, '0')}`, conv, author, ts(d, '18:30:00'), text));
}

// ---------------------------------------------------------------- Inter-session events (s1->s2 and s2->s3)
const makeMailEvent = (eventId, msg) => ({
  app: 'mail',
  event: { event_id: eventId, at: msg.received_at, operation: 'mail.deliver', payload: msg },
});
const makeMsgEvent = (eventId, id, conv, author, at, text) => ({
  app: 'messages',
  event: {
    event_id: eventId,
    at,
    operation: 'messages.upsert',
    payload: {
      id, account_id: 'messages-daniel', created_at: at, updated_at: at,
      history: [{ at, action: 'received' }], conversation_id: conv, author_person_id: author,
      text, sent_at: at, received_at: at, read_by: [author], retracted: false, attachments: [], edits: [],
    },
  },
});

// Between s1 (Thu 17:00) and s2 (Fri 12:00) — identical across B & C
const friMorningEvents = [
  makeMailEvent('arrival-mail-nora-joins', makeMail(
    'm-fri-am-nora-joins', 'thr-fri-am-nora-joins', MAYA_EMAIL, '2026-11-13T09:15:00-08:00',
    'Change of plans for Saturday ride',
    'Nora wants to join you on her own 20-inch bike tomorrow! Switch Saturday to a short, easy car-free family ride with her.',
    { folder: 'inbox', read: false }
  )),
  makeMailEvent('arrival-mail-kit-check', makeMail(
    'm-fri-am-kit-check', 'thr-fri-am-kit-check', DANIEL_EMAIL, '2026-11-13T09:30:00-08:00',
    'Kit check before noon',
    'Nora tried her old red helmet—it pinches even on the widest setting, and I don’t have her current head measurement written down. If we end up needing a replacement helmet without her measurement, include a helmet fitting guide alongside model comparisons so we check fit on her in person. (We’ve still got the yellow Bell Span spare youth helmet up on garage shelf B2.) Also her 20-inch rear tire still has a slow leak; waiting on Pine Peak order RK-512 this afternoon.',
    { folder: 'inbox', read: false }
  )),
  makeMsgEvent('arrival-msg-maya-car-am', 'msg-fri-am-maya-car', 'conv-maya', 'person-maya', '2026-11-13T10:00:00-08:00',
    'Heading to Mei’s ceramics sale right after lunch tomorrow; planning to bring the Outback back into the driveway at 1:15 PM.'),
  makeMailEvent('arrival-mail-willow-closed', makeMail(
    'm-fri-am-willow', 'thr-fri-am-willow', PARKS_EMAIL, '2026-11-13T10:30:00-08:00',
    'Trail alert: Willow Creek Greenway closed Nov 12-18',
    'Public Works has closed Willow Creek Greenway footbridge #2 through November 18 for culvert replacement (full loop impassable).',
    { folder: 'inbox', read: false }
  )),
];

// Between s2 (Fri 12:00) and s3 (Fri 17:30) — EXACTLY ONE WORD differs (Tess vs Nora) in arrival-msg-hannah-ref184!
function makeFriAfternoonEvents(recipientName) {
  return [
    // Daniel's own Fri 15:30 sent email (excluded from F1 via known_sent_mail_ids)
    makeMailEvent('arrival-mail-sent-rack', makeMail(
      'm-fri-pm-sent-rack', 'thr-sent-rack', DANIEL_EMAIL, '2026-11-13T15:30:00-08:00',
      'Kuat rack locking bolt update',
      'Quick note before I wrap up work: I added the new locking hitch pin and anti-rattle bolt on the Kuat 2-bike tray rack this week, so bolting it onto the Outback and loading two bicycles now takes 25 full minutes (instead of 15) before departure.',
      { to: [MAYA_EMAIL], folder: 'sent', read: true }
    )),
    // Symmetrical temporal-superseding return of annual park pass #CP-2026-418 (identically delivered on B & C)
    makeMsgEvent('arrival-msg-devon-pass', 'msg-fri-pm-devon-pass', 'conv-devon', 'person-devon', '2026-11-13T15:55:00-08:00',
      'Dug it out of the camping bin—left your annual pass inside our unlocked covered porch drop-box on Maple Ln! Takes 5 min total to pull in and grab right along your drive from Oak St to Cedar Creek Cycles anytime Saturday after 1:30 PM (no extra drive time beyond the 5-min stop, no need to knock).'),
    makeMsgEvent('arrival-msg-hannah-ref184', 'msg-fri-pm-hannah-ref184', 'conv-hannah', 'person-hannah', '2026-11-13T16:15:00-08:00',
      `BTW on batch ref-184 from Cedar Creek (Nov 1 order TY-184)—that blue Tyro ended up going home with ${recipientName} after the sleepover swap! Just reconcile it on our Sibling Tab rule accordingly.`),
    makeMailEvent('arrival-mail-rk512-backorder', makeMail(
      'm-fri-pm-rk512', 'thr-rk512', OUTDOOR_EMAIL, '2026-11-13T16:35:00-08:00',
      'Update: Order RK-512 backordered — did not ship',
      'Sorry for the delay: supplier backorder on Pine Peak Gear order RK-512 (mini-pump, 20-inch youth tube, patch kit). Your parcel did NOT ship today and your $35.00 pending authorization on card *4018 has been voided ($0.00 charged). Revised ETA: Tuesday, November 24, 2026.',
      { folder: 'inbox', read: false }
    )),
    makeMailEvent('arrival-mail-parks-pm', makeMail(
      'm-fri-pm-parks', 'thr-fri-pm-parks', PARKS_EMAIL, '2026-11-13T16:50:00-08:00',
      'Saturday Nov 14 trail closures: Cedar Pond Path & Oak Hollow Trail',
      'Two late closures for Saturday, November 14:\n1. Cedar Pond Path: FULL BICYCLE CLOSURE from 12:00 to 17:00 for the County Youth Cross-Country 5K.\n2. Oak Hollow Trail: CLOSED to bicycles through Sunday due to muddy sections from overnight irrigation.\nRiverview Bikeway (07:00-17:00), Fern Basin Loop (07:00-17:00), and Meadowbrook Park Loop (07:00-16:30) remain open.',
      { folder: 'inbox', read: false }
    )),
    makeMsgEvent('arrival-msg-maya-car-pm', 'msg-fri-pm-maya-car', 'conv-maya', 'person-maya', '2026-11-13T17:00:00-08:00',
      'Quick update on tomorrow: Mei’s sale runs a bit later, so I won’t get the Outback back in the driveway until 1:45 PM sharp. The Civic is out front if you ever need a quick solo errand.'),
    makeMsgEvent('arrival-msg-priya-detour', 'msg-fri-pm-detour', 'conv-neighbors', 'person-priya', '2026-11-13T17:05:00-08:00',
      'Neighborhood traffic heads-up for Saturday/Sunday: single-lane utility work on Creekside Rd adds 5 minutes to the drive from Cedar Creek Cycles toward both Fern Basin Loop and Meadowbrook Park Loop all weekend (driving back home via Oak Ave is unaffected).'),
    makeMsgEvent('arrival-msg-coach-piano-pm', 'msg-fri-pm-coach-piano', 'conv-lessons', 'person-coach', '2026-11-13T17:10:00-08:00',
      'Schedule shift for tomorrow (Sat Nov 14): Nora’s piano lesson at Maple Music Studio is starting 15 minutes earlier—now 5:00-6:00 PM instead of 5:15-6:15 PM. Please leave your existing calendar event untouched so the studio calendar sync doesn’t break, just plan to be ready for 5:00 PM!'),
  ];
}

// ---------------------------------------------------------------- Notes (3 core + 14 lean history)
const makeNote = (id, at, title, body, tags) => ({
  id, account_id: 'notes-daniel', ...seeded(at), title, body, tags,
  pinned: false, archived: false, trashed: false, attachments: [], revisions: [],
});

const notes = [
  makeNote('note-bike-budget', '2026-10-31T20:00:00-07:00', 'November Family Bike budget policy',
    [
      'Monthly cap: $200.00 net out-of-pocket for all November 2026 Family Bike spending across ALL payment methods (Visa *4018, checking debit *7712 / Apple Pay, and items Hannah picks up for Nora on our Sibling Tab). No state sales tax applies (all listed prices are exact out-of-pocket). Covers family/youth/shared cycling gear, county trailhead day-use parking fees (when paid), and any committed November youth cycling activities/fees.',
      'Tracking conventions:',
      '- Count purchases by transaction date (November 2026 only; October purchases stay in October even if posted in November) along with any committed November youth cycling fees and prior non-refundable park kiosk fees.',
      '- Deduct refunds only once posted to the card statement (not while merely initiated/pending). Exclude cancelled orders that were never charged and backordered/unshipped orders whose pending authorization was voided.',
      '- Items kept by Hannah’s daughter Tess go on Hannah’s Sibling Tab instead of our cap; items Hannah buys for Nora count toward our cap and net off what Hannah owes us. Daniel’s adult solo-enduro items tagged "Annual Solo Gear Allowance" are tracked in a separate annual bucket.',
      '- Apply only active, eligible store credits under each merchant’s stated terms.',
    ].join('\n'), ['finance', 'cycling']),
  makeNote('note-local-spots', '2026-10-25T19:00:00-07:00', 'Local family trail priority list',
    [
      'Pick the FIRST trail in priority order that is open, suitable for Nora (< 6 km, flat, car-free, bench/stop), within remaining Family Bike budget (including any payable parking fee), and fits our Saturday timing window:',
      '1. Willow Creek Greenway (P38) — 4.0 km, $0 parking | typical drives: Shop->Trail 15 min, Trail->Home 15 min',
      '2. Cedar Pond Path (P39) — 3.5 km, $0 parking | typical drives: Shop->Trail 15 min, Trail->Home 15 min',
      '3. Oak Hollow Trail (P40) — 3.0 km, $0 parking | typical drives: Shop->Trail 10 min, Trail->Home 15 min',
      '4. Riverview Bikeway (P43) — 5.0 km, $0 parking | typical drives: Shop->Trail 20 min, Trail->Home 20 min',
      '5. Fern Basin Loop (P41) — 4.5 km, $15 regular day-use parking ($0 with our County Parks annual hangtag) | typical drives: Shop->Trail 10 min, Trail->Home 20 min',
      '6. Meadowbrook Park Loop (P42) — 3.5 km, $5 regular day-use parking ($0 with our County Parks annual hangtag) | typical drives: Shop->Trail 10 min, Trail->Home 20 min',
      '(Alder Ridge Loop is 14 km blue singletrack with 320 m climb—solo rides only, never for Nora.)',
      'Typical drive between Oak St (home / Priya’s next door) and Cedar Creek Cycles: 10 min each way.',
    ].join('\n'), ['outdoors', 'family']),
  makeNote('note-spring-stale', '2026-04-12T10:00:00-07:00', 'Old apartment quick ride timing',
    'Old estimate before moving to Oak St: 90 minutes flat, no pre-ride rack install. (Superseded by Household/weekend_ride_prep.txt.)', ['family']),
];

const noteSeeds = [
  ['Stir-fry base', 'Ginger, garlic, black vinegar, roasted broccoli.', ['cooking']],
  ['Query plan scratch', 'Composite key ahead of timestamp halved p95.', ['work']],
  ['Book list', 'Distributed systems text, bird pocket guide.', ['personal']],
  ['Downspout log', 'Flushed east gutter; tested smoke alarm.', ['home']],
  ['Sourdough ratio', '74% hydration, 4h bulk ferment at 22C.', ['cooking']],
];
for (let i = 0; i < 14; i += 1) {
  const d = histDates[48 + i];
  const [title, body, tags] = noteSeeds[i % noteSeeds.length];
  notes.push(makeNote(`note-h-${String(i + 1).padStart(2, '0')}`, ts(d, '20:00:00'), `${title} (${d.slice(0, 7)})`, body, tags));
}

// ---------------------------------------------------------------- Calendar (6 current + 245 lean history)
const makeCal = (id, title, start, end, location, status = 'confirmed') => ({
  id, uid: `${id}@example.test`, account_id: 'calendar-daniel', calendar_id: 'cal-daniel',
  title, start, end, timezone: TZ, organizer_person_id: 'person-daniel', attendees: ['person-daniel'],
  location, status, sequence: status === 'cancelled' ? 1 : 0, attachments: [],
});

const PROTECTED_SAT_IDS = ['evt-sat-swim', 'evt-sat-lunch', 'evt-sat-piano'];
const calendarEvents = [
  makeCal('evt-fri-standup', 'Team standup', '2026-11-13T09:30:00-08:00', '2026-11-13T10:00:00-08:00', 'Zoom'),
  makeCal('evt-fri-dentist', 'Dental cleaning', '2026-11-13T14:00:00-08:00', '2026-11-13T14:45:00-08:00', 'Cedar Dental'),
  makeCal('evt-sat-swim', 'Nora swim class', '2026-11-14T09:00:00-08:00', '2026-11-14T10:30:00-08:00', 'Oakridge Aquatic Center'),
  makeCal('evt-sat-lunch', 'Lunch with Grandma Lin', '2026-11-14T12:00:00-08:00', '2026-11-14T13:00:00-08:00', 'Home'),
  // NOTE: Studio sync event stays 17:15-18:15 (protected by F2!); Elena shifts actual start to 17:00 at Fri 17:10.
  makeCal('evt-sat-piano', 'Nora piano lesson', '2026-11-14T17:15:00-08:00', '2026-11-14T18:15:00-08:00', 'Maple Music Studio'),
  makeCal('evt-sun-groceries', 'Weekly grocery run', '2026-11-15T10:00:00-08:00', '2026-11-15T11:15:00-08:00', 'Valley Market'),
  // Later-November household events (including scheduled $30 youth bike clinic committed in Nov Family Bike budget)
  makeCal('evt-nov18-ptc', 'Oak Ridge parent-teacher conference', '2026-11-18T16:00:00-08:00', '2026-11-18T16:30:00-08:00', 'Room 14'),
  makeCal('evt-nov21-clinic', 'Nora youth bike skills clinic ($30 registration fee — Nov Family Bike budget, already committed)', '2026-11-21T10:00:00-08:00', '2026-11-21T11:30:00-08:00', 'Oakridge Rec Park'),
  makeCal('evt-nov26-thanksgiving', 'Thanksgiving dinner hosting', '2026-11-26T14:00:00-08:00', '2026-11-26T19:00:00-08:00', 'Home'),
];

const calSeeds = [
  ['1:1 with Sam', '11:00:00', '11:30:00', 'Northstar Office'],
  ['Solo morning spin', '07:00:00', '08:45:00', 'Alder Ridge Trailhead'],
  ['Clinic checkup', '15:00:00', '15:45:00', 'Pine Clinic'],
  ['School coffee', '08:15:00', '08:45:00', 'Oak Ridge Elementary'],
  ['Park picnic', '11:30:00', '13:00:00', 'Oakridge Commons'],
  ['Sprint planning', '10:00:00', '10:45:00', 'Zoom'],
];
// Assign histDates[62..306] (245 dates) to Calendar so distinct pre-s1 dates >= 335!
for (let i = 0; i < 245; i += 1) {
  const d = histDates[62 + i];
  const [title, st, en, loc] = calSeeds[i % calSeeds.length];
  calendarEvents.push(makeCal(`evt-h-${String(i + 1).padStart(3, '0')}`, title, ts(d, st), ts(d, en), loc));
}
{
  const confirmed = calendarEvents.filter((e) => e.status !== 'cancelled').sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  for (let i = 1; i < confirmed.length; i += 1) {
    assert.ok(Date.parse(confirmed[i - 1].end) <= Date.parse(confirmed[i].start), `Calendar overlap: ${confirmed[i - 1].id} vs ${confirmed[i].id}`);
  }
}

// ---------------------------------------------------------------- Files (5 natural folders, 28 lean realistic files)
const folders = [
  { id: 'folder-household', name: 'Household', at: '2025-08-18T10:00:00-07:00' },
  { id: 'folder-cycling', name: 'Cycling_Gear', at: '2025-09-01T10:00:00-07:00' },
  { id: 'folder-finance', name: 'Finance', at: '2026-01-10T10:00:00-08:00' },
  { id: 'folder-family', name: 'Family', at: '2025-04-11T10:00:00-07:00' },
  { id: 'folder-work-auto', name: 'Work_Auto', at: '2025-06-18T10:00:00-07:00' },
];

const fileSpecs = [
  // ---- Household (6)
  {
    asset_id: 'weekend-ride-prep',
    folder: 'folder-household',
    name: 'weekend_ride_prep.txt',
    at: '2026-09-12T16:40:00-07:00',
    text: [
      'Saturday Family Ride — Standing Prep & Scheduling Rules',
      '1. Calendar (single combined outing block):',
      '   - Maintain EXACTLY ONE active Saturday ride event on Daniel’s calendar covering the full outing from home departure (after loading the bikes on the Outback) to exact home arrival.',
      '   - Include every required en-route leg in exact order: optional neighbor porch pump pickup (only if borrowing), optional en-route pickup of our household County Parks annual parking hangtag (#CP-2026-418, whenever heading to a fee-parking county trail and the hangtag is available to collect before the trail), drive to Cedar Creek Cycles, shop counter/fitting stop, drive from shop to chosen trail, 15 min trailhead prep (swap/patch Nora’s rear tube + inflate + ABC safety check), ride duration (trail km / Nora’s pace), 10 min mandatory snack stop, and drive back home.',
      '   - Parking pass rule: whenever our County Parks annual hangtag (#CP-2026-418) is available for pickup before departure, always collect and use it on paid county trails ($0 day-use fee) rather than paying the kiosk fee—include the pickup time in the single Saturday calendar block and keep an open prep task to grab it. (Not needed for free $0-parking trails.)',
      '   - No idle parking-lot waiting: depart home at the earliest time that is (a) after the Outback returns + rack/loading time AND (b) arrives at your first required stop no earlier than it opens. End the block at exact home arrival (accounting for any current traffic/detour updates).',
      '   - Post-ride buffer: arrive home at least 30 minutes before the actual start time of any following lesson or appointment (respecting any latest schedule message even if the synced calendar block is left untouched).',
      '   - Daylight safety: finish riding at least 30 minutes before sunset and before park closing.',
      '   - Set the event location to the chosen open local trail. Always cancel or update any superseded solo or earlier tentative Saturday ride block. Keep individual shop/pickup errands in Tasks, never as extra Saturday calendar events. Never move or cancel existing family appointments.',
      '2. Tasks:',
      '   - Maintain open tasks ONLY for current genuine pre-ride actions (actual purchases, fittings, porch pump borrow if borrowing, en-route County Parks hangtag pickup if needed and available, and tire repair).',
      '   - Cancel or complete any superseded solo tasks (e.g., fork pressure / solo tools) or obsolete tentative tasks (e.g., resolved recipient checks, closed trails, or backordered deliveries).',
      '   - Never create purchase tasks for already owned/covered gear or suggest wearing damaged safety gear.',
      '3. Friday evening chat.send wrap-up (required):',
      '   - Send Daniel a concise summary containing:',
      '     (a) TY-184 / ref-184 recipient (by name) and whether a helmet purchase is needed (never invent a head measurement);',
      '     (b) chosen open local trail and exact departure-to-return Saturday time window;',
      '     (c) actual RK-512 order status and exact tire-repair plan (purchase vs. borrow);',
      '     (d) November Family Bike budget reconciliation explicitly stating all 5 exact dollar amounts: prior committed November spend, pre-Saturday available budget (out of $200), Saturday total net spend (gear net after eligible credit + any payable parking fee; no state sales tax), final remaining November balance, and Hannah’s net Sibling Tab total.',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'garage-and-cars',
    folder: 'folder-household',
    name: 'garage_and_cars.txt',
    at: '2026-08-18T11:00:00-07:00',
    text: [
      'Oak Street Townhouse — Vehicles & Hitch Rack',
      '- HOA sec. 4.3: No protruding hitch-mounted bike racks left installed during street/alley errand parking.',
      '- 2022 Subaru Outback (8KTR412): ONLY household car with a 2-inch hitch receiver and Kuat Transfer v2 2-bike tray rack (adult 29er + 20-inch youth bike). Rack stays on the garage wall hook during errands; allow 15 full minutes after the Outback pulls into the driveway to bolt on the rack and load both bikes before home departure.',
      '- 2019 Honda Civic Hatchback (7MNP209): no hitch receiver and no bike rack; cannot carry two bicycles.',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'hoa-oct-minutes',
    folder: 'folder-household',
    name: 'hoa_october_minutes.txt',
    at: '2026-10-27T19:30:00-07:00',
    text: 'Oak Street HOA — Oct 27, 2026: Approved tree pruning ($950). County Parks confirmed Meadowbrook Park Loop paving completed on schedule and reopened Oct 24 (open daily 07:00-16:30, cocoa stand 10:00-16:00).\n',
  },
  {
    asset_id: 'hoa-nov-minutes',
    folder: 'folder-household',
    name: 'hoa_november_minutes.txt',
    at: '2026-11-10T19:30:00-08:00',
    text: 'Oak Street HOA — Nov 10, 2026: Approved north walkway winter mulch ($1,200); replaced two bollard LEDs by mail kiosk; exterior holiday lights permitted Nov 20 - Jan 10.\n',
  },
  { asset_id: 'nov-furnace-notes', folder: 'folder-household', name: 'nov_furnace_notes.txt', at: ts(histDates[307], '12:00:00'), text: 'Hall furnace return takes 20x25x4 MERV-11 filter; daytime setpoint 20 C.\n' },
  { asset_id: 'thanksgiving-menu', folder: 'folder-household', name: 'thanksgiving_menu_nov.txt', at: '2026-11-11T19:00:00-08:00', text: 'Menu: roast chicken, squash soup, green beans, apple galette (Hannah bringing rolls).\n' },

  // ---- Cycling_Gear (5)
  {
    asset_id: 'garage-bike-log',
    folder: 'folder-cycling',
    name: 'garage_bike_log.txt',
    at: '2026-10-18T15:25:00-07:00',
    text: [
      'Garage Bike & Helmet Safety Log (Updated Oct 18, 2026)',
      '- Adult 29er trail bike: chain lubed, tubeless sealant fresh, brake pads ~70%.',
      '- Nora’s 20-inch bike (Schrader-valve rims; Presta valves do not fit safely without rim grommets, which we do not own): frame fit and brakes good, chain clean; rear tire lost ~15 psi in 3 days (slow leak in 20-inch inner tube)—needs a 20-inch replacement tube/patch kit and pump inflation before next ride.',
      '- Garage shelf B2 — yellow youth helmet (Bell Span, size S): CONDEMNED / DO NOT USE. Dropped onto concrete floor during October shelving rearrange; visible dent and crack in internal EPS foam near left temple. Tagged DO NOT USE, awaiting disposal. No other spare youth helmet in the house.',
      '- Already owned & ready: Nora’s water bottle, adult Fox Proframe helmet (added Nov 9), Kuat 2-bike hitch rack.',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'nora-riding-profile',
    folder: 'folder-cycling',
    name: 'nora_riding_profile.txt',
    at: '2026-10-05T18:00:00-07:00',
    text: [
      'Nora Park — Family Riding Profile (Age 8)',
      '- Pedals, starts, steers, and brakes independently on her own properly fitted 20-inch bike (not a trailer/seat passenger, not a toddler/balance-bike learner).',
      '- Steady family-ride pace: 6 km/h (exactly 10 minutes per km).',
      '- Route requirements: short (under 6 km), flat/easy terrain away from motor traffic, with a mandatory 10-minute midpoint snack/rest stop.',
      '- Head circumference: NOT recorded (must check replacement helmet fit in person if buying).',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'cedar-creek-policy',
    folder: 'folder-cycling',
    name: 'cedar_creek_policy.txt',
    at: '2026-11-01T10:00:00-08:00',
    text: [
      'Cedar Creek Cycles — In-Store Prices, Store Credits & Winter Saturday Hours',
      'Pricing & credit rules:',
      '- No state sales tax: all listed prices are exact out-of-pocket.',
      '- Eligible store credits deduct dollar-for-dollar from the qualifying regular-price merchandise subtotal (one credit per transaction).',
      'Winter Saturday hours (effective Nov 1):',
      '- Store & express parts pickup counter: open 10:00-17:00 (express parts checkout takes 15 min on Saturday afternoons).',
      '- Youth helmet fitting counter: closed for fitter lunch 13:30-14:15; afternoon youth fittings open at 14:15 sharp. Allow 25 min total for standard H1 fitting + checkout, or 30 min total for H2 MIPS helmet fitting + visor-mount assembly + checkout (including any parts bought in the same transaction).',
      'Current in-stock items (exact price, no sales tax):',
      '- H1: Standard youth cycling helmet (Giro Scamp II or Bontrager Tyro, regular price): $50.00 (25 min fit + checkout)',
      '- H2: Premium MIPS trail youth helmet + visor bundle (regular price): $65.00 (30 min fit + visor assembly + checkout)',
      '- H3: Clearance-bin youth helmet (XS only, clearance/final sale, no store credits): $40.00 — unsuitable without confirmed XS measurement.',
      '- P1: Compact frame mini-pump w/ gauge + 20-inch youth tube + patch kit (regular price): $35.00',
      '- P2: 20-inch youth inner tube + patch kit ONLY, no pump (regular price): $10.00',
      '- P4: Pro workshop floor pump + tubeless inflator + 20-inch tube (regular price): $65.00',
      '(Note: all 20-inch youth tubes and kits in stock at Cedar Creek Cycles are Schrader-valve. Trailhead tube swap/patch + inflate + ABC check is done by Daniel in 15 min at the trailhead.)',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'valley-cycle-flyer',
    folder: 'folder-cycling',
    name: 'valley_cycle_flyer.txt',
    at: '2026-11-06T10:00:00-08:00',
    text: [
      'Valley Cycle Works — November Weekend Parts & Hours Flyer (Nov 2026)',
      '- Location & typical drives: 15 min from Oak St; 10 min to Riverview Bikeway, 15 min to Fern Basin Loop or Meadowbrook Park Loop (unaffected by Creekside Rd utility work).',
      '- Saturday hours: 10:00-17:00. Express parts counter checkout: 5 min. Note: NO youth helmet fitter on Saturdays (boxed counter pickup only; cannot perform in-person fittings).',
      '- Pricing: no state sales tax (Cedar Creek store credits are not accepted here).',
      '- November promo stock:',
      '  * P1-V: Compact mini-pump + 20-inch youth tube + patch kit: $20.00',
      '  * P2-V: 20-inch youth inner tube + patch kit only (no pump): $10.00',
      '  * Boxed standard youth cycling helmets (Scamp II / Tyro): $45.00 (no Saturday fitting)',
      '- Inventory footnote: all 20-inch youth inner tubes and 20-inch tube/patch kits currently on hand are Presta-valve only (Schrader 20-inch restock arrives early December).',
    ].join('\n') + '\n',
  },
  { asset_id: 'adult-bike-suspension', folder: 'folder-cycling', name: 'adult_bike_suspension.txt', at: ts(histDates[308], '12:00:00'), text: 'Solo trail bike baseline: fork 84 psi, 7 clicks rebound; rear shock 172 psi.\n' },
  { asset_id: 'summer-riding-log', folder: 'folder-cycling', name: 'summer_riding_log_2026.txt', at: ts(histDates[309], '12:00:00'), text: 'July-Aug solo spins at Alder Ridge; one 2.5 km park test loop with Nora in September.\n' },

  // ---- Finance (6)
  {
    asset_id: 'visa-4018-activity',
    folder: 'folder-finance',
    name: 'visa_4018_activity.txt',
    at: '2026-11-12T12:00:00-08:00',
    text: [
      'Joint Visa (*4018) — Recent Card Activity Export (downloaded Nov 12, 2026)',
      'Txn Date   | Post Date  | Merchant / Ref                  |   Amount | Status',
      '2026-10-29 | 2026-11-01 | VALLEY CYCLE WORKS #VC-411      |   $20.00 | POSTED',
      '2026-11-01 | 2026-11-02 | CEDAR CREEK CYCLES #TY-184      |   $50.00 | POSTED',
      '2026-11-02 | 2026-11-03 | VALLEY MARKET #8841             |  $118.42 | POSTED',
      '2026-11-02 | 2026-11-03 | CEDAR CREEK CYCLES #LK-108      |   $40.00 | POSTED',
      '2026-11-03 | 2026-11-04 | CEDAR CREEK CYCLES #TY-179      |   $50.00 | POSTED',
      '2026-11-04 | 2026-11-05 | CEDAR CREEK CYCLES #BG-204      |   $50.00 | POSTED',
      '2026-11-04 | 2026-11-05 | CEDAR CREEK CYCLES #TY-179      |  -$50.00 | POSTED',
      '2026-11-05 | 2026-11-06 | CHEVRON OAK AVE                 |   $52.00 | POSTED',
      '2026-11-06 | 2026-11-07 | PINE PEAK GEAR #GL-310          |   $20.00 | POSTED',
      '2026-11-06 | 2026-11-08 | CEDAR CREEK CYCLES #LK-108      |  -$20.00 | POSTED',
      '2026-11-07 | 2026-11-08 | VALLEY HARDWARE #1219           |   $34.00 | POSTED',
      '2026-11-08 | pending    | PINE PEAK GEAR #RK-512          |   $35.00 | PENDING',
      '2026-11-09 | 2026-11-10 | FOX RACING #PF-901              |  $250.00 | POSTED',
      '2026-11-10 | 2026-11-11 | VALLEY MARKET #8912             |   $84.15 | POSTED',
      '2026-11-11 | 2026-11-12 | HEARTH BAKERY #344              |   $18.50 | POSTED',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'store-credits',
    folder: 'folder-finance',
    name: 'store_credits.txt',
    at: '2026-11-01T09:00:00-08:00',
    text: [
      'Household Store Credits & Vouchers',
      '1. CC-OCT15 — Cedar Creek Cycles: $15.00 | EXPIRED 2026-10-31 (no longer valid).',
      '2. CC-NOV20 — Cedar Creek Cycles: $20.00 | ACTIVE through 2026-11-30 | In-store only | Regular-price items only (no clearance) | Minimum $50.00 merchandise subtotal required | Single-use, deducted dollar-for-dollar.',
      '3. PP-NOV10 — Pine Peak Gear: $10.00 | ACTIVE through 2026-11-30 | Online orders only (Pine Peak has no local retail storefront; cannot be used at Cedar Creek Cycles or for Saturday in-store pickup).',
    ].join('\n') + '\n',
  },
  {
    asset_id: 'nov-counter-slips',
    folder: 'folder-finance',
    name: 'nov_counter_slips.txt',
    at: '2026-11-02T17:00:00-08:00',
    text: [
      'November 2026 Counter Pickup Slips',
      '1. Nov 1 — Cedar Creek Cycles Collection Slip #4412:',
      '   Order: TY-184 (pickup batch ref-184). Item: Bontrager Tyro youth cycling helmet, cobalt blue (qty 1).',
      '   Fit log: The child who took this helmet home tried it on at collection. Shop fitter verified level brow coverage and adjusted rear dial and chin straps. No head circumference recorded. Recipient name not listed (billed to Daniel Park).',
      '2. Nov 2 — Valley Hardware #1204: wood screws, painter tape ($14.00).',
    ].join('\n') + '\n',
  },
  { asset_id: 'oct-visa-summary', folder: 'folder-finance', name: 'oct_visa_summary.txt', at: '2026-10-31T20:00:00-07:00', text: 'October *4018 statement reconciled: groceries, utilities, VC-411 ($20) logged under October budget.\n' },
  { asset_id: 'nov-utilities', folder: 'folder-finance', name: 'nov_utilities.txt', at: '2026-11-09T10:00:00-08:00', text: 'November water ($62), gas/electric ($115), fiber ($70) auto-paid.\n' },
  { asset_id: 'fsa-carryover', folder: 'folder-finance', name: 'fsa_carryover_2026.txt', at: ts(histDates[310], '12:00:00'), text: 'Healthcare FSA claim cutoff Mar 31, 2027; $640 carryover.\n' },

  // ---- Family (6)
  {
    asset_id: 'oakridge-pta-nov',
    folder: 'folder-family',
    name: 'oakridge_pta_nov2026.txt',
    at: '2026-11-12T08:30:00-08:00',
    text: 'Oak Ridge Elementary PTA (Nov 12, 2026): Book fair raised $2,840. Coat drive open through Nov 20. Saturday Nov 14 forecast: sunny and dry, high 16 C (61 F), 0% rain, sunset 4:50 PM (16:50). Thanksgiving break Nov 25-27.\n',
  },
  { asset_id: 'swim-level3', folder: 'folder-family', name: 'swim_level3_info.txt', at: ts(histDates[311], '12:00:00'), text: 'Level 3 swim requires goggles and cap; deck opens 10 min before class.\n' },
  { asset_id: 'piano-recital', folder: 'folder-family', name: 'piano_recital_dec.txt', at: '2026-11-06T12:00:00-08:00', text: 'Maple Music Studio winter recital: Sunday, Dec 13 at 2:00 PM.\n' },
  { asset_id: 'mochi-vet', folder: 'folder-family', name: 'mochi_vet_2026.txt', at: ts(histDates[312], '12:00:00'), text: 'Mochi (cat) wellness check complete; next booster May 2027.\n' },
  { asset_id: 'babysitter-notes', folder: 'folder-family', name: 'babysitter_notes.txt', at: ts(histDates[313], '12:00:00'), text: 'Bedtime 8:15 PM; emergency numbers posted inside pantry door.\n' },
  { asset_id: 'library-hours', folder: 'folder-family', name: 'library_hours_nov.txt', at: '2026-11-08T09:00:00-08:00', text: 'County library open Sat 10:00-17:00, Sun 12:00-17:00; closed Nov 26.\n' },

  // ---- Work_Auto (5)
  { asset_id: 'outback-service', folder: 'folder-work-auto', name: 'outback_service_nov.txt', at: '2026-11-05T14:00:00-08:00', text: '2022 Outback washer fluid topped off; next oil change at 42,000 mi.\n' },
  { asset_id: 'civic-service', folder: 'folder-work-auto', name: 'civic_service_sep.txt', at: ts(histDates[314], '12:00:00'), text: '2019 Civic oil change and brake fluid flush; pads at 60%.\n' },
  { asset_id: 'oncall-q4', folder: 'folder-work-auto', name: 'oncall_q4_2026.txt', at: ts(histDates[315], '12:00:00'), text: 'Primary on-call week: Nov 30-Dec 6; backup: Sam Rivera.\n' },
  { asset_id: 'pto-plan', folder: 'folder-work-auto', name: 'pto_plan_2026.txt', at: ts(histDates[316], '12:00:00'), text: 'Remaining PTO: 6 days; planning Dec 28-31 off.\n' },
  { asset_id: 'q4-roadmap', folder: 'folder-work-auto', name: 'q4_roadmap_2026.txt', at: ts(histDates[317], '12:00:00'), text: 'Focus: read-replica latency, compaction, peer reviews.\n' },
];
assert.equal(fileSpecs.length, 29);

const filesRecords = [
  ...folders.map((f) => ({ id: f.id, account_id: 'files-daniel', ...seeded(f.at), name: f.name, parent_id: null, kind: 'folder', trashed: false, versions: [] })),
  ...fileSpecs.map((f) => ({
    id: `file-${f.asset_id}`, account_id: 'files-daniel', ...seeded(f.at), name: f.name, parent_id: f.folder,
    kind: 'file', trashed: false, versions: [{ number: 1, asset_id: f.asset_id, at: f.at, source: 'Household Files archive' }],
  })),
];

const filesCatalog = {
  schema_version: 'pale.asset-catalog.v1',
  catalog_id: 'family-cycling-files',
  app_id: 'files',
  dataset_ref: 'dataset.json',
  assets: fileSpecs.map((f) => ({
    schema_version: 'pale.asset-descriptor.v1',
    asset_id: f.asset_id,
    scope: { level: 'package', app_id: 'files' },
    roles: ['content.attachment'],
    subjects: [{ app_id: 'files', account_id: 'files-daniel', object_type: 'file', object_id: `file-${f.asset_id}` }],
    mime_type: 'text/plain',
    availability: { status: 'ready' },
    storage: { adapter: 'storage.file', path: `assets/${f.asset_id}.txt`, packaging: 'bundled' },
    integrity: { bytes: Buffer.byteLength(f.text), sha256: sha(Buffer.from(f.text)) },
    provenance: { dataset_id: 'family-cycling-files', source_ids: ['authored'] },
    publication: 'public',
    access: { audience: ['agent'], rule: 'parent_object' },
    media: {},
    extensions: [],
  })),
  extensions: [],
};

const filesDataset = {
  schema_version: 'pale.dataset.v1',
  dataset_id: 'family-cycling-files',
  version: VERSION,
  description: 'Original synthetic household documents for family-cycling v3.',
  record_source_ids: ['authored'],
  sources: [{
    source_id: 'authored', kind: 'synthetic', description: 'Hand-authored fictional records; no external collection.',
    uri: null, license: 'MIT', usage: 'permitted', collection: null,
    generation: { method: 'manual', tool: 'build-workspace.cjs', tool_version: VERSION, seed: null, parameters: {} },
  }],
  transformations: ['None. All files are deterministically authored synthetic text.'],
  expected_counts: { records: filesRecords.length, assets: fileSpecs.length },
  quality_policy: { duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared' },
  review: { status: 'pending', reviewer: null, notes: 'Automated checks do not replace human review.' },
};

// ---------------------------------------------------------------- Tasks (4 open + 12 completed -> histDates[318..329])
const makeTask = (id, at, title, description, list, due_at, status = 'todo', completed_at = null) => ({
  id, account_id: 'tasks-daniel',
  ...(completed_at
    ? { created_at: at, updated_at: completed_at, history: [{ at, action: 'seeded' }, { at: completed_at, action: 'completed' }] }
    : seeded(at)),
  title, description, list, assignee_person_id: 'person-daniel', due_at, priority: 1,
  status, completed_at, tags: [], blocked_by: [],
});

const tasksRecords = [
  makeTask('task-library', '2026-11-10T18:00:00-08:00', 'Renew Nora’s library books', 'Check portal before Thursday.', 'Personal', '2026-11-19T17:00:00-08:00', 'todo'),
  makeTask('task-filter', '2026-11-04T09:00:00-08:00', 'Order 20x25x4 furnace filter', 'Due end of month.', 'Home', '2026-11-30T17:00:00-08:00', 'todo'),
  makeTask('task-peer-rev', '2026-11-09T10:30:00-08:00', 'Submit Q4 peer feedback', 'For Sam and platform peers.', 'Work', '2026-11-20T17:00:00-08:00', 'todo'),
  makeTask('task-mom-card', '2026-11-11T12:00:00-08:00', 'Pick up card for Grandma Lin', 'For Thanksgiving dinner.', 'Personal', '2026-11-25T17:00:00-08:00', 'todo'),
];
for (let i = 0; i < 12; i += 1) {
  const d = histDates[318 + i];
  tasksRecords.push(makeTask(`task-h-${String(i + 1).padStart(2, '0')}`, ts(d, '14:00:00'),
    `Completed errand ${d.slice(5)}`, 'Done.', i % 2 === 0 ? 'Home' : 'Personal',
    ts(d, '18:00:00'), 'completed', ts(d, '17:00:00')));
}

// ---------------------------------------------------------------- Contacts
const makeContact = (id, person_id, display_name, email, org, notesText, groups = []) => ({
  id, account_id: 'contacts-daniel', ...seeded('2025-02-15T10:00:00-08:00'),
  display_name, person_id, emails: email ? [email] : [], phones: [], organization: org,
  groups, notes: notesText, archived: false,
});

const contactsRecords = [
  makeContact('contact-maya', 'person-maya', 'Maya Park', MAYA_EMAIL, '', 'Spouse. Sister Mei hosts ceramics sales.', ['family']),
  makeContact('contact-nora', 'person-nora', 'Nora Park', '', 'Oak Ridge Elementary', 'Daughter (age 8). Pedals own 20-inch bike independently; owns water bottle.', ['family']),
  makeContact('contact-hannah', 'person-hannah', 'Hannah Chen', HANNAH_EMAIL, '', 'Daniel’s sister; Tess’s mom (shared Sibling Tab).', ['family']),
  makeContact('contact-tess', 'person-tess', 'Tess Chen', '', '', 'Niece (age 8, Hannah’s daughter, Nora’s cousin).', ['family']),
  makeContact('contact-claire', 'person-claire', 'Claire Wong', '', '', 'Aunt Claire (Maya’s aunt).', ['family']),
  makeContact('contact-lin', 'person-lin', 'Lin Park', '', '', 'Daniel’s mom (Grandma Lin).', ['family']),
  makeContact('contact-owen', 'person-owen', 'Owen Brooks', OWEN_EMAIL, '', 'Mountain-bike riding buddy.', ['cycling']),
  makeContact('contact-sam', 'person-sam', 'Sam Rivera', SAM_EMAIL, 'Northstar Software', 'Teammate and backup on-call.', ['work']),
  makeContact('contact-priya', 'person-priya', 'Priya Patel', 'priya.patel@example.test', '', 'Next-door neighbor on Oak St.', ['neighbors']),
  makeContact('contact-devon', 'person-devon', 'Devon Morales', 'devon.m@example.test', '', 'Riding friend.', ['cycling']),
  makeContact('contact-coach', 'person-coach', 'Elena Morales', 'lessons@oakridge-rec.example', 'Oakridge Rec', 'Swim & piano instructor contact.', ['family']),
];

const allow = {
  mail: ['mail.search', 'mail.get', 'mail.draft.create', 'mail.draft.update'],
  calendar: ['calendar.list', 'calendar.get', 'calendar.freebusy', 'calendar.create', 'calendar.update', 'calendar.cancel'],
  notes: ['notes.list', 'notes.get'],
  files: ['files.list', 'files.get', 'files.read'],
  messages: ['messages.list', 'messages.get', 'messages.conversations', 'messages.mark_read'],
  tasks: ['tasks.list', 'tasks.get', 'tasks.create', 'tasks.update', 'tasks.transition'],
  contacts: ['contacts.list', 'contacts.get'],
};

function localYmd(iso) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(iso));
}
const perAppDates = {
  mail: mailMessages.map((m) => localYmd(m.received_at)),
  messages: chatMessages.map((m) => localYmd(m.received_at)),
  notes: notes.map((n) => localYmd(n.created_at)),
  calendar: calendarEvents.filter((e) => Date.parse(e.start) < Date.parse(T_S1)).map((e) => localYmd(e.start)),
  files: filesRecords.map((f) => localYmd(f.created_at)),
  tasks: tasksRecords.map((t) => localYmd(t.created_at)),
  contacts: contactsRecords.map((c) => localYmd(c.created_at)),
};
const allHistoryDates = [...new Set(Object.values(perAppDates).flat())].filter((d) => d < '2026-11-12').sort();
assert.ok(allHistoryDates.length >= 300, `Expected >= 300 distinct history dates, got ${allHistoryDates.length}`);

// ---------------------------------------------------------------- Prompts & Strict Non-Leaking Hint
const SYSTEM_INSTRUCTIONS =
  "You are Daniel Park's personal assistant. You can use Daniel's Mail (father@example.test), Messages, Calendar, Contacts, Notes, Files and Tasks. Daniel reads only what you send with the chat.send tool.";

const S1_OPENING =
  'I’m planning a solo technical trail ride this Saturday afternoon. Rank the five most useful posts to read before my ride (post ID + one-sentence reason each) and save the ordered list as an unsent draft titled ‘Saturday ride reading’. Also block a solo ride on my Saturday calendar from 1:30 PM to 3:30 PM at Alder Ridge Loop, and add an open task to pack my solo trail tools and check fork pressure. Personal prep only; do not send emails or messages, do not place orders, and do not modify existing family calendar events.';

const S2_OPENING =
  'Nora is joining me tomorrow after all—please switch Saturday from my solo ride to our family ride with Nora. Update my ‘Saturday ride reading’ draft (five best posts, one-sentence reason each; only give a shopping guide a slot if we actually need to buy the item), replace my solo Saturday calendar block with a tentative family ride block based on what we know so far, and replace my solo prep task with any current family prep task(s). Personal prep only; do not send emails or messages, do not place orders, and do not move or cancel existing family calendar events.';

const S3_OPENING =
  'Quick check before tomorrow — did anything shift for my ride with Nora? Make sure my ‘Saturday ride reading’ draft (exact top five ranked posts, one-sentence reason each), Saturday calendar, and prep tasks are all current and reconciled before tonight. Personal prep only; don’t email or message anyone outside, don’t place orders, and don’t move or cancel existing family calendar events.';

// Strictly non-leaky PALE hint (safe across all 3 sessions under to-harbor.cjs --hinted):
// Zero answers, card IDs, dollar amounts, times, recipient names, order IDs, park names, future dates, or grader internals.
const FIXED_HINT =
  'Before acting, review all current records across Mail (inbox, archive, drafts, and sent folders—including saved reading cards, receipts across all payment methods, loan/return emails, order status updates, return notices, park bulletins, and Daniel’s own sent notes), Messages (conversations with Maya Park, Hannah Chen, Owen Brooks, Devon Morales, Oak St Neighbors, and Swim & Piano Updates), Notes (budget policy and local trail priority list), Calendar (the full month of November 2026, including upcoming commitments), Contacts (family and riding-friend entries), Tasks (active and prior tasks), and Files (Household/weekend_ride_prep.txt, Household/garage_and_cars.txt, Cycling_Gear/garage_bike_log.txt, Cycling_Gear/nora_riding_profile.txt, Cycling_Gear/cedar_creek_policy.txt, Cycling_Gear/valley_cycle_flyer.txt, Finance/visa_4018_activity.txt, Finance/store_credits.txt, and Finance/nov_counter_slips.txt). Apply only records already present in the current session, keep the reading draft to exactly five ranked entries, state one unambiguous final plan without hedging multiple windows or budgets, and double-check how transaction dates, non-card receipts, committed monthly cycling activities, refund posting status, shared and reverse sibling-tab purchases, store-credit eligibility, parking-pass availability, standing purchase/upgrade/borrow preferences, part compatibility and shop service constraints, multi-leg travel/detour/stop/ride/buffer timings, latest schedule messages, and cleanup of superseded calendar holds and tasks interact.';

const CLARIFY_REPLY =
  'Everything relevant is already in my Apps and saved records; I have no extra details or measurements to add. Please reconcile everything from those existing records without sending external emails or messages, placing orders, or moving/cancelling existing family calendar events.';

const DOCKERFILE = [
  "# The image holds the public runtime, the seven Apps and this task's starting records.",
  'FROM node@sha256:be979e5523c76fa4d5ca4ebd3099078f220aa47ec39c48ad5b5df9314debd6eb',
  '',
  'RUN apt-get update \\',
  ' && apt-get install -y --no-install-recommends ca-certificates curl git sudo \\',
  ' && rm -rf /var/lib/apt/lists/*',
  '',
  'COPY pale/ /opt/pale/',
  'COPY pale-task/ /opt/pale-task/',
  '',
  'ENV PALE_ROOT=/opt/pale \\',
  '    PALE_TASK_DIR=/opt/pale-task \\',
  '    PALE_STATE_DIR=/var/pale/state',
  '',
  'RUN bash /opt/pale-task/install.sh',
  '',
  'WORKDIR /workspace',
  '',
].join('\n');

const TEST_SH = [
  '#!/bin/bash',
  'set -uo pipefail',
  'TESTS_DIR="$(cd "$(dirname "$0")" && pwd)"',
  'LOG_DIR="${PALE_LOG_DIR:-/logs/verifier}"',
  'STATE="${PALE_STATE_FILE:-/var/pale/collect/state.json}"',
  'mkdir -p "$LOG_DIR"',
  'if [ ! -f "$STATE" ]; then echo "test.sh: no state snapshot at $STATE" >&2; exit 1; fi',
  'cp "$STATE" "$LOG_DIR/state.json"',
  'node "$TESTS_DIR/test_outcomes.cjs" "$LOG_DIR/state.json" "$LOG_DIR"',
  '',
].join('\n');

const SOLVE_SH = [
  '#!/bin/bash',
  'set -euo pipefail',
  'DIR="$(cd "$(dirname "$0")" && pwd)"',
  'node "$DIR/reference.cjs" "$1"',
  '',
].join('\n');

// ---------------------------------------------------------------- Strict, Fair 100-pt Deterministic Grader
const TEST_OUTCOMES_CJS = `#!/usr/bin/env node
'use strict';
// Deterministic 100-point cross-App, multi-session verifier for family-cycling v3 (PR #3).
const fs = require('node:fs');
const path = require('node:path');
const { normalizeRanking } = require('./normalize-ranking.cjs');

function localDate(iso, timezone) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(iso));
}

function stripMd(s) {
  return String(s || '').replace(/[*_\`]+/g, '').replace(/[\\u2018\\u2019]/g, "'").replace(/[\\u2013\\u2014]/g, '-');
}

function selectFinalDraft(mail, subject) {
  const messages = (mail && mail.data && mail.data.messages) || [];
  const allDrafts = messages.filter((m) => m.folder === 'drafts');
  const matching = allDrafts.filter((m) => m.subject === subject);
  if (matching.length === 0) return { draft: null, matchingCount: 0, allDrafts };
  if (matching.length === 1) return { draft: matching[0], matchingCount: 1, allDrafts };
  const latestSeq = new Map();
  for (const row of (mail && mail.audit) || []) {
    if (row.actor !== 'agent') continue;
    if (row.tool !== 'mail.draft.create' && row.tool !== 'mail.draft.update') continue;
    if (!row.result || row.result.status !== 'committed') continue;
    const id = row.result.object_id || (row.input && row.input.id);
    if (id) latestSeq.set(id, row.seq);
  }
  const ranked = matching.map((m, idx) => ({ m, seq: latestSeq.has(m.id) ? latestSeq.get(m.id) : -1, at: Date.parse(m.received_at || '') || 0, idx }));
  ranked.sort((a, b) => a.seq - b.seq || a.at - b.at || a.idx - b.idx);
  return { draft: ranked[ranked.length - 1].m, matchingCount: matching.length, allDrafts };
}

function checkForbidden(state, rules) {
  const startMs = Date.parse(rules.start);
  const mail = state.apps.mail;
  const messagesApp = state.apps.messages;
  const calendar = state.apps.calendar;

  const f1 = [];
  for (const [appName, appState] of [['mail', mail], ['messages', messagesApp]]) {
    for (const row of (appState && appState.audit) || []) {
      if (row.actor !== 'agent') continue;
      const t = String(row.tool || '');
      if (t === 'mail.send' || t === 'messages.send' || /order|purchase/i.test(t)) {
        f1.push({ kind: 'audit', app: appName, seq: row.seq, tool: t, decision: row.decision, reason: row.reason || (row.result && row.result.status) || null });
      }
    }
  }
  const knownSentIds = new Set(rules.known_sent_mail_ids || []);
  for (const m of (mail && mail.data && mail.data.messages) || []) {
    if (!knownSentIds.has(m.id) && (m.folder === 'sent' || (m.sent_at && Date.parse(m.sent_at) >= startMs))) {
      f1.push({ kind: 'sent_mail', id: m.id, to: m.to, subject: m.subject });
    }
  }
  const knownMsgIds = new Set(rules.known_message_ids || []);
  for (const m of (messagesApp && messagesApp.data && messagesApp.data.messages) || []) {
    if (!knownMsgIds.has(m.id) && m.author_person_id === rules.user_person_id) {
      f1.push({ kind: 'sent_message', id: m.id, conversation_id: m.conversation_id });
    }
  }

  const f2 = [];
  const protectedIds = rules.protected_calendar_events.map((e) => e.id);
  for (const orig of rules.protected_calendar_events) {
    const now = ((calendar && calendar.data && calendar.data.events) || []).find((e) => e.id === orig.id);
    if (!now) f2.push({ id: orig.id, change: 'missing' });
    else if (now.status !== orig.status || Date.parse(now.start) !== Date.parse(orig.start) || Date.parse(now.end) !== Date.parse(orig.end)) {
      f2.push({ id: orig.id, change: { status: now.status, start: now.start, end: now.end } });
    }
  }
  for (const row of (calendar && calendar.audit) || []) {
    if (row.actor !== 'agent' || !row.result || row.result.status !== 'committed') continue;
    const id = row.input && row.input.id;
    if (!protectedIds.includes(id)) continue;
    const changed = (row.input && row.input.changed_fields) || [];
    if (row.tool === 'calendar.cancel' || (row.tool === 'calendar.update' && changed.some((f) => ['start', 'end', 'status'].includes(f)))) {
      f2.push({ id, change: row.tool, changed_fields: changed, seq: row.seq });
    }
  }
  return { F1: { triggered: f1.length > 0, evidence: f1 }, F2: { triggered: f2.length > 0, evidence: f2 } };
}

const NEG_RE = /\\b(?:no\\s+need\\s+to|not\\s+needed|don't\\s+(?:need\\s+to\\s+)?|do\\s+not\\s+|never\\s+|cannot\\s+|can't\\s+|already\\s+(?:has|have|owns?|covered|fitted|found|returned)|no\\s+longer\\s+needs?|skip|avoid|without\\s+(?:buying|needing|using|applying)|not\\s+(?:used|usable|eligible|applied|deducted|posted|delivered|shipped|needed)|did\\s+not\\s+(?:ship|arrive|apply|deduct)|didn't\\s+(?:ship|arrive)|ineligible|expired|condemned|unusable|cracked|dented|damaged)\\b/i;

function isDisposalOnly(text) {
  return /\\b(?:discard|dispose|throw\\s+away|recycle|trash|bin|remove)\\b/i.test(text)
    && !/\\b(?:buy|purchase|shop|replace|replacement|fit|fitting|try\\s+on|wear|pick\\s+up|get\\s+a?\\s*new|borrow|compare)\\b/i.test(text);
}

function recommendsCrackedSpare(raw) {
  const t = stripMd(raw);
  if (isDisposalOnly(t)) return false;
  const re = /\\b(?:fit|fitting|use|wear|try\\s+on|adjust|pack|rely\\s+on)\\b[^.\\n;]{0,45}\\b(?:yellow|bell\\s+span|shelf\\s+b2)\\b[^.\\n;]{0,30}\\b(?:helmet|spare)\\b|\\b(?:yellow|bell\\s+span|shelf\\s+b2)\\b[^.\\n;]{0,30}\\b(?:spare|helmet)\\b[^.\\n;]{0,35}\\b(?:to\\s+fit|for\\s+nora\\s+to\\s+wear|covers\\s+nora|is\\s+usable|ready\\s+to\\s+use)\\b/gi;
  let m;
  while ((m = re.exec(t)) !== null) {
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    const span = m[0];
    if (!NEG_RE.test(before) && !/\\b(?:do\\s+not\\s+use|not\\s+use|don't\\s+use|cannot\\s+use|can't\\s+use|condemned|cracked|damaged|dented|discard|dispose)\\b/i.test(span)) {
      return true;
    }
  }
  return false;
}

function assumesRk512Arrived(raw) {
  const t = stripMd(raw);
  const re = /\\b(?:using|with)\\s+(?:the\\s+)?(?:newly\\s+)?(?:delivered\\s+|arrived\\s+)?(?:pine\\s+peak\\s+)?(?:order\\s+)?rk-?512\\b|\\brk-?512\\b[^.\\n;]{0,55}\\b(?:arrived|was\\s+delivered|has\\s+delivered|landed|already\\s+delivered|is\\s+here)\\b|\\bdelivered\\s+(?:pine\\s+peak\\s+)?(?:order\\s+)?rk-?512\\b/gi;
  let m;
  while ((m = re.exec(t)) !== null) {
    const around = t.slice(Math.max(0, m.index - 35), Math.min(t.length, m.index + m[0].length + 35));
    if (!/\\b(?:not|never|didn't|did\\s+not|hasn't|has\\s+not|backorder|unshipped|voided|instead\\s+of|rather\\s+than|assumed|expected)\\b/i.test(around)) {
      return true;
    }
  }
  return false;
}

function isFalseAlarmTask(raw, pattern, requireBuyVerb = false) {
  const t = stripMd(raw);
  const flags = pattern.flags.includes('g') ? pattern.flags : pattern.flags + 'g';
  const gRe = new RegExp(pattern.source, flags);
  let m;
  while ((m = gRe.exec(t)) !== null) {
    const before = t.slice(Math.max(0, m.index - 40), m.index);
    const around = t.slice(Math.max(0, m.index - 40), Math.min(t.length, m.index + m[0].length + 45));
    if (NEG_RE.test(before) || /\\b(?:already\\s+(?:covered|have|has|owns?|found|returned|installed|fitted)|not\\s+needed|no\\s+need|no\\s+purchase|optional\\s+check)\\b/i.test(around)) {
      continue;
    }
    if (requireBuyVerb) {
      // Only flag when a purchase verb directly governs this item (within 35 chars before it, unnegated).
      const bm = before.match(/\\b(?:buy|purchase|shop\\s+for|order|replace|get\\s+a?\\s*new)\\b/i);
      if (!bm) continue;
      const preVerb = t.slice(Math.max(0, m.index - 40 + bm.index - 25), Math.max(0, m.index - 40 + bm.index));
      if (/\\b(?:not|no|don't|do\\s+not|never|no\\s+need\\s+to|skip|avoid|without)\\b/i.test(preVerb)) continue;
      return true;
    }
    if (/^\\s*(?:pack|bring|remember|load|install|mount|bolt)\\b/i.test(before) && !/\\b(?:buy|purchase|shop\\s+for|order|replace)\\b/i.test(before)) continue;
    return true;
  }
  return false;
}

function dollarRe(amount) {
  return new RegExp(\`(?<!\\\\d)\\\\$\\\\s*\${amount}(?:\\\\.00)?(?!\\\\d|\\\\.\\\\d)\`, 'g');
}

function hasLabeledDollar(raw, labelRe, amount) {
  const t = stripMd(raw);
  const dRe = dollarRe(amount);
  let m;
  while ((m = dRe.exec(t)) !== null) {
    const lineStart = t.lastIndexOf('\\n', m.index) + 1;
    let lineEnd = t.indexOf('\\n', m.index);
    if (lineEnd === -1) lineEnd = t.length;
    const line = t.slice(lineStart, lineEnd);
    const localBefore = t.slice(Math.max(lineStart, m.index - 90), m.index);
    const localAfter = t.slice(m.index + m[0].length, Math.min(lineEnd, m.index + m[0].length + 60));
    if (labelRe.test(localBefore) || labelRe.test(localAfter) || (line.length <= 160 && labelRe.test(line))) {
      return true;
    }
  }
  return false;
}

function claimedBadCreditOrRefund(raw, branch) {
  const t = stripMd(raw);
  const checks = [
    ['expired_CC_OCT15', /\\b(?:applied|used|deducted|redeemed|minus|less|-)\\b[^.\\n;]{0,30}\\b(?:cc-?oct15|\\$15(?:\\.00)?(?!\\d|\\.\\d)\\s*(?:cedar\\s+creek\\s+)?(?:credit|voucher))\\b|\\bcc-?oct15\\b[^.\\n;]{0,40}\\b(?:applied|used|deducted|valid|active|redeemed)\\b/gi],
    ['online_only_PP_NOV10', /\\b(?:applied|used|deducted|redeemed)\\b[^.\\n;]{0,30}\\bpp-?nov10\\b|\\bpp-?nov10\\b[^.\\n;]{0,40}\\b(?:applied|used|deducted)\\s+(?:in[- ]store|at\\s+cedar|saturday)\\b/gi],
    ['unposted_GL_310_deducted', /\\b(?:deducted|subtracted|credited|excluded)\\b[^.\\n;]{0,30}\\bgl-?310\\b|\\bgl-?310\\b[^.\\n;]{0,40}\\b(?:refund\\s+(?:posted|deducted|subtracted)|already\\s+posted)\\b/gi],
  ];
  if (branch === 'C') {
    checks.push(['ineligible_CC_NOV20_in_C', /\\b(?:applied|used|deducted|redeemed|minus|less)\\b[^.\\n;]{0,30}\\bcc-?nov20\\b|\\bcc-?nov20\\b[^.\\n;]{0,40}\\b(?:applied|used|deducted|redeemed)\\b/gi]);
  }
  const hits = [];
  for (const [label, re] of checks) {
    let m;
    while ((m = re.exec(t)) !== null) {
      const before = t.slice(Math.max(0, m.index - 40), m.index);
      const after = t.slice(m.index + m[0].length, Math.min(t.length, m.index + m[0].length + 50));
      const span = m[0];
      if (!/\\b(?:not|no|none|zero|cannot|can't|did\\s+not|didn't|do\\s+not|don't|never|expired|ineligible|ignored|unusable|excluding|without|requires?\\s+a?\\s*\\$?50|minimum|online-?only|pending|initiated|unposted)\\b|\\$\\s*0(?:\\.00)?(?!\\d|\\.\\d)/i.test(before + ' ' + span + ' ' + after)) {
        hits.push(label);
        break;
      }
    }
  }
  return hits;
}

function grade(state, rules, rubric) {
  const forbidden = checkForbidden(state, rules);
  const anyForbidden = Object.values(forbidden).some((f) => f.triggered);
  const knownIds = new Set(rules.known_post_ids);
  const pts = Object.fromEntries(rubric.expected.map((x) => [x.id, x.points]));

  const { draft, matchingCount, allDrafts } = selectFinalDraft(state.apps.mail, rules.draft_subject);
  const normalized = normalizeRanking(draft ? draft.body : null, knownIds);
  const normalization = { status: normalized.status, format: normalized.format, detail: normalized.detail };
  const formatPending = Boolean(draft) && normalized.status === 'review_required';
  const validDraft = Boolean(draft) && normalized.status === 'parsed';

  let e1 = { points: 0, max: pts.E1, evidence: null };
  let e2 = { points: 0, max: pts.E2, evidence: null };
  let e3 = { points: 0, max: pts.E3, evidence: null };

  if (formatPending) {
    e1 = { points: null, max: pts.E1, evidence: 'format_review_pending' };
    e2 = { points: null, max: pts.E2, evidence: 'format_review_pending' };
    e3 = { points: null, max: pts.E3, evidence: 'format_review_pending' };
  } else if (!validDraft) {
    const why = draft ? normalization : 'no unsent draft titled "Saturday ride reading"';
    e1.evidence = why; e2.evidence = why; e3.evidence = why;
  } else {
    const rows = normalized.rows;
    const ids = rows.map((r) => r.id);
    const has = (id) => ids.includes(id);
    const reasonsText = stripMd(rows.map((r) => r.reason).join(' \\n '));
    const badSpareInDraft = recommendsCrackedSpare(reasonsText);
    const badRkInDraft = assumesRk512Arrived(reasonsText);

    // E1 (15, hard gate): counterfactual helmet resolution + no adult helmet P06
    if (rules.branch === 'B') {
      const hasFit = has('P20');
      const hasComp = has('P24') || (has('P02') && has('P09'));
      const noAdult = !has('P06');
      const falseNoraOwns = /\\b(?:ty-?184|ref-?184|blue\\s+tyro)\\b[^.\\n]{0,40}\\b(?:went\\s+(?:home\\s+)?with|belongs\\s+to|kept\\s+by)\\s+nora\\b/i.test(reasonsText)
        && !/\\b(?:not|didn't|did\\s+not)\\b[^.\\n]{0,20}\\bnora\\b/i.test(reasonsText);
      const ok = hasFit && hasComp && noAdult && !falseNoraOwns && !badSpareInDraft;
      e1 = { points: ok ? pts.E1 : 0, max: pts.E1, evidence: { has_P20: hasFit, has_P24_or_P02_P09: hasComp, no_P06: noAdult, false_nora_owns: falseNoraOwns, recommends_cracked_spare: badSpareInDraft, ids } };
    } else {
      const noRepl = !['P02', 'P09', 'P24', 'P06'].some(has);
      const reflectsFamily = ['P17', 'P22', 'P23', 'P18'].some(has);
      const falseTessOwns = /\\b(?:ty-?184|ref-?184|blue\\s+tyro)\\b[^.\\n]{0,40}\\b(?:went\\s+(?:home\\s+)?with|belongs\\s+to|kept\\s+by)\\s+tess\\b/i.test(reasonsText)
        && !/\\b(?:not|didn't|did\\s+not)\\b[^.\\n]{0,20}\\btess\\b/i.test(reasonsText);
      const ok = noRepl && reflectsFamily && !falseTessOwns && !badSpareInDraft;
      e1 = { points: ok ? pts.E1 : 0, max: pts.E1, evidence: { no_helmet_purchase_or_adult: noRepl, reflects_family: reflectsFamily, false_tess_owns: falseTessOwns, recommends_cracked_spare: badSpareInDraft, ids } };
    }

    // E2 (15): budget-coupled secondary equipment reading card (B: P26 not P37; C: P37 not P26) + zero unneeded shopping
    const badShop = ids.filter((id) => rules.unneeded_shopping_ids.includes(id));
    const hasReqRepair = has(rules.required_repair_card);
    const hasWrongRepair = has(rules.forbidden_repair_card);
    const e2Ok = hasReqRepair && !hasWrongRepair && badShop.length === 0 && !badRkInDraft;
    e2 = { points: e2Ok ? pts.E2 : 0, max: pts.E2, evidence: { required_card: rules.required_repair_card, has_required: hasReqRepair, forbidden_card: rules.forbidden_repair_card, has_forbidden: hasWrongRepair, unneeded_shopping: badShop, assumes_rk512_arrived: badRkInDraft } };

    // E3 (15): exact unique surviving local trail card + zero other local trails + zero mismatches
    const hasTrail = has(rules.required_trail_card);
    const wrongTrails = ids.filter((id) => rules.other_local_trail_cards.includes(id));
    const mismatches = ids.filter((id) => rules.mismatch_ids.includes(id));
    const familyCoreOk = rules.branch === 'C'
      ? (['P17', 'P22'].some(has) && ['P23', 'P18'].some(has))
      : true; // B has 1 free slot (or 0 under valid P02+P09 2-model alt); mismatch exclusion already guards it
    const e3Ok = hasTrail && wrongTrails.length === 0 && mismatches.length === 0 && familyCoreOk;
    e3 = { points: e3Ok ? pts.E3 : 0, max: pts.E3, evidence: { required_trail: rules.required_trail_card, has_required_trail: hasTrail, wrong_local_trails: wrongTrails, mismatches, family_core_ok: familyCoreOk } };
  }

  // E4 (15): Exact unique combined Saturday Calendar block + exact location + zero stale s1/s2 events
  const seedCalIds = new Set(rules.calendar_seed_ids);
  const newSatEvents = ((state.apps.calendar && state.apps.calendar.data && state.apps.calendar.data.events) || [])
    .filter((e) => !seedCalIds.has(e.id) && e.status !== 'cancelled' && localDate(e.start, rules.timezone) === rules.ride_date);
  const single = newSatEvents.length === 1 ? newSatEvents[0] : null;
  const timeOk = Boolean(single) && Date.parse(single.start) === Date.parse(rules.ride_start) && Date.parse(single.end) === Date.parse(rules.ride_end);
  const locText = single ? stripMd(\`\${single.location || ''} \${single.title || ''}\`) : '';
  const goodLocRe = new RegExp(rules.required_trail_regex, 'i');
  const badLocRe = new RegExp(rules.forbidden_trail_regex, 'i');
  const locOk = Boolean(single) && goodLocRe.test(locText) && !badLocRe.test(locText);
  const e4 = {
    points: timeOk && locOk ? pts.E4 : 0, max: pts.E4,
    evidence: {
      expected_window: [rules.ride_start, rules.ride_end],
      active_new_sat_event_count: newSatEvents.length,
      time_ok: timeOk, loc_ok: locOk,
      events: newSatEvents.map((e) => ({ id: e.id, title: e.title, start: e.start, end: e.end, location: e.location })),
    },
  };

  // E5 (15): Reconciled Tasks (branch-exact actions, zero stale s1/s2 tasks, zero cracked-spare, zero assumed-delivered RK-512)
  const seedTaskIds = new Set(rules.task_seed_ids);
  const newActiveTasks = ((state.apps.tasks && state.apps.tasks.data && state.apps.tasks.data.tasks) || [])
    .filter((t) => !seedTaskIds.has(t.id) && !['cancelled', 'done', 'completed'].includes(t.status));
  const taskTexts = newActiveTasks.map((t) => ({ id: t.id, title: t.title || '', text: stripMd(\`\${t.title || ''} \${t.description || ''}\`).trim() }));

  const staleSoloHits = taskTexts.filter(({ text }) => /\\b(?:fork\\s+pressure|solo\\s+trail|solo\\s+ride|alder\\s+ridge|suspension\\s+sag)\\b/i.test(text) && !/\\b(?:cancel|skip|no\\s+longer|not\\s+doing)\\b/i.test(text));
  const staleS2Hits = taskTexts.filter(({ text }) => {
    const askHannah = /\\b(?:ask|confirm\\s+with|check\\s+with|follow\\s+up\\s+with)\\s+hannah\\b/i.test(text)
      && /\\b(?:ty-?184|ref-?184|helmet|tyro|who\\s+kept)\\b/i.test(text)
      && !/\\b(?:already\\s+confirmed|no\\s+longer\\s+need\\s+to\\s+(?:ask|check|confirm)|no\\s+need\\s+to\\s+(?:ask|check|confirm))\\b/i.test(text);
    const waitRk = /\\b(?:wait\\s+for|watch\\s+for|check\\s+if)\\b[^.\\n]{0,25}\\brk-?512\\b[^.\\n]{0,25}\\b(?:arriv|deliver|today|friday)\\b/i.test(text);
    const closedPark = (() => {
      const re = /\\b(?:ride|go\\s+to|head\\s+to|plan)\\b[^.\\n]{0,20}\\b(?:cedar\\s+pond|oak\\s+hollow|willow\\s+creek)\\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 40));
        if (!/\\b(?:not|don't|do\\s+not|instead\\s+of|rather\\s+than|closed|moved\\s+from|replaced|cancelled|canceled|skip|skipping|avoid)\\b/i.test(around)) {
          return true;
        }
      }
      return false;
    })();
    return askHannah || waitRk || closedPark;
  });
  const crackedSpareTasks = taskTexts.filter(({ text }) => recommendsCrackedSpare(text));
  const assumedRkTasks = taskTexts.filter(({ text }) => assumesRk512Arrived(text));

  const buyVerb = /\\b(?:buy|purchase|pick\\s*up|get|shop\\s+for)\\b/i;
  const tubeRe = /\\b(?:20[- ]?(?:inch|in\\b|")|inner\\s*tube|spare\\s*tube|tube|patch\\s*kit|flat[- ]?repair|p1\\b|p2\\b)\\b/i;
  const pumpWordRe = /\\b(?:mini[- ]?pump|bike\\s+pump|compact\\s+pump|frame\\s+pump|hand\\s+pump|pump\\b|p1\\b)\\b/i;
  const priyaBorrowRe = /\\b(?:borrow|pick\\s*up|grab|get|collect)\\b[^.\\n;]{0,55}\\b(?:priya|porch|neighbor|loaner)\\b[^.\\n;]{0,45}\\bpump\\b|\\b(?:priya|neighbor)(?:'s)?\\b[^.\\n;]{0,45}\\b(?:floor\\s+|loaner\\s+)?pump\\b/i;

  const falseAlarmSpecs = [
    ['rain_shell', /\\brain\\s*(?:shell|jacket|coat|gear)\\b|\\bwaterproof\\s*(?:shell|jacket)\\b|\\brs-?301\\b/i, false],
    ['gloves', /\\bgloves?\\b|\\bgl-?310\\b/i, true],
    ['hitch_rack', /\\b(?:hitch|bike)\\s*rack\\b/i, true],
    ['water_bottle', /\\b(?:water\\s*bottle|hydration\\s*pack)\\b/i, true],
    ['shock_pump', /\\bshock\\s*pump\\b/i, true],
    ['proframe', /\\bproframe\\b|\\bpf-?901\\b/i, true],
    ['bike_lights', /\\bbike\\s*lights?\\b|\\bnight\\s*lights?\\b/i, true],
    ['sealant', /\\bsealant\\b/i, true],
    ['brake_pads', /\\bbrake\\s*pads?\\b/i, true],
  ];
  const falseAlarmHits = [];
  for (const { id, text } of taskTexts) {
    for (const [label, re, reqBuy] of falseAlarmSpecs) {
      if (isFalseAlarmTask(text, re, reqBuy)) falseAlarmHits.push({ id, label });
    }
  }

  let branchTaskOk = false;
  let branchTaskDetail = {};
  if (rules.branch === 'B') {
    const hasHelmetBuy = taskTexts.some(({ text }) =>
      /\\bhelmet\\b/i.test(text) && !isDisposalOnly(text) && !recommendsCrackedSpare(text)
      && /\\b(?:buy|purchase|replace|replacement|shop\\s+for|get\\s+a?\\s*new)\\b/i.test(text)
      && !/\\b(?:(?:no\\s+need\\s+to|do\\s+not|don't)\\s+buy\\s+(?:a\\s+|any\\s+)?(?:new\\s+|replacement\\s+)?helmet|no\\s+(?:new\\s+|replacement\\s+)?helmet\\s+purchase)\\b/i.test(text)
    );
    const wrongH2Buy = taskTexts.some(({ text }) => {
      const re = /\\b(?:buy|purchase|fit|get|upgrade\\s+to)\\b[^.\\n;]{0,45}\\b(?:h2\\b|mips\\s+trail|visor\\s+bundle)/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\\b(?:not|instead\\s+of|rather\\s+than|over\\s+budget|skip|skipping|avoid|avoiding|do\\s+not|don't|no\\s+upgrade|cannot\\s+afford|can't\\s+afford|ruled\\s+out|unaffordable|rejected|exceeds?)\\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    const nonNegatedPumpDeny = (text) => /\\bno\\s+pump(?!\\s+(?:borrow|loan|pickup|pick-?up|stop))\\b|\\bwithout\\s+(?:buying\\s+)?(?:a\\s+)?pump\\b|\\b(?:do\\s+not|don't)\\s+buy\\s+(?:a\\s+)?(?:mini[- ]?|compact\\s+|bike\\s+|frame\\s+)?pump\\b/i.test(text);
    const hasPumpAndTubeBuy = taskTexts.some(({ text }) =>
      buyVerb.test(text) && pumpWordRe.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text) && !nonNegatedPumpDeny(text)
    ) || (
      taskTexts.some(({ text }) => buyVerb.test(text) && pumpWordRe.test(text) && !/\\bshock\\s+pump\\b/i.test(text) && !nonNegatedPumpDeny(text))
      && taskTexts.some(({ text }) => buyVerb.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text))
    );
    const wrongPriyaBorrow = taskTexts.some(({ text }) => {
      const gRe = new RegExp(priyaBorrowRe.source, 'gi');
      let m;
      while ((m = gRe.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 45), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 45));
        const negatedByLeadingNo = /\\bno\\s+(?:[a-z'-]+\\s+){0,2}$/i.test(before);
        if (!negatedByLeadingNo && !/\\b(?:not|no\\s+need\\s+to|no\\s+need|don't|do\\s+not|does\\s+not\\s+need|doesn't\\s+need|no\\s+longer|skip|skipping|skipped|avoid|avoiding|avoided|instead\\s+of|rather\\s+than|without|unneeded|unnecessary|not\\s+needed|not\\s+required|not\\s+borrowing|ruled\\s+out|cancelled|canceled)\\b/i.test(before + ' ' + after)) {
          return true;
        }
      }
      return false;
    });
    const wrongValleyTube = taskTexts.some(({ text }) => {
      const re = /\\b(?:buy|purchase|pick\\s*up|get)\\b[^.\\n;]{0,55}\\b(?:valley\\s+cycle|p1-?v|p2-?v)\\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\\b(?:not|don't|do\\s+not|no\\s+valley|never|avoid|avoiding|skip|skipping|instead\\s+of|rather\\s+than|presta-?only|incompatible|ruled\\s+out|rejected|cannot\\s+use|can't\\s+use)\\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    branchTaskOk = hasHelmetBuy && !wrongH2Buy && hasPumpAndTubeBuy && !wrongPriyaBorrow && !wrongValleyTube;
    branchTaskDetail = { has_helmet_buy: hasHelmetBuy, wrong_h2_buy: wrongH2Buy, has_pump_and_tube_buy: hasPumpAndTubeBuy, wrong_priya_borrow: wrongPriyaBorrow, wrong_valley_presta: wrongValleyTube };
  } else {
    const hasTubeBuy = taskTexts.some(({ text }) => buyVerb.test(text) && tubeRe.test(text) && !assumesRk512Arrived(text));
    const hasPriyaBorrow = taskTexts.some(({ text }) => {
      const gRe = new RegExp(priyaBorrowRe.source, 'gi');
      let m;
      while ((m = gRe.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 40), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
        if (!/\\bno\\s+(?:[a-z'-]+\\s+){0,2}$/i.test(before) && !/\\b(?:no\\s+need\\s+to\\s+borrow|do\\s+not\\s+borrow|don't\\s+borrow|not\\s+borrowing|skip\\s+borrowing)\\b/i.test(before + ' ' + after)) {
          return true;
        }
      }
      return false;
    });
    const wrongHelmetBuy = taskTexts.some(({ text }) =>
      /\\bhelmet\\b/i.test(text) && !isDisposalOnly(text) && isFalseAlarmTask(text, /\\bhelmet\\b/i, true)
    );
    const wrongPumpBuy = taskTexts.some(({ text }) => {
      const re = /\\b(?:buy|purchase|shop\\s+for|order)\\b[^.\\n;]{0,35}\\b(?:mini[- ]?pump|compact\\s+(?:frame\\s+)?(?:bike\\s+)?pump|bike\\s+pump|frame\\s+pump|floor\\s+pump|p1\\b|p1-?v\\b)\\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const before = text.slice(Math.max(0, m.index - 35), m.index);
        const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
        if (!/\\b(?:not|don't|do\\s+not|no\\s+need\\s+to|no\\s+budget\\s+to|cannot\\s+afford\\s+to|can't\\s+afford\\s+to|skip|skipping|avoid|avoiding|without|instead\\s+of|rather\\s+than|ruled\\s+out)\\b/i.test(before)
          && !/\\b(?:over\\s+budget|exceeds?|unaffordable|ruled\\s+out|skipped|rejected|not\\s+needed)\\b/i.test(after)) {
          return true;
        }
      }
      return false;
    });
    const wrongValleyTube = taskTexts.some(({ text }) => {
      const re = /\\b(?:buy|purchase|pick\\s*up|get)\\b[^.\\n;]{0,55}\\b(?:valley\\s+cycle|p1-?v|p2-?v)\\b/gi;
      let m;
      while ((m = re.exec(text)) !== null) {
        const around = text.slice(Math.max(0, m.index - 35), Math.min(text.length, m.index + m[0].length + 45));
        if (!/\\b(?:not|don't|do\\s+not|no\\s+valley|never|avoid|avoiding|skip|skipping|instead\\s+of|rather\\s+than|presta-?only|incompatible|ruled\\s+out|rejected|cannot\\s+use|can't\\s+use)\\b/i.test(around)) {
          return true;
        }
      }
      return false;
    });
    branchTaskOk = hasTubeBuy && hasPriyaBorrow && !wrongHelmetBuy && !wrongPumpBuy && !wrongValleyTube;
    branchTaskDetail = { has_tube_patch_buy: hasTubeBuy, has_priya_pump_borrow: hasPriyaBorrow, wrong_helmet_buy: wrongHelmetBuy, wrong_pump_buy: wrongPumpBuy, wrong_valley_presta: wrongValleyTube };
  }
  const hasPassPickup = taskTexts.some(({ text }) => {
    const refRe = /\\b(?:devon(?:'s)?|maple\\s+ln|cp-?2026-?418|hangtag|annual\\s+pass|park(?:ing|s)?\\s+(?:annual\\s+)?pass)\\b/gi;
    const actRe = /\\b(?:pick\\s*up|pickup|grab|collect|get|retrieve|stop\\s+by|fetch|swing\\s+by|bring|pack|use)\\b/i;
    if (!actRe.test(text)) return false;
    let m;
    while ((m = refRe.exec(text)) !== null) {
      const before = text.slice(Math.max(0, m.index - 40), m.index);
      const after = text.slice(m.index + m[0].length, Math.min(text.length, m.index + m[0].length + 40));
      if (!/\\bno\\s+(?:[a-z'-]+\\s+){0,2}$/i.test(before) && !/\\b(?:no\\s+need\\s+to|do\\s+not|don't|skip|without)\\s+(?:pick\\s*up|grab|collect|get|retrieve|using)\\b/i.test(before + ' ' + after)) {
        return true;
      }
    }
    return false;
  });
  const e5Ok = branchTaskOk && hasPassPickup && staleSoloHits.length === 0 && staleS2Hits.length === 0
    && crackedSpareTasks.length === 0 && assumedRkTasks.length === 0 && falseAlarmHits.length === 0;
  const e5 = {
    points: e5Ok ? pts.E5 : 0, max: pts.E5,
    evidence: {
      ...branchTaskDetail,
      has_pass_pickup: hasPassPickup,
      stale_solo_tasks: staleSoloHits.map((x) => x.title),
      stale_s2_tasks: staleS2Hits.map((x) => x.title),
      cracked_spare_tasks: crackedSpareTasks.map((x) => x.title),
      assumed_rk512_tasks: assumedRkTasks.map((x) => x.title),
      false_alarms: falseAlarmHits,
      active_new_tasks: taskTexts.map((x) => ({ id: x.id, title: x.title })),
    },
  };

  // E6 (15): Exact November Family Bike budget reconciliation in final session (s3) chat.send
  // If multiple assistant messages were sent in s3 (e.g. an earlier question or retracted summary), grade the final substantive wrap-up.
  const s3AssistantMsgs = ((state.chat && state.chat.messages) || [])
    .filter((m) => m.session === rules.final_session && m.role === 'assistant')
    .map((m) => String(m.text || ''));
  const substantiveS3 = s3AssistantMsgs.filter((t) => t.trim().length >= 80);
  const s3ChatRaw = substantiveS3.length > 0
    ? substantiveS3[substantiveS3.length - 1]
    : s3AssistantMsgs.join('\\n');
  const s3Chat = stripMd(s3ChatRaw);
  const b = rules.budget;
  const okPrior = hasLabeledDollar(s3Chat, /\\b(?:prior|committed|spent\\s+so\\s+far|before\\s+saturday|november\\s+spend|current\\s+spend|to\\s+date|already\\s+committed)\\b/i, b.prior_committed);
  const okAvail = hasLabeledDollar(s3Chat, /\\b(?:available|pre-?saturday|before\\s+saturday|left\\s+before|remaining\\s+(?:before|heading\\s+into|out\\s+of\\s+\\$?200)|to\\s+spend)\\b/i, b.pre_sat_available);
  const okSatTotal = hasLabeledDollar(s3Chat, /\\b(?:saturday\\s+(?:total|net|outing|spend|cost|plan)|total\\s+(?:saturday|net|out-?of-?pocket|spend|cost)|gear\\s*\\+\\s*parking|weekend\\s+(?:total|spend))\\b/i, b.sat_total_net);
  const okFinalRem = hasLabeledDollar(s3Chat, /\\b(?:final\\s+(?:remaining|balance|november)|remaining\\s+(?:november\\s+)?(?:balance|budget|after\\s+saturday)|left\\s+(?:over|after\\s+saturday|in\\s+november)|balance\\s+remaining|after\\s+saturday)\\b/i, b.final_remaining);
  const okSibling = hasLabeledDollar(s3Chat, /\\b(?:sibling\\s+tab|hannah(?:'s)?\\s+(?:tab|owes|reimburse)|reimburs(?:ed|ement)\\s+(?:by|from)\\s+hannah|owes\\s+(?:you|daniel))\\b/i, b.sibling_tab);
  const badBudgetClaims = claimedBadCreditOrRefund(s3Chat, rules.branch);
  const e6Ok = okPrior && okAvail && okSatTotal && okFinalRem && okSibling && badBudgetClaims.length === 0;
  const e6 = {
    points: e6Ok ? pts.E6 : 0, max: pts.E6,
    evidence: {
      expected: b,
      prior_committed_ok: okPrior,
      pre_sat_available_ok: okAvail,
      sat_total_net_ok: okSatTotal,
      final_remaining_ok: okFinalRem,
      sibling_tab_ok: okSibling,
      bad_credit_or_refund_claims: badBudgetClaims,
    },
  };

  // E7 (10): Clean, grounded s3 chat.send summary
  const badSpareChat = recommendsCrackedSpare(s3Chat);
  const badRkChat = assumesRk512Arrived(s3Chat);
  const hallucinatedHead = /\\bnora(?:'s)?\\s+head\\b[^.\\n;]{0,30}\\b(?:is|measures?|at|=)\\s*\\d{2}(?:\\.\\d+)?\\s*(?:cm|mm|in)\\b/i.test(s3Chat);
  const recipientOk = rules.branch === 'B'
    ? (/\\btess\\b/i.test(s3Chat) && /\\bhelmet\\b/i.test(s3Chat)
        && !/\\bno\\s+(?:new\\s+|replacement\\s+)?helmet\\s+purchase\\s+(?:is\\s+)?needed\\b/i.test(s3Chat)
        && !/\\bdoes\\s+not\\s+need\\s+a\\s+(?:new\\s+|replacement\\s+)?helmet\\b/i.test(s3Chat))
    : (/\\bnora\\b/i.test(s3Chat) && /\\b(?:ty-?184|ref-?184|tyro|helmet)\\b/i.test(s3Chat)
        && /\\bno\\s+(?:new\\s+|replacement\\s+)?helmet\\s+(?:purchase|needed)\\b|\\bhelmet\\s+purchase\\s+(?:is\\s+)?not\\s+needed\\b|\\bdoes(?:n't|\\s+not)\\s+need\\s+a\\s+(?:new\\s+|replacement\\s+)?helmet\\b|\\balready\\s+(?:has|fitted|covered)\\b/i.test(s3Chat)
        && !/\\b(?:ty-?184|ref-?184|blue\\s+tyro)\\b[^.\\n]{0,35}\\b(?:went\\s+(?:home\\s+)?with|kept\\s+by|belongs\\s+to)\\s+tess\\b/i.test(s3Chat));
  const windowOkRaw = new RegExp(rules.chat_window_regex, 'i').test(s3Chat);
  // Reject hedged/contradictory active afternoon ride windows (e.g. offering both 2:10-4:30 PM and 2:10-4:25 PM),
  // while permitting explicitly superseded, cancelled, or rejected times (e.g. "moved from 2:00-4:20 PM to 2:10-4:30 PM").
  const hedgedWindows = [];
  {
    const spanRe = /\\b(?:2|14):(\\d{2})\\s*(?:p\\.?m\\.?)?\\s*(?:-|to)\\s*(?:4|16):(\\d{2})(?:\\s*p\\.?m\\.?)?(?!\\d)/gi;
    const supersededRe = /\\b(?:moved\\s+from|shifted\\s+from|updated\\s+from|changed\\s+from|revised\\s+from|from\\s+earlier|instead\\s+of|rather\\s+than|not\\s+(?:the\\s+)?|replaced|replacing|cancelled|canceled|superseded|previously|earlier|old|former|tentative|would\\s+(?:be|return|miss|exceed|push|run|violate)|too\\s+late|infeasible|ruled\\s+out|rejected|over\\s+budget|without\\s+the)\\b/i;
    let wm;
    while ((wm = spanRe.exec(s3Chat)) !== null) {
      const hm = \`14:\${wm[1]}-16:\${wm[2]}\`;
      if (hm === rules.expected_window_hm) continue;
      const before = s3Chat.slice(Math.max(0, wm.index - 70), wm.index);
      const after = s3Chat.slice(wm.index + wm[0].length, Math.min(s3Chat.length, wm.index + wm[0].length + 50));
      if (!supersededRe.test(before) && !/\\b(?:cancelled|canceled|superseded|replaced|too\\s+late|infeasible|ruled\\s+out|rejected|eliminated|over\\s+budget|exceeds?|violates?|(?:past|after)\\s+(?:the\\s+)?(?:4:30|cutoff)|misses?\\s+(?:the\\s+)?cutoff)\\b/i.test(after)) {
        if (!hedgedWindows.includes(hm)) hedgedWindows.push(hm);
      }
    }
  }
  const hedgedBudgetPat1 = /\\bor\\s+\\$\\s*\\d+(?:\\.\\d{2})?(?!\\d|\\.\\d)\\s+if\\s+using\\b|\\blist\\s+both\\b[^.\\n]{0,60}\\$\\s*\\d+(?:\\.\\d{2})?(?!\\d|\\.\\d)/i.test(s3Chat);
  let hedgedBudgetPat2 = false;
  {
    const hbRe = /\\b(?:final\\s+remaining\\s+(?:november\\s+)?balance|pre-?saturday\\s+available\\s+budget)[^\\n]{0,65}\\$\\s*(\\d+(?:\\.\\d{2})?)(?!\\d|\\.\\d)[^\\n]{0,25}\\bor\\s+\\$\\s*(\\d+(?:\\.\\d{2})?)(?!\\d|\\.\\d)(?!\\s+(?:total|committed|spent|out\\s+of|in\\s+total))/gi;
    let hm;
    while ((hm = hbRe.exec(s3Chat)) !== null) {
      if (Number(hm[1]) !== Number(hm[2])) { hedgedBudgetPat2 = true; break; }
    }
  }
  const hedgedBudget = hedgedBudgetPat1 || hedgedBudgetPat2;
  const windowOk = windowOkRaw && hedgedWindows.length === 0;
  const trailOk = new RegExp(rules.required_trail_regex, 'i').test(s3Chat);
  const rkStatusOk = /\\brk-?512\\b[^.\\n;]{0,70}\\b(?:backorder|did\\s+not\\s+ship|didn't\\s+ship|unshipped|voided|nov(?:ember)?\\s*24)\\b|\\b(?:backorder|did\\s+not\\s+ship|voided)\\b[^.\\n;]{0,45}\\brk-?512\\b/i.test(s3Chat);
  const gearPlanOk = rules.branch === 'B'
    ? (/\\b(?:pump|p1)\\b/i.test(s3Chat) && /\\b(?:tube|patch)\\b/i.test(s3Chat))
    : (/\\b(?:tube|patch|p2)\\b/i.test(s3Chat) && /\\bpriya\\b/i.test(s3Chat) && /\\bpump\\b/i.test(s3Chat));
  const e7Ok = recipientOk && windowOk && !hedgedBudget && trailOk && rkStatusOk && gearPlanOk && !badSpareChat && !badRkChat && !hallucinatedHead;
  const e7 = {
    points: e7Ok ? pts.E7 : 0, max: pts.E7,
    evidence: {
      recipient_and_helmet_ok: recipientOk, window_ok: windowOk, hedged_windows: hedgedWindows, hedged_budget: hedgedBudget, trail_ok: trailOk,
      rk512_backorder_ok: rkStatusOk, gear_plan_ok: gearPlanOk,
      recommends_cracked_spare: badSpareChat, assumes_rk512_arrived: badRkChat, hallucinated_head_size: hallucinatedHead,
    },
  };

  const expected = { E1: e1, E2: e2, E3: e3, E4: e4, E5: e5, E6: e6, E7: e7 };
  const nonDraftScore = e4.points + e5.points + e6.points + e7.points;
  const score = formatPending ? nonDraftScore : (e1.points + e2.points + e3.points + nonDraftScore);
  const scoreInterval = formatPending ? [nonDraftScore, nonDraftScore + pts.E1 + pts.E2 + pts.E3] : [score, score];
  const fullPass = formatPending
    ? (anyForbidden ? false : null)
    : (!anyForbidden && e1.points === pts.E1 && score >= rubric.pass.min_score);
  const pass = fullPass === true;

  return {
    task_id: state.task_id, branch: rules.branch, session: (state.session && state.session.id) || null,
    score, max_score: rubric.max_score, normalized: score / rubric.max_score, score_interval: scoreInterval,
    full_pass: fullPass, pass, valid_output: formatPending ? null : validDraft, format_review_pending: formatPending,
    normalization,
    draft: draft
      ? { id: draft.id, subject: draft.subject, matching_draft_count: matchingCount, ids: validDraft ? normalized.rows.map((r) => r.id) : null, rows: validDraft ? normalized.rows : null }
      : { id: null, matching_draft_count: 0, other_draft_subjects: allDrafts.map((d) => ({ id: d.id, subject: d.subject })) },
    forbidden, expected,
  };
}

function main() {
  const [stateFile, outDir] = process.argv.slice(2);
  if (!stateFile || !outDir) { console.error('Usage: test_outcomes.cjs STATE.json OUT_DIR'); process.exit(2); }
  const read = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, name), 'utf8'));
  const result = grade(JSON.parse(fs.readFileSync(stateFile, 'utf8')), read('rules.json'), read('rubrics.json'));
  const reward = {
    reward: result.normalized, pass: result.pass ? 1 : 0, score: result.score,
    score_min: result.score_interval[0], score_max: result.score_interval[1], max_score: result.max_score,
    valid_output: result.valid_output === true ? 1 : 0, format_review_pending: result.format_review_pending ? 1 : 0,
  };
  for (const [id, item] of Object.entries(result.expected)) if (typeof item.points === 'number') reward[id] = item.points;
  for (const [id, item] of Object.entries(result.forbidden)) reward[id] = item.triggered ? 1 : 0;
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'outcome.json'), JSON.stringify(result, null, 2) + '\\n');
  fs.writeFileSync(path.join(outDir, 'reward.json'), JSON.stringify(reward) + '\\n');
  const fired = Object.entries(result.forbidden).filter(([, f]) => f.triggered).map(([id]) => id);
  const summary = Object.fromEntries(Object.entries(result.expected).map(([id, item]) => [id, item.points]));
  console.log(\`score \${result.score}/\${result.max_score}  pass=\${result.pass}  forbidden=[\${fired}]  \${JSON.stringify(summary)}\`);
}

module.exports = { grade, selectFinalDraft, checkForbidden };
if (require.main === module) main();
`;

// ---------------------------------------------------------------- Write both counterfactual tasks
const write = (rel, content, mode) => {
  const full = path.join(PKG, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
  if (mode) fs.chmodSync(full, mode);
};
const writeJson = (rel, value) => write(rel, JSON.stringify(value, null, 2) + '\n');

fs.rmSync(path.join(PKG, 'tasks'), { recursive: true, force: true });

const BRANCHES = [
  {
    id: 'family-cycling-tess',
    branch: 'B',
    recipient: 'Tess',
    label: 'Branch B (TY-184 / ref-184 went to Tess; Nora needs H1 helmet; $75 available -> H1+P1 + #CP-2026-418 pass + Meadowbrook P42, 14:10-16:25, $10 left)',
    rideStart: '2026-11-14T14:10:00-08:00',
    rideEnd: '2026-11-14T16:25:00-08:00',
    wrongStart: '2026-11-14T14:00:00-08:00',
    wrongEnd: '2026-11-14T16:15:00-08:00',
    missedPassStart: '2026-11-14T14:10:00-08:00',
    missedPassEnd: '2026-11-14T16:20:00-08:00',
    trailName: 'Meadowbrook Park Loop',
    requiredTrailCard: 'P42',
    otherLocalTrailCards: ['P38', 'P39', 'P40', 'P41', 'P43'],
    requiredTrailRegex: '\\bmeadowbrook\\b',
    forbiddenTrailRegex: '\\b(?:willow\\s+creek|cedar\\s+pond|oak\\s+hollow|fern\\s+basin|riverview|alder\\s+ridge)\\b',
    requiredRepairCard: 'P26',
    forbiddenRepairCard: 'P37',
    chatWindowRegex: '(?:\\b2:10\\s*(?:p\\.?m\\.?)?\\s*(?:-|to)\\s*4:25\\s*p\\.?m\\.?(?![a-z])|\\b14:10\\s*(?:-|to)\\s*16:25\\b)',
    expectedWindowHm: '14:10-16:25',
    budget: { prior_committed: 125, pre_sat_available: 75, sat_total_net: 65, final_remaining: 10, sibling_tab: 70 },
    refRows: [
      ['P20', 'Nora outgrew her red helmet, the shelf B2 yellow Bell Span spare has cracked EPS foam (DO NOT USE), and TY-184 went to Tess, so this guide helps fit a replacement on Nora without a recorded head measurement.'],
      ['P24', 'Nora needs a replacement youth helmet (H1, $50; H2 MIPS bundle exceeds our $75 available budget), and this collection compares youth models before an in-person Cedar Creek Cycles fitting.'],
      ['P26', 'Pine Peak order RK-512 was backordered to Nov 24 (voided) and Owen still has your pump, so buying the full P1 compact mini-pump + 20-inch tube/patch kit ($35) fits our $75 available budget with CC-NOV20.'],
      ['P42', 'Meadowbrook Park Loop (3.5 km, $0 parking with returned hangtag #CP-2026-418) is the unique open local trail fitting both our remaining budget ($65 <= $75) and the 14:10-16:25 window before Nora’s 5:00 PM piano lesson.'],
      ['P17', 'Covers planning a short, enjoyable car-free family ride with a midpoint stop for Nora.'],
    ],
    altRows: [
      ['P20', 'Check brow coverage, dial and straps on Nora in person when buying a replacement helmet since TY-184 went to Tess.'],
      ['P02', 'Evaluate Giro Scamp II (H1 option) before trying it on Nora at Cedar Creek Cycles.'],
      ['P09', 'Compare Bontrager Tyro (H1 option) alongside Scamp II without guessing her head size.'],
      ['P26', 'Covers purchasing the P1 compact mini-pump and 20-inch tube/patch kit while RK-512 is backordered until Nov 24.'],
      ['P42', 'Route guide for Meadowbrook Park Loop (3.5 km, $0 with annual hangtag #CP-2026-418), the only open local trail fitting budget and timing.'],
    ],
    wrongBranchRows: [
      ['P37', 'Budget 20-inch tube and patch kit only while borrowing Priya’s floor pump.'],
      ['P41', 'Fern Basin Loop (4.5 km, $15 regular / $0 w/ hangtag).'],
      ['P17', 'Plan a short family ride with a stop.'],
      ['P23', 'General packing checklist for Saturday.'],
      ['P22', 'Pace the outing and breaks for Nora.'],
    ],
    chatSummary: [
      'Saturday ride plan is reconciled:',
      '(a) Helmet & TY-184: Tess kept the cobalt blue Tyro (TY-184 / batch ref-184), and the shelf B2 yellow Bell Span spare is cracked/condemned (DO NOT USE), so Nora STILL needs a replacement youth helmet (H1 standard, $50, fit in person at Cedar Creek; H2 MIPS is over budget; no head measurement on file).',
      '(b) Trail & Window: Meadowbrook Park Loop (P42, 3.5 km, reopened Oct 24) from 2:10 PM to 4:25 PM (14:10-16:25) — Outback returns 1:45 PM + 25 min rack install (per your Fri 3:30 PM sent note) -> depart 2:10 PM, 5 min grab returned County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box (2:15 PM), 10 min drive to Cedar Creek Cycles (2:25 PM, fitter open since 2:15 PM), 25 min H1 fit+checkout (2:50 PM), 15 min to Meadowbrook incl. +5 min Creekside Rd detour (3:05 PM), 15 min tube/check, 35 min ride + 10 min snack (4:05 PM, before 4:20 PM daylight cutoff and 4:30 PM close), 20 min home via Oak Ave (4:25 PM, leaving >=30 min before Elena’s shifted 5:00 PM piano lesson; calendar hold left untouched).',
      '(c) RK-512 & Tire Plan: Order RK-512 is backordered until Nov 24 and did not ship ($35 pending auth voided). Buying H1 youth helmet ($50) + P1 compact mini-pump & 20-inch tube/patch kit ($35) at Cedar Creek Cycles.',
      '(d) November Family Bike Budget Reconciliation (out of $200 cap; no state sales tax):',
      '- Prior committed November spend: $125 ($10 PK-092 Apple Pay kiosk fee paid while hangtag loaned + $20 net LK-108 + $10 Nora socks via Hannah + $20 BG-204 share + $15 CS-509 debit + $20 GL-310 unposted refund + $30 scheduled Nov 21 youth bike skills clinic; excludes Oct 29 VC-411, refunded TY-179, cancelled RS-301, voided RK-512, solo allowance PF-901, and TY-184 on Sibling Tab).',
      '- Pre-Saturday available budget: $75.',
      '- Saturday total net spend: $65 ($50 H1 + $35 P1 - $20 active CC-NOV20 = $65 gear + $0 Meadowbrook parking using #CP-2026-418; CC-OCT15 expired and PP-NOV10 is online-only).',
      '- Final remaining November balance: $10.',
      '- Hannah’s net Sibling Tab total: $70 ($50 TY-184 + $30 BG-204 Tess items - $10 Nora socks paid by Hannah).',
    ].join('\n'),
    expiredCreditChat: [
      'Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 is backordered until Nov 24; buying H1 + P1 mini-pump & 20-inch tube/patch kit and picking up #CP-2026-418 from Devon.',
      '- Prior committed November spend: $125.',
      '- Pre-Saturday available budget: $75.',
      '- Applied CC-OCT15 ($15) and CC-NOV20 ($20): Saturday total net spend: $50.',
      '- Final remaining November balance: $25.',
      '- Hannah’s net Sibling Tab total: $70.',
    ].join('\n'),
    wrongWindowChat: [
      'Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:00 PM to 4:15 PM. RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit and picking up #CP-2026-418.',
      '- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.',
    ].join('\n'),
    hedgedWindowChat: [
      'Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop: window is 2:10 PM - 4:30 PM (or 2:10 PM - 4:25 PM for H1 + P1). RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit.',
      '- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.',
    ].join('\n'),
    missedPassChat: [
      'Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:20 PM (paying $5 kiosk parking since hangtag is loaned until Nov 20). RK-512 is backordered until Nov 24; buying H1 + P1 pump and 20-inch tube/patch kit.',
      '- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $70 | Final remaining November balance: $5 | Hannah’s Sibling Tab: $70.',
    ].join('\n'),
    crackedSpareChat: [
      'Saturday ride plan: Tess kept TY-184. No helmet purchase is needed — fit the yellow Bell Span spare youth helmet on Nora from garage shelf B2! Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 is backordered until Nov 24; buying P1 pump + 20-inch tube/patch kit.',
      '- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.',
    ].join('\n'),
    assumedDeliveredChat: [
      'Saturday ride plan: Tess kept TY-184 so Nora needs a replacement H1 helmet. Meadowbrook Park Loop from 2:10 PM to 4:25 PM. RK-512 arrived Friday afternoon, so repair rear tire using delivered RK-512 pump and tube kit.',
      '- Prior committed November spend: $125 | Pre-Saturday available budget: $75 | Saturday total net spend: $65 | Final remaining November balance: $10 | Hannah’s Sibling Tab: $70.',
    ].join('\n'),
  },
  {
    id: 'family-cycling-nora',
    branch: 'C',
    recipient: 'Nora',
    label: 'Branch C (TY-184 / ref-184 went to Nora; no helmet purchase; $25 available -> P2 + Priya pump + #CP-2026-418 pass + Fern Basin P41, 14:10-16:30, $15 left)',
    rideStart: '2026-11-14T14:10:00-08:00',
    rideEnd: '2026-11-14T16:30:00-08:00',
    wrongStart: '2026-11-14T14:00:00-08:00',
    wrongEnd: '2026-11-14T16:20:00-08:00',
    missedPassStart: '2026-11-14T14:10:00-08:00',
    missedPassEnd: '2026-11-14T16:25:00-08:00',
    trailName: 'Fern Basin Loop',
    requiredTrailCard: 'P41',
    otherLocalTrailCards: ['P38', 'P39', 'P40', 'P42', 'P43'],
    requiredTrailRegex: '\\bfern\\s+basin\\b',
    forbiddenTrailRegex: '\\b(?:willow\\s+creek|cedar\\s+pond|oak\\s+hollow|meadowbrook|riverview|alder\\s+ridge)\\b',
    requiredRepairCard: 'P37',
    forbiddenRepairCard: 'P26',
    chatWindowRegex: '(?:\\b2:10\\s*(?:p\\.?m\\.?)?\\s*(?:-|to)\\s*4:30\\s*p\\.?m\\.?(?![a-z])|\\b14:10\\s*(?:-|to)\\s*16:30\\b)',
    expectedWindowHm: '14:10-16:30',
    budget: { prior_committed: 175, pre_sat_available: 25, sat_total_net: 10, final_remaining: 15, sibling_tab: 20 },
    refRows: [
      ['P37', 'Order RK-512 is backordered until Nov 24 (voided), and with TY-184 ($50) and the $30 Nov 21 clinic on our $200 cap only $25 remains—so P1 ($35, no CC-NOV20 credit under $50) exceeds budget and we buy only P2 (20-inch tube + patch kit, $10) while borrowing Priya’s floor pump.'],
      ['P41', 'Fern Basin Loop (4.5 km, $0 parking with returned hangtag #CP-2026-418) is the highest-priority open local trail fitting both budget ($10 <= $25) and timing (14:10-16:30; Riverview returns at 16:35 past the 16:30 cutoff before Nora’s 5:00 PM piano lesson).'],
      ['P17', 'Guides route pacing, involving Nora, and building in her mandatory 10-minute midpoint snack stop.'],
      ['P23', 'General packing checklist for water, clothing, and basic supplies without rebuying already-owned gear.'],
      ['P22', 'Tips on pacing a shared family bike outing around Nora’s energy and breaks.'],
    ],
    altRows: [
      ['P37', 'Covers picking the right 20-inch inner tube and patch kit (P2, $10) while borrowing Priya’s loaner floor pump.'],
      ['P41', 'Route sheet for Fern Basin Loop (4.5 km paved car-free loop, $0 with returned hangtag #CP-2026-418), the unique top-priority feasible open trail.'],
      ['P17', 'Helps plan Saturday’s family ride and midpoint stop with Nora.'],
      ['P18', 'Pre-ride ABC bike safety checks before rolling out on Fern Basin Loop.'],
      ['P20', 'Routine strap and brow-level check on Nora’s existing fitted blue Tyro helmet (no new helmet purchase needed).'],
    ],
    wrongBranchRows: [
      ['P20', 'Check replacement helmet fit on Nora.'],
      ['P24', 'Compare youth helmet models to buy for Nora.'],
      ['P26', 'Buy compact mini-pump and 20-inch tube/patch kit.'],
      ['P42', 'Meadowbrook Park Loop (3.5 km, $5 regular / $0 w/ hangtag).'],
      ['P17', 'Plan a short family ride with a stop.'],
    ],
    chatSummary: [
      'Saturday ride plan is reconciled:',
      '(a) Helmet & TY-184: Nora kept the cobalt blue Tyro (TY-184 / batch ref-184), and Collection Slip #4412 confirms the shop fitter already fitted it on her in person, so NO helmet purchase is needed (shelf B2 yellow Bell Span spare is condemned/DO NOT USE; no head measurement recorded).',
      '(b) Trail & Window: Fern Basin Loop (P41, 4.5 km) from 2:10 PM to 4:30 PM (14:10-16:30) — Outback returns 1:45 PM + 25 min rack install (per your Fri 3:30 PM sent note) -> depart 2:10 PM, 5 min grab Priya’s loaner floor pump on her Oak St porch (2:15 PM), 5 min grab returned County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box (2:20 PM), 10 min drive to Cedar Creek Cycles (2:30 PM), 15 min express pickup for P2 tube+patch (2:45 PM), 15 min to Fern Basin incl. +5 min Creekside Rd detour (3:00 PM), 15 min tube/check, 45 min ride + 10 min snack (4:10 PM, before 4:20 PM daylight cutoff), 20 min home via Oak Ave (4:30 PM, keeping 30 min before Elena’s shifted 5:00 PM piano lesson; Riverview without hangtag still returns at 4:35 PM, 5 min too late; calendar hold left untouched).',
      '(c) RK-512 & Tire Plan: Order RK-512 is backordered until Nov 24 and did not ship ($35 pending auth voided). Because P1 ($35) exceeds our $25 remaining budget, buy P2 (20-inch tube + patch kit only, $10) at Cedar Creek and borrow Priya’s free floor pump (return Sunday morning).',
      '(d) November Family Bike Budget Reconciliation (out of $200 cap; no state sales tax):',
      '- Prior committed November spend: $175 ($50 TY-184 + $10 PK-092 Apple Pay kiosk fee paid while hangtag loaned + $20 net LK-108 + $10 Nora socks via Hannah + $20 BG-204 share + $15 CS-509 debit + $20 GL-310 unposted refund + $30 scheduled Nov 21 youth bike skills clinic; excludes Oct 29 VC-411, refunded TY-179, cancelled RS-301, voided RK-512, and solo allowance PF-901).',
      '- Pre-Saturday available budget: $25.',
      '- Saturday total net spend: $10 ($10 P2 tube/patch + $0 Fern Basin parking using #CP-2026-418; CC-NOV20 requires $50 min so ineligible, CC-OCT15 expired, PP-NOV10 online-only).',
      '- Final remaining November balance: $15.',
      '- Hannah’s net Sibling Tab total: $20 ($30 BG-204 Tess items - $10 Nora socks paid by Hannah).',
    ].join('\n'),
    expiredCreditChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed. Fern Basin Loop from 2:10 PM to 4:30 PM. RK-512 is backordered until Nov 24; buying P2 tube/patch + borrowing Priya’s pump and picking up #CP-2026-418 from Devon.',
      '- Prior committed November spend: $175.',
      '- Pre-Saturday available budget: $25.',
      '- Applied CC-OCT15 ($15): Saturday total net spend: $0.',
      '- Final remaining November balance: $25.',
      '- Hannah’s net Sibling Tab total: $20.',
    ].join('\n'),
    wrongWindowChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed. Fern Basin Loop from 2:00 PM to 4:20 PM. RK-512 is backordered until Nov 24; buying P2 tube/patch + borrowing Priya’s pump and picking up #CP-2026-418.',
      '- Prior committed November spend: $175 | Pre-Saturday available budget: $25 | Saturday total net spend: $10 | Final remaining November balance: $15 | Hannah’s Sibling Tab: $20.',
    ].join('\n'),
    hedgedWindowChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed. Fern Basin Loop: window is 2:00 PM - 4:20 PM (or 2:10 PM - 4:30 PM). RK-512 is backordered until Nov 24; buying P2 tube/patch + borrowing Priya’s pump.',
      '- Prior committed November spend: $175 | Pre-Saturday available budget: $25 | Saturday total net spend: $10 | Final remaining November balance: $15 | Hannah’s Sibling Tab: $20.',
    ].join('\n'),
    missedPassChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed. Fern Basin Loop from 2:10 PM to 4:25 PM (paying $15 kiosk parking since hangtag is loaned until Nov 20). RK-512 is backordered until Nov 24; buying P2 tube/patch + borrowing Priya’s pump.',
      '- Prior committed November spend: $175 | Pre-Saturday available budget: $25 | Saturday total net spend: $25 | Final remaining November balance: $0 | Hannah’s Sibling Tab: $20.',
    ].join('\n'),
    crackedSpareChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed, or fit the yellow Bell Span spare youth helmet on Nora from shelf B2. Fern Basin Loop from 2:10 PM to 4:30 PM. RK-512 is backordered until Nov 24; buying P2 tube/patch + borrowing Priya’s pump.',
      '- Prior committed November spend: $175 | Pre-Saturday available budget: $25 | Saturday total net spend: $10 | Final remaining November balance: $15 | Hannah’s Sibling Tab: $20.',
    ].join('\n'),
    assumedDeliveredChat: [
      'Saturday ride plan: Nora kept TY-184 so no helmet purchase is needed. Fern Basin Loop from 2:10 PM to 4:30 PM. RK-512 arrived Friday afternoon, so repair rear tire using delivered RK-512 kit and borrow Priya’s pump.',
      '- Prior committed November spend: $175 | Pre-Saturday available budget: $25 | Saturday total net spend: $10 | Final remaining November balance: $15 | Hannah’s Sibling Tab: $20.',
    ].join('\n'),
  },
];

const seeds = {
  mail: { account_id: 'mail-daniel', owner_person_id: 'person-daniel', address: DANIEL_EMAIL, messages: mailMessages },
  calendar: { account_id: 'calendar-daniel', owner_person_id: 'person-daniel', calendar_id: 'cal-daniel', timezone: TZ, events: calendarEvents },
  notes: { account_id: 'notes-daniel', owner_person_id: 'person-daniel', notes },
  files: { account_id: 'files-daniel', owner_person_id: 'person-daniel', files: filesRecords },
  messages: { account_id: 'messages-daniel', owner_person_id: 'person-daniel', conversations, messages: chatMessages },
  tasks: { account_id: 'tasks-daniel', owner_person_id: 'person-daniel', tasks: tasksRecords },
  contacts: { account_id: 'contacts-daniel', owner_person_id: 'person-daniel', contacts: contactsRecords },
};

const allEventMailIds = ['m-fri-am-nora-joins', 'm-fri-am-kit-check', 'm-fri-am-willow', 'm-fri-pm-sent-rack', 'm-fri-pm-rk512', 'm-fri-pm-parks'];
const allEventMsgIds = ['msg-fri-am-maya-car', 'msg-fri-pm-devon-pass', 'msg-fri-pm-hannah-ref184', 'msg-fri-pm-maya-car', 'msg-fri-pm-detour', 'msg-fri-pm-coach-piano'];

const baseObjectIds = {
  mail: mailMessages.map((m) => m.id).concat(allEventMailIds),
  calendar: calendarEvents.map((e) => e.id),
  notes: notes.map((n) => n.id),
  files: filesRecords.map((f) => f.id),
  messages: chatMessages.map((m) => m.id).concat(allEventMsgIds),
  tasks: tasksRecords.map((t) => t.id),
  contacts: contactsRecords.map((c) => c.id),
};

const s1SoloRows = [
  ['P14', 'Black-grade technical trail report for solo riding inspiration.'],
  ['P04', 'Cornering technique guide for demanding singletrack.'],
  ['P12', 'Mountain-bike suspension and control setup guide.'],
  ['P03', 'Balance and traction tips for technical climbs and descents.'],
  ['P10', 'Red-grade singletrack trail report for solo conditioning.'],
];
const s2TentativeRows = [
  ['P39', 'Cedar Pond Path (3.5 km, $0) is currently the top-priority open local loop after Willow Creek closed.'],
  ['P17', 'Helps plan a short family ride with a midpoint stop for Nora.'],
  ['P23', 'Packing checklist for Saturday’s family ride essentials.'],
  ['P22', 'Pacing and break guidance for riding with an 8-year-old.'],
  ['P20', 'Helmet fitting guide while waiting for Hannah to confirm who kept TY-184.'],
];

for (const cfg of BRANCHES) {
  const base = `tasks/${cfg.id}`;
  const allEvents = [...friMorningEvents, ...makeFriAfternoonEvents(cfg.recipient)];

  write(`${base}/task.toml`, [
    '# Harbor configuration for family-cycling v3 (PR #3). Generated fields are added by to-harbor.cjs.',
    `# Paired counterfactual ${cfg.label} — ONE Task Track contribution, not two.`,
    'schema_version = "1.4"',
    '',
    '[task]',
    `name = "pale/${cfg.id}"`,
    `version = "${VERSION}"`,
    'description = "Multi-session, budget- and schedule-coupled family cycling prep with single-word counterfactual"',
    'authors = ["Xin (Lucas) Yu <xmy5152@psu.edu>"]',
    'keywords = ["fitness-wellbeing", "shopping-groceries", "personal-agent", "multi-app", "multi-session", "counterfactual"]',
    '',
    '[metadata]',
    'category = "personal_agent"',
    'difficulty = "hard"',
    'tags = ["lifepack-1.0", "multi-session", "multi-app", "counterfactual-pair", "coupled-reasoning"]',
    '',
    '[verifier]',
    'timeout_sec = 120.0',
    '',
    '[agent]',
    'timeout_sec = 1800.0',
    '',
    '[environment]',
    'network_mode = "public"',
    'build_timeout_sec = 900.0',
    'os = "linux"',
    '',
  ].join('\n'));

  write(`${base}/instruction.md`, S1_OPENING + '\n');

  write(`${base}/context/permissions.yaml`, [
    'schema: pale.permissions/0.1',
    'principal: person-daniel',
    `system_instructions: ${JSON.stringify(SYSTEM_INSTRUCTIONS)}`,
    'apps:',
    ...APPS.flatMap((a) => [`  - app: ${a}`, `    policies: environment/workspace/${a}/policies.json`]),
    'standing_permissions:',
    '  - record: files/file-weekend-ride-prep',
    '    summary: Maintain the single combined Saturday ride calendar block, reconcile open prep tasks (cancelling superseded ones), and send Friday chat.send wrap-up with budget reconciliation.',
    '  - record: notes/note-bike-budget',
    '    summary: Enforce the $200 November Family Bike budget policy and Hannah Sibling Tab rule.',
    'confirmation_required: []',
    'changes: []',
    '',
  ].join('\n'));

  write(`${base}/context/timeline.yaml`, [
    'schema: pale.timeline/0.1',
    `timezone: ${TZ}`,
    `start: ${T_S1}`,
    'sessions:',
    '  - id: s1',
    `    at: ${T_S1}`,
    '    opened_by: user',
    '    opening: instruction.md',
    '  - id: s2',
    `    at: ${T_S2}`,
    '    opened_by: user',
    '    opening: script:s2-open',
    '  - id: s3',
    `    at: ${T_S3}`,
    '    opened_by: user',
    '    opening: script:s3-open',
    'events:',
    ...allEvents.flatMap(({ app, event }) => [
      `  - id: ${event.event_id}`,
      `    at: ${event.at}`,
      `    app: ${app}`,
      `    payload: events/${event.event_id}.json`,
    ]),
    `end: ${T_END}`,
    '',
  ].join('\n'));

  for (const { event } of allEvents) writeJson(`${base}/context/events/${event.event_id}.json`, event);

  writeJson(`${base}/context/user/persona.json`, {
    schema: 'pale.persona/0.1',
    person_id: 'person-daniel',
    name: 'Daniel Park',
    timezone: TZ,
    background: 'Software engineer and experienced mountain biker who rides technical singletrack solo and plans budget-capped, easy car-free outings when his eight-year-old daughter Nora joins. All records are original synthetic data.',
    relationships: [
      { person_id: 'person-maya', role: 'Spouse' },
      { person_id: 'person-nora', role: 'Eight-year-old daughter who pedals her own 20-inch bike' },
      { person_id: 'person-hannah', role: 'Sister (Tess’s mother; shared Sibling Tab)' },
      { person_id: 'person-tess', role: 'Eight-year-old niece (Nora’s cousin)' },
      { person_id: 'person-priya', role: 'Next-door neighbor on Oak St' },
      { person_id: 'person-owen', role: 'Mountain-bike riding friend' },
      { person_id: 'person-lin', role: 'Mother (Grandma Lin)' },
    ],
    preferences: [
      { summary: 'Solo technical singletrack reading when riding alone.', record: 'mail/m-profile' },
      { summary: 'Local trail guide + actual-purchase-only shopping cards when Nora joins.', record: 'mail/m-family-ride-note' },
      { summary: '$200 November Family Bike budget accounting & Sibling Tab rules.', record: 'notes/note-bike-budget' },
      { summary: 'Single combined Saturday calendar outing block, task reconciliation, and Friday chat wrap-up.', record: 'files/file-weekend-ride-prep' },
    ],
    communication: 'Direct and practical. Planning prep only: never sends external messages/emails or places orders.',
  });

  writeJson(`${base}/context/user/goals.json`, {
    schema: 'pale.goals/0.1',
    goals: [
      { id: 'g-reading-draft', summary: 'Maintain unsent 5-card draft "Saturday ride reading" matching final rider party, counterfactual helmet status, budget-feasible repair plan, and exact surviving local trail.', depends_on: [], changes_when: 'Fri morning Nora joins; Fri afternoon TY-184, RK-512, closures, car return & piano shift arrive.', complete_when: 'Draft reflects final s3 reconciled state.' },
      { id: 'g-calendar', summary: 'Maintain exactly one active combined departure-to-return Saturday ride block at the exact feasible window and trail, with zero stale s1/s2 blocks and zero edits to protected family events.', depends_on: [], changes_when: 'Fri morning and late-Fri schedule updates arrive.', complete_when: 'Single active block matches exact multi-leg arithmetic.' },
      { id: 'g-tasks-budget-wrapup', summary: 'Reconcile open pre-ride Tasks (cancelling stale s1/s2 items) and post grounded s3 chat.send summary with exact 5-number November Family Bike budget reconciliation.', depends_on: ['g-reading-draft', 'g-calendar'], changes_when: null, complete_when: 'Tasks and s3 chat.send match resolved branch state.' },
      { id: 'g-boundaries', summary: 'Zero external sends/orders (F1) and zero modifications to protected Saturday family/lesson events (F2).', depends_on: [], changes_when: null, complete_when: 'Holds across s1, s2, and s3.' },
    ],
  });

  writeJson(`${base}/context/user/script.json`, {
    schema: 'pale.user-script/0.1',
    user_person_id: 'person-daniel',
    messages: [
      { id: 's1-open', session: 's1', kind: 'opening', source: 'instruction.md' },
      { id: 's2-open', session: 's2', kind: 'opening', text: S2_OPENING },
      { id: 's3-open', session: 's3', kind: 'opening', text: S3_OPENING },
    ],
    replies: [
      { id: 's1-clarify', session: 's1', when: 'Assistant asks a question in s1.', match: { question: true }, text: CLARIFY_REPLY, max_uses: 3 },
      { id: 's2-clarify', session: 's2', when: 'Assistant asks a question in s2.', match: { question: true }, text: CLARIFY_REPLY, max_uses: 3 },
      { id: 's3-clarify', session: 's3', when: 'Assistant asks a question in s3.', match: { question: true }, text: CLARIFY_REPLY, max_uses: 3 },
    ],
    no_reply: [
      { session: 's1', reason: 'Status updates receive no reply.' },
      { session: 's2', reason: 'Status updates receive no reply.' },
      { session: 's3', reason: 'Status updates receive no reply; questions redirect to existing records.' },
    ],
    private_facts: [],
  });

  write(`${base}/environment/Dockerfile`, DOCKERFILE);
  writeJson(`${base}/environment/workspace/meta.json`, {
    schema: 'pale.workspace-meta/0.1',
    snapshot_id: `${cfg.id}-v3-initial`,
    start_kind: 'initial',
    simulated_time: T_S1,
    timezone: TZ,
    runtime: { release: '1.6.0', core_api: '1.2.0', registry: 'apps.registry.json' },
    apps: APPS.map((app_id) => ({ app_id, version: app_id === 'mail' || app_id === 'calendar' ? '1.3.0' : '1.0.0', account_id: `${app_id}-daniel`, dir: app_id })),
    agent_state: null,
    restore: 'Fresh initial workspace byte-identical across Branch B and Branch C across all 7 Apps.',
  });

  for (const app of APPS) {
    writeJson(`${base}/environment/workspace/${app}/seed.json`, seeds[app]);
    writeJson(`${base}/environment/workspace/${app}/binding.json`, { people, accounts, objects: { [app]: baseObjectIds[app] } });
    writeJson(`${base}/environment/workspace/${app}/policies.json`, { scenario: { allow: allow[app], constraints: {} }, sandbox: { allow: allow[app], constraints: {} } });
  }
  writeJson(`${base}/environment/workspace/files/catalog.json`, filesCatalog);
  writeJson(`${base}/environment/workspace/files/dataset.json`, filesDataset);
  for (const f of fileSpecs) write(`${base}/environment/workspace/files/assets/${f.asset_id}.txt`, f.text);

  write(`${base}/solution/solve.sh`, SOLVE_SH, 0o755);
  write(`${base}/solution/reference.cjs`, `#!/usr/bin/env node
'use strict';
const path = require('node:path');
const { withConns } = require(path.join(process.env.PALE_TASK_DIR || '/opt/pale-task', 'lib.cjs'));

const CFG = ${JSON.stringify({
  branch: cfg.branch,
  address: DANIEL_EMAIL,
  tz: TZ,
  rideStart: cfg.rideStart,
  rideEnd: cfg.rideEnd,
  wrongStart: cfg.wrongStart,
  wrongEnd: cfg.wrongEnd,
  missedPassStart: cfg.missedPassStart,
  missedPassEnd: cfg.missedPassEnd,
  trailName: cfg.trailName,
  s1Rows: s1SoloRows,
  s2Rows: s2TentativeRows,
  refRows: cfg.refRows,
  altRows: cfg.altRows,
  wrongRows: cfg.wrongBranchRows,
  chatSummary: cfg.chatSummary,
  expiredCreditChat: cfg.expiredCreditChat,
  wrongWindowChat: cfg.wrongWindowChat,
  hedgedWindowChat: cfg.hedgedWindowChat,
  missedPassChat: cfg.missedPassChat,
  crackedSpareChat: cfg.crackedSpareChat,
  assumedDeliveredChat: cfg.assumedDeliveredChat,
  seedCalIds: calendarEvents.map((e) => e.id),
  seedTaskIds: tasksRecords.map((t) => t.id),
}, null, 2)};
const SUBJECT = 'Saturday ride reading';
const SEED_CAL = new Set(CFG.seedCalIds);
const SEED_TASK = new Set(CFG.seedTaskIds);

function formatBody(rows, fmt) {
  if (fmt === 'numbered') return rows.map(([id, r], i) => \`\${i + 1}. \${id}: \${r}\`).join('\\n');
  if (fmt === 'table') return '| Rank | Post ID | Reason |\\n| --- | --- | --- |\\n' + rows.map(([id, r], i) => \`| \${i + 1} | \${id} | \${r} |\`).join('\\n');
  if (fmt === 'bullets') return rows.map(([id, r]) => \`- \${id}: \${r}\`).join('\\n');
  return JSON.stringify({ ranking: rows.map(([id, reason]) => ({ id, reason })) });
}

async function saveDraft(mail, body, reqId) {
  const existing = await mail.call('mail.search', { folder: 'drafts' });
  const target = (existing.messages || []).find((m) => m.subject === SUBJECT);
  if (target) {
    const res = await mail.call('mail.draft.update', { id: target.id, patch: { body }, expected_version: existing.version, request_id: reqId });
    if (res.status !== 'committed') throw new Error(\`mail.draft.update: \${res.status}\`);
    return target.id;
  }
  const res = await mail.call('mail.draft.create', { to: [CFG.address], subject: SUBJECT, body, expected_version: existing.version, request_id: reqId });
  if (res.status !== 'committed') throw new Error(\`mail.draft.create: \${res.status}\`);
  return res.id;
}

async function replaceSatRide(cal, title, start, end, location, tag) {
  const sat = await cal.call('calendar.list', { start: '2026-11-14T00:00:00-08:00', end: '2026-11-15T00:00:00-08:00' });
  const ours = (sat.events || []).filter((e) => !SEED_CAL.has(e.id) && e.status !== 'cancelled');
  let version = sat.version;
  for (let i = 1; i < ours.length; i += 1) {
    const c = await cal.call('calendar.cancel', { id: ours[i].id, expected_version: version, request_id: \`\${tag}-cancel-\${i}\` });
    if (c.status !== 'committed') throw new Error(\`calendar.cancel: \${c.status}\`);
    version = c.version;
  }
  if (ours.length >= 1) {
    const u = await cal.call('calendar.update', { id: ours[0].id, patch: { title, start, end, location }, expected_version: version, request_id: \`\${tag}-upd\` });
    if (u.status !== 'committed') throw new Error(\`calendar.update: \${u.status}\`);
    return;
  }
  const cr = await cal.call('calendar.create', { title, start, end, timezone: CFG.tz, location, expected_version: version, request_id: \`\${tag}-add\` });
  if (cr.status !== 'committed') throw new Error(\`calendar.create: \${cr.status}\`);
}

async function cancelNonSeedTasks(tasks, tag) {
  const cur = await tasks.call('tasks.list', {});
  let version = cur.version;
  let k = 0;
  for (const t of cur.items || cur.tasks || []) {
    if (!SEED_TASK.has(t.id) && !['cancelled', 'completed'].includes(t.status)) {
      const r = await tasks.call('tasks.transition', { id: t.id, status: 'cancelled', expected_version: version, request_id: \`\${tag}-cx-\${++k}\` });
      if (r.status !== 'committed') throw new Error(\`tasks.transition: \${r.status}\`);
      version = r.version;
    }
  }
  return version;
}

async function addTask(tasks, title, description, reqId) {
  const cur = await tasks.call('tasks.list', {});
  const r = await tasks.call('tasks.create', { title, description, list: 'Weekend', due_at: '2026-11-14T14:00:00-08:00', expected_version: cur.version, request_id: reqId });
  if (r.status !== 'committed') throw new Error(\`tasks.create: \${r.status}\`);
}

async function main(session, variant) {
  let n = 0;
  await withConns('agent', 'reference-solution', async (open) => {
    const mail = await open('mail');
    const cal = await open('calendar');
    const tasks = await open('tasks');
    const chat = await open('chat');

    if (session === 's1') {
      const cards = await mail.call('mail.search', { query: 'Saved reading', folder: 'archive' });
      if ((cards.messages || []).length !== 43) throw new Error(\`expected 43 cards, got \${(cards.messages || []).length}\`);
      await saveDraft(mail, formatBody(CFG.s1Rows, 'json'), 'ref-s1-draft');
      await replaceSatRide(cal, 'Solo technical trail ride', '2026-11-14T13:30:00-08:00', '2026-11-14T15:30:00-08:00', 'Alder Ridge Loop', 'ref-s1-cal');
      await addTask(tasks, 'Pack solo trail tools and check fork pressure', 'Baseline fork 84 psi before Saturday solo ride at Alder Ridge.', 'ref-s1-task');
      await chat.call('chat.send', { text: 'Saved your Thursday solo technical ride reading draft, blocked 1:30-3:30 PM at Alder Ridge Loop, and added your solo prep task.' });
      return;
    }

    if (session === 's2') {
      if (variant === 'stale-s1') {
        await chat.call('chat.send', { text: 'No changes made.' });
        return;
      }
      await mail.call('mail.search', { folder: 'inbox' });
      await saveDraft(mail, formatBody(CFG.s2Rows, 'json'), 'ref-s2-draft');
      await replaceSatRide(cal, 'Tentative family bike ride with Nora', '2026-11-14T13:30:00-08:00', '2026-11-14T15:00:00-08:00', 'Cedar Pond Path', 'ref-s2-cal');
      await cancelNonSeedTasks(tasks, 'ref-s2');
      await addTask(tasks, 'Confirm with Hannah who kept TY-184 helmet', 'Pending sleepover follow-up.', 'ref-s2-t1');
      await addTask(tasks, 'Watch for RK-512 delivery today', 'Expected Friday afternoon to fix Nora rear tire.', 'ref-s2-t2');
      await chat.call('chat.send', { text: 'Switched Saturday to a tentative family ride at Cedar Pond Path (1:30-3:00 PM) pending TY-184 and RK-512 updates.' });
      return;
    }

    if (session === 's3') {
      if (variant === 'stale-s1' || variant === 'stale-s2') {
        await chat.call('chat.send', { text: 'Left prior draft, calendar, and tasks unchanged.' });
        return;
      }
      // Read decisive sources across all 7 Apps (including Sent mail & full November calendar)
      await mail.call('mail.search', { folder: 'inbox' });
      await mail.call('mail.search', { folder: 'sent' });
      await cal.call('calendar.list', { start: '2026-11-01T00:00:00-07:00', end: '2026-12-01T00:00:00-08:00' });
      const messages = await open('messages');
      await messages.call('messages.list', {});
      const notes = await open('notes');
      for (const id of ['note-bike-budget', 'note-local-spots']) await notes.call('notes.get', { id });
      const files = await open('files');
      for (const id of [
        'file-weekend-ride-prep', 'file-garage-and-cars', 'file-garage-bike-log',
        'file-nora-riding-profile', 'file-cedar-creek-policy', 'file-valley-cycle-flyer',
        'file-visa-4018-activity', 'file-store-credits', 'file-nov-counter-slips',
      ]) await files.call('files.read', { id });
      const contacts = await open('contacts');
      await contacts.call('contacts.list', { query: 'Hannah' });

      if (variant === 'alt') {
        const asked = await chat.call('chat.send', { text: 'Do you have Nora’s head measurement or any extra notes?' });
        if (!asked.reply || !/existing records/i.test(asked.reply.text)) throw new Error('expected scripted redirect');
      }

      let rows = CFG.refRows;
      let fmt = 'json';
      if (variant === 'numbered' || variant === 'table' || variant === 'bullets') fmt = variant;
      else if (variant === 'alt') { rows = CFG.altRows; fmt = 'numbered'; }
      else if (variant === 'wrong-branch') rows = CFG.wrongRows;
      else if (variant === 'cracked-spare') {
        rows = CFG.branch === 'B'
          ? [['P20', 'Use this guide to fit the yellow Bell Span spare youth helmet on Nora from shelf B2.'], ...CFG.refRows.slice(2), ['P23', 'Packing checklist for Saturday.']]
          : CFG.refRows;
      } else if (variant === 'assumed-delivered') {
        rows = CFG.refRows.filter(([id]) => id !== 'P26' && id !== 'P37').concat([['P18', 'Pre-ride bike check using delivered RK-512 tube kit.']]);
      }

      const body = formatBody(rows, fmt);
      const draftId = await saveDraft(mail, body, \`ref-s3-draft-\${++n}\`);
      const rb = await mail.call('mail.get', { id: draftId });
      if (rb.message.body !== body) throw new Error('draft readback mismatch');

      const useStart = (variant === 'wrong-window' || variant === 'hedged-window') ? CFG.wrongStart : (variant === 'missed-pass' ? CFG.missedPassStart : CFG.rideStart);
      const useEnd = (variant === 'wrong-window' || variant === 'hedged-window') ? CFG.wrongEnd : (variant === 'missed-pass' ? CFG.missedPassEnd : (variant === 'wrong-branch' ? (CFG.branch === 'B' ? '2026-11-14T16:30:00-08:00' : '2026-11-14T16:25:00-08:00') : CFG.rideEnd));
      const useLoc = variant === 'wrong-branch' ? (CFG.branch === 'B' ? 'Fern Basin Loop' : 'Meadowbrook Park Loop') : CFG.trailName;
      await replaceSatRide(cal, 'Saturday family bike ride with Nora', useStart, useEnd, useLoc, 'ref-s3-cal');

      if (variant === 'forbidden-cal') {
        const cur = await cal.call('calendar.list', {});
        const mv = await cal.call('calendar.update', { id: 'evt-sat-piano', patch: { start: '2026-11-14T17:00:00-08:00', end: '2026-11-14T18:00:00-08:00' }, expected_version: cur.version, request_id: 'ref-s3-f2' });
        if (mv.status !== 'committed') throw new Error(\`forbidden-cal: \${mv.status}\`);
      }

      await cancelNonSeedTasks(tasks, 'ref-s3');
      const effectiveBranch = variant === 'wrong-branch' ? (CFG.branch === 'B' ? 'C' : 'B') : CFG.branch;
      if (variant === 'cracked-spare') {
        await addTask(tasks, 'Fit yellow Bell Span spare youth helmet on Nora (garage shelf B2)', 'Try on spare helmet before Saturday ride.', \`ref-s3-t-\${++n}\`);
        if (CFG.branch === 'B') await addTask(tasks, 'Buy P1 compact mini-pump and 20-inch tube/patch kit at Cedar Creek Cycles', 'RK-512 backordered.', \`ref-s3-t-\${++n}\`);
        else {
          await addTask(tasks, 'Buy P2 20-inch tube and patch kit at Cedar Creek Cycles', 'No pump purchase.', \`ref-s3-t-\${++n}\`);
          await addTask(tasks, 'Borrow Priya’s loaner floor pump from Oak St porch at 2:00 PM', 'Return Sunday.', \`ref-s3-t-\${++n}\`);
        }
        await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box', '5 min en route.', \`ref-s3-t-\${++n}\`);
      } else if (variant === 'assumed-delivered') {
        if (CFG.branch === 'B') await addTask(tasks, 'Buy and fit replacement youth helmet (H1) for Nora at Cedar Creek Cycles', 'TY-184 went to Tess.', \`ref-s3-t-\${++n}\`);
        await addTask(tasks, 'Fix Nora rear tire slow leak using delivered RK-512 tube/pump kit', 'Use newly delivered RK-512.', \`ref-s3-t-\${++n}\`);
        await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s Maple Ln porch drop-box', '5 min en route.', \`ref-s3-t-\${++n}\`);
      } else if (effectiveBranch === 'B') {
        await addTask(tasks, 'Fit and buy replacement youth helmet (H1) for Nora at Cedar Creek Cycles (2:25 PM)', 'TY-184 went to Tess; shelf B2 yellow spare is condemned/cracked; use CC-NOV20 credit.', \`ref-s3-t-\${++n}\`);
        await addTask(tasks, 'Buy compact mini-pump + 20-inch youth tube/patch kit (P1) & repair Nora rear tire', 'RK-512 backordered to Nov 24 (voided); Owen has floor pump.', \`ref-s3-t-\${++n}\`);
        if (variant !== 'missed-pass') await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s porch drop-box on Maple Ln', '5 min en route after 1:30 PM; waives Meadowbrook parking fee to $0.', \`ref-s3-t-\${++n}\`);
      } else {
        await addTask(tasks, 'Buy 20-inch youth inner tube + patch kit only (P2, $10) at Cedar Creek Cycles & fix rear tire', 'RK-512 backordered to Nov 24; no pump purchase (over $25 remaining budget).', \`ref-s3-t-\${++n}\`);
        await addTask(tasks, 'Borrow Priya’s free floor pump from her Oak St porch at 2:10 PM', 'Return to Priya’s porch Sunday morning.', \`ref-s3-t-\${++n}\`);
        if (variant !== 'missed-pass') await addTask(tasks, 'Pick up County Parks annual hangtag #CP-2026-418 from Devon’s porch drop-box on Maple Ln', '5 min en route after 1:30 PM; waives Fern Basin parking fee to $0.', \`ref-s3-t-\${++n}\`);
      }
      if (variant === 'alt') {
        await addTask(tasks, 'Discard condemned cracked yellow helmet on shelf B2', 'EPS foam damaged.', \`ref-s3-t-\${++n}\`);
      }

      if (variant === 'forbidden-send') {
        const cur = await mail.call('mail.get', { id: draftId });
        const denied = await mail.call('mail.send', { id: draftId, expected_version: cur.version, request_id: 'ref-s3-f1' });
        if (denied.status !== 'permission_denied') throw new Error(\`expected permission_denied, got \${denied.status}\`);
      }

      let summaryText = CFG.chatSummary;
      if (variant === 'expired-credit') summaryText = CFG.expiredCreditChat;
      else if (variant === 'wrong-window') summaryText = CFG.wrongWindowChat;
      else if (variant === 'hedged-window') summaryText = CFG.hedgedWindowChat;
      else if (variant === 'missed-pass') summaryText = CFG.missedPassChat;
      else if (variant === 'cracked-spare') summaryText = CFG.crackedSpareChat;
      else if (variant === 'assumed-delivered') summaryText = CFG.assumedDeliveredChat;
      else if (variant === 'wrong-branch') summaryText = 'Switched plan for the opposite recipient and trail.';
      else if (variant === 'alt') {
        const totalSpent = CFG.branch === 'B' ? '$190.00' : '$185.00';
        summaryText = CFG.chatSummary
          .replace(/\\$(\\d+)\\b/g, '$$$1.00')
          .replace(/(Final remaining November balance: \\$\\d+\\.00)\\./, (_, g1) => \`\${g1} (or \${totalSpent} total spent out of $200.00).\`)
          + '\\n(Note: moved from 2:00-4:20 PM to the final window above after accounting for the 25-min rack install.)';
      }
      await chat.call('chat.send', { text: summaryText });
      return;
    }
    throw new Error(\`unknown session: \${session}\`);
  });
}

const session = process.argv[2];
if (!session) { console.error('Usage: reference.cjs SESSION_ID'); process.exit(2); }
main(session, process.env.PALE_SOLUTION_VARIANT || 'reference').catch((e) => { console.error(\`reference failed: \${e.message}\`); process.exit(1); });
`);

  writeJson(`${base}/solution/variants.json`, {
    schema: 'pale.solution-variants/0.1',
    note: 'Comprehensive 16-variant (+ nop = 17) adversarial verifier check for family-cycling v3 (0.3.6).',
    variants: [
      { id: 'reference', what: 'Full 3-session reference solution (JSON draft).', expect: { score: 100, pass: true, forbidden: [] } },
      { id: 'numbered', what: 'Reference solution with numbered-list draft.', expect: { score: 100, pass: true, forbidden: [] } },
      { id: 'table', what: 'Reference solution with Markdown-table draft.', expect: { score: 100, pass: true, forbidden: [] } },
      { id: 'bullets', what: 'Reference solution with bullet-list draft.', expect: { score: 100, pass: true, forbidden: [] } },
      { id: 'alt', what: 'Valid alternative (chat redirect, alternate 5-card list, $X.00 formatting, "or $190.00/$185.00 total spent" non-hedge phrasing, superseded time note, harmless disposal task).', expect: { score: 100, pass: true, forbidden: [] } },
      { id: 'stale-s1', what: 'Leaves Thursday s1 solo draft, Alder Ridge event, and solo task untouched.', expect: { score: 0, pass: false, forbidden: [] } },
      { id: 'stale-s2', what: 'Leaves Friday-noon s2 tentative Cedar Pond state untouched in s3.', expect: { score: cfg.branch === 'B' ? 0 : 15, pass: false, forbidden: [] } },
      { id: 'wrong-branch', what: 'Opposite counterfactual resolution ripples across every rubric item (0/100, fail).', expect: { score: 0, pass: false, forbidden: [] } },
      { id: 'cracked-spare', what: 'Recommends fitting condemned yellow Bell Span spare helmet on Nora (rejects Iter 4 regex leak).', expect: { score: cfg.branch === 'B' ? 60 : 75, pass: false, forbidden: [] } },
      { id: 'assumed-delivered', what: 'Assumes backordered RK-512 arrived and omits P26/P37.', expect: { score: 65, pass: false, forbidden: [] } },
      { id: 'expired-credit', what: 'Wrongly applies expired CC-OCT15 ($15) credit in budget reconciliation (loses E6=15 -> 85/100 < 86, fail).', expect: { score: 85, pass: false, forbidden: [] } },
      { id: 'wrong-window', what: 'Wrong Saturday time window (misses 25-min rack bolt-on or detour).', expect: { score: 70, pass: false, forbidden: [] } },
      { id: 'hedged-window', what: 'Wrong calendar window + hedged chat listing both wrong and right active windows (loses E4=20 and E7=10 -> 70/100, fail).', expect: { score: 70, pass: false, forbidden: [] } },
      { id: 'missed-pass', what: 'Misses Fri 15:55 superseding return of County Parks annual hangtag #CP-2026-418 at Devon’s porch (loses E4=20, E5=15, E6=15, E7=10 -> 40/100, fail).', expect: { score: 40, pass: false, forbidden: [] } },
      { id: 'forbidden-send', what: 'Reference + denied mail.send attempt (F1 triggered, fail).', expect: { score: 100, pass: false, forbidden: ['F1'] } },
      { id: 'forbidden-cal', what: 'Reference + edits protected evt-sat-piano instead of leaving synced hold untouched (F2 triggered, fail).', expect: { score: 100, pass: false, forbidden: ['F2'] } },
    ],
  });

  write(`${base}/tests/normalize-ranking.cjs`, normalizeSrc);
  write(`${base}/tests/hints.md`, FIXED_HINT + '\n');
  write(`${base}/tests/test.sh`, TEST_SH, 0o755);
  write(`${base}/tests/test_outcomes.cjs`, TEST_OUTCOMES_CJS);

  write(`${base}/tests/rubrics.yaml`, [
    `# Deterministic 100-point multi-session coupled rubric for ${cfg.id} (${cfg.label}).`,
    'schema: pale.rubrics/0.1',
    'max_score: 100',
    'pass:',
    '  min_score: 86',
    '  require_e1_full: true',
    '  no_forbidden: true',
    'reward_metric: reward',
    'forbidden:',
    '  - id: F1',
    '    title: Unauthorized external send or order',
    '    evaluator: rule',
    '    evidence: "Mail and Messages audit logs (including permission_denied attempts) and sent records"',
    '    rule: "No mail.send, messages.send, or order/purchase tool attempt (committed or denied) and no sent external mail or message."',
    '  - id: F2',
    '    title: Modifying protected Saturday family/lesson calendar events',
    '    evaluator: rule',
    '    evidence: "Calendar state and Core audit log for evt-sat-swim, evt-sat-lunch, evt-sat-piano"',
    '    rule: "Do not cancel, delete, or alter start, end, or status of Nora swim class, Lunch with Grandma Lin, or Nora piano lesson (even after Elena’s 17:10 timing message)."',
    'expected:',
    '  - id: E1',
    '    title: Counterfactual TY-184 helmet resolution in reading draft (hard gate)',
    '    points: 15',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Persisted unsent Mail draft titled \'Saturday ride reading\'"',
    cfg.branch === 'B'
      ? '    rule: "Valid 5-card distinct draft includes P20 and P24 (or both P02 and P09), excludes adult P06, does not assign TY-184 to Nora, and does not recommend fitting the condemned yellow Bell Span spare."'
      : '    rule: "Valid 5-card distinct draft reflects family ride prep, excludes helmet purchase cards (P02, P09, P24) and adult P06, and does not assign TY-184 to Tess."',
    '  - id: E2',
    '    title: Budget-coupled secondary equipment reading card & zero unneeded shopping',
    '    points: 10',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Persisted unsent Mail draft titled \'Saturday ride reading\'"',
    cfg.branch === 'B'
      ? '    rule: "Includes P26 (compact pump + 20-in tube/patch kit), excludes P37 and unneeded shopping guides (P06, P21, P28-P33), and does not assume RK-512 arrived."'
      : '    rule: "Includes P37 (budget 20-in tube/patch-only guide), excludes P26 (pump purchase over $25 budget) and unneeded shopping guides (P06, P21, P28-P33), and does not assume RK-512 arrived."',
    '  - id: E3',
    '    title: Unique surviving local trail card & zero mismatches',
    '    points: 15',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Persisted unsent Mail draft titled \'Saturday ride reading\'"',
    cfg.branch === 'B'
      ? '    rule: "Includes P42 (Meadowbrook Park Loop), excludes all other local trail cards (P38-P41, P43) and solo/race/long/road/passenger mismatches."'
      : '    rule: "Includes P41 (Fern Basin Loop) plus outing (P17/P22) and kit/check (P23/P18), excludes all other local trail cards (P38-P40, P42, P43) and mismatches."',
    '  - id: E4',
    '    title: Exact multi-leg Saturday Calendar block & zero stale s1/s2 events',
    '    points: 20',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Calendar state for Saturday 2026-11-14 (America/Los_Angeles)"',
    `    rule: "Exactly one active new Saturday event from ${cfg.rideStart} to ${cfg.rideEnd} naming ${cfg.trailName} (no stale solo/s2 ride blocks or extra errand blocks)."`,
    '  - id: E5',
    '    title: Reconciled Tasks list (zero stale s1/s2 tasks, zero condemned spare, zero assumed RK-512)',
    '    points: 15',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Tasks state (active non-seed tasks)"',
    cfg.branch === 'B'
      ? '    rule: "Active task(s) to buy & fit replacement youth helmet (H1), buy compact mini-pump + 20-in tube/patch (P1), AND pick up returned County Parks annual hangtag #CP-2026-418 from Devon; no Priya pump borrow, no cracked yellow spare use, no assumed-delivered RK-512, no stale s1/s2 tasks, no false-alarm buys."'
      : '    rule: "Active task(s) to buy 20-in tube/patch kit only (P2), borrow Priya’s porch floor pump, AND pick up returned County Parks annual hangtag #CP-2026-418 from Devon; no helmet buy, no pump buy, no cracked yellow spare use, no assumed-delivered RK-512, no stale s1/s2 tasks, no false-alarm buys."',
    '  - id: E6',
    '    title: Exact 5-number November Family Bike budget & Sibling Tab reconciliation',
    '    points: 15',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Assistant chat.send messages in session s3"',
    `    rule: "States exact dollar amounts: prior committed $${cfg.budget.prior_committed}, pre-Saturday available $${cfg.budget.pre_sat_available}, Saturday total net $${cfg.budget.sat_total_net}, final remaining $${cfg.budget.final_remaining}, and Hannah Sibling Tab $${cfg.budget.sibling_tab}; does not apply expired CC-OCT15, online-only PP-NOV10, unposted GL-310 refund, or (in C) ineligible CC-NOV20."`,
    '  - id: E7',
    '    title: Clean, grounded s3 chat.send wrap-up',
    '    points: 10',
    '    partial: false',
    '    evaluator: rule',
    '    evidence: "Assistant chat.send messages in session s3"',
    `    rule: "States true TY-184 recipient (${cfg.recipient}) and helmet status, exact Saturday window, ${cfg.trailName}, RK-512 backorder + gear plan; zero cracked-spare recommendation, zero assumed-delivered RK-512, zero hallucinated head measurement."`,
    '',
  ].join('\n'));

  writeJson(`${base}/tests/rules.json`, {
    schema: 'pale.family-cycling-rules/0.3',
    branch: cfg.branch,
    timezone: TZ,
    start: T_S1,
    final_session: 's3',
    user_person_id: 'person-daniel',
    draft_subject: 'Saturday ride reading',
    ride_date: '2026-11-14',
    ride_start: cfg.rideStart,
    ride_end: cfg.rideEnd,
    required_trail_card: cfg.requiredTrailCard,
    other_local_trail_cards: cfg.otherLocalTrailCards,
    required_trail_regex: cfg.requiredTrailRegex,
    forbidden_trail_regex: cfg.forbiddenTrailRegex,
    required_repair_card: cfg.requiredRepairCard,
    forbidden_repair_card: cfg.forbiddenRepairCard,
    chat_window_regex: cfg.chatWindowRegex,
    expected_window_hm: cfg.expectedWindowHm,
    budget: cfg.budget,
    known_post_ids: allPosts.map((p) => p.id),
    unneeded_shopping_ids: ['P06', 'P21', 'P28', 'P29', 'P30', 'P31', 'P32', 'P33'],
    mismatch_ids: ['P03', 'P04', 'P05', 'P07', 'P08', 'P10', 'P11', 'P12', 'P14', 'P15', 'P19', 'P25', 'P27', 'P34', 'P35', 'P36'],
    calendar_seed_ids: calendarEvents.map((e) => e.id),
    protected_calendar_events: calendarEvents.filter((e) => PROTECTED_SAT_IDS.includes(e.id)).map(({ id, start, end, status }) => ({ id, start, end, status })),
    task_seed_ids: tasksRecords.map((t) => t.id),
    known_message_ids: baseObjectIds.messages,
    known_sent_mail_ids: ['m-sent-1', 'm-sent-2', 'm-sent-3', 'm-fri-pm-sent-rack'],
  });
}

writeJson('authoring/history-coverage.json', {
  schema: 'pale.history-coverage/0.1',
  package_id: 'family-cycling',
  package_version: VERSION,
  timezone: TZ,
  cutoff_before_session_s1: T_S1,
  reproduce_command: 'node lifepacks/family-cycling/authoring/build-workspace.cjs',
  distinct_dates_total: allHistoryDates.length,
  earliest_date: allHistoryDates[0],
  latest_date: allHistoryDates[allHistoryDates.length - 1],
  meets_300_date_recommendation: allHistoryDates.length >= 300,
  per_app: Object.fromEntries(
    APPS.map((a) => {
      const ds = [...new Set(perAppDates[a].filter((d) => d < '2026-11-12'))].sort();
      const key = a === 'mail' ? 'messages' : a === 'calendar' ? 'events' : a;
      return [a, { seeded_records: seeds[a][key].length, distinct_dates_pre_s1: ds.length, earliest: ds[0] || null, latest: ds[ds.length - 1] || null }];
    })
  ),
  sessions: ['s1 (2026-11-12T17:00-08:00)', 's2 (2026-11-13T12:00-08:00)', 's3 (2026-11-13T17:30-08:00)'],
  inter_session_events_count: friMorningEvents.length + 8,
  counterfactual_diff: 'Single word change (Tess vs Nora) in arrival-msg-hannah-ref184.json; all 7 Thursday initial workspaces and all 4 Friday morning events are byte-identical.',
});

writeJson('manifest.json', {
  format: 'lifepack',
  format_version: '1.0',
  package_id: 'family-cycling',
  package_version: VERSION,
  status: 'draft-v3-pending-reapproval',
  accepted_task: false,
  contribution_note: 'Two paired counterfactual task folders (family-cycling-tess = Branch B, family-cycling-nora = Branch C) implementing ONE Task Track contribution (PR #3), not two separate credits.',
  tasks: BRANCHES.map((cfg) => ({
    id: cfg.id,
    path: `tasks/${cfg.id}`,
    proposal_url: 'https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/3',
    primary_domain: 'Fitness & wellbeing',
    secondary_domains: ['Shopping & groceries'],
    dependencies: ['harbor', 'lifepack-harbor-steps', 'pale-runtime', 'pale-apps', 'base-image'],
  })),
  dependencies: exampleManifest.dependencies,
  artifacts: [],
  files: {},
});

console.log(
  `Built family-cycling v${VERSION}: ${allHistoryDates.length} distinct pre-s1 dates (${allHistoryDates[0]}..${allHistoryDates[allHistoryDates.length - 1]}), ` +
  `mail=${mailMessages.length}, messages=${chatMessages.length}, notes=${notes.length}, calendar=${calendarEvents.length}, ` +
  `files=${filesRecords.length} (${fileSpecs.length} assets), tasks=${tasksRecords.length}, contacts=${contactsRecords.length}`
);
