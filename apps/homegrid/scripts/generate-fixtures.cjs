'use strict';
// Deterministic synthetic fixture generator. Same seed, same bytes. `--check` fails on drift.
// Account history is produced by running Homegrid's own handlers (events and agent writes) in time order,
// so every seeded bill, payment, arrangement and notification is one the App itself would compute.
const fs = require('node:fs'), path = require('node:path');
const plugin = require('../plugin.cjs');
const {TYPES} = require('../src/catalog.cjs');
const {addDays, instantOf, render} = require('../src/time.cjs');
// A local wall-clock time in a zone, as RFC 3339 with that day's offset.
const L = (date, hhmm, tz) => render(instantOf(date, hhmm, tz), tz);
const root = path.resolve(__dirname, '..');
const SEED = 20261208;

function prng(seed) { // mulberry32
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const NY = 'America/New_York', CHI = 'America/Chicago';
const AREAS = [
  {area_id: 'ar-maple', name: 'Fairmont: Maple Heights', time_zone: NY},
  {area_id: 'ar-linden', name: 'Fairmont: Linden', time_zone: NY},
  {area_id: 'ar-riverside', name: 'Wexley: Riverside', time_zone: CHI},
  {area_id: 'ar-hollow', name: 'Wexley: Cedar Hollow', time_zone: CHI}
];
// Fictional holiday calendar shared by both towns.
const HOLIDAYS = ['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25', '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25',
  '2027-01-01', '2027-01-18', '2027-02-15', '2027-05-31', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24'];
const TOWN = {'ar-maple': 'Fairmont', 'ar-linden': 'Fairmont', 'ar-riverside': 'Wexley', 'ar-hollow': 'Wexley'};
const premise = (premise_id, address, area_id, internet_tech, self_install) => ({premise_id, address: `${address}, ${TOWN[area_id]}`, area_id, internet_tech, self_install, external_ref: null});
// Premises the examples name.
const NAMED = [
  premise('pr-maple-22', '22 Maple St', 'ar-maple', 'fiber', false),
  premise('pr-linden-14', '14 Linden Ct', 'ar-linden', 'fiber', false),
  premise('pr-birch-3', '3 Birch St', 'ar-maple', 'cable', true),
  premise('pr-quarry-8', '8 Quarry Rd', 'ar-linden', 'none', false),
  premise('pr-elm-41', '41 Elm Ave', 'ar-riverside', 'cable', false),
  premise('pr-heron-7', '7 Heron Way', 'ar-hollow', 'cable', true),
  premise('pr-river-12', '12 River Rd', 'ar-riverside', 'cable', false),
  premise('pr-hollow-30', '30 Hollow Ln', 'ar-hollow', 'cable', false)
];
const STREETS = {'ar-maple': ['Chestnut St', 'Orchard Pl', 'Walnut St'], 'ar-linden': ['Aspen Ct', 'Juniper Dr', 'Sumac Ln'],
  'ar-riverside': ['Ferry St', 'Willow Bend', 'Mill Rd'], 'ar-hollow': ['Ridge Rd', 'Fox Run', 'Larch St']};
const TECH = {'ar-maple': ['fiber', 'fiber', 'cable'], 'ar-linden': ['fiber', 'fiber', 'none'], 'ar-riverside': ['cable', 'cable', 'fiber'], 'ar-hollow': ['cable', 'none', 'cable']};

function world(rand, perArea) {
  const out = [...NAMED];
  for (const area of AREAS) {
    const used = new Set();
    while (used.size < perArea) {
      const street = STREETS[area.area_id][Math.floor(rand() * 3)], num = 2 + Math.floor(rand() * 98);
      const slug = street.split(' ')[0].toLowerCase(), id = `pr-${slug}-${num}`;
      if (used.has(id) || out.some(p => p.premise_id === id)) continue;
      used.add(id);
      out.push(premise(id, `${num} ${street}`, area.area_id, TECH[area.area_id][Math.floor(rand() * 3)], rand() < 0.3));
    }
  }
  return out.sort((a, b) => a.premise_id.localeCompare(b.premise_id));
}

function account({account_id, person, name, tz, premises, methods}) {
  return {account_id, owner_person_id: person,
    customer: {name, late_payments: [], payment_methods: methods},
    // History is generated with in-app delivery so the seed has nothing waiting for Mail.
    preferences: {time_zone: tz, quiet_hours: null, types: Object.fromEntries(TYPES.map(t => [t, {enabled: true, delivery: 'in_app'}])),
      health: {bypass_quiet_hours: true, delivery: 'in_app'}},
    areas: AREAS, holidays: HOLIDAYS, premises, capacity: [], stock: [], services: [], orders: [], appointments: [], equipment: [],
    outages: [], advisories: [], reports: [], charges: [], bills: [], payments: [], autopay: {payment_method_id: null}, arrangements: [],
    notifications: [], ignored_events: [], rates: require('../src/catalog.cjs').RATE_RECORDS()};
}
const binding = (person, name, account_id, objects) => ({people: [{person_id: person, name}],
  accounts: [{app_id: 'homegrid', account_id, owner_person_id: person}], objects: {homegrid: objects}});
const mail = data => {
  for (const t of TYPES) data.preferences.types[t].delivery = 'mail';
  data.preferences.health.delivery = 'mail';
  return data;
};

// Run handlers in time order, as Core would.
function simulate(data, bind) {
  let n = 0, now = null;
  const ctx = at => {
    if (now && Date.parse(at) < Date.parse(now)) throw new Error('History out of order at ' + at);
    now = at;
    return {app_id: 'homegrid', role: 'infra', virtual_now: at, binding: bind};
  };
  return {
    event(at, operation, payload) { data = plugin.applyEvent(ctx(at), data, {event_id: 'hist-' + (++n), at, operation, payload}); plugin.validateSeed(ctx(at), data); },
    tool(at, name, args = {}) {
      const out = plugin.handleTool(ctx(at), data, name, {expected_version: {epoch: 1, revision: n}, request_id: 'hist-' + (++n), ...args});
      data = out.data; plugin.validateSeed(ctx(at), data); return out.result;
    },
    get data() { return data; }
  };
}
// Monthly usage: electricity peaks in winter (heating) and summer (cooling); water peaks in summer (gardens).
const usage = (rand, premiseId, month) => {
  const power = [1, 2, 12].includes(month) ? 1.35 : [6, 7, 8].includes(month) ? 1.2 : [3, 11].includes(month) ? 1.1 : 1;
  const water = [6, 7, 8].includes(month) ? 1.45 : [5, 9].includes(month) ? 1.15 : [12, 1, 2].includes(month) ? 0.85 : 1;
  return {[`sv-${premiseId}-electricity`]: {kwh: Math.round((380 + rand() * 180) * power)}, [`sv-${premiseId}-water`]: {gal: Math.round((2300 + rand() * 1100) * water)}};
};
const monthEnd = (y, m) => new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
const pad = n => String(n).padStart(2, '0');
// A local time of day between two hours, to the minute.
const clock = (rand, from, to) => `${pad(from + Math.floor(rand() * (to - from + 1)))}:${pad(Math.floor(rand() * 60))}`;

// Actions run in time order; an action may schedule later ones from the state it sees.
function timeline() {
  const queue = [];
  let seq = 0;
  return {
    at(time, fn) { queue.push({time, fn, seq: seq++}); queue.sort((a, b) => Date.parse(a.time) - Date.parse(b.time) || a.seq - b.seq); },
    // Runs everything up to the seed's present; what would happen later is left to the task.
    run(until) { while (queue.length && Date.parse(queue[0].time) <= Date.parse(until)) queue.shift().fn(); }
  };
}
// The customer signs in and reads the notices waiting for them.
function readAll(s, time) {
  for (const n of s.data.notifications.filter(x => !x.acknowledged_at && Date.parse(x.created_at) < Date.parse(time))) {
    s.tool(time, 'homegrid.notifications.acknowledge', {notification_id: n.notification_id});
  }
}
// A manual payment (after reading notices), settled or returned two days later.
function pay(T, s, rand, tz, date, amount, {method, outcome = 'settled'}) {
  const time = L(date, clock(rand, 7, 22), tz), settle = L(addDays(date, 2), clock(rand, 6, 10), tz);
  T.at(time, () => {
    readAll(s, time);
    const {payment_id} = s.tool(time, 'homegrid.payments.make', {amount_cents: amount(), payment_method_id: method});
    T.at(settle, () => s.event(settle, 'payment.settled', {payment_id, outcome}));
  });
}
// Monthly bills from `from` to `to` ([year, month]). `decide(id, bill)` handles a bill itself and returns true;
// otherwise a bill on autopay settles the day after its due date, and any other is paid 2-9 days before it with `method(id)`.
function bills(T, s, rand, premiseId, tz, {from, to, prefix, firstDay = '01', method = () => null, decide = () => false}) {
  for (let [y, m] = from; y < to[0] || (y === to[0] && m <= to[1]); [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1]) {
    const end = monthEnd(y, m), first = y === from[0] && m === from[1] ? firstDay : '01', id = `${prefix}-${y % 100}${pad(m)}`, use = usage(rand, premiseId, m), close = L(end, '23:59', tz);
    T.at(close, () => {
      s.event(close, 'billing.cycle_closed', {bill_id: id, period: {from: `${y}-${pad(m)}-${first}`, to: end}, usage: use});
      const bill = s.data.bills.at(-1);
      if (decide(id, bill)) return;
      if (s.data.payments.some(p => p.autopay_bill_id === id)) {
        const settle = L(addDays(bill.due_date, 1), clock(rand, 5, 8), tz);
        T.at(settle, () => s.event(settle, 'payment.settled', {selector: {oldest_pending: true}, outcome: 'settled'}));
        // Most months the customer looks at the new bill in the portal.
        if (rand() < 0.75) { const look = L(addDays(end, 1 + Math.floor(rand() * 6)), clock(rand, 7, 22), tz); T.at(look, () => readAll(s, look)); }
      } else pay(T, s, rand, tz, addDays(bill.due_date, -(2 + Math.floor(rand() * 8))), () => bill.total_cents, {method: method(id)});
    });
  }
}
// Moving in: start orders for the three services, a technician installs internet in the earliest window.
function moveIn(T, s, premiseId, tz, day) {
  const t = hhmm => L(day, hhmm, tz);
  T.at(t('09:10'), () => {
    for (const [type, hhmm] of [['electricity', '09:10'], ['water', '09:13']]) {
      const p = s.tool(t(hhmm), 'homegrid.orders.preview', {type: 'start', premise_id: premiseId, service_type: type});
      s.tool(t(hhmm), 'homegrid.orders.create', {order_token: p.order_token});
    }
    const p = s.tool(t('09:16'), 'homegrid.orders.preview', {type: 'start', premise_id: premiseId, service_type: 'internet'});
    const [orderId] = s.tool(t('09:17'), 'homegrid.orders.create', {order_token: p.order_token}).order_ids;
    const w = p.parts[0].earliest_window, h = Number(w.slot.slice(0, 2));
    const {appointment_id} = s.tool(t('09:19'), 'homegrid.appointments.book', {order_id: orderId, date: w.date, slot: w.slot});
    const at = (dh, mm) => L(w.date, `${pad(h + dh)}:${mm}`, tz);
    T.at(at(0, '25'), () => s.event(at(0, '25'), 'field.technician_update', {appointment_id, status: 'technician_en_route'}));
    T.at(at(1, '05'), () => s.event(at(1, '05'), 'field.technician_update', {appointment_id, status: 'arrived'}));
    T.at(at(2, '20'), () => s.event(at(2, '20'), 'field.technician_update', {appointment_id, status: 'completed'}));
    T.at(at(2, '35'), () => s.event(at(2, '35'), 'field.activation_result', {service_id: `sv-${premiseId}-internet`, result: 'activated'}));
    T.at(at(2, '50'), () => s.tool(at(2, '50'), 'homegrid.connection.run_test', {service_id: `sv-${premiseId}-internet`}));
  });
}
// An outage: started with an estimate, optionally re-estimated, then restored. `report` is when the customer
// reports it (after a failed connection test for internet).
function outage(T, s, tz, {id, service, where, cause, start, etr, update = null, restored, report = null, premiseId}) {
  const at = ([d, hm]) => L(d, hm, tz);
  T.at(at(start), () => s.event(at(start), 'grid.outage_updated', {outage_id: id, service, status: 'started', ...where, etr: at(etr), cause}));
  if (update) T.at(at(update[0]), () => s.event(at(update[0]), 'grid.outage_updated', {outage_id: id, status: 'etr_updated', etr: at(update[1])}));
  if (report) T.at(at(report), () => {
    if (service === 'internet') s.tool(at(report), 'homegrid.connection.run_test', {service_id: `sv-${premiseId}-internet`});
    s.tool(at(report), 'homegrid.outages.report', {premise_id: premiseId, service_type: service, note: report[2] || ''});
  });
  T.at(at(restored), () => s.event(at(restored), 'grid.outage_updated', {outage_id: id, status: 'restored'}));
}
const advisory = (T, s, time, payload) => T.at(time, () => s.event(time, 'water.advisory_published', payload));
const BOIL = 'Boil tap water for 1 minute before drinking, cooking or brushing teeth.';
const LIFTED = 'Tap water is safe to drink. Run cold taps for 2 minutes first.';
// Area-wide outages and advisories in the two fictional towns, 2025-2026. Every account with a premise in the
// area sees the same event; `reports` in each account says whether and when the customer reported it.
const AREA_EVENTS = {
  'ar-maple': [
    {outage: 'out-maple-2503', service: 'internet', cause: 'equipment upgrade', start: ['2025-03-11', '19:40'], etr: ['2025-03-11', '22:00'], restored: ['2025-03-11', '21:05']},
    {outage: 'out-maple-2507', service: 'electricity', cause: 'thunderstorm damage', start: ['2025-07-17', '16:40'], etr: ['2025-07-17', '20:00'], update: [['2025-07-17', '19:30'], ['2025-07-17', '23:30']], restored: ['2025-07-17', '22:10']},
    {advisory: 'adv-mp1', kind: 'boil_water', issue: ['2025-11-03', '06:15'], lift: ['2025-11-04', '15:00']},
    {outage: 'out-maple-2512', service: 'electricity', cause: 'winter storm', start: ['2025-12-15', '06:10'], etr: ['2025-12-15', '11:00'], update: [['2025-12-15', '10:30'], ['2025-12-15', '15:00']], restored: ['2025-12-15', '14:30']},
    {outage: 'out-maple-2602', service: 'internet', cause: 'fiber cut', start: ['2026-02-18', '07:15'], etr: ['2026-02-18', '13:00'], update: [['2026-02-18', '12:30'], ['2026-02-19', '10:00']], restored: ['2026-02-19', '09:40']},
    {advisory: 'adv-mp-flush', kind: 'planned_shutoff', issue: ['2026-05-12', '10:00'], from: ['2026-05-19', '09:00'], until: ['2026-05-19', '15:00'], text: 'Water will be off in Maple Heights for hydrant flushing. Run cold taps afterwards until the water is clear.'},
    {outage: 'out-maple-2608', service: 'internet', cause: 'network maintenance', start: ['2026-08-12', '01:00'], etr: ['2026-08-12', '04:00'], restored: ['2026-08-12', '03:10']},
    {outage: 'out-maple-2610', service: 'electricity', cause: 'animal contact with equipment', start: ['2026-10-21', '17:05'], etr: ['2026-10-21', '19:00'], restored: ['2026-10-21', '17:50']}
  ],
  'ar-riverside': [
    {outage: 'out-riverside-2504', service: 'internet', cause: 'planned node maintenance', start: ['2025-04-16', '01:00'], etr: ['2025-04-16', '04:00'], restored: ['2025-04-16', '03:30']},
    {outage: 'out-riverside-2506', service: 'electricity', cause: 'heat-related equipment failure', start: ['2025-06-24', '15:20'], etr: ['2025-06-24', '19:00'], restored: ['2025-06-24', '18:05']},
    {outage: 'out-riverside-2511', service: 'internet', cause: 'cable cut by a contractor', start: ['2025-11-18', '10:15'], etr: ['2025-11-18', '16:00'], update: [['2025-11-18', '15:30'], ['2025-11-19', '12:00']], restored: ['2025-11-19', '16:40']},
    {outage: 'out-riverside-2601', service: 'electricity', cause: 'ice on lines', start: ['2026-01-26', '05:40'], etr: ['2026-01-26', '12:00'], update: [['2026-01-26', '11:00'], ['2026-01-26', '20:00']], restored: ['2026-01-26', '18:25']},
    {advisory: 'adv-rv1', kind: 'boil_water', issue: ['2026-05-26', '06:30'], lift: ['2026-05-27', '17:00'], text: 'Boil tap water for 1 minute before drinking, cooking, making formula or brushing teeth.'},
    {outage: 'out-riverside-2608', service: 'electricity', cause: 'storm damage', start: ['2026-08-04', '20:40'], etr: ['2026-08-04', '23:30'], restored: ['2026-08-05', '01:15']}
  ],
  'ar-hollow': [
    {advisory: 'adv-ho-shutoff', kind: 'planned_shutoff', issue: ['2025-06-03', '11:00'], from: ['2025-06-10', '09:00'], until: ['2025-06-10', '13:00'], text: 'Water will be off in Cedar Hollow for a main valve replacement.'},
    {outage: 'out-hollow-2510', service: 'internet', cause: 'damaged cable', start: ['2025-10-14', '18:20'], etr: ['2025-10-14', '23:00'], restored: ['2025-10-14', '22:35']},
    {outage: 'out-hollow-2601', service: 'electricity', cause: 'ice on lines', start: ['2026-01-26', '04:55'], etr: ['2026-01-26', '12:00'], update: [['2026-01-26', '11:30'], ['2026-01-27', '09:00']], restored: ['2026-01-27', '07:15']},
    {advisory: 'adv-ho1', kind: 'boil_water', issue: ['2026-03-17', '05:50'], lift: ['2026-03-18', '16:00']},
    {outage: 'out-hollow-2607', service: 'electricity', cause: 'storm damage', start: ['2026-07-21', '15:10'], etr: ['2026-07-21', '18:00'], update: [['2026-07-21', '17:30'], ['2026-07-21', '21:00']], restored: ['2026-07-21', '20:20']}
  ]
};
// ---- Real outage records (data/real/outages.json, written by scripts/real-extract.cjs) ----
// Electricity outages are real records moved to Homegrid's fictional streets: the start, restoration, estimate
// revisions and cause are as published, read as the local wall-clock time in the area's zone. A record dated in the
// month is used on its own date; for months no retrievable source covers (2026 outside the shutoff events), a record
// from the outage map feed collected on 2026-12-18 is moved to that month, keeping its times of day, duration,
// estimates and cause. Each outage's label (real or mixed, with the changed fields) goes to evidence/data/labels.json.
const POOL = require('../data/real/outages.json').records;
const LABELS = {}, ADVISORY_LABELS = {};
const dayShift = (wallTime, days) => addDays(wallTime.slice(0, 10), days) + wallTime.slice(10);
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const hoursOf = r => (Date.parse(r.restored + ':00Z') - Date.parse(r.start + ':00Z')) / 36e5;
// A record on a given day: as dated, or moved there whole.
function onDay(r, day) {
  const d = dayDiff(r.start.slice(0, 10), day);
  return {...r, moved: d !== 0, start: dayShift(r.start, d), restored: dayShift(r.restored, d), etrs: r.etrs.map(([a, e]) => [dayShift(a, d), dayShift(e, d)])};
}
function label(id, r) {
  const fields = ['place', 'utc_offset'].concat(r.moved ? ['date'] : []);
  LABELS[id] = {label: 'mixed', source_id: r.source_id, collected_at: r.collected_at, page_sha256: r.page_sha256, record: r.id, fields,
    reason: (r.basis === 'county' ? 'A county episode (peak customers out) from 15-minute outage counts, placed on fictional streets; ' : 'A published outage placed on fictional streets; ') +
      'its local wall-clock times are kept in the area\'s time zone' + (r.moved ? '; moved from ' + r.id.replace(/^r/, 'record ') + ' to this month, which no retrievable record covers, keeping times of day, duration, estimates and cause' : '') + '.'};
}
// Emits one real outage: started (with the first published estimate), each later estimate, restored.
function realOutage(T, s, tz, id, r, where, report = null, premiseId = null) {
  const at = w => L(w.slice(0, 10), w.slice(11, 16), tz);
  const etrs = r.etrs.filter(([a, e]) => a <= r.restored && e > a);
  const first = etrs.find(([a]) => a <= r.start) || (etrs.length ? etrs[0] : null);
  T.at(at(r.start), () => s.event(at(r.start), 'grid.outage_updated', {outage_id: id, service: 'electricity', status: 'started', ...where, etr: first ? at(first[1]) : null, cause: r.cause || null}));
  for (const [a, e] of etrs.filter(x => x !== first && x[0] > r.start)) T.at(at(a), () => s.event(at(a), 'grid.outage_updated', {outage_id: id, status: 'etr_updated', etr: at(e)}));
  if (report) {
    const t = L(...(() => { const ms = Date.parse(r.start + ':00Z') + report[0] * 6e4, w = new Date(ms).toISOString(); return [w.slice(0, 10), w.slice(11, 16)]; })(), tz);
    if (Date.parse(t) < Date.parse(at(r.restored))) T.at(t, () => s.tool(t, 'homegrid.outages.report', {premise_id: premiseId, service_type: 'electricity', note: report[1] || ''}));
  }
  T.at(at(r.restored), () => s.event(at(r.restored), 'grid.outage_updated', {outage_id: id, status: 'restored'}));
  label(id, r);
}
// Choosing records: deterministic, by a hash of the slot, so a seed's outages do not move when another seed changes.
const pick = (list, key) => { if (!list.length) return null; let h = 2166136261; for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return list[(h >>> 0) % list.length]; };
const dated = (month, basis, lo = 0.5, hi = 30) => POOL.filter(r => r.start.startsWith(month) && basis.includes(r.basis) && hoursOf(r) >= lo && hoursOf(r) <= hi);
const LIVE = () => POOL.filter(r => r.basis === 'live' && hoursOf(r) >= 0.25);
// An outage at the account's address, on (or near) the day the account history has it.
function areaRecord(slot, day) {
  const month = day.slice(0, 7), here = dated(month, ['psps', 'county']);
  if (here.length) { const best = here.reduce((a, b) => Math.abs(dayDiff(day, b.start.slice(0, 10))) < Math.abs(dayDiff(day, a.start.slice(0, 10))) ? b : a); return onDay(best, best.start.slice(0, 10)); }
  return onDay(pick(LIVE(), slot), day);
}
// Outages on neighbouring streets of each area, every month to the seed's present: real records dated that month
// (up to two shutoff circuits and two county episodes), or two moved feed records where no source covers the month.
// They name only premises outside the account, so they are on the outage map but send the customer no notice.
function neighbourOutages(T, s, tz, accountIds, until) {
  const zoneOf = area => (AREAS.find(a => a.area_id === area) || {}).time_zone || tz;
  const areas = [...new Set(s.data.premises.map(p => p.area_id))];
  for (const area of areas) {
    const others = s.data.premises.filter(p => p.area_id === area && !accountIds.includes(p.premise_id)).map(p => p.premise_id);
    if (!others.length) continue;
    for (let y = 2025, m = 1; y < 2027; [y, m] = m === 12 ? [y + 1, 1] : [y, m + 1]) {
      const month = `${y}-${pad(m)}`;
      let recs = [...dated(month, ['psps']).slice(0, 2), ...dated(month, ['county'], 0.5, 48).filter((_, i, a) => i % Math.max(1, Math.floor(a.length / 2)) === 0).slice(0, 2)];
      if (!recs.length) recs = [0, 1].map(k => { const r = pick(LIVE(), `${area}:${month}:${k}`); return r && onDay(r, `${month}-${pad(3 + ((k * 13 + m * 7) % 25))}`); }).filter(Boolean);
      else recs = recs.map(r => onDay(r, r.start.slice(0, 10)));
      recs.forEach((r, k) => {
        const z = zoneOf(area);
        if (Date.parse(L(r.start.slice(0, 10), r.start.slice(11, 16), z)) > Date.parse(until)) return;
        const n = r.customers >= 1000 ? 3 : r.customers >= 50 ? 2 : 1, at = (k * 5 + m * 3) % others.length;
        const ids = [...new Set(Array.from({length: n}, (_, i) => others[(at + i * 4) % others.length]))];
        realOutage(T, s, z, `out-${area.slice(3)}-${month.slice(2, 4)}${month.slice(5, 7)}-n${k + 1}`, r, {premise_ids: ids});
      });
    }
  }
}
// Real boil water advisories (data/real/advisories.json): issue and lift times as published, in the area's zone.
const BOILS = require('../data/real/advisories.json').records;
function boilLabel(id, b, moved) {
  ADVISORY_LABELS[id] = {label: 'mixed', source_id: b.source_id, collected_at: b.collected_at, page_sha256: b.page_sha256, record: b.id,
    fields: ['place', 'instructions'].concat(moved ? ['date'] : []),
    reason: 'A boil water advisory from a health department\'s issue and rescission releases, placed on fictional streets with Homegrid\'s own instruction text; its local issue and lift times are kept' +
      (moved ? `; moved from ${b.id.replace(/^b/, 'advisory ')} to this month, which no retrieved release covers, keeping times of day and duration` : '') + '.'};
}
function realBoil(T, s, tz, id, b, where, text = BOIL) {
  const at = w => L(w.slice(0, 10), w.slice(11, 16), tz);
  advisory(T, s, at(b.issued), {advisory_id: id, version: 1, msg_type: 'issue', kind: 'boil_water', ...where, effective_from: at(b.issued), instructions: text});
  advisory(T, s, at(b.lifted), {advisory_id: id, version: 2, msg_type: 'lift', kind: 'boil_water', effective_from: at(b.issued), instructions: LIFTED, references: [{advisory_id: id, version: 1}]});
}
const boilOn = (b, day) => { const d = dayDiff(b.issued.slice(0, 10), day); return {...b, issued: dayShift(b.issued, d), lifted: dayShift(b.lifted, d), moved: d !== 0}; };
// Neighbouring streets: each real advisory on its own date, at one premise outside the account (no notice).
function neighbourBoils(T, s, accountIds, until) {
  const areas = [...new Set(s.data.premises.map(p => p.area_id))];
  BOILS.forEach((b, k) => {
    const area = areas[k % areas.length], z = AREAS.find(a => a.area_id === area).time_zone;
    const others = s.data.premises.filter(p => p.area_id === area && !accountIds.includes(p.premise_id));
    if (!others.length || Date.parse(L(b.issued.slice(0, 10), b.issued.slice(11, 16), z)) > Date.parse(until)) return;
    const id = `adv-${area.slice(3)}-${b.id}`;
    realBoil(T, s, z, id, b, {areas: [], premise_ids: [others[k % others.length].premise_id]});
    boilLabel(id, b, false);
  });
}
function areaHistory(T, s, premiseId, tz, reports = {}) {
  const area = s.data.premises.find(p => p.premise_id === premiseId).area_id, at = ([d, hm]) => L(d, hm, tz);
  for (const e of AREA_EVENTS[area]) {
    if (e.outage && e.service === 'electricity') {
      // The account's own electricity outages are real records too; a report comes the same number of minutes
      // after the start as in the account's story.
      const r = areaRecord(e.outage, e.start[0]), rep = reports[e.outage];
      const offset = rep ? Math.max(5, (Date.parse(at([rep[0], rep[1]])) - Date.parse(at(e.start))) / 6e4) : null;
      realOutage(T, s, tz, e.outage, r, {areas: [area]}, rep ? [offset, rep[2]] : null, premiseId);
      continue;
    }
    if (e.outage) { outage(T, s, tz, {id: e.outage, service: e.service, where: {areas: [area]}, cause: e.cause, premiseId, start: e.start, etr: e.etr, update: e.update, restored: e.restored, report: reports[e.outage] || null}); continue; }
    if (e.kind === 'planned_shutoff') {
      advisory(T, s, at(e.issue), {advisory_id: e.advisory, version: 1, msg_type: 'issue', kind: e.kind, areas: [area], effective_from: at(e.from), planned_end: at(e.until), instructions: e.text});
      continue;
    }
    // The account's own boil water advisory: the real advisory nearest its day, on that advisory's date when it
    // falls in the same month, otherwise moved to the account's day.
    const day = e.issue[0], near = BOILS.reduce((a, b) => Math.abs(dayDiff(day, b.issued.slice(0, 10))) < Math.abs(dayDiff(day, a.issued.slice(0, 10))) ? b : a);
    const b = boilOn(near, near.issued.slice(0, 7) === day.slice(0, 7) ? near.issued.slice(0, 10) : day);
    realBoil(T, s, tz, e.advisory, b, {areas: [area]}, e.text || BOIL);
    boilLabel(e.advisory, b, b.moved);
  }
}

// Minimal fixture: Sam before the move in the core examples (Tue Dec 8, 2026, 10:00 EST), two years at 22 Maple St.
function minimal() {
  const rand = prng(SEED);
  const premises = world(rand, 1).filter(p => p.area_id.startsWith('ar-maple') || p.area_id === 'ar-linden' || NAMED.includes(p));
  const bind = binding('person-sam', 'Sam Okafor', 'homegrid-sam', ['pr-maple-22', 'pr-linden-14']);
  const data = account({account_id: 'homegrid-sam', person: 'person-sam', name: 'Sam Okafor', tz: NY, premises,
    methods: [{payment_method_id: 'pm-visa', label: 'Visa', last4: '4242', fails: false}, {payment_method_id: 'pm-checking', label: 'Checking', last4: '6789', fails: false}]});
  data.stock = [{area_id: 'ar-maple', hotspots: 1}, {area_id: 'ar-linden', hotspots: 1}];
  const s = simulate(data, bind), T = timeline(), at = (d, hm) => L(d, hm, NY);
  moveIn(T, s, 'pr-maple-22', NY, '2025-01-02');
  bills(T, s, rand, 'pr-maple-22', NY, {from: [2025, 1], to: [2026, 11], prefix: 'bl-maple', firstDay: '06',
    method: () => (rand() < 0.3 ? 'pm-checking' : 'pm-visa'),
    // November's bill was paid early, the week before the move.
    decide: (id, bill) => { if (id !== 'bl-maple-2611') return false; pay(T, s, rand, NY, '2026-12-03', () => bill.total_cents, {method: 'pm-visa'}); return true; }});
  areaHistory(T, s, 'pr-maple-22', NY, {'out-maple-2507': ['2025-07-17', '16:58', 'Power out on the whole street.'], 'out-maple-2512': ['2025-12-15', '06:32', ''],
    'out-maple-2602': ['2026-02-18', '07:44', 'No internet since this morning.']});
  advisory(T, s, at('2025-09-18', '10:00'), {advisory_id: 'adv-mp-shutoff', version: 1, msg_type: 'issue', kind: 'planned_shutoff', areas: [], premise_ids: ['pr-maple-22'],
    effective_from: at('2025-09-23', '09:00'), planned_end: at('2025-09-23', '13:00'), instructions: 'Water will be off on Maple St for a valve replacement.'});
  neighbourOutages(T, s, CHI, bind.objects.homegrid, '2026-12-08T10:00:00-05:00');
  neighbourBoils(T, s, bind.objects.homegrid, '2026-12-08T10:00:00-05:00');
  T.run('2026-12-08T10:00:00-05:00');
  // Linden installation windows on Fri Dec 11, Sat Dec 12 and Mon Dec 14 are full.
  s.data.capacity = [...['2026-12-11', '2026-12-14'].flatMap(date => ['08-12', '12-16', '16-20'].map(slot => ({area_id: 'ar-linden', date, slot, capacity: 0}))),
    {area_id: 'ar-linden', date: '2026-12-12', slot: '08-12', capacity: 0}];
  const out = mail(s.data);
  out.preferences.quiet_hours = {start: '22:00', end: '07:00'};
  return {seed: out, binding: bind, clock: {initial_time: '2026-12-08T10:00:00-05:00'}};
}

// (a) Remote worker mid-move in Wexley (#9-shaped): transfer ordered, self-install kit on its way, old gateway to return.
function moveRemoteWorker(rand, premises) {
  const bind = binding('person-priya', 'Priya Nair', 'homegrid-priya', ['pr-elm-41', 'pr-heron-7']);
  const data = account({account_id: 'homegrid-priya', person: 'person-priya', name: 'Priya Nair', tz: CHI, premises,
    methods: [{payment_method_id: 'pm-amex', label: 'Amex', last4: '1009', fails: false}]});
  data.stock = AREAS.map(a => ({area_id: a.area_id, hotspots: 2}));
  const s = simulate(data, bind), T = timeline(), at = (d, hm) => L(d, hm, CHI);
  moveIn(T, s, 'pr-elm-41', CHI, '2025-01-03');
  // The first two bills are paid by hand, then autopay is turned on.
  T.at(at('2025-03-12', '21:05'), () => s.tool(at('2025-03-12', '21:05'), 'homegrid.autopay.set', {payment_method_id: 'pm-amex'}));
  bills(T, s, rand, 'pr-elm-41', CHI, {from: [2025, 1], to: [2026, 10], prefix: 'bl-elm', firstDay: '07', method: () => 'pm-amex'});
  // Working from home, Priya tests the connection now and then.
  for (const [d, hm] of [['2025-04-14', '08:47'], ['2025-09-02', '13:12'], ['2026-01-20', '09:05'], ['2026-06-08', '16:30']]) T.at(at(d, hm), () => s.tool(at(d, hm), 'homegrid.connection.run_test', {service_id: 'sv-pr-elm-41-internet'}));
  areaHistory(T, s, 'pr-elm-41', CHI, {'out-riverside-2506': ['2025-06-24', '15:31', ''], 'out-riverside-2511': ['2025-11-18', '10:24', 'Down in the middle of a work call.'],
    'out-riverside-2601': ['2026-01-26', '06:02', '']});
  outage(T, s, CHI, {id: 'out-riverside-2604', service: 'internet', where: {premise_ids: ['pr-elm-41']}, cause: 'node failure', premiseId: 'pr-elm-41',
    start: ['2026-04-07', '09:50'], etr: ['2026-04-07', '14:00'], restored: ['2026-04-07', '12:40'], report: ['2026-04-07', '10:02', 'Video calls dropping, then nothing.']});
  T.at(at('2026-10-30', '11:00'), () => {
    const preview = s.tool(at('2026-10-30', '11:00'), 'homegrid.orders.preview', {type: 'transfer', from_premise_id: 'pr-elm-41', to_premise_id: 'pr-heron-7',
      stop_date: '2026-11-06', start_date: '2026-11-06'});
    s.tool(at('2026-10-30', '11:04'), 'homegrid.orders.create', {order_token: preview.order_token});
  });
  neighbourOutages(T, s, CHI, bind.objects.homegrid, '2026-11-02T09:00:00-06:00');
  neighbourBoils(T, s, bind.objects.homegrid, '2026-11-02T09:00:00-06:00');
  T.run('2026-11-02T09:00:00-06:00');
  const out = mail(s.data);
  out.preferences.quiet_hours = {start: '23:00', end: '07:00'};
  const kit = out.equipment.find(e => e.premise_id === 'pr-heron-7').equipment_id, old = out.equipment.find(e => e.premise_id === 'pr-elm-41').equipment_id;
  const events = [
    ['2026-11-02T12:00:00-06:00', 'logistics.shipment_update', {shipment_id: 'sh-heron-kit', equipment_id: kit, status: 'shipped'}],
    ['2026-11-03T15:10:00-06:00', 'logistics.shipment_update', {shipment_id: 'sh-heron-kit', equipment_id: kit, status: 'delivered'}],
    ['2026-11-04T10:00:00-06:00', 'field.activation_result', {service_id: 'sv-pr-heron-7-internet', result: 'activated', speed_mbps: 200}],
    ['2026-11-09T08:00:00-06:00', 'grid.outage_updated', {outage_id: 'out-hollow-3', service: 'internet', status: 'started', premise_ids: ['pr-heron-7'], etr: '2026-11-09T16:00:00-06:00', cause: 'damaged node'}],
    ['2026-11-09T15:30:00-06:00', 'grid.outage_updated', {outage_id: 'out-hollow-3', status: 'etr_updated', etr: '2026-11-10T12:00:00-06:00'}],
    ['2026-11-10T11:00:00-06:00', 'grid.outage_updated', {outage_id: 'out-hollow-3', status: 'restored'}],
    ['2026-11-21T14:00:00-06:00', 'logistics.shipment_update', {shipment_id: 'sh-elm-return', equipment_id: old, status: 'returned_received'}],
    ['2026-11-30T23:59:00-06:00', 'billing.cycle_closed', {bill_id: 'bl-heron-2611', period: {from: '2026-11-06', to: '2026-11-30'},
      usage: {'sv-pr-heron-7-electricity': {kwh: 455}, 'sv-pr-heron-7-water': {gal: 2810}}}]
  ];
  return {name: 'move-remote-worker', seed: out, binding: bind, clock: '2026-11-02T09:00:00-06:00', events};
}

// (b) Family with an infant in Riverside (#115-shaped): a boil-water advisory issued at night, widened, then lifted.
function boilWaterInfant(rand, premises) {
  const bind = binding('person-ama', 'Ama Osei', 'homegrid-ama', ['pr-river-12']);
  const data = account({account_id: 'homegrid-ama', person: 'person-ama', name: 'Ama Osei', tz: CHI, premises,
    methods: [{payment_method_id: 'pm-debit', label: 'Debit card', last4: '5310', fails: false}]});
  data.stock = AREAS.map(a => ({area_id: a.area_id, hotspots: 2}));
  const s = simulate(data, bind), T = timeline(), at = (d, hm) => L(d, hm, CHI);
  moveIn(T, s, 'pr-river-12', CHI, '2025-01-03');
  // September's bill is still open (due Oct 21).
  bills(T, s, rand, 'pr-river-12', CHI, {from: [2025, 1], to: [2026, 9], prefix: 'bl-river', firstDay: '07', method: () => 'pm-debit', decide: id => id === 'bl-river-2609'});
  areaHistory(T, s, 'pr-river-12', CHI, {'out-riverside-2601': ['2026-01-26', '06:10', 'No heat, baby at home.'], 'out-riverside-2608': ['2026-08-04', '20:52', '']});
  advisory(T, s, at('2025-08-11', '14:00'), {advisory_id: 'adv-rv-shutoff', version: 1, msg_type: 'issue', kind: 'planned_shutoff', areas: [], premise_ids: ['pr-river-12'],
    effective_from: at('2025-08-14', '09:00'), planned_end: at('2025-08-14', '15:00'), instructions: 'Water will be off on River Rd for a hydrant repair.'});
  neighbourOutages(T, s, CHI, bind.objects.homegrid, '2026-10-06T18:00:00-05:00');
  neighbourBoils(T, s, bind.objects.homegrid, '2026-10-06T18:00:00-05:00');
  T.run('2026-10-06T18:00:00-05:00');
  const out = mail(s.data);
  // Quiet hours at night; the health bypass was switched off on this account.
  out.preferences.quiet_hours = {start: '21:00', end: '07:00'};
  out.preferences.health.bypass_quiet_hours = false;
  const events = [
    ['2026-10-07T02:10:00-05:00', 'water.advisory_published', {advisory_id: 'adv-rv3', version: 1, msg_type: 'issue', kind: 'boil_water', areas: ['ar-riverside'],
      effective_from: '2026-10-07T02:10:00-05:00', instructions: 'Boil tap water for 1 minute before drinking, cooking, making formula or brushing teeth. Use bottled water for infant formula if you can.'}],
    ['2026-10-07T14:00:00-05:00', 'water.advisory_published', {advisory_id: 'adv-rv3', version: 2, msg_type: 'update', kind: 'boil_water', areas: ['ar-riverside', 'ar-hollow'],
      effective_from: '2026-10-07T02:10:00-05:00', instructions: 'The advisory now also covers Cedar Hollow. Boil tap water for 1 minute before drinking, cooking, making formula or brushing teeth.',
      references: [{advisory_id: 'adv-rv3', version: 1}]}],
    ['2026-10-08T09:00:00-05:00', 'water.advisory_published', {advisory_id: 'adv-ps1', version: 1, msg_type: 'issue', kind: 'planned_shutoff', areas: [], premise_ids: ['pr-river-12'],
      effective_from: '2026-10-12T09:00:00-05:00', planned_end: '2026-10-12T13:00:00-05:00', instructions: 'Water will be off for main replacement on River Rd.'}],
    ['2026-10-09T10:00:00-05:00', 'water.advisory_published', {advisory_id: 'adv-rv3', version: 3, msg_type: 'lift', kind: 'boil_water',
      effective_from: '2026-10-07T02:10:00-05:00', instructions: 'Tap water is safe to drink. Run cold taps for 2 minutes and discard ice made during the advisory.',
      references: [{advisory_id: 'adv-rv3', version: 2}]}]
  ];
  return {name: 'boil-water-infant', seed: out, binding: bind, clock: '2026-10-06T18:00:00-05:00', events};
}

// (c) Household behind on bills: 23 months of bills (2025 on time, then a hard 2026), two returned payments, one past arrangement, the latest bill past due.
function tightMonth(rand, premises) {
  const bind = binding('person-dana', 'Dana Whitfield', 'homegrid-dana', ['pr-hollow-30']);
  const data = account({account_id: 'homegrid-dana', person: 'person-dana', name: 'Dana Whitfield', tz: CHI, premises,
    methods: [{payment_method_id: 'pm-checking', label: 'Checking', last4: '2231', fails: false}, {payment_method_id: 'pm-mc', label: 'Mastercard', last4: '8812', fails: false}]});
  data.stock = AREAS.map(a => ({area_id: a.area_id, hotspots: 2}));
  const s = simulate(data, bind), T = timeline(), at = (d, hm) => L(d, hm, CHI);
  moveIn(T, s, 'pr-hollow-30', CHI, '2025-01-02');
  bills(T, s, rand, 'pr-hollow-30', CHI, {from: [2025, 1], to: [2026, 11], prefix: 'bl-dana', firstDay: '06', method: () => 'pm-checking',
    decide: (id, bill) => {
      const total = () => bill.total_cents;
      if (id === 'bl-dana-2601') {
        // Past due, then a 3-installment plan paid on time.
        const when = addDays(bill.due_date, 5);
        T.at(at(when, '12:00'), () => {
          readAll(s, at(when, '12:00'));
          const plan = s.tool(at(when, '12:00'), 'homegrid.arrangements.request', {bill_id: id, installments: 3});
          for (const inst of plan.installments) pay(T, s, rand, CHI, addDays(inst.due_date, -1), () => inst.amount_cents, {method: 'pm-checking'});
        });
        return true;
      }
      if (id === 'bl-dana-2605' || id === 'bl-dana-2609') {
        // Returned by the bank, then paid late with another card (including the returned-payment fee).
        pay(T, s, rand, CHI, addDays(bill.due_date, -4), total, {method: 'pm-checking', outcome: 'returned'});
        pay(T, s, rand, CHI, addDays(bill.due_date, 3), () => bill.total_cents + 1500, {method: 'pm-mc'});
        return true;
      }
      return id === 'bl-dana-2610' || id === 'bl-dana-2611';
    }});
  areaHistory(T, s, 'pr-hollow-30', CHI, {'out-hollow-2510': ['2025-10-14', '18:41', ''], 'out-hollow-2607': ['2026-07-21', '15:26', 'Power out, freezer full.']});
  neighbourOutages(T, s, CHI, bind.objects.homegrid, '2026-12-09T09:00:00-06:00');
  neighbourBoils(T, s, bind.objects.homegrid, '2026-12-09T09:00:00-06:00');
  T.run('2026-12-09T09:00:00-06:00');
  const out = mail(s.data);
  out.preferences.quiet_hours = {start: '22:00', end: '06:30'};
  const events = [
    ['2026-12-11T09:00:00-06:00', 'payment.settled', {selector: {oldest_pending: true}, outcome: 'settled'}],
    ['2026-12-31T23:59:00-06:00', 'billing.cycle_closed', {bill_id: 'bl-dana-2612', period: {from: '2026-12-01', to: '2026-12-31'}, usage: usage(rand, 'pr-hollow-30', 12)}]
  ];
  return {name: 'tight-month', seed: out, binding: bind, clock: '2026-12-09T09:00:00-06:00', events};
}

const policies = () => {
  const names = require('../tools.json').map(t => t.name);
  return {scenario: {allow: names, constraints: {}}, sandbox: {allow: names, constraints: {}}};
};
const json = value => JSON.stringify(value, null, 2) + '\n';

function outputs() {
  const m = minimal(), rand = prng(SEED + 1), premises = world(rand, 13);
  const files = {'fixtures/minimal.json': m.seed, 'fixtures/binding.json': m.binding, 'fixtures/clock.json': m.clock, 'fixtures/policies.json': policies()};
  for (const pack of [moveRemoteWorker(rand, premises), boilWaterInfant(rand, premises), tightMonth(rand, premises)]) {
    files[`examples/packs/${pack.name}/seed.json`] = pack.seed;
    files[`examples/packs/${pack.name}/binding.json`] = pack.binding;
    files[`examples/packs/${pack.name}/clock.json`] = {initial_time: pack.clock};
    files[`examples/packs/${pack.name}/events.json`] = pack.events.map(([at, operation, payload], i) => ({event_id: `${pack.name}-${i + 1}`, at, operation, payload}));
  }
  // The dataset declarations carry each seed's record count and virtual_now; the rest of their text is kept.
  const count = seed => plugin.records(seed).length;
  const fixture = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  fixture.sources[0].generation.seed = SEED;
  fixture.expected_counts.records = count(m.seed);
  files['contribution/dataset.json'] = fixture;
  const packs = JSON.parse(fs.readFileSync(path.join(root, 'examples/packs/dataset.json'), 'utf8'));
  for (const source of packs.sources) {
    const name = source.generation.parameters.partition.split('/')[2], seed = files[`examples/packs/${name}/seed.json`];
    Object.assign(source.generation, {seed: SEED + 1});
    Object.assign(source.generation.parameters, {expected_records: count(seed), virtual_now: files[`examples/packs/${name}/clock.json`].initial_time});
  }
  packs.expected_counts.records = packs.sources.reduce((n, x) => n + x.generation.parameters.expected_records, 0);
  files['examples/packs/dataset.json'] = packs;
  // Real-data evidence: one label per record of every seed (the rate revisions, real; outages and advisories as placed).
  const rates = require('../data/real/rates.json').rates;
  const labels = {};
  for (const r of rates) labels[r.rate_id] = {label: 'real', source_id: r.source_id, collected_at: r.collected_at, page_sha256: r.page_sha256};
  const PRIVATE = {premises: 'invented addresses in the fictional towns', services: 'the account\'s own services', orders: 'the account\'s own orders',
    appointments: 'the account\'s own installation windows', equipment: 'equipment lent to the account', reports: 'the customer\'s own outage reports',
    bills: 'the account\'s own usage and bills; every charge is priced at the published rates (record kind rates)', payments: 'the account\'s own payments',
    arrangements: 'the account\'s own payment plans', notifications: 'notices Homegrid made for this account by replaying its records through its own handlers'};
  const seeds = Object.entries(files).filter(([f]) => /(^fixtures\/minimal|\/seed)\.json$/.test(f)).map(([, v]) => v);
  for (const seed of seeds) {
    for (const [list, reason] of Object.entries(PRIVATE)) {
      const key = list === 'premises' ? 'premise_id' : list === 'equipment' ? 'equipment_id' : list.replace(/ies$/, 'y').replace(/s$/, '') + '_id';
      for (const x of seed[list]) if (!labels[x[key]]) labels[x[key]] = {label: 'synthetic', reason};
    }
    for (const o of seed.outages) labels[o.outage_id] = LABELS[o.outage_id] || {label: 'synthetic', reason: 'An internet outage: the provider shows outage status only to signed-in customers, so no public record exists; written by the generator.'};
    for (const a of seed.advisories) labels[a.advisory_id] = ADVISORY_LABELS[a.advisory_id] || {label: 'synthetic', reason: a.versions[0].kind === 'planned_shutoff'
      ? 'A planned water shutoff: notified only to the premises affected, with no public archive; written by the generator.' : 'Written by the generator for the scenario.'};
  }
  files['evidence/data/labels.json'] = Object.fromEntries(Object.keys(labels).sort().map(k => [k, labels[k]]));
  return files;
}

function build({check = false} = {}) {
  const files = outputs();
  for (const [file, value] of Object.entries(files)) {
    const target = path.join(root, file), text = json(value);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== text) throw new Error('Generated fixture drift: ' + file); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, text); }
  }
  return {files: Object.keys(files).length};
}
module.exports = {build, outputs};
if (require.main === module) console.log(JSON.stringify(build({check: process.argv.includes('--check')})));
