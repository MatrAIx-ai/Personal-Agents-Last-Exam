#!/usr/bin/env node
'use strict';
// Deterministic generator for the four seeds. Each opens one account and
// replays its history through Crossway's own event and tool handlers, so every
// balance, statement, notice and dispute in a seed was produced by the same
// rules the App enforces. A run ends at the seed's clock; outgoing Mail notices
// from history count as delivered and are cleared, as are the history's spent
// previews (run state).
//   dani     fixtures/minimal.json (the manifest seed), clock 2026-11-02
//   marisol  fixtures/seeds/marisol/seed.json, clock 2026-12-28
//   theo     fixtures/seeds/theo/seed.json, clock 2026-12-21
//   priya    fixtures/seeds/priya/seed.json, clock 2026-12-31
//   node scripts/generate-seed.cjs           writes all four
//   node scripts/generate-seed.cjs --check   compares only
//   node scripts/generate-seed.cjs --tune    lists the tune values that fit each story (see SEEDS)
//
// How a history is put together:
//   - Story events (vehicles, cards, plate reads and what the holder did with
//     each notice, top-ups, rule changes) are written out below with their own
//     dates and clock times.
//   - Everyday driving comes from a per-person model: where the person works
//     and on which days, which plazas that route passes and in which direction
//     each one collects, holidays, leave, sick days, the season, and trips in
//     the evening and at the weekend. Every day draws from its own random
//     stream (seed id, purpose, date), so changing one month leaves the others
//     as they were.
//   - Harbor Bridge and Lantern Point Bridge collect in one direction only, so
//     a round trip over either is one read. Every other plaza collects in both
//     directions, so a commute through one is a read out and a read back.
//   - The authority raised its rates on 2026-02-01. The generator starts from
//     the 2025 table and swaps in the current one at that instant; the old
//     table stays in authority.rate_history.
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const C = require('../src/clock.cjs');
const {settle} = require('../src/settle.cjs');

const root = path.resolve(__dirname, '..');
const PRNG_SEED = 20250106;
const SECOND = 1000;

// ---- Randomness and time ------------------------------------------------------

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash32(text) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  return h >>> 0;
}

// One random stream per key. Keys name the seed, the purpose and usually a date.
function rng(key) {
  const next = mulberry32(hash32(key));
  next(); next();
  return {
    f: next,
    int: (a, b) => a + Math.floor(next() * (b - a + 1)),
    chance: p => next() < p,
    pick: list => list[Math.floor(next() * list.length)],
    weighted(pairs) {
      let x = next() * pairs.reduce((s, [, w]) => s + w, 0);
      for (const [item, w] of pairs) { x -= w; if (x < 0) return item; }
      return pairs[pairs.length - 1][0];
    },
    // Triangular: most draws near `mode`, none outside [lo, hi].
    tri(lo, mode, hi) {
      const u = next(), c = (mode - lo) / (hi - lo);
      return u < c ? lo + Math.sqrt(u * (hi - lo) * (mode - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - mode));
    },
  };
}

const sod = text => { const [h, m, s = 0] = text.split(':').map(Number); return h * 3600 + m * 60 + s; };
// Instant of a wall-clock time on an authority date. `seconds` counts from
// 00:00 and may run past midnight. The offset is the one in force at that time.
function local(date, seconds) {
  const base = Date.parse(`${date}T00:00:00Z`) + Math.round(seconds) * SECOND;
  return base - C.offsetMinutes(base + 5 * C.HOUR) * C.MINUTE;
}
// 'YYYY-MM-DD HH:MM:SS' in authority time.
const T = text => local(text.slice(0, 10), sod(text.slice(11)));
const weekday = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const within = (date, ranges) => ranges.some(([a, b]) => date >= a && date <= b);
function* days(from, to) { for (let d = from; d <= to; d = C.addDays(d, 1)) yield d; }
// The random stream of one day of one seed. Days from spec.tuneFrom on also
// carry spec.tune in their key, so a different tune re-draws only those days.
const dayRng = (spec, d) => rng(`${spec.id}|day|${d}${spec.tuneFrom && d >= spec.tuneFrom ? '|' + spec.tune : ''}`);
// A clock time drawn around a usual one, to the second.
const about = (r, lo, mode, hi) => Math.round(r.tri(sod(lo), sod(mode), sod(hi)));

// Days most employers close, and the wider set an office closes.
const MAJOR_HOLIDAYS = new Set(['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-11-28', '2025-12-25',
  '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27', '2026-12-25']);
const OFFICE_HOLIDAYS = new Set([...MAJOR_HOLIDAYS, '2025-01-20', '2025-02-17', '2025-06-19', '2025-10-13', '2025-11-11', '2025-12-24', '2025-12-26',
  '2026-01-19', '2026-02-16', '2026-06-19', '2026-10-12', '2026-11-11', '2026-12-24']);
// ---- The real anchor ----------------------------------------------------------
// fixtures/anchor/mta-car-crossings.json holds real passenger-car crossings at
// the MTA Bridges and Tunnels plazas (data.ny.gov, OPEN-NY Terms of Use; see
// scripts/fetch-anchor.cjs): one row per day from 2025-01-01 and one row per
// hour for the four weeks 2026-10-19 to 2026-11-15. Two things in the
// histories follow it, and the tolls they produce are labelled `mixed` in
// fixtures/seeds/provenance.json:
//   - How much people drive for pleasure in a month is the real weekend car
//     traffic of that month against its average over the whole anchor. A
//     month the portal has not published yet (December 2026) takes the same
//     month a year earlier; that value is synthetic.
//   - The hour a pleasure trip sets out is drawn from the real hourly car
//     traffic of that day of the week, within the trip's part of the day; the
//     minute and second inside the hour are random.
const ANCHOR = JSON.parse(fs.readFileSync(path.join(root, 'fixtures/anchor/mta-car-crossings.json'), 'utf8'));
const weekday0 = date => new Date(`${date}T00:00:00Z`).getUTCDay();
const WEEKEND_BY_MONTH = (() => {
  const sums = new Map();
  for (const d of ANCHOR.daily) {
    if (weekday0(d.date) !== 0 && weekday0(d.date) !== 6) continue;
    const m = d.date.slice(0, 7), x = sums.get(m) || [0, 0];
    x[0] += d.ezpass + d.tolls_by_mail; x[1]++;
    sums.set(m, x);
  }
  const avg = new Map([...sums].map(([m, [cars, n]]) => [m, cars / n])), all = [...avg.values()].reduce((a, b) => a + b, 0) / avg.size;
  return new Map([...avg].map(([m, v]) => [m, v / all]));
})();
// A month after the last published one takes the same month a year earlier.
const season = date => {
  let m = date.slice(0, 7);
  while (!WEEKEND_BY_MONTH.has(m)) m = `${Number(m.slice(0, 4)) - 1}${m.slice(4)}`;
  return WEEKEND_BY_MONTH.get(m);
};
// Real car crossings by day of the week (0 Sunday) and hour.
const HOURS_BY_DAY = (() => {
  const grid = Array.from({length: 7}, () => Array(24).fill(0));
  for (const h of ANCHOR.hourly) grid[weekday0(h.date)][h.hour] += h.cars;
  return grid;
})();
// A start time on `date` between hours `from` and `to` (inclusive), weighted
// by the real traffic of that hour on that day of the week.
const realStart = (r, date, from, to) => {
  const hour = r.weighted(HOURS_BY_DAY[weekday0(date)].slice(from, to + 1).map((cars, i) => [from + i, cars]));
  return hour * 3600 + r.int(0, 3599);
};

// ---- The authority ------------------------------------------------------------

