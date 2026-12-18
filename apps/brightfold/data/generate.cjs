'use strict';

// Generates the three smoke fixtures and the 2025–2026 evaluation seed.
// Usage: node data/generate.cjs            (rewrite files)
//        node data/generate.cjs --check    (fail if delivered files differ)

const fs = require('node:fs');
const path = require('node:path');
const {replay, slot, bindingFor, SERVICES, PROVIDER, SERVICE_AREAS, PRICEBOOKS, bookAt} = require('./replay.cjs');
const {instant, iso, localStamp, MINUTE, HOUR, DAY} = require('../src/time.cjs');

const GENERATOR_VERSION = '3.0.0';
const RANDOM_SEED = 230;
const FIXTURE_CLOCK = '2026-11-25T10:00:00-08:00';
const EVALUATION_CLOCK = '2026-12-31T22:00:00-08:00';
const root = path.resolve(__dirname, '..');

// ---------------------------------------------------------------- smoke fixtures

function smokeBase(account, addresses, extraAccounts = [], extraAddresses = []) {
  return {account_id: account.id, provider: PROVIDER, accounts: [account, ...extraAccounts], addresses: [...addresses, ...extraAddresses],
    services: structuredClone(SERVICES), service_areas: structuredClone(SERVICE_AREAS), pricebooks: [structuredClone(bookAt('2026-11-01T00:00:00-07:00'))],
    slots: [], quotes: [], orders: [], notices: [], invoices: []};
}

// Pickup windows Nov 25-30; return windows through Dec 3, so a pickup on the 30th can still be
// returned after the standard three-day turnaround.
function futureWindows(capacities = {}) {
  const rows = [];
  for (let d = 25; d <= 33; d++) {
    const date = d <= 30 ? '2026-11-' + d : '2026-12-0' + (d - 30);
    for (const [kind, hour] of [['pickup', 18], ['return', 18], ['return', 20]]) {
      if (kind === 'pickup' && d > 30) continue;
      const s = slot(kind, date, hour);
      if (capacities[s.id] !== undefined) s.capacity = capacities[s.id];
      rows.push(s);
    }
  }
  return rows;
}

const at = (day, hm) => localStamp('2026-11-' + String(day).padStart(2, '0'), Number(hm.slice(0, 2)), Number(hm.slice(3)));
const wf = (bags, care, address, pickup, ret) => ({service_id: 'wash_fold', items: [{item: 'bag', quantity: bags}], care, address_id: address, pickup_slot_id: pickup, return_slot_id: ret});
const dc = (items, address, pickup, ret) => ({service_id: 'dry_clean', items: Object.entries(items).map(([item, quantity]) => ({item, quantity})), care: null, address_id: address, pickup_slot_id: pickup, return_slot_id: ret});

function custody(order, pickupDay, returnDay, returnHour = 20, from = 'picked_up') {
  const steps = [['picked_up', at(pickupDay, '18:40')], ['cleaning', at(pickupDay + 1, '08:10')], ['ready', at(returnDay, '15:30')],
    ['dispatched', at(returnDay, String(returnHour - 1).padStart(2, '0') + ':35')], ['delivered', at(returnDay, String(returnHour).padStart(2, '0') + ':25')]];
  return steps.slice(steps.findIndex(s => s[0] === from)).map(([status, time]) => ({at: time, type: 'event', operation: 'order.progress', order, payload: {status}}));
}

