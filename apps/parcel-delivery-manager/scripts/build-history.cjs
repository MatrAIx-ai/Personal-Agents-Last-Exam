#!/usr/bin/env node
'use strict';
// The evaluation dataset: one synthetic carrier ledger for the six catalog identities covering
// 2025-01-01 through 2026-12-31 in the carrier's time zone. Every stored change, decision, pass,
// authorization, notice and timeline entry is produced by replaying this App's own operations
// and trusted events in time order, so the ledger at any moment is a state the App can reach.
//
// The history is planned from a fixed pseudo-random seed: each recipient has regular senders,
// subscriptions, trips away and habits, the carrier has busy months, holidays, storms and
// pickup-point incidents. It is realistic in shape and entirely fictional in content.
//
//   node scripts/build-history.cjs            write fixtures/history/
//   node scripts/build-history.cjs --check    detect drift
//
// generate({until}) replays only what happened up to an instant, which is how a Task gets the
// history that precedes its first session without seeing later records.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const t = require('../src/time.cjs');
const {openAt} = require('../src/views.cjs');
const {POLICIES, binding, directory, accountOf, tracking, PEOPLE} = require('./build-fixtures.cjs');
const APP = require('../app.json').app_id;

const ZONE = 'America/Detroit';
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const GENERATOR_SEED = 20250101;
const SEC = 1000, MIN = 60000, HOUR = 3600000;
const iso = ms => new Date(ms).toISOString().replace('.000Z', 'Z');
const START = t.startOfDay(WINDOW.from, ZONE), END = t.startOfDay(t.addDays(WINDOW.to, 1), ZONE);
const POLICY = new Map(POLICIES.map(p => [p.id, p]));

// ---------- calendar ----------
// No home deliveries on Sundays or public holidays.
const HOLIDAYS = new Set(['2025-01-01', '2025-04-18', '2025-05-19', '2025-07-01', '2025-09-01', '2025-10-13', '2025-12-25', '2025-12-26',
  '2026-01-01', '2026-04-03', '2026-05-18', '2026-07-01', '2026-09-07', '2026-10-12', '2026-12-25', '2026-12-26']);
const weekday = day => new Date(day + 'T00:00:00Z').getUTCDay();
const service = day => weekday(day) !== 0 && !HOLIDAYS.has(day);
const onService = day => { while (!service(day)) day = t.addDays(day, 1); return day; };
const addService = (day, n) => { for (let i = 0; i < n;) { day = t.addDays(day, 1); if (service(day)) i++; } return day; };
const dayOf = ms => t.localDate(ms, ZONE);
// The instant of a wall-clock time on a calendar day in the carrier's zone.
function at(day, hour, minute = 0) {
  let ms = t.startOfDay(day, ZONE) + hour * HOUR + minute * MIN;
  const clock = t.localClock(ms, ZONE).time, got = Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));
  if (dayOf(ms) === day && got !== hour * 60 + minute) ms += (hour * 60 + minute - got) * MIN;
  return ms;
}
const between = (day, ranges) => ranges.some(([from, to]) => day >= from && day <= to);

// ---------- the world: seasons, incidents, people ----------
// Parcels per month relative to an ordinary month: quiet after the holidays and in summer, busy before them.
const SEASON = [0.75, 0.8, 1.0, 1.0, 1.05, 0.95, 0.8, 0.8, 1.05, 1.1, 1.5, 1.7];
// Days on which severe weather stopped home deliveries.
const STORMS = new Set(['2025-02-13', '2025-02-14', '2025-12-30', '2025-12-31', '2026-01-15', '2026-01-16']);
// Scripted moments are written to the nearest five or ten minutes for reading. Nothing in a
// carrier's log happens on such a grid, so each gets the same few minutes and seconds added every
// time, taken from its own text; steps written at least five minutes apart keep their order.
const offGrid = when => Date.parse(when) + SEC * (7 + parseInt(crypto.createHash('sha256').update(when).digest('hex').slice(0, 6), 16) % 229);
// Pickup-point incidents. A closed point cannot receive or hand over parcels; deadlines do not move.
const CLOSURES = [
  {point: 'P04', from: '2025-04-22T19:00:00Z', to: '2025-04-24T13:30:00Z', note: 'Flooding in the market hall; closed until further notice.'},
  {point: 'P02', from: '2025-11-26T15:00:00Z', to: '2025-11-28T14:00:00Z', note: 'Locker bank out of service after a power fault.'},
  {point: 'P01', from: '2026-07-06T13:00:00Z', to: '2026-07-08T13:00:00Z', note: 'Counter closed for refitting.'}
].map(c => ({...c, from: offGrid(c.from), to: offGrid(c.to)}));
const POINT = new Map(directory().pickup_points.map(p => [p.id, p]));
// A point is usable for a span only if no incident touches it, with a day of margin on both sides.
const usable = (pointId, from, to) => !CLOSURES.some(c => c.point === pointId && from < c.to + 24 * HOUR && to > c.from - 24 * HOUR);