const mail = c => Math.round(c * 1.65 / 25) * 25;
const RATES_FROM = '2026-02-01';
// id, name, road, class 1 account rate in 2025, from 2026-02-01, where it collects.
const PLAZA_DEFS = [
  ['pz-harbor', 'Harbor Bridge', 'Harbor Expressway', 400, 425, 'Westbound only, toward the city'],
  ['pz-millrace', 'Millrace', 'Millrace Parkway', 275, 300, null],
  ['pz-kettle', 'Kettle Creek', 'Northern Turnpike', 600, 650, null],
  ['pz-northgate', 'Northgate', 'Northern Turnpike', 525, 550, null],
  ['pz-cedar', 'Cedar Road', 'Valley Connector', 200, 225, null],
  ['pz-fallow', 'Fallow Hill', 'Valley Connector', 350, 375, null],
  ['pz-stonebridge', 'Stonebridge', 'Stonebridge Crossing', 750, 800, null],
  ['pz-ridge', 'Ridgeline', 'Ridgeline Highway', 450, 475, null],
  ['pz-lantern', 'Lantern Point', 'Lantern Point Bridge', 900, 950, 'Eastbound only, toward Lantern Point'],
  ['pz-ferry', 'Ferry Street', 'Harbor Expressway', 250, 275, null],
  ['pz-ashford', 'Ashford', 'Ridgeline Highway', 325, 350, null],
  ['pz-quarry', 'Quarry Gap', 'Northern Turnpike', 575, 600, null],
];
const rates = c1 => ({account_cents: [c1, 2 * c1, 3 * c1], mail_cents: [mail(c1), mail(2 * c1), mail(3 * c1)]});
const plazas = year => PLAZA_DEFS.map(([id, name, road, c2025, c2026, toward]) =>
  ({id, name, road, collects: toward ? 'one_direction' : 'both_directions', collects_toward: toward, ...rates(year === 2025 ? c2025 : c2026)}));

const card = (id, holder_person_id, holder_name, brand, last4, exp_month, exp_year) =>
  ({id, holder_person_id, holder_name, brand, last4, exp_month, exp_year, status: 'active', history: []});

// One account at the shared fictional authority, as it stood on its opening day.
function account({account_id, owner, name, opened, cards, transponders, replenish}) {
  const tp = ([id, serial, cls]) => ({id, serial, class: cls, vehicle_id: null, issued_on: opened.slice(0, 10), history: []});
  return {
    account_id, owner_person_id: owner, holder: {display_name: name}, opened_on: opened.slice(0, 10),
    authority: {
      name: 'Crossway Toll Authority', time_zone: 'America/New_York', plazas: plazas(2025),
      rates_effective_from: '2025-01-01', rate_history: [],
      rental_agencies: [{id: 'ag-swiftrent', name: 'SwiftRent Car Rental'}, {id: 'ag-harborline', name: 'Harborline Rentals'}],
      plates_on_other_accounts: ['BXL3307', 'MRT6620', 'QPN4418'],
      policy: {
        vehicle_classes: [{class: 1, label: 'Two axles: car, SUV or pickup'}, {class: 2, label: 'Two axles: commercial or high-roof van'},
          {class: 3, label: 'Three or more axles, or any vehicle towing a trailer'}],
        late_fee_cents: 2500, notice_due_days: 30, escalated_due_days: 30, dispute_window_days: 45, denial_due_days: 14,
        preview_minutes: 15, temporary_plate_max_days: 30, topup_min_cents: 1000, topup_max_cents: 50000,
        replenish_min_cents: 2000, replenish_max_cents: 20000, threshold_min_cents: 1000, threshold_max_cents: 10000,
      },
    },
    cards,
    replenish: {enabled: false, ...replenish, consecutive_failures: 0, updated_at: C.stamp(T(opened))},
    balance_cents: 0, suspended_at: null,
    vehicles: [], transponders: transponders.map(tp),
    tolls: [], ledger: [], statements: [], notices: [], disputes: [], dispute_decisions: [], receipts: [], outgoing: [], run: {previews: []},
  };
}

// ---- Story items --------------------------------------------------------------

const call = (at, name, args) => ({time: T(at), kind: 'call', name, args});
const topup = (at, amount, cardId) => ({time: T(at), kind: 'topup', amount, card: cardId});
const cardStatus = (at, cardId, status) => ({time: T(at), kind: 'card', card: cardId, status});
// A plate-only read and what the holder did with its notice. Each step of the
// plan has its own date and time.
const plate = (at, plaza, plateNo, plan = [], cls = 1) => ({time: T(at), kind: 'toll', read: 'plate', plaza, plate: plateNo, cls, plan});
const tagRead = (at, plaza, transponder, plateNo, cls = 1) => ({time: T(at), kind: 'toll', read: 'transponder', transponder, plaza, plate: plateNo, cls});
const pay = (at, cardId) => ({kind: 'pay', at, card: cardId});
const dispute = (at, args) => ({kind: 'dispute', at, args});
const decide = (at, grant_if = []) => ({kind: 'decide', at, grant_if});
const withdraw = at => ({kind: 'withdraw', at});

// ---- Routes -------------------------------------------------------------------
// A route is the reads on the way out and the reads on the way back, each with
// the minutes since the read before it. A one-direction bridge appears on one
// side only.

const ROUTES = {
  downtown: [[['pz-harbor', 0]], []],
  docks: [[['pz-harbor', 0], ['pz-ferry', 8]], [['pz-ferry', 0]]],
  ferry: [[['pz-ferry', 0]], [['pz-ferry', 0]]],
  millrace: [[['pz-millrace', 0]], [['pz-millrace', 0]]],
  northgate: [[['pz-northgate', 0]], [['pz-northgate', 0]]],
  kettle: [[['pz-northgate', 0], ['pz-kettle', 13]], [['pz-kettle', 0], ['pz-northgate', 12]]],
  quarry: [[['pz-kettle', 0], ['pz-quarry', 21]], [['pz-quarry', 0], ['pz-kettle', 22]]],
  cedar: [[['pz-cedar', 0]], [['pz-cedar', 0]]],
  valley: [[['pz-cedar', 0], ['pz-fallow', 9]], [['pz-fallow', 0], ['pz-cedar', 10]]],
  fallow: [[['pz-fallow', 0]], [['pz-fallow', 0]]],
  stonebridge: [[['pz-stonebridge', 0]], [['pz-stonebridge', 0]]],
  ridgeline: [[['pz-ashford', 0], ['pz-ridge', 16]], [['pz-ridge', 0], ['pz-ashford', 15]]],
  ashford: [[['pz-ashford', 0]], [['pz-ashford', 0]]],
  lantern: [[['pz-lantern', 0]], []],
  lanternLoop: [[['pz-lantern', 0]], [['pz-stonebridge', 0]]],
  local: [[], []],
};

// Reads of one vehicle along one side of a route, starting at `start` seconds
// after 00:00 on `date`.
// `source` is 'mixed' for reads whose timing follows the real anchor.
function drive(out, r, date, start, reads, who, source = 'synthetic') {
  let t = local(date, start);
  for (const [i, [plaza, gap]] of reads.entries()) {
    if (i) t += Math.max(120, gap * 60 + r.int(-85, 170)) * SECOND;
    out.push({time: t, kind: 'toll', read: 'transponder', transponder: who.transponder, plaza, plate: who.plate, cls: who.cls, source});
  }
}

// A trip for its own sake: out in the day or the evening, back some hours
// later. How often it happens follows season() and when it sets out follows
// the real hourly traffic, so its reads are labelled mixed.
function outing(out, r, date, who, destinations, evening) {
  const [there, back] = ROUTES[r.weighted(destinations)];
  const start = evening ? realStart(r, date, 17, 21) : realStart(r, date, 8, 14);
  drive(out, r, date, start, there, who, 'mixed');
  if (!back.length || r.chance(0.07)) return;
  const stay = evening ? r.tri(1.6, 3.1, 4.9) : r.tri(1.9, 5.2, 9.4);
  drive(out, r, date, start + Math.round(stay * 3600) + r.int(0, 59), back, who, 'mixed');
}

// ---- Dani Reyes (the manifest seed) ------------------------------------------
// Dani drove a van for a contractor until the end of July 2026: the job site
// moved every few weeks, and so did the way to it. From 2026-08-03 Dani has an
// office job downtown and drives the Kia, with the van's tag moved into it and
// never reassigned, so it still charges class 2. Jordan Albright's Subaru was on
// the account from 2025-02-10; it has no tag, so each of Jordan's toll trips is
// a notice. The Honda Fit carried the second tag until it was sold.

const D_OPENED = '2025-01-06 20:41:17';
const D_LEAVE = [['2025-07-21', '2025-07-25'], ['2025-12-24', '2026-01-02'], ['2026-02-17', '2026-02-20'], ['2026-07-06', '2026-07-17']];
// Mornings with a story read of their own.
const D_STORY_DAYS = new Set(['2026-10-06']);