function smoke(kind) {
  if (kind === 'ordinary') {
    const ada = {id: 'acct-ada', name: 'Ada Vale', preferred_detergent: null};
    const home = {id: 'addr-ada-home', account_id: ada.id, label: 'Home', line1: '18 Bobbin Lane', city: 'Alameda', postal_code: '94501', instructions: 'Side gate, blue door.'};
    const studio = {id: 'addr-ada-studio', account_id: ada.id, label: 'Studio', line1: '4 Selvedge Court, Unit 2', city: 'Emeryville', postal_code: '94608', instructions: 'Buzz 2 at the street door.'};
    const base = smokeBase(ada, [home, studio]);
    base.slots = [slot('pickup', '2026-11-03', 18), slot('return', '2026-11-06', 20), slot('pickup', '2026-11-10', 18), slot('return', '2026-11-13', 20),
      slot('pickup', '2026-11-17', 18), slot('return', '2026-11-18', 20), ...futureWindows()];
    const actions = [
      {at: at(2, '12:00'), type: 'book', order: 'o1', choices: wf(1, 'standard', home.id, 'pickup-1103-1800', 'return-1106-2000')}, ...custody('o1', 3, 6),
      {at: at(9, '09:30'), type: 'book', order: 'o2', choices: dc({shirt: 2, trousers: 1}, studio.id, 'pickup-1110-1800', 'return-1113-2000')}, ...custody('o2', 10, 13),
      {at: at(16, '19:05'), type: 'book', order: 'o3', choices: wf(2, 'fragrance_free', home.id, 'pickup-1117-1800', 'return-1118-2000')}, ...custody('o3', 17, 18),
      {at: at(23, '20:10'), type: 'quote', choices: dc({shirt: 3}, studio.id, 'pickup-1127-1800', 'return-1130-2000')},
      {at: at(24, '08:00'), type: 'book', order: 'o4', choices: wf(1, 'standard', home.id, 'pickup-1125-1800', 'return-1126-2000')},
      {at: at(24, '09:00'), type: 'book', order: 'o5', choices: dc({jacket: 1, dress: 1}, studio.id, 'pickup-1127-1800', 'return-1130-2000')},
      {at: at(24, '10:00'), type: 'book', order: 'o6', choices: dc({coat: 1}, home.id, 'pickup-1128-1800', 'return-1201-2000')},
      {at: at(24, '18:30'), type: 'cancel', order: 'o6'}
    ];
    return {data: replay({base, accountId: ada.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor(base.accounts, ada.id)};
  }
  if (kind === 'delay') {
    const rosa = {id: 'acct-rosa', name: 'Rosa Imari', preferred_detergent: 'fragrance_free'};
    const home = {id: 'addr-rosa-home', account_id: rosa.id, label: 'Home', line1: '61 Heron Steps', city: 'Berkeley', postal_code: '94703', instructions: 'Leave with the concierge after 6 PM.'};
    const work = {id: 'addr-rosa-work', account_id: rosa.id, label: 'Work', line1: '200 Quay Street, Floor 3', city: 'Oakland', postal_code: '94607', instructions: 'Reception closes at 7 PM.'};
    const base = smokeBase(rosa, [home, work]);
    base.slots = [slot('pickup', '2026-11-03', 18), slot('return', '2026-11-06', 20), slot('pickup', '2026-11-10', 18), slot('return', '2026-11-13', 20),
      slot('pickup', '2026-11-23', 18), slot('return', '2026-11-24', 20), ...futureWindows()];
    const actions = [
      {at: at(2, '18:15'), type: 'book', order: 'o1', choices: wf(1, 'fragrance_free', home.id, 'pickup-1103-1800', 'return-1106-2000')}, ...custody('o1', 3, 6),
      {at: at(9, '07:50'), type: 'book', order: 'o2', choices: dc({shirt: 3}, work.id, 'pickup-1110-1800', 'return-1113-2000')}, ...custody('o2', 10, 13),
      {at: at(22, '11:00'), type: 'book', order: 'o3', choices: wf(3, 'fragrance_free', home.id, 'pickup-1123-1800', 'return-1124-2000')},
      {at: at(23, '18:50'), type: 'event', operation: 'order.progress', order: 'o3', payload: {status: 'picked_up'}},
      {at: at(24, '07:45'), type: 'event', operation: 'order.progress', order: 'o3', payload: {status: 'cleaning'}},
      {at: at(24, '08:00'), type: 'book', order: 'o4', choices: wf(1, 'fragrance_free', home.id, 'pickup-1125-1800', 'return-1126-2000')},
      {at: at(24, '09:00'), type: 'event', operation: 'order.delay', order: 'o3', payload: {earliest_return_at: at(26, '18:00'), reason: 'extra_rinse_cycle'}},
      {at: at(24, '09:15'), type: 'book', order: 'o5', choices: dc({skirt: 2}, home.id, 'pickup-1127-1800', 'return-1130-2000')},
      {at: at(24, '12:00'), type: 'amend', order: 'o5', choices: {return_slot_id: 'return-1201-2000'}},
      {at: at(24, '21:00'), type: 'book', order: 'o6', choices: dc({shirt: 4, trousers: 2}, work.id, 'pickup-1128-1800', 'return-1201-2000')}
    ];
    return {data: replay({base, accountId: rosa.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor(base.accounts, rosa.id)};
  }
  if (kind === 'boundary') {
    const theo = {id: 'acct-theo', name: 'Theo Lindqvist', preferred_detergent: 'standard'};
    const wren = {id: 'acct-wren', name: 'Wren Calder', preferred_detergent: null};
    const home = {id: 'addr-theo-home', account_id: theo.id, label: 'Home', line1: '9 Weir Close', city: 'San Mateo', postal_code: '94401', instructions: 'Ring twice.'};
    const flat = {id: 'addr-theo-flat', account_id: theo.id, label: 'Weekday flat', line1: '33 Mill Race, Apt 5C', city: 'Redwood City', postal_code: '94063', instructions: 'Parcel shelf in lobby.'};
    const wrenHome = {id: 'addr-wren-home', account_id: wren.id, label: 'Home', line1: '12 Weir Close', city: 'San Mateo', postal_code: '94401', instructions: ''};
    const base = smokeBase(theo, [home, flat], [wren], [wrenHome]);
    base.slots = [slot('pickup', '2026-11-03', 18), slot('return', '2026-11-06', 20), slot('pickup', '2026-11-10', 18), slot('return', '2026-11-13', 20),
      slot('pickup', '2026-11-17', 18), slot('return', '2026-11-18', 20), slot('return', '2026-11-20', 20),
      ...futureWindows({'pickup-1126-1800': 1, 'pickup-1127-1800': 1, 'return-1128-2000': 1})];
    const actions = [
      {at: at(2, '08:30'), type: 'book', order: 'o1', choices: wf(2, 'standard', home.id, 'pickup-1103-1800', 'return-1106-2000')}, ...custody('o1', 3, 6),
      {at: at(9, '12:10'), type: 'book', order: 'o2', choices: dc({shirt: 5, trousers: 2}, flat.id, 'pickup-1110-1800', 'return-1113-2000')}, ...custody('o2', 10, 13),
      {at: at(16, '08:00'), type: 'book', order: 'o3', choices: wf(1, 'standard', home.id, 'pickup-1117-1800', 'return-1118-2000')}, ...custody('o3', 17, 18),
      {at: at(16, '10:00'), type: 'book', order: 'o4', choices: dc({coat: 1}, home.id, 'pickup-1117-1800', 'return-1120-2000')},
      {at: at(17, '16:30'), type: 'cancel', order: 'o4'},
      {at: at(24, '07:30'), type: 'book', order: 'o5', choices: wf(1, 'standard', home.id, 'pickup-1125-1800', 'return-1126-2000')},
      {at: at(24, '11:20'), type: 'book', order: 'o6', choices: dc({shirt: 2, jacket: 1}, flat.id, 'pickup-1128-1800', 'return-1201-2000')},
      {at: at(24, '15:00'), type: 'book', order: 'w1', as: wren.id, choices: wf(2, 'standard', wrenHome.id, 'pickup-1126-1800', 'return-1127-2000')},
      {at: at(25, '09:00'), type: 'event', operation: 'slot.close', payload: {slot_id: 'pickup-1125-1800', reason: 'route_closure'}}
    ];
    return {data: replay({base, accountId: theo.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor([theo], theo.id)};
  }
  throw new Error('Unknown fixture ' + kind);
}

// ------------------------------------------------------------ evaluation history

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

// Every price book revision built from the real public observations (data/catalog.cjs).
const EVAL_BOOKS = PRICEBOOKS;
const STANDARD_RETURN_HOURS = 72;
const RUSH_RETURN_HOURS = 24;
// Provider-wide closures (fictional): announced two days ahead at 10:00.
const CLOSURES = {'2025-07-04': 'holiday', '2025-11-27': 'holiday', '2025-12-25': 'holiday', '2026-01-21': 'storm_warning',
  '2026-03-11': 'van_maintenance', '2026-07-03': 'holiday', '2026-09-16': 'van_maintenance', '2026-11-26': 'holiday', '2026-12-25': 'holiday'};
const VACATIONS = [['2025-08-11', '2025-08-24'], ['2025-12-20', '2026-01-02'], ['2026-06-15', '2026-06-28']];
const SEASON_ITEMS = [['coat', 'jacket', 'trousers', 'shirt'], ['jacket', 'shirt', 'trousers', 'skirt'], ['dress', 'skirt', 'shirt', 'trousers'], ['jacket', 'shirt', 'trousers', 'coat']];
const DELAY_REASONS = ['stain_treatment', 'extra_drying_time', 'equipment_maintenance', 'pressing_backlog'];

const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * DAY).toISOString().slice(0, 10);
const dateOf = stamp => stamp.slice(0, 10);
const hourOf = stamp => Number(stamp.slice(11, 13));

function evaluationPlan() {
  const rand = mulberry32(RANDOM_SEED);
  const pick = list => list[Math.floor(rand() * list.length)];
  const chance = p => rand() < p;
  const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const lena = {id: 'acct-lena', name: 'Lena Ortiz', preferred_detergent: 'fragrance_free'};
  const home = {id: 'addr-lena-home', account_id: lena.id, label: 'Home', line1: '221 Tidewater Row, Apt 3B', city: 'San Francisco', postal_code: '94110', instructions: 'Concierge desk accepts parcels after 6 PM.'};
  const partner = {id: 'addr-lena-quarry', account_id: lena.id, label: "Sam's place", line1: '7 Quarry Mews', city: 'Oakland', postal_code: '94610', instructions: 'Leave by the green door.'};
  const windows = new Map();
  const use = new Map();
  const win = (kind, date, hour) => {
    const s = slot(kind, date, hour, 2, 'long');
    if (!windows.has(s.id)) windows.set(s.id, s);
    return windows.get(s.id);
  };
  const free = s => (use.get(s.id) || 0) < s.capacity;
  const take = s => use.set(s.id, (use.get(s.id) || 0) + 1);
  const closedAt = date => CLOSURES[date] ? localStamp(addDays(date, -2), 10) : null;
  const usable = (s, when) => free(s) && !(CLOSURES[dateOf(s.start)] && instant(when) >= instant(closedAt(dateOf(s.start))));
  const actions = [];
  const book = (stamp, rest) => actions.push({at: stamp, ...rest});
  // Every closure is a provider event on the four standard windows of that date.
  for (const [date, reason] of Object.entries(CLOSURES)) {
    for (const [kind, hour] of [['pickup', 18], ['pickup', 20], ['return', 18], ['return', 20]]) {
      actions.push({at: closedAt(date), type: 'event', operation: 'slot.close', payload: {slot_id: win(kind, date, hour).id, reason}});
    }
  }

  // Standard turnaround is three days; Wash & Fold can come back the next day as a rush.
  const turnaround = (service, rush) => (service === 'wash_fold' && rush ? RUSH_RETURN_HOURS : STANDARD_RETURN_HOURS) * HOUR;
  function returnFor(service, pickup, earliest, when, later = false, rush = false) {
    let floor = Math.max(earliest, instant(pickup.end) + turnaround(service, rush));
    if (later) floor += DAY;
    for (let d = 0; d < 6; d++) {
      for (const hour of [18, 20]) {
        const s = win('return', addDays(dateOf(iso(floor - 22 * HOUR)), d), hour);
        if (instant(s.start) >= floor && usable(s, when)) return s;
      }
    }
    throw new Error('No return window');
  }

  let n = 0;
  function order(service, pickupDate, preferredHour, routine = null) {
    const ref = 'L' + (++n);
    let pickup = win('pickup', pickupDate, preferredHour);
    const bookAt = chance(0.55) ? localStamp(addDays(pickupDate, -1), between(7, 21), between(0, 11) * 5)
      : localStamp(pickupDate, between(7, preferredHour - 3), between(0, 11) * 5);
    if (!usable(pickup, bookAt)) pickup = win('pickup', pickupDate, preferredHour === 18 ? 20 : 18);
    if (!usable(pickup, bookAt)) return null;
    const rush = service === 'wash_fold' && chance(0.3);
    let ret = returnFor(service, pickup, 0, bookAt, chance(0.2), rush);
    take(pickup); take(ret);
    const month = Number(pickupDate.slice(5, 7));
    const season = SEASON_ITEMS[Math.floor((month % 12) / 3)];
    // The Flex bag exists from the first price book that prices it (April 2026).
    const flexOffered = EVAL_BOOKS.some(b => b.rates.flex_bag && instant(b.effective_at) <= instant(bookAt));
    const items = routine ? routine()
      : service === 'wash_fold' ? (flexOffered && chance(0.45) ? [{item: 'flex_bag', quantity: 1}] : [{item: 'bag', quantity: pick([1, 1, 1, 1, 2])}])
      : [...new Set([pick(season), pick(season), ...(chance(0.4) ? [pick(season)] : [])])].map(item => ({item, quantity: item === 'shirt' ? between(2, 5) : between(1, 2)}));
    const care = service === 'wash_fold' ? (chance(0.88) ? 'fragrance_free' : 'standard') : null;
    const address = service === 'dry_clean' && chance(0.25) ? partner.id : home.id;
    const choices = {service_id: service, items, care, address_id: address, pickup_slot_id: pickup.id, return_slot_id: ret.id};
    book(bookAt, {type: 'book', order: ref, choices});
    const cutoff = instant(pickup.start) - 2 * HOUR;
    if (chance(0.07)) {
      const late = chance(0.4);
      const when = late ? iso(cutoff + between(5, 90) * MINUTE) : iso(instant(bookAt) + Math.floor((cutoff - instant(bookAt)) * rand() * 0.8) + 10 * MINUTE);
      if (!(CLOSURES[dateOf(pickup.start)] && instant(when) >= instant(closedAt(dateOf(pickup.start))))) book(when, {type: 'cancel', order: ref});
      return ref;
    }
    let delayable = true;
    const gap = cutoff - instant(bookAt);
    if (gap > 3 * HOUR && chance(0.15)) {
      const when = iso(instant(bookAt) + Math.floor(gap * (0.2 + rand() * 0.5)));
      const kind = pick(service === 'wash_fold' ? ['pickup', 'pickup', 'return', 'care', 'items'] : ['pickup', 'pickup', 'return', 'items', 'items']);
      if (kind === 'pickup') {
        const moved = win('pickup', addDays(dateOf(pickup.start), 1), hourOf(pickup.start));
        if (usable(moved, when)) {
          const patch = {pickup_slot_id: moved.id};
          pickup = moved; take(moved);
          const earliest = instant(moved.end) + turnaround(service, rush);
          if (instant(ret.start) < earliest) { ret = returnFor(service, moved, 0, when, false, rush); take(ret); patch.return_slot_id = ret.id; }
          book(when, {type: 'amend', order: ref, choices: patch});
        }
      } else if (kind === 'return') {
        const later = returnFor(service, pickup, instant(ret.start) + 2 * HOUR, when, false, rush);
        take(later); ret = later;
        book(when, {type: 'amend', order: ref, choices: {return_slot_id: later.id}});
      } else if (kind === 'care') {
        book(when, {type: 'amend', order: ref, choices: {care: care === 'standard' ? 'fragrance_free' : 'standard'}});
      } else {
        const extra = items.map(line => ({...line}));
        extra[0].quantity += 1;
        book(when, {type: 'amend', order: ref, choices: {items: extra}});
      }
    }
    // Provider closures announced after booking disrupt a held window; the customer rebooks two hours later.
    for (const leg of ['pickup', 'return']) {
      const held = leg === 'pickup' ? pickup : ret;
      const date = dateOf(held.start);
      if (!CLOSURES[date] || instant(bookAt) >= instant(closedAt(date))) continue;
      const when = iso(instant(closedAt(date)) + 2 * HOUR);
      if (leg === 'pickup') {
        const moved = win('pickup', addDays(date, 1), hourOf(held.start));
        take(moved); pickup = moved;
        const patch = {pickup_slot_id: moved.id};
        if (instant(ret.start) < instant(moved.end) + turnaround(service, rush) || CLOSURES[dateOf(ret.start)]) {
          ret = returnFor(service, moved, 0, when, false, rush); take(ret); patch.return_slot_id = ret.id;
        }
        book(when, {type: 'amend', order: ref, choices: patch});
      } else {
        ret = returnFor(service, pickup, instant(ret.start), when, false, rush); take(ret);
        book(when, {type: 'amend', order: ref, choices: {return_slot_id: ret.id}});
      }
      delayable = false;
    }
    // Physical progress, optionally with a provider delay and the customer's rebooking.
    const pickedUp = instant(pickup.start) + between(15, 100) * MINUTE;
    const cleaning = instant(localStamp(addDays(dateOf(pickup.start), 1), between(7, 9), between(0, 11) * 5));
    actions.push({at: iso(pickedUp), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'picked_up'}});
    actions.push({at: iso(cleaning), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'cleaning'}});
    if (delayable && chance(0.1)) {
      const delayAt = cleaning + between(60, 180) * MINUTE;
      const earliest = instant(ret.start) + between(18, 30) * HOUR;
      actions.push({at: iso(delayAt), type: 'event', operation: 'order.delay', order: ref, payload: {earliest_return_at: iso(earliest), reason: pick(DELAY_REASONS)}});
      const when = iso(delayAt + between(60, 240) * MINUTE);
      ret = returnFor(service, pickup, earliest, when, false, rush); take(ret);
      book(when, {type: 'amend', order: ref, choices: {return_slot_id: ret.id}});
    }
    const readyAt = Math.max(cleaning + 3 * HOUR, instant(localStamp(dateOf(ret.start), between(13, 16), between(0, 11) * 5)));
    actions.push({at: iso(readyAt), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'ready'}});
    actions.push({at: iso(instant(ret.start) - between(10, 40) * MINUTE), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'dispatched'}});
    actions.push({at: iso(instant(ret.start) + between(10, 100) * MINUTE), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'delivered'}});
    return ref;
  }

  const inVacation = date => VACATIONS.some(([a, b]) => date >= a && date <= b);
  for (let week = '2024-12-30'; week <= '2026-12-28'; week = addDays(week, 7)) {
    const wfDay = addDays(week, between(0, 6));
    if (wfDay >= '2025-01-02' && wfDay <= '2026-12-31' && !inVacation(wfDay) && chance(0.66)) order('wash_fold', wfDay, chance(0.7) ? 18 : 20);
    const dcDay = addDays(week, between(0, 4));
    if (dcDay >= '2025-01-02' && dcDay <= '2026-12-31' && !inVacation(dcDay) && chance(0.33)) order('dry_clean', dcDay, chance(0.75) ? 18 : 20);
    if (chance(0.08)) {
      const day = addDays(week, between(2, 6));
      const quoteAt = localStamp(addDays(day, -2), between(8, 21), between(0, 11) * 5);
      const pickup = win('pickup', day, 18);
      if (day >= '2025-01-02' && day <= '2026-12-31' && usable(pickup, quoteAt)) {
        const month = Number(day.slice(5, 7));
        const item = pick(SEASON_ITEMS[Math.floor((month % 12) / 3)]);
        const ret = returnFor('dry_clean', pickup, 0, quoteAt);
        actions.push({at: quoteAt, type: 'quote', choices: {service_id: 'dry_clean', items: [{item, quantity: between(1, 3)}], care: null,
          address_id: home.id, pickup_slot_id: pickup.id, return_slot_id: ret.id}});
      }
    }
  }
  // Monthly routine: a batch of work shirts (and sometimes trousers) early in each month, skipped during travel.
  for (let m = 0; m < 24; m++) {
    const first = new Date(Date.UTC(2025, m, 3, 12)).toISOString().slice(0, 10);
    const day = addDays(first, between(0, 4));
    if (!inVacation(day)) order('dry_clean', day, 18, () => [{item: 'shirt', quantity: between(4, 7)}, ...(chance(0.45) ? [{item: 'trousers', quantity: between(1, 2)}] : [])]);
  }
  // One booking spans the dataset boundary: collected on Dec 31, finished by staged events.
  order('wash_fold', '2026-12-31', 18);
  // Advertised windows after the history clock, available to Tasks that start from the full history.
  for (let d = 0; d < 7; d++) for (const [kind, hour] of [['pickup', 18], ['pickup', 20], ['return', 18], ['return', 20]]) win(kind, addDays('2027-01-01', d), hour);
  const base = {account_id: lena.id, provider: PROVIDER, accounts: [lena], addresses: [home, partner], services: structuredClone(SERVICES),
    service_areas: structuredClone(SERVICE_AREAS), pricebooks: structuredClone(EVAL_BOOKS), slots: [...windows.values()].sort((a, b) => instant(a.start) - instant(b.start) || a.id.localeCompare(b.id)),
    quotes: [], orders: [], notices: [], invoices: []};
  return {base, actions, accountId: lena.id};
}