const sender = (name, policy, items, weight, months = null) => ({name, policy, items, weight, months});
const PROFILE = {
  'person-maya': {
    home: 'addr-maya-home', other: 'addr-maya-work', perMonth: 2.8, collectors: ['person-alex', 'person-noor'], signs: 'M. Chen',
    // An apartment building with a mailroom; the studio has a shared front desk.
    left: {home: [[5, 'building mailroom'], [3, 'apartment door'], [1.5, 'the door, handed to the resident'], [0.5, 'lobby parcel shelf']], other: [[3, 'studio front desk'], [1, 'the studio, handed over in person']]},
    points: {counter: ['P01', 'P03'], locker: ['P05', 'P02']},
    away: [['2025-07-19', '2025-08-03'], ['2025-12-23', '2025-12-29'], ['2026-03-13', '2026-03-22'], ['2026-08-08', '2026-08-23'], ['2026-12-22', '2026-12-28']],
    // A book box on about the third of every month.
    subscriptions: [{name: 'Brightleaf Books', policy: 'pol-standard', item: 'Monthly book box', day: 3, every: 1, offset: 0}],
    senders: [
      sender('Brightleaf Books', 'pol-standard', ['Two paperback books', 'Hardcover novel', 'Poetry collection', 'Cookbook', 'Travel guide'], 2),
      sender('Fennel & Fig', 'pol-compact', ['Tea sampler', 'Loose-leaf tea refill', 'Herbal tea selection'], 2),
      sender('Cedar & Loom', 'pol-standard', ['Wool blanket', 'Linen cushion covers', 'Cotton throw'], 1.5, [9, 10, 11, 12, 1, 2, 3]),
      sender('Saltmarsh Outfitters', 'pol-standard', ['Rain jacket', 'Hiking socks', 'Fleece pullover', 'Sun hat'], 1.5, [3, 4, 5, 9, 10]),
      sender('Harbour Wool Co.', 'pol-standard', ['Knitting yarn', 'Merino yarn bundle', 'Knitting needles and pattern'], 1.5, [9, 10, 11, 12, 1, 2]),
      sender('Fernhill Seeds', 'pol-compact', ['Seed packets', 'Herb seed collection', 'Bulb assortment'], 2, [2, 3, 4, 5, 9]),
      sender('Lumen & Lathe', 'pol-standard', ['Desk lamp', 'Reading light', 'Lampshade'], 0.7),
      sender('Pocket Circuit', 'pol-compact', ['Phone charger', 'USB cable set', 'Wireless earbuds', 'Phone case'], 1.5),
      sender('Tinderbox Games', 'pol-standard', ['Board game', 'Jigsaw puzzle', 'Card game set'], 2, [11, 12, 1]),
      sender('Oak & Ember', 'pol-standard', ['Scented candles', 'Candle gift set'], 1.5, [10, 11, 12]),
      sender('Halden Optics', 'pol-signature', ['Reading glasses', 'Prescription glasses'], 0.6),
      sender('Driftwood Home', 'pol-express', ['Table runner', 'Ceramic vase', 'Picture frames'], 1.2),
      sender('Bramble Print Shop', 'pol-standard', ['Photo calendar', 'Framed photo prints', 'Photo book'], 1, [5, 11, 12])
    ]
  },
  'person-idris': {
    home: 'addr-idris-home', other: 'addr-idris-office', perMonth: 2.0, collectors: ['person-noor'], signs: 'I. Bello',
    // A terrace house with a side gate; the office has a reception.
    left: {home: [[4, 'front door'], [2.5, 'side gate, behind it'], [2, 'the door, handed to the resident'], [1, 'number 11, with the neighbour']], other: [[3, 'office reception'], [1, 'the office, handed over in person']]},
    points: {counter: ['P03', 'P01'], locker: ['P05', 'P02']},
    away: [['2025-09-05', '2025-09-14'], ['2026-02-14', '2026-02-22'], ['2026-06-20', '2026-06-28']],
    // Works late: early on, parcels often miss him. From mid-2025 he sends most of them to the lockers by his office.
    lockerHabitFrom: '2025-06-01',
    subscriptions: [{name: 'Northgate Apothecary', policy: 'pol-recipient-only', item: 'Vitamin order', day: 10, every: 3, offset: 0}],
    senders: [
      sender('Marlow Cycle Parts', 'pol-standard', ['Bicycle pedals', 'Brake pads', 'Inner tubes', 'Bike chain', 'Cycling gloves', 'Bottle cage'], 3, [3, 4, 5, 6, 7, 8, 9]),
      sender('Marlow Cycle Parts', 'pol-standard', ['Winter cycling gloves', 'Bike lights'], 0.6, [10, 11, 12, 1, 2]),
      sender('Greyfriar Audio', 'pol-standard', ['Headphones', 'Bluetooth speaker', 'Turntable stylus'], 1),
      sender('Ironbridge Tools', 'pol-signature', ['Cordless drill', 'Socket set', 'Laser level'], 1.2),
      sender('Copperpot Kitchen', 'pol-standard', ['Cast-iron pan', 'Chef knife', 'Baking tray set'], 1),
      sender('Quillfeather Stationery', 'pol-compact', ['Notebook set', 'Fountain pen ink', 'Desk planner'], 1.2),
      sender('Petal & Stem', 'pol-standard', ['Ceramic planter', 'Balcony herb kit', 'Watering can'], 1.5, [4, 5, 6]),
      sender('Pocket Circuit', 'pol-compact', ['Laptop charger', 'Webcam', 'USB hub'], 1),
      sender('Driftwood Home', 'pol-express', ['Wall clock', 'Coat hooks'], 0.4)
    ]
  },
  'person-chloe': {
    home: 'addr-chloe-home', other: 'addr-chloe-parents', perMonth: 1.9, collectors: ['person-alex'], signs: 'C. Tremblay',
    // A house with a covered porch; her parents are usually home.
    left: {home: [[5, 'front porch'], [2, 'the door, handed to the resident'], [1.5, 'parcel box by the door'], [0.7, 'garage side door']], other: [[3, 'the door, handed to a household member'], [1, 'front porch']]},
    points: {counter: ['P04', 'P03'], locker: ['P05']},
    // With her parents in Brume Lake every August and over the winter holidays.
    away: [['2025-08-09', '2025-08-17'], ['2025-12-20', '2026-01-03'], ['2026-04-03', '2026-04-07'], ['2026-08-01', '2026-08-09'], ['2026-12-19', '2027-01-03']],
    // A sketch box every other month, sent straight to the step-free lockers.
    subscriptions: [{name: 'Papeterie Nord', policy: 'pol-compact', item: 'Sketch box subscription', day: 12, every: 2, offset: 1, point: 'P05'},
      {name: 'Northgate Apothecary', policy: 'pol-recipient-only', item: 'Vitamin order', day: 8, every: 3, offset: 1},
      {name: 'Atelier Boisclair', policy: 'pol-bulky', item: null, items: ['Flat-pack bookshelf', 'Oak side table', 'Standing desk frame', 'Garden bench'], day: 18, months: ['2025-03', '2025-10', '2026-05', '2026-11']}],
    senders: [
      sender('Papeterie Nord', 'pol-standard', ['Art prints', 'Watercolour paper', 'Sketchbooks', 'Gouache set', 'Brush set'], 2.5),
      sender('Verre & Fils', 'pol-signature', ['Crystal decanter', 'Wine glasses', 'Glass carafe'], 0.9),
      sender('Maison Lierre', 'pol-standard', ['Linen bedding', 'Bath towels', 'Table linen'], 1.2),
      sender('Librairie du Quai', 'pol-standard', ['French novel', 'Art history book', 'Graphic novel'], 1.5),
      sender('Érable & Co.', 'pol-standard', ['Maple syrup gift box', 'Maple candy assortment'], 2, [3, 4, 11, 12]),
      sender('Pocket Circuit', 'pol-compact', ['Drawing tablet pen', 'Tablet sleeve'], 0.6),
      sender('Saltmarsh Outfitters', 'pol-standard', ['Snow boots', 'Wool mittens'], 1, [11, 12, 1])
    ]
  }
};
const REASON = {
  absent: ['Nobody was available to receive the parcel.', 'The building entrance was locked.', 'Nobody answered the door and no safe place was available.'],
  signature: ['An adult signature was required and nobody could sign.'],
  weather: ['Severe weather suspended deliveries in the area.'],
  capacity: ['No delivery capacity is left on that date in this area.', 'That date is fully booked for this route.', 'The parcel is already sorted for its original delivery day and can no longer be held back.',
    'No driver is scheduled for this area on that date.', 'The requested date falls in a week of reduced service for this route.'],
  route: ['The route for that address has no capacity on the delivery day.', 'The new address is on a route this service does not run on the planned day.', 'The parcel is already loaded for its original route.'],
  // A redirect the carrier could not honour.
  point: {counter: ['The pickup point has no room for more parcels this week.', 'The counter is not accepting redirected parcels until its backlog clears.'],
    locker: ['The locker bank has no free compartment for the arrival day.', 'The parcel is too large for the compartments that are free.']},
  late: 'The parcel had already left the depot for delivery when the request was processed.',
  zone: {'addr-idris-office': 'The office address is outside the delivery zone for this service.', 'addr-chloe-parents': 'Bulky items are not delivered to Brume Lake.'}
};