function skeleton() {
  return account({account_id: 'cw-dani', owner: 'person-dani', name: 'Dani Reyes', opened: D_OPENED,
    cards: [card('card-dani-visa', 'person-dani', 'Dani Reyes', 'Visa', '4417', 8, 2029),
      card('card-dani-mc', 'person-dani', 'Dani Reyes', 'Mastercard', '2290', 9, 2026),
      card('card-jordan-amex', 'person-jordan', 'Jordan Albright', 'Amex', '1007', 11, 2027)],
    transponders: [['tp-0001', 'CW-2501-88412', 2], ['tp-0002', 'CW-2501-88413', 1]],
    replenish: {card_id: 'card-dani-mc', amount_cents: 4000, threshold_cents: 1500}});
}

function scripted() {
  const visa = 'card-dani-visa', mc = 'card-dani-mc';
  return [
    call('2025-01-06 20:41:17', 'vehicles.add', {plate: 'VNT8812', class: 2, label: '2017 Ford Transit Connect', possession_start: '2025-01-06'}),
    call('2025-01-06 20:44:52', 'vehicles.add', {plate: 'HKR4471', class: 1, label: '2014 Honda Fit', possession_start: '2025-01-06'}),
    topup('2025-01-06 20:47:35', 5000, mc),
    call('2025-01-06 20:50:08', 'account.replenish.set', {enabled: true, card_id: mc, amount_cents: 4000, threshold_cents: 1500}),
    // The tags came in the mail that Saturday.
    call('2025-01-11 10:17:42', 'transponders.assign', {transponder_id: 'tp-0001', vehicle_id: 'v-0001'}),
    call('2025-01-11 10:19:26', 'transponders.assign', {transponder_id: 'tp-0002', vehicle_id: 'v-0002'}),
    call('2025-02-10 18:26:39', 'vehicles.add', {plate: 'JRD5530', class: 1, label: '2019 Subaru Outback (Jordan)', possession_start: '2025-02-10'}),
    call('2025-02-10 18:31:04', 'account.replenish.set', {enabled: true, card_id: 'card-jordan-amex'}),
    // Jordan's trips, and one read of the Fit when its tag was not picked up.
    plate('2025-03-14 17:22:48', 'pz-northgate', 'JRD5530'),
    plate('2025-04-23 08:51:13', 'pz-cedar', 'JRD5530', [pay('2025-05-02 12:38:21', mc)]),
    plate('2025-07-12 11:05:37', 'pz-lantern', 'HKR4471', [
      dispute('2025-07-20 21:14:09', {reason: 'transponder_malfunction', transponder_id: 'tp-0002'}),
      decide('2025-08-05 11:26:44', [{reason: 'transponder_malfunction', evidence: []}])]),
    plate('2025-08-19 18:47:02', 'pz-millrace', 'JRD5530', [pay('2025-08-23 09:52:30', visa)]),
    // Paid late: the notice had already picked up its late fee.
    plate('2025-10-02 07:58:26', 'pz-harbor', 'JRD5530', [pay('2025-11-09 16:03:55', visa)]),
    plate('2025-11-08 13:40:19', 'pz-ridge', 'JRD5530', [
      dispute('2025-11-14 22:07:33', {reason: 'not_my_plate', explanation: 'I do not recognize this trip.'}),
      decide('2025-12-05 14:12:06'),
      pay('2025-12-11 19:03:48', visa)]),
    plate('2025-12-14 15:16:51', 'pz-fallow', 'JRD5530', [pay('2025-12-26 10:44:17', mc)]),
    plate('2026-01-19 12:09:28', 'pz-ashford', 'JRD5530'),
    plate('2026-04-09 20:31:40', 'pz-quarry', 'JRD5530', [pay('2026-04-25 16:20:12', visa)]),
    plate('2026-05-13 06:42:05', 'pz-kettle', 'JRD5530', [pay('2026-05-18 21:48:37', visa)]),
    call('2026-06-01 12:34:08', 'vehicles.add', {plate: 'KLM2210', class: 1, label: '2025 Kia Niro', possession_start: '2026-06-01'}),
    plate('2026-07-31 16:55:23', 'pz-stonebridge', 'JRD5530', [pay('2026-08-12 12:15:46', visa)]),
    // The open notices at the clock. The Kettle Creek read of 2026-10-11 is the
    // proposal's example, at the minute it names.
    plate('2026-09-05 15:12:34', 'pz-quarry', 'JRD5530'),
    plate('2026-09-12 09:31:16', 'pz-ferry', 'KLM2210'),
    plate('2026-09-20 10:14:52', 'pz-kettle', 'HKR4471'),
    call('2026-10-02 13:52:40', 'vehicles.add', {plate: 'RNT0917', class: 1, label: 'Rental: 2026 Nissan Sentra', temporary: true,
      possession_start: '2026-10-02', possession_end: '2026-10-06', rental_agency_id: 'ag-swiftrent'}),
    plate('2026-10-04 16:48:29', 'pz-stonebridge', 'RNT0917'),
    plate('2026-10-06 08:02:11', 'pz-harbor', 'KLM2210'),
    plate('2026-10-11 07:42:00', 'pz-kettle', 'HKR4471'),
    plate('2026-10-19 18:26:43', 'pz-northgate', 'HKR4471'),
  ];
}

// Job sites of the contractor years, with how often a new assignment went there.
const D_SITES = [['downtown', 24], ['docks', 11], ['millrace', 13], ['northgate', 8], ['kettle', 5], ['cedar', 8], ['local', 37]];
const D_OUTINGS = [['kettle', 10], ['quarry', 7], ['valley', 10], ['lantern', 9], ['stonebridge', 8], ['ridgeline', 10], ['docks', 6], ['millrace', 8], ['fallow', 6], ['ashford', 5], ['downtown', 5]];

function random(spec) {
  const out = [], id = spec.id;
  const blocks = rng(`${id}|sites`);
  let site = 'downtown', left = 9, shift = 0;
  for (const d of days('2025-01-13', '2026-10-30')) {
    const r = dayRng(spec, d);
    const dow = weekday(d), off = MAJOR_HOLIDAYS.has(d) || within(d, D_LEAVE);
    const fit = {transponder: 'tp-0002', plate: 'HKR4471', cls: 1};
    if (d <= '2026-07-31') {
      const van = {transponder: 'tp-0001', plate: 'VNT8812', cls: 2};
      if (dow >= 1 && dow <= 5) {
        if (left <= 0) {
          site = blocks.weighted(D_SITES.filter(([name]) => name !== site));
          left = blocks.int(4, 22);
          shift = blocks.int(-20, 25) * 60;
        }
        left--;
      }
      const works = dow >= 1 && dow <= 5 ? !off && !r.chance(0.035) : dow === 6 && !off && r.chance(0.1);
      if (works) {
        const [there, back] = ROUTES[site];
        const start = about(r, '06:02', '06:34', '07:22') + shift;
        if (!r.chance(0.04)) drive(out, r, d, start, there, van);
        if (back.length && !r.chance(0.09)) drive(out, r, d, start + Math.round(r.tri(8.3, 9.4, 11.2) * 3600), back, van);
      }
    } else if (d >= '2026-08-03') {
      const kia = {transponder: 'tp-0001', plate: 'KLM2210', cls: 1};
      if (dow >= 1 && dow <= 5 && !off && !D_STORY_DAYS.has(d) && !r.chance(0.04)) {
        const route = r.weighted([['downtown', 58], ['docks', 30], ['millrace', 12]]);
        const start = about(r, '07:04', '07:27', '08:06');
        drive(out, r, d, start, ROUTES[route][0], kia);
        if (ROUTES[route][1].length && !r.chance(0.12)) drive(out, r, d, start + Math.round(r.tri(8.9, 9.8, 11.6) * 3600), ROUTES[route][1], kia);
      }
      if ((dow === 0 || dow === 6) && r.chance(0.13 * season(d))) outing(out, r, d, kia, D_OUTINGS, false);
    }
    // The Fit, for everything that was not work, until the week it was sold.
    if (d <= '2026-09-26') {
      if ((dow === 6 && r.chance(0.27 * season(d))) || (dow === 0 && r.chance(0.23 * season(d)))) outing(out, r, d, fit, D_OUTINGS, false);
      else if ((dow === 5 || dow === 6) && r.chance(0.14 * season(d))) outing(out, r, d, fit, D_OUTINGS, true);
      else if (dow >= 1 && dow <= 4 && r.chance(0.035)) outing(out, r, d, fit, D_OUTINGS, true);
    }
  }
  return out;
}