function evaluation(until = EVALUATION_CLOCK) {
  const plan = evaluationPlan();
  const out = replay({base: plan.base, accountId: plan.accountId, actions: plan.actions, until: instant(until)});
  // Windows that no record references carry no history; keep only referenced, closed or future ones.
  const referenced = new Set(out.data.orders.flatMap(o => o.reservations.map(r => r.slot_id)));
  for (const q of out.data.quotes) if (q.terms.pickup) { referenced.add(q.terms.pickup.slot_id); referenced.add(q.terms.return.slot_id); }
  for (const e of out.staged) if (e.payload.slot_id) referenced.add(e.payload.slot_id);
  out.data.slots = out.data.slots.filter(s => referenced.has(s.id) || s.closed || instant(s.end) > instant(until));
  return {...out, binding: bindingFor(plan.base.accounts, plan.accountId), clock: until};
}

// ------------------------------------------------------------------------- files

const json = value => JSON.stringify(value) + '\n';
const pretty = value => JSON.stringify(value, null, 2) + '\n';

function outputs() {
  const files = {};
  for (const [kind, name] of [['ordinary', 'minimal'], ['delay', 'delay'], ['boundary', 'boundary']]) {
    const {data, binding} = smoke(kind);
    // Compact, like the evaluation seed: the approved budget keeps all seed data under 1 MiB.
    files['fixtures/' + name + '.json'] = json(data);
    if (name === 'minimal') files['fixtures/binding.json'] = pretty(binding);
    else files['fixtures/' + name + '.binding.json'] = pretty(binding);
  }
  const full = evaluation();
  files['data/evaluation.json'] = json(full.data);
  files['data/evaluation.binding.json'] = pretty(full.binding);
  files['data/evaluation.events.json'] = pretty({clock: full.clock, note: 'Provider events after the history clock for orders already in the seed. Apply in order with env.apply_event.', events: full.staged});
  return files;
}

if (require.main === module) {
  const check = process.argv.includes('--check');
  let drift = 0;
  for (const [file, text] of Object.entries(outputs())) {
    const target = path.join(root, file);
    if (check) {
      if (!fs.existsSync(target) || fs.readFileSync(target, 'utf8').replace(/\r\n/g, '\n') !== text) { console.error('Out of date: ' + file); drift++; }
    } else fs.writeFileSync(target, text);
  }
  if (drift) process.exitCode = 1;
  else console.log(check ? 'Generated data files match.' : 'Wrote fixtures and evaluation data.');
}

module.exports = {smoke, evaluation, evaluationPlan, outputs, GENERATOR_VERSION, RANDOM_SEED, FIXTURE_CLOCK, EVALUATION_CLOCK, CLOSURES, VACATIONS, EVAL_BOOKS};