const SCRIPTED = [
  // The first weeks: a parcel goes straight to the lockers by the office and a partner picks it up on the way home.
  {person: 'person-idris', sender: 'Quillfeather Stationery', contents: 'Desk planner', policy: 'pol-compact', ship: '2025-01-08T15:25:00Z', point: 'P05', steps: [
    ['2025-01-13T14:10:00Z', (e, id) => e.ready(e.clock, id)],
    ['2025-01-13T17:35:00Z', (e, id) => e.grant('person-idris', e.clock, id, 'person-noor', Date.parse('2025-01-15T02:00:00Z'))],
    ['2025-01-14T22:40:00Z', (e, id) => e.collect(e.clock, id, 'person-noor')]]},
  // Flood at the Wexcombe Market desk: the authorized collector waits for it to reopen; the deadline does not move.
  {person: 'person-chloe', sender: 'Maison Lierre', contents: 'Bath towels', policy: 'pol-standard', ship: '2025-04-16T14:20:00Z', delivery: '2025-04-22', steps: [
    ['2025-04-17T11:10:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2025-04-18T22:30:00Z', (e, id) => e.change('person-chloe', e.clock, id, {kind: 'redirect', point_id: 'P04'})],
    ['2025-04-19T00:10:00Z', (e, id) => e.decide(e.clock, id)],
    ['2025-04-22T13:40:00Z', (e, id) => e.ready(e.clock, id)],
    ['2025-04-22T15:05:00Z', (e, id) => e.grant('person-chloe', e.clock, id, 'person-alex', Date.parse('2025-04-24T22:00:00Z'))],
    ['2025-04-24T15:20:00Z', (e, id) => e.collect(e.clock, id, 'person-alex')]]},
  // Power fault at the Foundry Lane lockers: the carrier moves the parcel, the first pass stops working, a new one is issued on arrival.
  {person: 'person-maya', sender: 'Pocket Circuit', contents: 'Wireless earbuds', policy: 'pol-compact', ship: '2025-11-21T15:30:00Z', point: 'P02', steps: [
    ['2025-11-25T14:10:00Z', (e, id) => e.ready(e.clock, id)],
    ['2025-11-26T17:20:00Z', (e, id) => e.relocate(e.clock, id, 'P05', 'The Foundry Lane locker bank is out of service.')],
    ['2025-11-27T15:30:00Z', (e, id) => e.ready(e.clock, id)],
    ['2025-11-27T23:10:00Z', (e, id) => e.collect(e.clock, id, 'person-maya')]]},
  // Refit at the pharmacy counter: the parcel could not be collected on its last day and went back.
  {person: 'person-maya', sender: 'Lumen & Lathe', contents: 'Lampshade', policy: 'pol-standard', ship: '2026-06-29T14:40:00Z', delivery: '2026-07-03', steps: [
    ['2026-06-30T11:30:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-06-30T23:10:00Z', (e, id) => e.change('person-maya', e.clock, id, {kind: 'redirect', point_id: 'P01'})],
    ['2026-07-01T00:40:00Z', (e, id) => e.decide(e.clock, id)],
    ['2026-07-04T14:00:00Z', (e, id) => e.ready(e.clock, id)],
    ['2026-07-07T14:05:00Z', (e, id) => e.deadline(e.clock, id, 'pickup')],
    ['2026-07-13T15:00:00Z', (e, id) => e.returned(e.clock, id)]]},
  // Away in August: the neighbour is authorized first, then a friend takes over and collects.
  {person: 'person-maya', sender: 'Brightleaf Books', contents: 'Cookbook', policy: 'pol-standard', ship: '2026-08-05T14:10:00Z', delivery: '2026-08-11', steps: [
    ['2026-08-06T10:40:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-08-07T22:15:00Z', (e, id) => e.change('person-maya', e.clock, id, {kind: 'redirect', point_id: 'P01'})],
    ['2026-08-07T23:50:00Z', (e, id) => e.decide(e.clock, id)],
    ['2026-08-11T14:20:00Z', (e, id) => e.ready(e.clock, id)],
    ['2026-08-11T15:30:00Z', (e, id) => { e.note = e.grant('person-maya', e.clock, id, 'person-alex', Date.parse('2026-08-13T01:00:00Z')); }],
    ['2026-08-11T23:05:00Z', (e, id) => e.grant('person-maya', e.clock, id, 'person-noor', Date.parse('2026-08-13T22:00:00Z'), e.note)],
    ['2026-08-12T16:40:00Z', (e, id) => e.collect(e.clock, id, 'person-noor')]]},
  // Changed her mind: sent it to the market desk, then asked for home delivery after all.
  {person: 'person-chloe', sender: 'Érable & Co.', contents: 'Maple syrup gift box', policy: 'pol-standard', ship: '2026-03-10T14:35:00Z', delivery: '2026-03-16', steps: [
    ['2026-03-11T10:20:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-03-12T16:45:00Z', (e, id) => e.change('person-chloe', e.clock, id, {kind: 'redirect', point_id: 'P04'})],
    ['2026-03-12T18:30:00Z', (e, id) => e.decide(e.clock, id)],
    ['2026-03-13T22:10:00Z', (e, id) => e.change('person-chloe', e.clock, id, {kind: 'home_delivery', address_id: 'addr-chloe-home', delivery_date: '2026-03-17'})],
    ['2026-03-14T00:05:00Z', (e, id) => e.decide(e.clock, id)],
    ['2026-03-17T12:10:00Z', (e, id) => e.transit(e.clock, id, 'out_for_delivery', '2026-03-17')],
    ['2026-03-17T19:25:00Z', (e, id) => e.delivered(e.clock, id, {left_at: 'front porch'})]]},
  // Still open at the end of the window.
  {person: 'person-chloe', sender: 'Librairie du Quai', contents: 'Art history book', policy: 'pol-standard', ship: '2026-12-22T14:30:00Z', delivery: '2026-12-29', steps: [
    ['2026-12-23T11:20:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-12-26T17:00:00Z', (e, id) => e.change('person-chloe', e.clock, id, {kind: 'hold', hold_until: '2027-01-02'})],
    ['2026-12-26T19:20:00Z', (e, id) => e.decide(e.clock, id)]]},
  {person: 'person-chloe', sender: 'Papeterie Nord', contents: 'Gouache set', policy: 'pol-standard', ship: '2026-12-23T15:10:00Z', delivery: '2026-12-30', steps: [
    ['2026-12-24T11:00:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-12-27T16:20:00Z', (e, id) => e.change('person-chloe', e.clock, id, {kind: 'redirect', point_id: 'P05'})],
    ['2026-12-27T18:05:00Z', (e, id) => e.decide(e.clock, id)],
    ['2026-12-30T14:30:00Z', (e, id) => e.ready(e.clock, id)],
    ['2026-12-30T16:10:00Z', (e, id) => e.grant('person-chloe', e.clock, id, 'person-alex', Date.parse('2027-01-02T02:00:00Z'))]]},
  {person: 'person-idris', sender: 'Greyfriar Audio', contents: 'Bluetooth speaker', policy: 'pol-standard', ship: '2026-12-24T16:00:00Z', delivery: '2026-12-31', steps: [
    ['2026-12-28T11:20:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-12-31T13:10:00Z', (e, id) => e.transit(e.clock, id, 'out_for_delivery')],
    ['2026-12-31T21:40:00Z', (e, id) => e.failed(e.clock, id, 'Nobody was available to receive the parcel.')]]},
  {person: 'person-maya', sender: 'Tinderbox Games', contents: 'Jigsaw puzzle', policy: 'pol-standard', ship: '2026-12-28T15:45:00Z', delivery: '2027-01-04', steps: [
    ['2026-12-29T11:05:00Z', (e, id) => e.transit(e.clock, id, 'in_transit')],
    ['2026-12-31T23:30:00Z', (e, id) => e.change('person-maya', e.clock, id, {kind: 'reschedule', delivery_date: '2027-01-06'})]]}
];