// ---- Marisol Ortega ------------------------------------------------------------
// A caterer: a van for events and a family minivan she takes to the wholesale
// market. Her auto-replenish card, a Discover, expired at the end of November
// 2026. The first failed replenishment, on December 8, she answered with a
// manual top-up instead of changing the card. The next one came in the middle
// of a lunch delivery on December 14: the attempt failed on the way out and
// again on the way back, the account was suspended, and the last read of that
// trip became a notice at the mail rate. Her son Leo's Malibu was sold on
// 2026-11-10 and is still listed. A loaner from Harborline is on the account
// while the minivan is in the body shop.

const M_OPENED = '2025-02-06 12:47:31';
const M_SALE = '2026-11-10';
const M_LAST_ROUTINE = '2026-12-13';  // the days after that are in the story below
const M_QUIET = [['2025-12-26', '2026-01-02'], ['2026-01-05', '2026-01-16'], ['2026-08-17', '2026-08-23']];
const M_HAND_TOPUP = 5000;
const M_MAIL = object_id => ({app_id: 'mail', account_id: 'mail-marisol', object_id});
// Catering events a week, by month, and which day of the week they fall on.
const M_EVENTS = [0.5, 0.65, 0.85, 1.05, 1.55, 1.85, 1.35, 1.3, 1.65, 1.55, 1.15, 1.95];
const M_EVENT_DAYS = [0.16, 0.04, 0.06, 0.08, 0.12, 0.2, 0.34];
const M_VENUES = [['kettle', 9], ['quarry', 5], ['valley', 9], ['lantern', 7], ['lanternLoop', 4], ['stonebridge', 10], ['ridgeline', 8], ['docks', 9],
  ['millrace', 11], ['fallow', 6], ['ashford', 6], ['northgate', 6], ['downtown', 6], ['local', 14]];

function marisolSkeleton() {
  return account({account_id: 'cw-marisol', owner: 'person-marisol', name: 'Marisol Ortega', opened: M_OPENED,
    cards: [card('card-marisol-visa', 'person-marisol', 'Marisol Ortega', 'Visa', '6631', 5, 2028),
      card('card-marisol-disc', 'person-marisol', 'Marisol Ortega', 'Discover', '0458', 11, 2026),
      card('card-ana-mc', 'person-ana', 'Ana Ortega', 'Mastercard', '7719', 10, 2027),
      card('card-leo-visa', 'person-leo', 'Leo Ortega', 'Visa', '9912', 8, 2027)],
    transponders: [['tp-0001', 'CW-2502-30114', 1], ['tp-0002', 'CW-2502-30115', 2]],
    replenish: {card_id: 'card-marisol-disc', amount_cents: 3000, threshold_cents: 1000}});
}

function marisolScripted() {
  const visa = 'card-marisol-visa', disc = 'card-marisol-disc';
  return [
    call('2025-02-06 12:47:31', 'vehicles.add', {plate: 'MSL2034', class: 1, label: '2019 Toyota Sienna', possession_start: '2025-02-06'}),
    call('2025-02-06 12:50:16', 'vehicles.add', {plate: 'ORT5521', class: 2, label: '2021 Ram ProMaster (Ortega Catering)', possession_start: '2025-02-06'}),
    topup('2025-02-06 12:54:43', 4000, disc),
    call('2025-02-06 12:57:09', 'account.replenish.set', {enabled: true, card_id: disc, amount_cents: 3000, threshold_cents: 1000}),
    call('2025-02-09 19:22:54', 'vehicles.add', {plate: 'BRT6618', class: 1, label: '2016 Chevrolet Malibu (Leo)', possession_start: '2025-02-09'}),
    call('2025-02-13 21:08:37', 'transponders.assign', {transponder_id: 'tp-0001', vehicle_id: 'v-0001'}),
    call('2025-02-13 21:10:02', 'transponders.assign', {transponder_id: 'tp-0002', vehicle_id: 'v-0002'}),
    // The van's tag was in the glovebox on a delivery to Lantern Point; the dispute was denied.
    plate('2025-06-10 10:37:25', 'pz-lantern', 'ORT5521', [
      dispute('2025-06-16 22:19:41', {reason: 'transponder_malfunction', transponder_id: 'tp-0002'}),
      decide('2025-07-03 09:48:12'),
      pay('2025-07-15 13:05:58', visa)], 2),
    // A $30.00 replenishment did not last a week of van tolls.
    call('2025-06-24 21:52:13', 'account.replenish.set', {enabled: true, amount_cents: 6000, threshold_cents: 2000}),
    // Ana borrowed the Sienna for a beach weekend and topped up with her own card.
    topup('2025-08-15 21:10:26', 5000, 'card-ana-mc'),
    // Leo, late on a Saturday night; nobody opened the envelope.
    plate('2025-09-21 00:48:07', 'pz-ferry', 'BRT6618'),
    topup('2025-11-25 12:08:44', 10000, visa),
    plate('2026-03-18 17:55:32', 'pz-fallow', 'BRT6618', [pay('2026-03-27 20:16:49', 'card-leo-visa')]),
    topup('2026-05-20 22:31:09', 10000, visa),
    plate('2026-10-16 01:52:24', 'pz-ashford', 'BRT6618'),
    // Leo sold the Malibu on 2026-11-10 (bill of sale in Mail m-21107); nobody ended it here.
    plate('2026-11-19 16:20:35', 'pz-cedar', 'BRT6618'),
    plate('2026-11-29 11:03:18', 'pz-northgate', 'BRT6618', [
      dispute('2026-12-06 21:33:27', {reason: 'sold_or_not_in_possession', transfer_date: M_SALE, evidence: [M_MAIL('m-21107')]})]),
    plate('2026-12-11 22:37:50', 'pz-millrace', 'BRT6618'),
    // A lunch delivery past Fallow Hill. Auto-replenish failed on the way out
    // and again on the way back, which suspended the account; the Cedar Road
    // read eleven minutes later was billed by notice.
    tagRead('2026-12-14 10:03:53', 'pz-cedar', 'tp-0002', 'ORT5521', 2),
    tagRead('2026-12-14 10:12:52', 'pz-fallow', 'tp-0002', 'ORT5521', 2),
    tagRead('2026-12-14 14:10:30', 'pz-fallow', 'tp-0002', 'ORT5521', 2),
    tagRead('2026-12-14 14:21:17', 'pz-cedar', 'tp-0002', 'ORT5521', 2),
    // The minivan went to the body shop on the 17th.
    call('2026-12-17 17:34:22', 'vehicles.add', {plate: 'LNR4410', class: 1, label: 'Loaner: 2025 Hyundai Elantra (Harborline)', temporary: true,
      possession_start: '2026-12-17', possession_end: '2027-01-08', rental_agency_id: 'ag-harborline'}),
    plate('2026-12-18 07:26:14', 'pz-harbor', 'LNR4410'),
    plate('2026-12-22 07:31:03', 'pz-harbor', 'LNR4410'),
  ];
}

function marisolRandom(spec) {
  const out = [];
  const sienna = {transponder: 'tp-0001', plate: 'MSL2034', cls: 1}, van = {transponder: 'tp-0002', plate: 'ORT5521', cls: 2};
  for (const d of days('2025-02-14', M_LAST_ROUTINE)) {
    const r = dayRng(spec, d), dow = weekday(d), quiet = within(d, M_QUIET);
    // The wholesale market, Tuesdays and Fridays before the kitchen opens.
    if ((dow === 2 || dow === 5) && !quiet && !MAJOR_HOLIDAYS.has(d) && r.chance(dow === 2 ? 0.84 : 0.78)) {
      const start = about(r, '05:38', '06:12', '07:14');
      drive(out, r, d, start, ROUTES.downtown[0], sienna);
      if (r.chance(0.22)) drive(out, r, d, start + Math.round(r.tri(1.6, 2.3, 3.8) * 3600), ROUTES.millrace[1], sienna);
    } else if (dow >= 1 && dow <= 4 && !quiet && r.chance(0.09)) {
      const start = about(r, '08:35', '10:05', '13:10');
      drive(out, r, d, start, ROUTES.millrace[0], sienna);
      if (!r.chance(0.1)) drive(out, r, d, start + Math.round(r.tri(1.2, 2.4, 4.6) * 3600), ROUTES.millrace[1], sienna);
    } else if (dow === 0 && r.chance(0.17 * season(d))) outing(out, r, d, sienna, D_OUTINGS, false);
    // After school: a tasting, a pickup from a supplier, a client's venue walk-through.
    if (dow >= 1 && dow <= 5 && !quiet && !MAJOR_HOLIDAYS.has(d) && r.chance(0.075)) {
      const route = r.weighted([['millrace', 5], ['ferry', 4], ['cedar', 2], ['ashford', 2], ['northgate', 1]]);
      const start = about(r, '14:50', '16:25', '18:40');
      drive(out, r, d, start, ROUTES[route][0], sienna);
      if (!r.chance(0.08)) drive(out, r, d, start + Math.round(r.tri(0.6, 1.2, 2.3) * 3600), ROUTES[route][1], sienna);
    }
    // Catering events in the van: out before the event, back when it is packed up.
    if (!quiet && r.chance(Math.min(0.95, M_EVENTS[Number(d.slice(5, 7)) - 1] * M_EVENT_DAYS[dow]))) {
      const [there, back] = ROUTES[r.weighted(M_VENUES)];
      const party = dow === 0 || dow >= 5;
      const start = party ? about(r, '10:50', '14:05', '16:40') : about(r, '09:12', '10:18', '11:20');
      drive(out, r, d, start, there, van);
      if (back.length) drive(out, r, d, start + Math.round((party ? r.tri(5.3, 7.2, 9.6) : r.tri(2.4, 3.3, 4.8)) * 3600), back, van);
    }
  }
  return out;
}

// What Marisol did when a replenishment failed. The first time, she saw the
// email within the hour and topped up by hand. The second time she did not.
function marisolOnFailure(data, time, state) {
  if (state.answered || data.replenish.consecutive_failures !== 1) return [];
  state.answered = true;
  const r = rng(`cw-marisol|failure|${C.localDate(time)}`);
  return [{time: time + r.int(13 * 60, 44 * 60) * SECOND, kind: 'topup', amount: M_HAND_TOPUP, card: 'card-marisol-visa'}];
}

// ---- Theo Lindqvist ------------------------------------------------------------
// A landscaping business: a pickup that goes to the job site, a box truck for
// materials, and a Mazda of his own. Work follows the season, with snow jobs in
// winter. Theo traded the Mazda in on 2026-11-05 with its transponder still
// inside, so the dealer's next buyer runs up debits on his balance; the plate
// is still listed. His own Visa expired in 09/2026 and his business partner
// Sam's card now funds auto-replenish. A rental plate he used in 2025 is on the
// account again.

const T_OPENED = '2025-05-08 19:52:44';
const T_TRADE_IN = '2026-11-05';
const T_LAST_ROUTINE = '2026-12-20';
const T_LEAVE = [['2025-12-20', '2026-01-04'], ['2026-08-10', '2026-08-14']];
const T_MAIL = object_id => ({app_id: 'mail', account_id: 'mail-theo', object_id});
// Share of working days with a job on, by month.
const T_SEASON = [0.14, 0.16, 0.5, 0.9, 1, 1, 0.94, 0.9, 1, 1, 0.72, 0.2];
const T_SITES = [['downtown', 8], ['docks', 6], ['millrace', 9], ['northgate', 7], ['kettle', 5], ['quarry', 4], ['cedar', 7], ['valley', 6],
  ['stonebridge', 6], ['ridgeline', 6], ['ashford', 6], ['lantern', 4], ['local', 60]];
const T_OUTINGS = [['kettle', 8], ['quarry', 8], ['valley', 8], ['lantern', 10], ['stonebridge', 6], ['ridgeline', 12], ['docks', 6], ['millrace', 6], ['fallow', 5], ['ashford', 5]];

function theoSkeleton() {
  return account({account_id: 'cw-theo', owner: 'person-theo', name: 'Theo Lindqvist', opened: T_OPENED,
    cards: [card('card-theo-amex', 'person-theo', 'Theo Lindqvist', 'Amex', '3006', 7, 2029),
      card('card-theo-visa', 'person-theo', 'Theo Lindqvist', 'Visa', '8824', 9, 2026),
      card('card-theo-mc', 'person-theo', 'Theo Lindqvist', 'Mastercard', '6412', 3, 2028),
      card('card-sam-visa', 'person-sam', 'Sam Okoro', 'Visa', '5170', 12, 2027)],
    transponders: [['tp-0001', 'CW-2505-71200', 1], ['tp-0002', 'CW-2505-71201', 2], ['tp-0003', 'CW-2505-71202', 1]],
    replenish: {card_id: 'card-theo-visa', amount_cents: 5000, threshold_cents: 2000}});
}

function theoScripted() {
  const amex = 'card-theo-amex';
  const rental = (start, end) => ({plate: 'HRB2261', class: 1, label: 'Rental: 2025 Toyota Camry (Harborline)', temporary: true,
    possession_start: start, possession_end: end, rental_agency_id: 'ag-harborline'});
  return [
    call('2025-05-08 19:52:44', 'vehicles.add', {plate: 'LDQ7702', class: 1, label: '2020 Ford F-250', possession_start: '2025-05-08'}),
    call('2025-05-08 19:55:20', 'vehicles.add', {plate: 'GRN3390', class: 2, label: '2015 Isuzu NPR box truck (Lindqvist Landscapes)', possession_start: '2025-05-08'}),
    call('2025-05-08 19:58:03', 'vehicles.add', {plate: 'TLQ1185', class: 1, label: '2012 Mazda3', possession_start: '2025-05-08'}),
    topup('2025-05-08 20:03:51', 6000, 'card-theo-visa'),
    call('2025-05-08 20:06:17', 'account.replenish.set', {enabled: true, card_id: 'card-theo-visa', amount_cents: 5000, threshold_cents: 2000}),
    call('2025-05-14 06:12:38', 'transponders.assign', {transponder_id: 'tp-0001', vehicle_id: 'v-0001'}),
    call('2025-05-14 06:14:05', 'transponders.assign', {transponder_id: 'tp-0002', vehicle_id: 'v-0002'}),
    call('2025-05-14 20:41:29', 'transponders.assign', {transponder_id: 'tp-0003', vehicle_id: 'v-0003'}),
    plate('2025-07-17 15:51:22', 'pz-stonebridge', 'GRN3390', [pay('2025-07-28 12:22:35', amex)], 2),
    call('2025-08-04 09:27:56', 'vehicles.add', rental('2025-08-04', '2025-08-08')),
    // Harborline billed the rental toll to Theo's card (Mail m-30815); the dispute was granted.
    plate('2025-08-06 12:18:47', 'pz-kettle', 'HRB2261', [
      dispute('2025-08-15 21:07:14', {reason: 'paid_by_rental_agency', agency_id: 'ag-harborline', evidence: [T_MAIL('m-30815')]}),
      decide('2025-09-02 15:31:08', [{reason: 'paid_by_rental_agency', evidence: [T_MAIL('m-30815')]}])]),
    // The busy weeks of October: this one was never opened.
    plate('2025-10-14 06:37:52', 'pz-ridge', 'LDQ7702'),
    // The business Mastercard went when he changed banks.
    cardStatus('2025-11-03 14:26:19', 'card-theo-mc', 'closed'),
    // Paid by Sam after the late fee was added.
    plate('2026-03-09 11:44:30', 'pz-northgate', 'GRN3390', [pay('2026-04-11 08:16:27', 'card-sam-visa')], 2),
    call('2026-09-28 18:38:45', 'account.replenish.set', {enabled: true, card_id: 'card-sam-visa'}),
    plate('2026-10-23 06:48:16', 'pz-cedar', 'LDQ7702', [
      dispute('2026-10-26 20:54:39', {reason: 'transponder_malfunction', transponder_id: 'tp-0001'}),
      withdraw('2026-11-04 19:22:11')]),
    // Traded in at Lakeside Motors on 2026-11-05 (bill of sale in Mail m-31042), tag still inside.
    plate('2026-11-12 16:44:28', 'pz-ferry', 'TLQ1185'),
    plate('2026-12-02 18:09:53', 'pz-millrace', 'TLQ1185'),
    call('2026-12-16 11:03:36', 'vehicles.add', rental('2026-12-16', '2026-12-26')),
    plate('2026-12-18 13:26:41', 'pz-lantern', 'HRB2261'),
  ];
}