// ---------- deterministic choices ----------
function random(seed) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6D2B79F5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const int = (low, high) => low + Math.floor(next() * (high - low + 1));
  const pick = list => list[Math.floor(next() * list.length)];
  // weighted([[weight, value], ...]); entries with no weight are skipped.
  const weighted = entries => {
    const live = entries.filter(([w]) => w > 0), total = live.reduce((sum, [w]) => sum + w, 0);
    let roll = next() * total;
    for (const [w, value] of live) { roll -= w; if (roll < 0) return value; }
    return live.at(-1)[1];
  };
  return {next, int, pick, weighted, chance: p => next() < p};
}

// ---------- replay engine: the App's own hooks, applied in place ----------
function engine() {
  const data = {account_id: accountOf('person-maya'), owner_person_id: 'person-maya', ...directory(), shipments: [], changes: [], grants: [], passes: [], notices: []};
  for (const p of data.pickup_points) p.updated_at = iso(START);
  const byId = new Map();
  let clock = START, events = 0;
  const ctx = (role, ms) => ({app_id: APP, role, virtual_now: iso(ms), binding});
  const tick = ms => { assert.ok(ms >= clock, 'History step at ' + iso(ms) + ' precedes ' + iso(clock)); clock = ms; };
  const e = {
    data,
    get clock() { return clock; },
    parcel: id => byId.get(id),
    ship(ms, {id, recipient, sender: from, contents, policy, address = null, delivery = null, point = null}) {
      tick(ms);
      const when = iso(ms), plan = point ? {revision: 1, mode: 'pickup', address_id: null, point_id: point, delivery_date: null, hold_until: null}
        : {revision: 1, mode: 'home', address_id: address, point_id: null, delivery_date: delivery, hold_until: null};
      const s = {id, tracking_number: tracking(id), recipient_person_id: recipient, sender_label: from, contents_label: contents, policy_id: policy,
        created_at: when, updated_at: when, estimated_delivery: delivery, status: 'in_transit', plan, pending_change_id: null, pickup_epoch: 0, pickup: null,
        attempt: null, return_info: null, received: null, completed_at: null, timeline: [{at: when, kind: 'label_created', summary: 'Shipping label created by the sender.'}], history: [{at: when, action: 'created'}]};
      data.shipments.push(s); byId.set(id, s);
    },
    call(person, ms, tool, args) {
      tick(ms);
      data.account_id = accountOf(person); data.owner_person_id = person;
      return plugin.handleTool(ctx('agent', ms), data, APP + '.' + tool, args).result;
    },
    event(ms, operation, payload) {
      tick(ms);
      plugin.applyEvent(ctx('infra', ms), data, {event_id: 'history-' + (++events), at: iso(ms), operation: 'carrier.' + operation, payload});
    },
    transit(ms, id, status, estimated) { const s = byId.get(id); e.event(ms, 'transit_update', {shipment_id: id, plan_revision: s.plan.revision, status, estimated_delivery: estimated ?? s.plan.delivery_date ?? s.estimated_delivery}); },
    delivered(ms, id, receipt = {}) { e.event(ms, 'delivered', {shipment_id: id, plan_revision: byId.get(id).plan.revision, ...receipt}); },
    failed(ms, id, reason) { e.event(ms, 'delivery_failed', {shipment_id: id, plan_revision: byId.get(id).plan.revision, reason}); },
    change(person, ms, id, change) {
      const preview = e.call(person, ms, 'change.preview', {id, ...change}).preview;
      assert.equal(preview.allowed, true, id + ': ' + change.kind + ' at ' + iso(ms) + ' refused: ' + preview.reason);
      return e.call(person, ms, 'change.submit', {id, ...change, confirmation: preview.confirmation}).change_id;
    },
    decide(ms, id, decision = 'applied', reason = null) {
      const change = data.changes.find(c => c.id === byId.get(id).pending_change_id);
      e.event(ms, 'change_resolved', {shipment_id: id, change_id: change.id, base_plan_revision: change.base_plan_revision, decision, reason});
    },
    cancel(person, ms, id) { e.call(person, ms, 'change.cancel', {id: byId.get(id).pending_change_id}); },
    ready(ms, id) { const s = byId.get(id); e.event(ms, 'pickup_ready', {shipment_id: id, plan_revision: s.plan.revision, point_id: s.plan.point_id, pickup_epoch: s.pickup_epoch + 1}); },
    collect(ms, id, person) {
      const s = byId.get(id), pass = data.passes.find(p => p.shipment_id === id && p.holder_person_id === person && p.status === 'active');
      assert.ok(pass, id + ': ' + person + ' has no pass at ' + iso(ms));
      e.event(ms, 'collected', {shipment_id: id, point_id: s.pickup.point_id, pickup_epoch: s.pickup.epoch, collector_person_id: person, pass_code: pass.code});
    },
    grant(person, ms, id, collector, expires, replaces) {
      const fields = {collector_person_id: collector, expires_at: iso(expires), ...(replaces ? {replaces_grant_id: replaces} : {})};
      const preview = e.call(person, ms, 'grant.preview', {id, ...fields}).preview;
      assert.equal(preview.allowed, true, id + ': authorization at ' + iso(ms) + ' refused: ' + preview.reason);
      return e.call(person, ms, 'grant.create', {id, ...fields, confirmation: preview.confirmation}).grant_id;
    },
    revoke(person, ms, grantId) { e.call(person, ms, 'grant.revoke', {id: grantId}); },
    deadline(ms, id, deadline) { e.event(ms, 'deadline_reached', {shipment_id: id, deadline}); },
    returned(ms, id) { e.event(ms, 'return_completed', {shipment_id: id}); },
    relocate(ms, id, to, reason) { e.event(ms, 'relocated', {shipment_id: id, plan_revision: byId.get(id).plan.revision, to_point_id: to, reason}); },
    point(ms, pointId, status, note) { e.event(ms, 'point_status', {point_id: pointId, status, note}); }
  };
  return e;
}

// ---------- planning: every parcel is a short story of timed steps ----------
function planHistory() {
  // Orders are drawn from one stream; each parcel's story then has its own, so changing one
  // story never reshuffles the others. A story's stream starts from a hash of its number: streams
  // started from evenly spaced numbers would make the first choices of neighbouring parcels alike.
  const orders = random(GENERATOR_SEED), steps = [], parcels = [];
  let r = orders;
  // Any second between two instants: scans, requests and decisions do not fall on round minutes.
  const any = (low, high) => low + SEC * r.int(0, Math.max(0, Math.floor((high - low) / SEC)));
  const clockTime = (day, fromHour, toHour) => any(at(day, fromHour), at(day, toHour));
  const morning = day => any(at(day, 7, 10), at(day, 8, 40));
  // People act during waking hours: a moment that falls in the night moves to the next morning.
  const awake = ms => { const clock = t.localClock(ms, ZONE).time; return clock < '07:00' ? morning(dayOf(ms)) : clock > '22:30' ? morning(t.addDays(dayOf(ms), 1)) : ms; };
  // A person choosing when an authorization ends picks a full hour, as the page offers them.
  const hourUp = ms => Math.ceil(ms / HOUR) * HOUR;

  // A moment inside a pickup point's opening hours between two instants, or null.
  function slot(pointId, from, to, {late = false} = {}) {
    const point = POINT.get(pointId), windows = [];
    for (let day = dayOf(from); day <= dayOf(to); day = t.addDays(day, 1)) {
      for (const h of point.hours.filter(x => x.weekday === weekday(day))) {
        const [oh, om] = h.opens.split(':').map(Number), [ch, cm] = h.closes.split(':').map(Number);
        // People collect between 07:00 and 22:30, whatever a locker's hours are.
        const open = Math.max(at(day, Math.max(oh, 7), oh >= 7 ? om : 0) + 5 * MIN, from), close = Math.min(ch === 24 || ch * 60 + cm > 22 * 60 + 30 ? at(day, 22, 30) : at(day, ch, cm) - 10 * MIN, to);
        if (close - open >= 15 * MIN) windows.push([open, close]);
      }
    }
    if (!windows.length) return null;
    // Most people come on the first or second possible day; some leave it late.
    const [open, close] = late ? windows.at(-1) : windows[Math.min(windows.length - 1, r.weighted([[5, 0], [3, 1], [1, 2]]))];
    const ms = any(open, close);
    assert.ok(openAt(point, ms), pointId + ' is not open at ' + iso(ms));
    return ms;
  }

  function story(spec) {
    const {person, policy: policyId} = spec, pol = POLICY.get(policyId), profile = PROFILE[person], ref = {id: null};
    const mine = [];
    let last = 0;
    const push = (ms, run) => { assert.ok(ms > last, 'Steps of one parcel must move forward in time'); last = ms; mine.push({ms, run}); };
    // Senders print labels through the working day; warehouses that run late or overnight add a tail on both sides.
    const [fromHour, toHour] = r.weighted([[1, [0, 5]], [2.5, [6, 8]], [9, [9, 12]], [8, [13, 17]], [4, [18, 21]], [1.5, [22, 23]]]);
    const ship = at(spec.shipDay, r.int(fromHour, toHour), r.int(0, 59)) + SEC * r.int(0, 59);
    const lead = policyId === 'pol-express' ? r.int(1, 2) : policyId === 'pol-bulky' ? r.int(5, 8) : r.int(3, 5);
    const deliveryDay = addService(spec.shipDay, lead);
    const awayOn = day => between(day, profile.away);
    const pointsFor = () => pol.allowed_point_kinds.flatMap(kind => profile.points[kind]);
    const choosePoint = (from, to) => pointsFor().filter(id => usable(id, from, to)).find((id, i, list) => i === list.length - 1 || r.chance(0.7));

    // --- building blocks; each returns the instant it ends at ---
    const transitNote = () => { if (t.addDays(spec.shipDay, 1) < deliveryDay) push(clockTime(t.addDays(spec.shipDay, 1), 5, 9), e => e.transit(e.clock, ref.id, 'in_transit')); };
    function deliver(day, {before = 20} = {}) {
      const out = Math.max(clockTime(day, 7, 9), last + 10 * MIN);
      push(out, e => e.transit(e.clock, ref.id, 'out_for_delivery', day));
      return {out, done: any(Math.max(out + 90 * MIN, at(day, 10)), at(day, before))};
    }
    // Where the driver leaves it: signed for when the service requires it or the item is bulky, otherwise as this household usually gets its parcels.
    const delivered = (day, where = 'home') => {
      const d = deliver(day), signed = policyId === 'pol-signature' || policyId === 'pol-recipient-only' || policyId === 'pol-bulky';
      const receipt = signed ? {left_at: null, signed_by: profile.signs} : {left_at: r.weighted(profile.left[where]), signed_by: null};
      push(d.done, e => e.delivered(e.clock, ref.id, receipt));
    };
    // The last moment a request can be sent before a delivery day, with a margin.
    const cutoff = day => t.startOfDay(day, ZONE) - pol.change_cutoff_hours * HOUR - 30 * MIN;
    // When the recipient sends a request about a delivery planned for `day`: an ordinary waking hour before the cutoff.
    function requestBefore(day) {
      const limit = cutoff(day), earliest = Math.max(last + 30 * MIN, at(t.addDays(spec.shipDay, 1), 7));
      const days = [];
      for (let d = dayOf(earliest); d <= dayOf(limit); d = t.addDays(d, 1)) {
        const from = Math.max(at(d, 7), earliest), to = Math.min(at(d, 22), limit);
        if (to - from >= 20 * MIN) days.push([from, to]);
      }
      return days.length ? any(...r.pick(days)) : null;
    }
    // Most answers come within a few hours; some systems answer in seconds. Never later than `limit`.
    const decideAfter = (ms, limit) => { const d = r.chance(0.2) ? any(ms + 20 * SEC, ms + 6 * MIN) : any(ms + 25 * MIN, ms + 5 * HOUR); return d <= limit ? d : Math.max(ms + MIN, limit - SEC * r.int(20, 900)); };
    // Parcel waits at a point from `ready`; returns {ready, deadline, point}.
    function arrive(pointId, day) {
      const ready = Math.max(clockTime(day, 8, 16), last + 30 * MIN);
      push(ready, e => e.ready(e.clock, ref.id));
      return {ready, deadline: ready + pol.pickup_window_hours * HOUR, point: pointId};
    }
    const arrivalDay = after => onService(t.addDays(dayOf(after), r.int(1, 2)) < deliveryDay ? deliveryDay : t.addDays(dayOf(after), r.int(1, 2)));
    function expire(w) {
      push(w.deadline + SEC * r.int(15, 1500), e => e.deadline(e.clock, ref.id, 'pickup'));
      push(clockTime(addService(dayOf(w.deadline), r.int(3, 6)), 10, 16), e => e.returned(e.clock, ref.id));
    }
    // Who collects and how. Falls back to the recipient collecting when a plan does not fit the hours.
    function collection(w, how) {
      const own = (from, options) => { const ms = slot(w.point, from, w.deadline - 20 * MIN, options); if (ms === null) return expire(w); push(ms, e => e.collect(e.clock, ref.id, person)); };
      const canDelegate = pol.allow_delegation && profile.collectors.length;
      if (how === 'expire') return expire(w);
      if (!canDelegate || how === 'self') return own(Math.max(w.ready + HOUR, last + 20 * MIN), {late: how === 'late'});
      const collector = how === 'second' && profile.collectors[1] ? profile.collectors[1] : profile.collectors[0];
      const local = t.localClock(w.ready + 45 * MIN, ZONE).time;
      const ask = any(local < '07:30' ? at(dayOf(w.ready), 7, 30) : w.ready + 45 * MIN, Math.min(w.ready + 6 * HOUR, at(dayOf(w.ready), 22)));
      const most = Math.min(w.deadline, ask + pol.max_grant_hours * HOUR), grant = {id: null};
      // Usually "until tomorrow evening"; otherwise as long as the rules allow.
      const evening = at(t.addDays(dayOf(ask), 1), r.pick([18, 20, 21, 21, 22])), expires = how !== 'unused' && evening > ask + 2 * HOUR && evening < most && r.chance(0.6) ? evening : most;
      if (ask >= w.deadline - 3 * HOUR || expires <= ask + HOUR) return own(Math.max(w.ready + HOUR, last + 20 * MIN));
      if (how === 'unused') {
        // A short authorization nobody used; the recipient collects after it has lapsed.
        const short = Math.min(most, hourUp(ask + r.int(4, 11) * HOUR)), later = slot(w.point, short + 30 * MIN, w.deadline - 20 * MIN);
        if (later === null) return own(Math.max(w.ready + HOUR, last + 20 * MIN));
        push(ask, e => { grant.id = e.grant(person, e.clock, ref.id, collector, short); });
        return push(later, e => e.collect(e.clock, ref.id, person));
      }
      if (how === 'revoked') {
        const stop = awake(any(ask + HOUR, Math.min(ask + 9 * HOUR, expires - 30 * MIN))), later = stop < expires - 20 * MIN ? slot(w.point, stop + 30 * MIN, w.deadline - 20 * MIN) : null;
        if (later === null) return own(Math.max(w.ready + HOUR, last + 20 * MIN));
        push(ask, e => { grant.id = e.grant(person, e.clock, ref.id, collector, expires); });
        push(stop, e => e.revoke(person, e.clock, grant.id));
        return push(later, e => e.collect(e.clock, ref.id, person));
      }
      if (how === 'replaced' && profile.collectors[1]) {
        const swap = awake(any(ask + HOUR, Math.min(ask + 8 * HOUR, expires - 2 * HOUR))), other = profile.collectors[1], pickup = swap < expires - HOUR ? slot(w.point, swap + 30 * MIN, expires - 15 * MIN) : null;
        if (pickup === null) return own(Math.max(w.ready + HOUR, last + 20 * MIN));
        push(ask, e => { grant.id = e.grant(person, e.clock, ref.id, collector, expires); });
        push(swap, e => { grant.id = e.grant(person, e.clock, ref.id, other, expires, grant.id); });
        return push(pickup, e => e.collect(e.clock, ref.id, other));
      }
      const pickup = slot(w.point, ask + 30 * MIN, expires - 15 * MIN);
      if (pickup === null) return own(Math.max(w.ready + HOUR, last + 20 * MIN));
      push(ask, e => { grant.id = e.grant(person, e.clock, ref.id, collector, expires); });
      push(pickup, e => e.collect(e.clock, ref.id, collector));
    }
    // A request, the carrier's answer, and what follows. Returns false when no request can be sent in time.
    function request(day, change, {outcome = 'applied', reason = null} = {}) {
      const ask = requestBefore(day);
      if (ask === null) return false;
      push(ask, e => e.change(person, e.clock, ref.id, change));
      if (outcome === 'withdrawn') push(any(ask + 4 * MIN, ask + 90 * MIN), e => e.cancel(person, e.clock, ref.id));
      else push(decideAfter(ask, at(day, 6)), e => e.decide(e.clock, ref.id, outcome, reason));
      return true;
    }
    const laterDay = (base, most) => { let day = onService(t.addDays(base, r.int(1, Math.max(1, Math.min(3, most))))); while (STORMS.has(day)) day = onService(t.addDays(day, 1)); return day <= t.addDays(base, most) ? day : null; };

    // --- the parcel's story ---
    if (spec.point) {
      // Sent straight to a pickup point.
      steps.push({ms: ship, parcel: spec, mine, ship: e => e.ship(e.clock, {id: ref.id, recipient: person, sender: spec.sender, contents: spec.contents, policy: policyId, point: spec.point})});
      last = ship;
      const w = arrive(spec.point, deliveryDay);
      collection(w, awayOn(dayOf(w.ready)) ? r.weighted([[6, 'collector'], [1, 'second'], [1, 'expire'], [1, 'late']]) : r.weighted([[8, 'self'], [1.2, 'collector'], [0.4, 'revoked'], [0.4, 'unused'], [0.6, 'late'], [0.25, 'expire']]));
      return {ref, ms: ship, mine};
    }
    steps.push({ms: ship, parcel: spec, mine, ship: e => e.ship(e.clock, {id: ref.id, recipient: person, sender: spec.sender, contents: spec.contents, policy: policyId, address: profile.home, delivery: deliveryDay})});
    last = ship;
    transitNote();

    const kinds = {reschedule: pol.allow_reschedule, address: pol.allow_address_change, hold: pol.allow_hold, redirect: pol.allow_pickup_redirect && pointsFor().length > 0};
    const habit = profile.lockerHabitFrom && spec.shipDay >= profile.lockerHabitFrom;
    let outcome;
    if (STORMS.has(deliveryDay)) outcome = 'failed-weather';
    else if (awayOn(deliveryDay)) {
      // Away on the delivery day: hold it, send it to a point for someone to collect, move the date, or miss it.
      outcome = r.weighted([[kinds.hold ? 3 : 0, 'hold'], [kinds.redirect ? 3 : 0, 'redirect-away'], [kinds.reschedule ? 2 : 0, 'reschedule-away'],
        [kinds.address && person === 'person-chloe' ? 3 : 0, 'address'], [1, 'failed-away']]);
    } else {
      const failure = (policyId === 'pol-signature' ? 0.18 : policyId === 'pol-express' ? 0.1 : 0.06) * (person === 'person-idris' ? (habit ? 1.2 : 3) : 1);
      outcome = r.weighted([[0.62, 'home'], [kinds.reschedule ? 0.08 : 0, 'reschedule'], [kinds.address ? 0.05 : 0, 'address'], [kinds.redirect ? (habit ? 0.9 : 0.1) : 0, 'redirect'],
        [kinds.redirect && pol.allow_delegation ? (person === 'person-maya' ? 0.09 : 0.05) : 0, 'redirect-collector'], [failure, 'failed'], [kinds.redirect ? 0.02 : 0, 'home-again'],
        [kinds.hold ? 0.025 : 0, 'hold-short']]);
    }

    const toPoint = (how, tag) => {
      const ask = requestBefore(deliveryDay);
      const pointId = ask === null ? null : choosePoint(ask, t.startOfDay(deliveryDay, ZONE) + (4 + pol.pickup_window_hours / 24 + 3) * 24 * HOUR);
      if (!pointId) return false;
      push(ask, e => e.change(person, e.clock, ref.id, {kind: 'redirect', point_id: pointId}));
      const decided = decideAfter(ask, at(deliveryDay, 6));
      // Now and then the carrier cannot honour a redirect: the point is full, or the parcel is already out of reach.
      if (tag !== 'home-again' && r.chance(0.08)) {
        const late = t.startOfDay(deliveryDay, ZONE) - ask < 30 * HOUR, reason = late && r.chance(0.6) ? REASON.late : r.pick(REASON.point[POINT.get(pointId).kind]);
        push(decided, e => e.decide(e.clock, ref.id, 'rejected', reason));
        return false;
      }
      push(decided, e => e.decide(e.clock, ref.id));
      if (tag === 'home-again') {
        // Changed their mind while the parcel was still on its way to the point.
        const back = any(decided + 2 * HOUR, decided + 20 * HOUR);
        const hour = t.localClock(back, ZONE).time;
        const again = hour < '07:00' || hour > '22:00' ? morning(t.addDays(dayOf(back), hour > '22:00' ? 1 : 0)) : back;
        const date = onService(t.addDays(dayOf(again), r.int(2, 3)));
        push(again, e => e.change(person, e.clock, ref.id, {kind: 'home_delivery', address_id: profile.home, delivery_date: date}));
        push(decideAfter(again, at(date, 6)), e => e.decide(e.clock, ref.id));
        delivered(date);
        return true;
      }
      collection(arrive(pointId, arrivalDay(decided)), how);
      return true;
    };
    const fail = (day, why, recover) => {
      const d = deliver(day, {before: 19}), reason = r.pick(REASON[why]);
      push(d.done, e => e.failed(e.clock, ref.id, reason));
      const failedAt = d.done, limit = failedAt + pol.failure_action_hours * HOUR;
      if (recover === 'return') {
        push(limit + SEC * r.int(15, 1800), e => e.deadline(e.clock, ref.id, 'failure_action'));
        return push(clockTime(addService(dayOf(limit), r.int(3, 6)), 10, 16), e => e.returned(e.clock, ref.id));
      }
      // The recipient reacts that evening or the next morning, inside the action window.
      const evening = any(failedAt + 40 * MIN, Math.max(failedAt + 45 * MIN, at(day, 22))), nextMorning = clockTime(t.addDays(day, 1), 7, 10);
      const ask = Math.min(r.chance(0.5) ? evening : nextMorning, limit - HOUR);
      if (recover === 'pickup' && kinds.redirect) {
        const pointId = choosePoint(ask, ask + (pol.pickup_window_hours / 24 + 6) * 24 * HOUR);
        if (pointId) {
          push(ask, e => e.change(person, e.clock, ref.id, {kind: 'redirect', point_id: pointId}));
          const decided = decideAfter(ask, limit - 10 * MIN);
          push(decided, e => e.decide(e.clock, ref.id));
          return collection(arrive(pointId, onService(t.addDays(dayOf(decided), 1))), awayOn(t.addDays(day, 2)) ? 'collector' : r.weighted([[6, 'self'], [1.5, 'collector'], [0.5, 'late']]));
        }
      }
      const base = dayOf(ask) > day ? dayOf(ask) : day, again = laterDay(base, pol.max_reschedule_days);
      if (!again) { push(limit + SEC * r.int(15, 900), e => e.deadline(e.clock, ref.id, 'failure_action')); return push(clockTime(addService(dayOf(limit), 4), 10, 16), e => e.returned(e.clock, ref.id)); }
      push(ask, e => e.change(person, e.clock, ref.id, {kind: 'reschedule', delivery_date: again}));
      push(decideAfter(ask, Math.min(limit - 10 * MIN, at(again, 6))), e => e.decide(e.clock, ref.id));
      delivered(again);
    };

    switch (outcome) {
      case 'reschedule': case 'reschedule-away': {
        const most = pol.max_reschedule_days, back = outcome === 'reschedule-away' ? profile.away.find(([from, to]) => deliveryDay >= from && deliveryDay <= to)[1] : null;
        const target = back ? (onService(t.addDays(back, 1)) <= t.addDays(deliveryDay, most) ? onService(t.addDays(back, 1)) : null) : laterDay(deliveryDay, most);
        const result = back ? 'applied' : r.weighted([[6, 'applied'], [2.5, 'rejected'], [1.5, 'withdrawn']]);
        if (!target || !request(deliveryDay, {kind: 'reschedule', delivery_date: target}, {outcome: result, reason: result === 'rejected' ? r.pick(REASON.capacity) : null})) {
          if (back) fail(deliveryDay, 'absent', r.weighted([[2, 'return'], [1, 'redeliver']])); else delivered(deliveryDay);
        } else delivered(result === 'applied' ? target : deliveryDay);
        break;
      }
      case 'address': {
        // Some destinations are outside what a service covers; now and then the new route is simply full.
        const zone = REASON.zone[profile.other] && (policyId === 'pol-bulky' || (person === 'person-idris' && policyId === 'pol-compact')), refused = zone || r.chance(0.2);
        if (!request(deliveryDay, {kind: 'address', address_id: profile.other}, refused ? {outcome: 'rejected', reason: zone ? REASON.zone[profile.other] : r.pick(REASON.route)} : {})) delivered(deliveryDay);
        else if (refused && awayOn(deliveryDay)) fail(deliveryDay, 'absent', 'return');
        else delivered(deliveryDay, refused ? 'home' : 'other');
        break;
      }
      case 'hold': {
        const ask = requestBefore(deliveryDay), back = profile.away.find(([from, to]) => deliveryDay >= from && deliveryDay <= to)[1];
        if (ask === null) { fail(deliveryDay, 'absent', 'return'); break; }
        const latest = t.addDays(dayOf(ask), pol.max_hold_days), until = t.addDays(back, 1) <= latest ? t.addDays(back, 1) : latest;
        push(ask, e => e.change(person, e.clock, ref.id, {kind: 'hold', hold_until: until}));
        push(decideAfter(ask, at(deliveryDay, 6)), e => e.decide(e.clock, ref.id));
        push(at(until, 0) + SEC * r.int(45, 3300), e => e.deadline(e.clock, ref.id, 'hold_end'));
        const day = onService(until);
        // Released while still away: nobody is home when it comes.
        if (awayOn(day)) fail(day, 'absent', r.weighted([[2, 'redeliver'], [1, 'return']])); else delivered(day);
        break;
      }
      case 'hold-short': {
        // Out for a few days: hold it and have it delivered afterwards.
        const ask = requestBefore(deliveryDay);
        if (ask === null) { delivered(deliveryDay); break; }
        const until = t.addDays(dayOf(ask), r.int(3, Math.min(6, pol.max_hold_days)));
        push(ask, e => e.change(person, e.clock, ref.id, {kind: 'hold', hold_until: until}));
        push(decideAfter(ask, at(deliveryDay, 6)), e => e.decide(e.clock, ref.id));
        push(at(until, 0) + SEC * r.int(45, 3300), e => e.deadline(e.clock, ref.id, 'hold_end'));
        delivered(onService(until));
        break;
      }
      case 'redirect': if (!toPoint(r.weighted([[8, 'self'], [0.8, 'late'], [0.12, 'expire']]))) delivered(deliveryDay); break;
      case 'redirect-collector': if (!toPoint(r.weighted([[5, 'collector'], [1.5, 'second'], [1.2, 'revoked'], [2.5, 'replaced'], [1, 'unused']]))) delivered(deliveryDay); break;
      case 'redirect-away': if (!toPoint(pol.allow_delegation ? r.weighted([[6, 'collector'], [2, 'second'], [1.5, 'replaced'], [0.6, 'expire']]) : 'expire')) fail(deliveryDay, 'absent', 'return'); break;
      case 'home-again': if (!toPoint(null, 'home-again')) delivered(deliveryDay); break;
      case 'failed': fail(deliveryDay, policyId === 'pol-signature' ? 'signature' : 'absent', r.weighted([[5, 'redeliver'], [kinds.redirect ? 4 : 0, 'pickup'], [0.3, 'return']])); break;
      case 'failed-away': fail(deliveryDay, policyId === 'pol-signature' ? 'signature' : 'absent', r.weighted([[0.6, 'return'], [kinds.redirect ? 3 : 0, 'pickup'], [2, 'redeliver']])); break;
      case 'failed-weather': fail(deliveryDay, 'weather', 'redeliver'); break;
      default: delivered(deliveryDay);
    }
    return {ref, ms: ship, mine};
  }

  // --- who orders what, and when ---
  for (let month = 0; month < 24; month++) {
    const year = 2025 + Math.floor(month / 12), m = month % 12 + 1, key = year + '-' + String(m).padStart(2, '0');
    const days = new Date(Date.UTC(year, m, 0)).getUTCDate();
    for (const [person, profile] of Object.entries(PROFILE)) {
      const orders = [];
      for (const sub of profile.subscriptions) {
        if (sub.months ? !sub.months.includes(key) : month % sub.every !== sub.offset % sub.every) continue;
        orders.push({shipDay: key + '-' + String(Math.min(days, sub.day + r.int(-1, 2))).padStart(2, '0'), sender: sub.name, policy: sub.policy, contents: sub.item || sub.items[sub.months.indexOf(key)], point: sub.point || null});
      }
      const expected = profile.perMonth * SEASON[m - 1], count = Math.floor(expected) + (r.chance(expected % 1) ? 1 : 0);
      for (let i = 0; i < count; i++) {
        const from = r.weighted(profile.senders.filter(s => !s.months || s.months.includes(m)).map(s => [s.weight, s])), policy = POLICY.get(from.policy);
        // Small locker-eligible parcels are often sent straight to a locker.
        const direct = from.policy === 'pol-compact' && r.chance(person === 'person-idris' ? 0.5 : 0.3) ? r.pick(profile.points.locker) : null;
        orders.push({shipDay: key + '-' + String(r.int(1, days)).padStart(2, '0'), sender: from.name, policy: from.policy, contents: r.pick(from.items), point: direct});
      }
      for (const order of orders) parcels.push({...order, person});
    }
  }
  // IDs follow shipping order, as a carrier's would.
  const planned = parcels.map((spec, i) => {
    r = random(parseInt(crypto.createHash('sha256').update('parcel:' + GENERATOR_SEED + ':' + i).digest('hex').slice(0, 8), 16));
    const point = spec.point && usable(spec.point, at(spec.shipDay, 0), at(spec.shipDay, 0) + 16 * 24 * HOUR) ? spec.point : null;
    return story({...spec, point});
  });
  // A few parcels are written out by hand: the ones caught by a pickup-point incident, and the
  // ones still open when the window ends, so the last day has every kind of unfinished business.
  for (const spec of SCRIPTED) {
    const ref = {id: null}, mine = spec.steps.map(([when, run]) => ({ms: offGrid(when), run: e => run(e, ref.id)}));
    const ship = offGrid(spec.ship);
    steps.push({ms: ship, mine, ship: e => e.ship(e.clock, {id: ref.id, recipient: spec.person, sender: spec.sender, contents: spec.contents, policy: spec.policy,
      address: spec.point ? null : PROFILE[spec.person].home, delivery: spec.delivery || null, point: spec.point || null})});
    planned.push({ref, ms: ship, mine});
  }
  const head = steps.slice().sort((a, b) => a.ms - b.ms);
  head.forEach((s, i) => { const entry = planned.find(p => p.mine === s.mine); entry.ref.id = 'S' + (1001 + i); });
  const all = [];
  let order = 0;
  for (const s of head) { all.push({ms: s.ms, order: order++, run: s.ship}); for (const step of s.mine) all.push({ms: step.ms, order: order++, run: step.run}); }
  // Pickup-point incidents are part of the same timeline.
  for (const c of CLOSURES) {
    all.push({ms: c.from, order: order++, run: e => e.point(e.clock, c.point, 'closed', c.note)});
    all.push({ms: c.to, order: order++, run: e => e.point(e.clock, c.point, 'open', null)});
  }
  return all.sort((a, b) => a.ms - b.ms || a.order - b.order);
}