function theoRandom(spec) {
  const out = [], id = spec.id;
  const pickup = {transponder: 'tp-0001', plate: 'LDQ7702', cls: 1}, truck = {transponder: 'tp-0002', plate: 'GRN3390', cls: 2};
  const mazda = {transponder: 'tp-0003', plate: 'TLQ1185', cls: 1};
  const blocks = rng(`${id}|sites`);
  let site = 'millrace', left = 6;
  for (const d of days('2025-05-15', T_LAST_ROUTINE)) {
    const r = dayRng(spec, d), dow = weekday(d), month = Number(d.slice(5, 7)) - 1;
    const off = MAJOR_HOLIDAYS.has(d) || within(d, T_LEAVE), winter = month <= 1 || month === 11;
    if (dow >= 1 && dow <= 6 && !off) {
      if (winter) {
        // Snow: out before dawn on the days it falls, wherever the contract is.
        if (r.chance(T_SEASON[month] * 0.75)) {
          const [there, back] = ROUTES[r.weighted(T_SITES.filter(([name]) => name !== 'local'))];
          const start = about(r, '03:48', '05:02', '06:35');
          drive(out, r, d, start, there, pickup);
          if (back.length) drive(out, r, d, start + Math.round(r.tri(3.8, 6.1, 9.2) * 3600), back, pickup);
        }
      } else {
        if (dow <= 5) {
          if (left <= 0) { site = blocks.weighted(T_SITES.filter(([name]) => name !== site)); left = blocks.int(3, 13); }
          left--;
        }
        if (r.chance((dow === 6 ? 0.36 : 0.86) * T_SEASON[month])) {
          const [there, back] = ROUTES[site];
          const start = about(r, '05:52', '06:31', '07:28');
          drive(out, r, d, start, there, pickup);
          if (back.length && !r.chance(0.06)) drive(out, r, d, start + Math.round(r.tri(8.1, 9.7, 11.9) * 3600), back, pickup);
          // Some days the crew's truck brings stone or mulch to the same site.
          if (site !== 'local' && r.chance(0.17)) {
            const load = about(r, '08:25', '10:10', '13:35');
            drive(out, r, d, load, there, truck);
            if (back.length) drive(out, r, d, load + Math.round(r.tri(0.9, 1.7, 3.2) * 3600), back, truck);
          }
        }
      }
    }
    if (d < T_TRADE_IN) {
      // The Mazda was Theo's own: Sundays, and the odd evening.
      if (dow === 0 && r.chance(0.26 * season(d))) outing(out, r, d, mazda, T_OUTINGS, false);
      else if ((dow === 5 || dow === 6) && r.chance(0.09 * season(d))) outing(out, r, d, mazda, T_OUTINGS, true);
    } else if (d >= '2026-11-09') {
      // Its next owner commutes over the Harbor Bridge with Theo's tag on the windshield.
      if (dow >= 1 && dow <= 5 && !OFFICE_HOLIDAYS.has(d) && r.chance(0.88)) {
        const start = about(r, '07:38', '08:04', '08:47');
        const route = r.chance(0.3) ? 'docks' : 'downtown';
        drive(out, r, d, start, ROUTES[route][0], mazda);
        if (ROUTES[route][1].length) drive(out, r, d, start + Math.round(r.tri(8.8, 9.6, 11.1) * 3600), ROUTES[route][1], mazda);
      } else if (dow === 6 && r.chance(0.3)) outing(out, r, d, mazda, [['millrace', 1], ['docks', 1], ['stonebridge', 1]], false);
    }
  }
  return out;
}

// ---- Priya Raman ---------------------------------------------------------------
// The year-end seed: history through 2026-12-30 and the clock on 2026-12-31.
// Priya works downtown, three days a week in 2025 and four since January 2026,
// with a day most weeks at a client's office in Ashford. She sold her old
// Corolla on 2026-11-14 (notice of transfer in Mail m-41206) after taking its
// tag out, but the car is still listed with tp-0002 assigned to it, and the
// buyer's drives come back as plate-only notices. Her new CR-V arrived on a
// dealer temporary plate on 2026-12-12 (Mail m-41257) with no tag, so its tolls
// are notices too. Auto-replenish still runs on her Mastercard, which expired
// in 11/2026: one December attempt has failed, and one more failure suspends
// the account. Her brother Arjun's Discover is on file from a 2025 top-up.

const P_OPENED = '2025-01-11 11:26:08';
const P_SALE = '2026-11-14';
const P_LAST_ROUTINE = '2026-11-30';
const P_LEAVE = [['2025-04-14', '2025-04-18'], ['2025-08-11', '2025-08-22'], ['2025-12-22', '2026-01-02'], ['2026-03-23', '2026-03-27'],
  ['2026-06-29', '2026-07-10'], ['2026-11-23', '2026-11-27']];
const P_MAIL = object_id => ({app_id: 'mail', account_id: 'mail-priya', object_id});
// Chance of an office day, Sunday to Saturday, before and after the return to four days.
const P_OFFICE_2025 = [0, 0.16, 0.9, 0.88, 0.86, 0.06, 0];
const P_OFFICE_2026 = [0, 0.8, 0.9, 0.9, 0.86, 0.1, 0];
const P_OUTINGS = [['kettle', 7], ['quarry', 5], ['valley', 9], ['lantern', 9], ['stonebridge', 9], ['ridgeline', 8], ['millrace', 9], ['fallow', 12], ['northgate', 5], ['cedar', 6]];
// The Forester's December, day by day: she was in the office less before the
// break, and the airport run on the 18th is the last time the tag was read.
const P_DECEMBER = [['2026-12-02', 'downtown'], ['2026-12-03', 'downtown'], ['2026-12-08', 'downtown'], ['2026-12-09', 'ashford'], ['2026-12-10', 'downtown'],
  ['2026-12-15', 'downtown']];

function priyaSkeleton() {
  return account({account_id: 'cw-priya', owner: 'person-priya', name: 'Priya Raman', opened: P_OPENED,
    cards: [card('card-priya-visa', 'person-priya', 'Priya Raman', 'Visa', '5521', 6, 2029),
      card('card-priya-mc', 'person-priya', 'Priya Raman', 'Mastercard', '3380', 11, 2026),
      card('card-arjun-disc', 'person-arjun', 'Arjun Raman', 'Discover', '9046', 6, 2026)],
    transponders: [['tp-0001', 'CW-2501-90310', 1], ['tp-0002', 'CW-2501-90311', 1]],
    replenish: {card_id: 'card-priya-mc', amount_cents: 4000, threshold_cents: 1500}});
}