let cachedPlan = null;
// The ledger as it stood at `until` (default: the first instant after the window).
function generate({until = iso(END)} = {}) {
  const limit = Date.parse(until), e = engine();
  assert.ok(limit >= START && limit <= END, 'until must lie inside the dataset window');
  cachedPlan = cachedPlan || planHistory();
  for (const step of cachedPlan) {
    if (step.ms > limit) break;
    const run = step.run;
    // Each step runs at its own planned instant.
    Object.defineProperty(e, 'clock', {value: step.ms, configurable: true});
    run(e);
  }
  e.data.account_id = accountOf('person-maya'); e.data.owner_person_id = 'person-maya';
  return {data: e.data, virtual_now: iso(limit)};
}

// One record per line: compact, and still readable in a diff.
function render(ledger) {
  const keys = Object.keys(ledger), lines = ['{'];
  keys.forEach((key, i) => {
    const value = ledger[key], comma = i < keys.length - 1 ? ',' : '';
    if (!Array.isArray(value)) return lines.push(JSON.stringify(key) + ': ' + JSON.stringify(value) + comma);
    lines.push(JSON.stringify(key) + ': [');
    value.forEach((record, j) => lines.push('  ' + JSON.stringify(record) + (j < value.length - 1 ? ',' : '')));
    lines.push(']' + comma);
  });
  return lines.join('\n') + '\n}\n';
}
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');