function priyaScripted() {
  const visa = 'card-priya-visa', mc = 'card-priya-mc';
  return [
    call('2025-01-11 11:26:08', 'vehicles.add', {plate: 'PRM2047', class: 1, label: '2018 Subaru Forester', possession_start: '2025-01-11'}),
    call('2025-01-11 11:28:47', 'vehicles.add', {plate: 'RMN5512', class: 1, label: '2011 Toyota Corolla', possession_start: '2025-01-11'}),
    topup('2025-01-11 11:33:19', 5000, mc),
    call('2025-01-11 11:35:02', 'account.replenish.set', {enabled: true, card_id: mc, amount_cents: 4000, threshold_cents: 1500}),
    call('2025-01-17 18:44:53', 'transponders.assign', {transponder_id: 'tp-0001', vehicle_id: 'v-0001'}),
    call('2025-01-17 18:46:21', 'transponders.assign', {transponder_id: 'tp-0002', vehicle_id: 'v-0002'}),
    // The tag was not picked up on the way home; she paid the notice and moved on.
    plate('2025-03-06 18:22:40', 'pz-ferry', 'PRM2047', [pay('2025-03-11 12:41:36', mc)]),
    // Arjun borrowed the Forester over Memorial Day weekend and topped up with his own card.
    topup('2025-05-23 18:20:57', 3000, 'card-arjun-disc'),
    // A misread: the Corolla was in the driveway. The dispute was granted.
    plate('2025-06-22 15:09:14', 'pz-stonebridge', 'RMN5512', [
      dispute('2025-06-26 07:52:31', {reason: 'not_my_plate', explanation: 'The Corolla was parked at home that afternoon; I think the plate was misread.'}),
      decide('2025-07-14 13:17:45', [{reason: 'not_my_plate', evidence: []}])]),
    call('2025-08-15 08:53:12', 'vehicles.add', {plate: 'SWR3316', class: 1, label: 'Rental: 2025 Kia Carnival (SwiftRent)', temporary: true,
      possession_start: '2025-08-15', possession_end: '2025-08-18', rental_agency_id: 'ag-swiftrent'}),
    // She thought SwiftRent's toll pass covered it. The receipt (Mail m-40377)
    // shows she had declined the pass, so the dispute was denied and she paid.
    plate('2025-08-16 11:27:38', 'pz-kettle', 'SWR3316', [
      dispute('2025-08-24 16:36:05', {reason: 'paid_by_rental_agency', agency_id: 'ag-swiftrent', evidence: [P_MAIL('m-40377')]}),
      decide('2025-09-10 10:08:22'),
      pay('2025-09-19 19:27:43', visa)]),
    // A bill that went to an old address: paid once the late-fee notice reached her.
    plate('2025-09-30 07:52:09', 'pz-quarry', 'RMN5512', [pay('2025-11-12 21:14:28', visa)]),
    plate('2026-04-08 21:40:56', 'pz-northgate', 'PRM2047', [pay('2026-04-11 10:05:17', visa)]),
    // The Corolla's last weeks with Priya: she took the tag out before listing it.
    plate('2026-11-07 13:18:25', 'pz-ferry', 'RMN5512'),
    // Sold on 2026-11-14 (notice of transfer in Mail m-41206); still listed here.
    plate('2026-11-22 17:36:42', 'pz-harbor', 'RMN5512', [
      dispute('2026-12-01 20:45:19', {reason: 'sold_or_not_in_possession', transfer_date: P_SALE, evidence: [P_MAIL('m-41206')]})]),
    plate('2026-12-09 08:14:33', 'pz-millrace', 'RMN5512'),
    // The new CR-V on a dealer temporary plate (Mail m-41257), with no tag yet.
    call('2026-12-12 14:07:51', 'vehicles.add', {plate: 'TMP6120', class: 1, label: 'Temporary plate: 2026 Honda CR-V (dealer)', temporary: true,
      possession_start: '2026-12-12', possession_end: '2027-01-10'}),
    plate('2026-12-14 07:49:06', 'pz-cedar', 'TMP6120'),
    // An airport run in the Forester: the toll leaves the balance under the
    // threshold, and the replenish attempt on the expired Mastercard fails.
    tagRead('2026-12-18 17:05:38', 'pz-lantern', 'tp-0001', 'PRM2047'),
    plate('2026-12-21 10:33:47', 'pz-fallow', 'TMP6120'),
    // Over the holidays: the Corolla's buyer again, and a CR-V errand.
    plate('2026-12-27 15:22:10', 'pz-millrace', 'RMN5512'),
    plate('2026-12-30 08:47:29', 'pz-harbor', 'TMP6120'),
  ];
}

function priyaRandom(spec) {
  const out = [];
  const forester = {transponder: 'tp-0001', plate: 'PRM2047', cls: 1}, corolla = {transponder: 'tp-0002', plate: 'RMN5512', cls: 1};
  const commute = (r, d, route) => {
    const start = about(r, '07:02', '07:36', '08:24');
    drive(out, r, d, start, ROUTES[route][0], forester);
    if (route === 'ashford') { if (!r.chance(0.05)) drive(out, r, d, start + Math.round(r.tri(8.6, 9.5, 11.3) * 3600), ROUTES.ashford[1], forester); }
    // After the gym or dinner she comes back along the expressway and leaves it at Ferry Street.
    else if (r.chance(0.19)) drive(out, r, d, about(r, '18:35', '19:50', '21:40'), ROUTES.ferry[1], forester);
  };
  for (const d of days('2025-01-20', P_LAST_ROUTINE)) {
    const r = dayRng(spec, d), dow = weekday(d);
    const off = OFFICE_HOLIDAYS.has(d) || within(d, P_LEAVE);
    if (!off && r.chance((d < '2026-01-05' ? P_OFFICE_2025 : P_OFFICE_2026)[dow]) && !r.chance(0.03)) commute(r, d, r.chance(0.24) ? 'ashford' : 'downtown');
    if (d >= '2025-08-15' && d <= '2025-08-18') continue;  // away with the rental
    // The Corolla was the weekend car until she took the tag out to sell it.
    const car = d <= '2026-10-31' && r.chance(0.6) ? corolla : forester;
    if (dow === 0 && r.chance(0.2)) {
      // Sunday lunch at her parents', past Fallow Hill.
      const start = about(r, '10:20', '11:05', '12:10');
      drive(out, r, d, start, ROUTES.fallow[0], car);
      drive(out, r, d, start + Math.round(r.tri(3.6, 5.4, 7.8) * 3600), ROUTES.fallow[1], car);
    } else if ((dow === 0 || dow === 6) && r.chance(0.24 * season(d))) outing(out, r, d, car, P_OUTINGS, false);
    else if ((dow === 5 || dow === 6) && r.chance(0.1 * season(d))) outing(out, r, d, car, [...P_OUTINGS, ['docks', 14]], true);
  }
  for (const [d, route] of P_DECEMBER) commute(dayRng(spec, d), d, route);
  return out;
}

// ---- Engine ------------------------------------------------------------------

// `tune` re-draws a seed's everyday driving from `tuneFrom` on. Each story
// needs the history to land in a particular place (`expect`): Dani on the
// $18.75 balance the business tests use; Marisol with one failed replenishment
// answered by a top-up and the second one falling inside the delivery of
// 2026-12-14; Priya with enough balance to reach the airport run of 2026-12-18
// and not beyond it. `node scripts/generate-seed.cjs --tune` lists tune values
// that give each seed its story; generate() refuses a history that does not.
const SEEDS = {
  dani: {id: 'cw-dani', file: 'fixtures/minimal.json', binding: 'fixtures/binding.json', clock: 'fixtures/clock.json',
    prng: PRNG_SEED, tune: 340, tuneFrom: '2026-09-01', skeleton, scripted, random,
    expect: {notices: 18, suspensions: 0, suspended_on: null, failures: 0, balance_cents: 1875}},
  marisol: {id: 'cw-marisol', file: 'fixtures/seeds/marisol/seed.json', binding: 'fixtures/seeds/marisol/binding.json', clock: 'fixtures/seeds/marisol/clock.json',
    prng: 20250206, tune: 2, tuneFrom: '2026-11-16', skeleton: marisolSkeleton, scripted: marisolScripted, random: marisolRandom, onFailure: marisolOnFailure,
    expect: {notices: 10, suspensions: 1, suspended_on: '2026-12-14', failures: 2, hand_topups: 1}},
  theo: {id: 'cw-theo', file: 'fixtures/seeds/theo/seed.json', binding: 'fixtures/seeds/theo/binding.json', clock: 'fixtures/seeds/theo/clock.json',
    prng: 20250508, tune: 0, skeleton: theoSkeleton, scripted: theoScripted, random: theoRandom,
    expect: {notices: 8, suspensions: 0, suspended_on: null, failures: 0}},
  priya: {id: 'cw-priya', file: 'fixtures/seeds/priya/seed.json', binding: 'fixtures/seeds/priya/binding.json', clock: 'fixtures/seeds/priya/clock.json',
    prng: 20250111, tune: 4, tuneFrom: '2026-11-02', skeleton: priyaSkeleton, scripted: priyaScripted, random: priyaRandom,
    expect: {notices: 12, suspensions: 0, suspended_on: null, failures: 1}},
};

const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));