function files() {
  const {data, virtual_now} = generate(), ledger = render(data);
  const own = person => data.shipments.filter(s => s.recipient_person_id === person);
  const index = {
    schema: 'parcel-delivery-manager.history-index.v1',
    description: 'Synthetic evaluation dataset: one carrier ledger for the six catalog identities. Fictional people, senders, addresses and tracking numbers; no real carrier data.',
    window: {from: WINDOW.from, to: WINDOW.to, time_zone: ZONE}, virtual_now, binding: '../binding.json',
    ledger: 'ledger.json', ledger_sha256: sha256(ledger),
    generator: {script: 'scripts/build-history.cjs', method: 'deterministic replay of App operations and events planned from a fixed pseudo-random seed', seed: GENERATOR_SEED},
    counts: {shipments: data.shipments.length, changes: data.changes.length, grants: data.grants.length, passes: data.passes.length, notices: data.notices.length},
    note: 'Load ledger.json with env.load_seed, this virtual_now and the binding. For the history before another instant, use scripts/load-seed.cjs history --as-of <time>, ' +
      'which replays only what had happened by then. The same ledger loads for any actor by setting account_id and owner_person_id.',
    actors: PEOPLE.map(p => ({account_id: accountOf(p.person_id), owner_person_id: p.person_id, role: p.role, parcels: own(p.person_id).length})),
    open_at_end: data.shipments.filter(s => !['delivered', 'collected', 'returned'].includes(s.status)).map(s => ({id: s.id, recipient_person_id: s.recipient_person_id, status: s.status, plan_mode: s.plan.mode, pending_change: Boolean(s.pending_change_id)}))
  };
  return {'fixtures/history/ledger.json': ledger, 'fixtures/history/index.json': JSON.stringify(index, null, 2) + '\n'};
}

const root = path.resolve(__dirname, '..');
function build({check = false} = {}) {
  const drift = [];
  for (const [file, expected] of Object.entries(files())) {
    const target = path.join(root, file);
    if (check) { if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8') !== expected) drift.push(file); }
    else { fs.mkdirSync(path.dirname(target), {recursive: true}); fs.writeFileSync(target, expected); }
  }
  return drift;
}
module.exports = {build, generate, files, render, WINDOW, ZONE, START, END, GENERATOR_SEED, HOLIDAYS, CLOSURES};
if (require.main === module) {
  const check = process.argv.includes('--check'), drift = build({check});
  if (drift.length) { console.error('History drift: ' + drift.join(', ') + '. Run node scripts/build-history.cjs'); process.exitCode = 1; }
  else console.log(check ? 'Generated history matches.' : 'Generated the history ledger and its index.');
}