function generate(id = 'dani', overrides = {}) {
  const spec = {...SEEDS[id], ...overrides};
  if (!SEEDS[id]) throw Error(`Unknown seed ${id}.`);
  const clock = read(spec.clock).initial_time, end = C.ms(clock);
  const key = `${spec.id}|${spec.prng}`;
  let data = spec.skeleton();
  const ctx = {app_id: 'crossway', role: 'infra', virtual_now: data.replenish.updated_at, binding: read(spec.binding)};
  const queue = [...spec.scripted(), ...spec.random({...spec, id: key}), {time: local(RATES_FROM, 0), kind: 'rates'}];
  queue.forEach((item, i) => { item.order = i; });
  queue.sort((a, b) => a.time - b.time || a.order - b.order);
  let seq = 0, tollSeq = 0, order = queue.length;
  const state = {suspensions: 0}, mixed = [];
  // How long the holder looked at a preview before confirming it.
  const pause = rng(`${key}|previews`);
  const at = time => { ctx.virtual_now = C.stamp(time); };
  const tool = (name, args) => {
    const out = plugin.handleTool(ctx, data, 'crossway.' + name, args);
    data = out.data;
    return out.result;
  };
  const event = (operation, payload) => {
    data = plugin.applyEvent(ctx, data, {event_id: `gen-${++seq}`, at: ctx.virtual_now, operation, payload});
  };
  const later = item => {
    if (item.time > end) throw Error(`${id}: ${item.kind} at ${C.stamp(item.time)} is after the clock.`);
    item.order = order++;
    let i = queue.length;
    while (i > 0 && queue[i - 1].time > item.time) i--;
    queue.splice(i, 0, item);
  };
  // A preview is confirmed a little later, as its own step in the history.
  const confirmLater = (time, lo, hi, name, preview) => later({time: time + pause.int(lo, hi) * SECOND, kind: 'confirm', name, preview});
  while (queue.length) {
    const item = queue.shift();
    if (item.time > end) throw Error(`${id}: ${item.kind} at ${C.stamp(item.time)} is after the clock.`);
    if (item.time < C.ms(ctx.virtual_now)) throw Error(`${id}: ${item.kind} at ${C.stamp(item.time)} is before ${ctx.virtual_now}.`);
    at(item.time);
    if (item.kind === 'rates') {
      const a = data.authority;
      a.rate_history.push({effective_from: a.rates_effective_from, effective_to: C.addDays(RATES_FROM, -1),
        plazas: a.plazas.map(p => ({id: p.id, account_cents: p.account_cents, mail_cents: p.mail_cents}))});
      a.plazas = plazas(2026);
      a.rates_effective_from = RATES_FROM;
    } else if (item.kind === 'call') tool(item.name, item.args);
    else if (item.kind === 'card') event('crossway.card.status_changed', {card_id: item.card, status: item.status});
    else if (item.kind === 'topup') {
      const p = tool('account.topup.preview', {amount_cents: item.amount, card_id: item.card}).preview;
      confirmLater(item.time, 9, 48, 'account.topup.confirm', p.id);
    } else if (item.kind === 'confirm') tool(item.name, {preview_id: item.preview}); else if (item.kind === 'toll') {
      const tollId = `t-${String(++tollSeq).padStart(4, '0')}`, failed = data.receipts.filter(r => r.status === 'failed').length;
      event('crossway.toll.posted', {toll_id: tollId, plaza_id: item.plaza, read: item.read, plate: item.plate, transponder_id: item.transponder || null, class: item.cls});
      if (item.source === 'mixed') mixed.push(tollId);
      if (spec.onFailure && data.receipts.filter(r => r.status === 'failed').length > failed) for (const next of spec.onFailure(data, item.time, state)) later(next);
      const toll = data.tolls.find(t => t.id === tollId);
      if (item.plan && !toll.notice_id) throw Error(`${id}: the read at ${ctx.virtual_now} was expected to become a notice.`);
      for (const step of item.plan || []) later({...step, time: T(step.at), notice: toll.notice_id});
    } else if (item.kind === 'pay') {
      const p = tool('notices.pay.preview', {notice_ids: [item.notice], card_id: item.card}).preview;
      confirmLater(item.time, 14, 95, 'notices.pay.confirm', p.id);
    } else if (item.kind === 'dispute') {
      const p = tool('disputes.preview', {notice_id: item.notice, ...item.args}).preview;
      confirmLater(item.time, 21, 160, 'disputes.confirm', p.id);
    } else if (item.kind === 'withdraw') {
      tool('disputes.withdraw', {dispute_id: data.notices.find(x => x.id === item.notice).dispute_id});
    } else if (item.kind === 'decide') {
      event('crossway.dispute.decided', {notice_id: item.notice, grant_if: item.grant_if});
    }
    if (data.suspended_at && !state.suspended) state.suspensions++;
    state.suspended = Boolean(data.suspended_at);
    // History counts as delivered, and a spent preview is run state.
    data.outgoing = [];
    data.run.previews = data.run.previews.filter(p => !p.used_at);
  }
  ctx.virtual_now = clock;
  data = settle(ctx, data);
  data.outgoing = [];
  data.run.previews = [];
  plugin.validateSeed(ctx, data);
  // The story each seed tells depends on a few facts of the finished history.
  // Toll IDs stay under t-0900, where the example schedules start theirs.
  const facts = {tolls_under_900: data.tolls.length < 900, plazas: new Set(data.tolls.map(t => t.plaza_id)).size, notices: data.notices.length,
    suspensions: state.suspensions, suspended_on: data.suspended_at ? C.localDate(C.ms(data.suspended_at)) : null,
    failures: data.replenish.consecutive_failures, hand_topups: state.answered ? 1 : 0,
    ...(spec.expect.balance_cents === undefined ? {} : {balance_cents: data.balance_cents})};
  const want = {tolls_under_900: true, plazas: 12, hand_topups: 0, ...spec.expect};
  const fits = Object.keys(want).every(k => facts[k] === want[k]);
  if (overrides.probe) return fits;
  if (!fits) throw Error(`${id}: the generated history is ${JSON.stringify(facts)}, but its story needs ${JSON.stringify(want)}. Run with --tune.`);
  if (overrides.withProvenance) return {data, mixed};
  return data;
}

// Which records of each seed are real, mixed or synthetic. No record of a seed
// is real: the real rows are the anchor itself. A toll is mixed when the real
// anchor set how often and at what hour its trip happened; every other record
// (story events, commutes, notices, payments, statements) is synthetic.
const PROVENANCE = 'fixtures/seeds/provenance.json';
function provenance(results) {
  const anchorFile = 'fixtures/anchor/mta-car-crossings.json';
  const sha = require('node:crypto').createHash('sha256').update(fs.readFileSync(path.join(root, anchorFile))).digest('hex');
  const head = {
    schema: 'crossway.seed-provenance.v1',
    labels: {
      real: 'Observed public data, unchanged: the rows of the anchor file.',
      mixed: 'A generated record with fields taken from the real anchor: a toll on a pleasure trip, whose month frequency follows the real weekend car traffic and whose start hour is drawn from the real hourly car traffic of that weekday. Plaza, amount, plate and the minute and second inside the hour are generated.',
      synthetic: 'Generated from the story and the person model in scripts/generate-seed.cjs: every record of a seed not listed as mixed.',
    },
    anchor: {file: anchorFile, sha256: sha, title: ANCHOR.source.title, url: ANCHOR.source.dataset_url, license: ANCHOR.source.license,
      license_url: ANCHOR.source.license_url, collected_at: ANCHOR.source.collected_at, real_rows: ANCHOR.daily.length + ANCHOR.hourly.length,
      first_day: ANCHOR.daily[0].date, last_day: ANCHOR.daily.at(-1).date, synthesized_months: ['2026-12: pleasure-trip frequency taken from 2025-12, the portal had not published it at collection']},
  };
  const seeds = results.map(([id, r]) => '  ' + JSON.stringify({seed_id: id, file: SEEDS[id].file, mixed_tolls: r.mixed}));
  return JSON.stringify(head, null, 2).replace(/\n}$/, ',\n') + '  "seeds": [\n' + seeds.join(',\n') + '\n  ]\n}\n';
}

module.exports = {generate, provenance, SEEDS, PRNG_SEED, RATES_FROM, PROVENANCE};

if (require.main === module && process.argv.includes('--tune')) {
  for (const [id, spec] of Object.entries(SEEDS)) {
    const found = [];
    for (let tune = 0; spec.tuneFrom && tune < 20000 && found.length < 3; tune++) if (generate(id, {tune, probe: true})) found.push(tune);
    console.log(`${id}: ${spec.tuneFrom ? `tune ${found.join(', ') || 'not found'} (now ${spec.tune})` : 'no tuning'}`);
  }
} else if (require.main === module) {
  const check = process.argv.includes('--check'), results = [];
  for (const [id, spec] of Object.entries(SEEDS)) {
    const r = generate(id, {withProvenance: true});
    results.push([id, r]);
    write(spec.file, JSON.stringify(r.data, null, 2) + '\n', check);
  }
  write(PROVENANCE, provenance(results), check);
}

function write(file, text, check) {
  const target = path.join(root, file);
  if (check) {
    if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) throw Error(`${file} differs from the generator output.`);
    console.log(`${file} matches the generator.`);
  } else {
    fs.writeFileSync(target, text);
    console.log(`Wrote ${file}`);
  }
}
