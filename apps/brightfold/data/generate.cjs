'use strict';

// Generates the three smoke fixtures and the 2025–2026 evaluation seed.
// Usage: node data/generate.cjs            (rewrite files)
//        node data/generate.cjs --check    (fail if delivered files differ)

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {replay, slot, bindingFor, SERVICES, ITEMS, PROVIDER, SERVICE_AREAS, PRICEBOOKS, WINDOWS, bookAt} = require('./replay.cjs');
const {passwordHash} = require('../src/operations.cjs');
const {instant, iso, localStamp, localDate, addDays, MINUTE, HOUR, DAY} = require('../src/time.cjs');

const GENERATOR_VERSION = '4.0.0';
const RANDOM_SEED = 230;
const FIXTURE_CLOCK = '2026-11-25T10:00:00-08:00';
const EVALUATION_CLOCK = '2026-12-31T22:00:00-08:00';
const root = path.resolve(__dirname, '..');

// The published window schedule (data/catalog.cjs, from R04): the standard 8–10 PM window and the 1-hour
// Priority Windows 7–8, 8–9 and 9–10 PM.
const STD = WINDOWS.find(w => w.type === 'standard');
const PRIORITY = WINDOWS.filter(w => w.type === 'priority');
const [P19, P20, P21] = PRIORITY;
const SESSION = {status: 'signed_out', since: null};
// Seeded customers sign in with their email and the demo password (README); the sign-in is a salted SHA-256.
const DEMO_PASSWORD = 'brightfold-demo';
function customer(id, name, preferred, email, phone, registeredAt) {
  const salt = crypto.createHash('sha256').update('brightfold-seed:' + id).digest('hex').slice(0, 16);
  return {id, name, email, phone, preferred_detergent: preferred, registered_at: registeredAt, login: {salt, password_sha256: passwordHash(salt, DEMO_PASSWORD)}};
}

// ---------------------------------------------------------------- smoke fixtures

function smokeBase(account, addresses, extraAccounts = [], extraAddresses = []) {
  return {account_id: account.id, provider: PROVIDER, accounts: [account, ...extraAccounts], addresses: [...addresses, ...extraAddresses],
    services: structuredClone(SERVICES), items: structuredClone(ITEMS), service_areas: structuredClone(SERVICE_AREAS), pricebooks: [structuredClone(bookAt('2026-11-01T00:00:00-07:00'))],
    slots: [], quotes: [], orders: [], notices: [], invoices: [], session: {...SESSION}};
}

const fixtureDate = d => d <= 30 ? '2026-11-' + String(d).padStart(2, '0') : '2026-12-' + String(d - 30).padStart(2, '0');
// Every window of the schedule for pickups Nov 25-30 and returns through Dec 4, so a pickup on the 30th can
// still come back after the longest standard turnaround (4 days).
function futureWindows(capacities = {}) {
  const rows = [];
  for (let d = 25; d <= 34; d++) {
    for (const kind of ['pickup', 'return']) {
      if (kind === 'pickup' && d > 30) continue;
      for (const w of WINDOWS) {
        const s = slot(kind, fixtureDate(d), w);
        if (capacities[s.id] !== undefined) s.capacity = capacities[s.id];
        rows.push(s);
      }
    }
  }
  return rows;
}

const at = (day, hm) => localStamp(fixtureDate(day), Number(hm.slice(0, 2)), Number(hm.slice(3)));
const sid = (kind, day, w) => slot(kind, fixtureDate(day), w).id;
const wf = (bags, care, address, pickup, ret) => ({service_id: 'wash_fold', items: [{item: 'bag', quantity: bags}], care, address_id: address, pickup_slot_id: pickup, return_slot_id: ret});
const dc = (items, address, pickup, ret) => ({service_id: 'dry_clean', items: Object.entries(items).map(([item, quantity]) => ({item, quantity})), care: null, address_id: address, pickup_slot_id: pickup, return_slot_id: ret});

// Custody steps inside the reserved windows: picked up 40 minutes into the pickup window, cleaning the next
// morning, ready that afternoon of the return day, out for delivery shortly before and delivered inside the return window.
function custody(order, pickupDay, returnDay, pickupWindow = STD, returnWindow = STD, from = 'picked_up') {
  const hm = (h, m) => String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  const steps = [['picked_up', at(pickupDay, hm(pickupWindow.start, 40))], ['cleaning', at(pickupDay + 1, '08:10')], ['ready', at(returnDay, '15:30')],
    ['dispatched', at(returnDay, hm(returnWindow.start - 1, 35))], ['delivered', at(returnDay, hm(returnWindow.start, 25))]];
  return steps.slice(steps.findIndex(s => s[0] === from)).map(([status, time]) => ({at: time, type: 'event', operation: 'order.progress', order, payload: {status}}));
}

function pastWindows(list) {
  return list.map(([kind, day, w]) => slot(kind, fixtureDate(day), w));
}

function smoke(kind) {
  if (kind === 'ordinary') {
    const ada = customer('acct-ada', 'Ada Vale', null, 'ada.vale@example.com', '(510) 555-0134', '2026-10-30T19:12:00-07:00');
    const home = {id: 'addr-ada-home', account_id: ada.id, label: 'Home', line1: '18 Bobbin Lane', city: 'Alameda', postal_code: '94501', instructions: 'Side gate, blue door.'};
    const studio = {id: 'addr-ada-studio', account_id: ada.id, label: 'Studio', line1: '4 Selvedge Court, Unit 2', city: 'Emeryville', postal_code: '94608', instructions: 'Buzz 2 at the street door.'};
    const base = smokeBase(ada, [home, studio]);
    base.slots = [...pastWindows([['pickup', 3, STD], ['return', 6, STD], ['pickup', 10, STD], ['return', 13, STD], ['pickup', 17, P19], ['return', 18, STD]]), ...futureWindows()];
    const actions = [
      {at: at(2, '12:00'), type: 'book', order: 'o1', choices: wf(1, 'scented', home.id, sid('pickup', 3, STD), sid('return', 6, STD))}, ...custody('o1', 3, 6),
      {at: at(9, '09:30'), type: 'book', order: 'o2', choices: dc({shirt: 2, pants: 1}, studio.id, sid('pickup', 10, STD), sid('return', 13, STD))}, ...custody('o2', 10, 13),
      {at: at(16, '19:05'), type: 'book', order: 'o3', choices: wf(2, 'hypoallergenic', home.id, sid('pickup', 17, P19), sid('return', 18, STD))}, ...custody('o3', 17, 18, P19),
      {at: at(23, '20:10'), type: 'quote', choices: dc({shirt: 3}, studio.id, sid('pickup', 27, STD), sid('return', 30, STD))},
      // The proposal's order-004: a Wash & Fold pickup on Nov 25, back the next evening with next-day rush.
      {at: at(24, '08:00'), type: 'book', order: 'o4', choices: wf(1, 'scented', home.id, sid('pickup', 25, P19), sid('return', 26, STD))},
      {at: at(24, '09:00'), type: 'book', order: 'o5', choices: dc({jacket: 1, casual_dress: 1}, studio.id, sid('pickup', 27, STD), sid('return', 30, STD))},
      {at: at(24, '10:00'), type: 'book', order: 'o6', choices: dc({coat: 1}, home.id, sid('pickup', 28, STD), sid('return', 32, STD))},
      {at: at(24, '18:30'), type: 'cancel', order: 'o6'}
    ];
    return {data: replay({base, accountId: ada.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor(base.accounts, ada.id)};
  }
  if (kind === 'delay') {
    const rosa = customer('acct-rosa', 'Rosa Imari', 'hypoallergenic', 'rosa.imari@example.com', '(510) 555-0158', '2026-10-12T08:30:00-07:00');
    const home = {id: 'addr-rosa-home', account_id: rosa.id, label: 'Home', line1: '61 Heron Steps', city: 'Berkeley', postal_code: '94703', instructions: 'Leave with the concierge after 6 PM.'};
    const work = {id: 'addr-rosa-work', account_id: rosa.id, label: 'Work', line1: '200 Quay Street, Floor 3', city: 'Oakland', postal_code: '94607', instructions: 'Reception closes at 7 PM.'};
    const base = smokeBase(rosa, [home, work]);
    base.slots = [...pastWindows([['pickup', 3, STD], ['return', 6, STD], ['pickup', 10, P19], ['return', 14, STD], ['pickup', 23, P19], ['return', 24, STD]]), ...futureWindows()];
    const actions = [
      {at: at(2, '18:15'), type: 'book', order: 'o1', choices: wf(1, 'hypoallergenic', home.id, sid('pickup', 3, STD), sid('return', 6, STD))}, ...custody('o1', 3, 6),
      {at: at(9, '07:50'), type: 'book', order: 'o2', choices: dc({shirt: 3}, work.id, sid('pickup', 10, P19), sid('return', 14, STD))}, ...custody('o2', 10, 14, P19),
      {at: at(22, '11:00'), type: 'book', order: 'o3', choices: wf(3, 'hypoallergenic', home.id, sid('pickup', 23, P19), sid('return', 24, STD))},
      {at: at(23, '19:50'), type: 'event', operation: 'order.progress', order: 'o3', payload: {status: 'picked_up'}},
      {at: at(24, '07:45'), type: 'event', operation: 'order.progress', order: 'o3', payload: {status: 'cleaning'}},
      {at: at(24, '08:00'), type: 'book', order: 'o4', choices: wf(1, 'hypoallergenic', home.id, sid('pickup', 25, STD), sid('return', 26, STD))},
      {at: at(24, '09:00'), type: 'event', operation: 'order.delay', order: 'o3', payload: {earliest_return_at: at(26, '19:00'), reason: 'extra_rinse_cycle'}},
      {at: at(24, '09:15'), type: 'book', order: 'o5', choices: dc({skirt: 2}, home.id, sid('pickup', 27, STD), sid('return', 30, STD))},
      {at: at(24, '12:00'), type: 'amend', order: 'o5', choices: {return_slot_id: sid('return', 31, STD)}},
      {at: at(24, '21:00'), type: 'book', order: 'o6', choices: dc({shirt: 4, pants: 2}, work.id, sid('pickup', 28, STD), sid('return', 31, P19))}
    ];
    return {data: replay({base, accountId: rosa.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor(base.accounts, rosa.id)};
  }
  if (kind === 'boundary') {
    const theo = customer('acct-theo', 'Theo Lindqvist', 'scented', 'theo.lindqvist@example.com', '(650) 555-0171', '2026-09-21T20:40:00-07:00');
    const wren = customer('acct-wren', 'Wren Calder', null, 'wren.calder@example.com', '(650) 555-0177', '2026-11-02T09:05:00-08:00');
    const home = {id: 'addr-theo-home', account_id: theo.id, label: 'Home', line1: '9 Weir Close', city: 'San Mateo', postal_code: '94401', instructions: 'Ring twice.'};
    const flat = {id: 'addr-theo-flat', account_id: theo.id, label: 'Weekday flat', line1: '33 Mill Race, Apt 5C', city: 'Redwood City', postal_code: '94063', instructions: 'Parcel shelf in lobby.'};
    const wrenHome = {id: 'addr-wren-home', account_id: wren.id, label: 'Home', line1: '12 Weir Close', city: 'San Mateo', postal_code: '94401', instructions: ''};
    const base = smokeBase(theo, [home, flat], [wren], [wrenHome]);
    // Capacity cases: the Priority Windows hold one order each (pickup-1126-1900-2000 is taken by the neighbour,
    // pickup-1127-1900-2000 has its last place left); return-1129-2000-2200 is cut to one place for contention.
    base.slots = [...pastWindows([['pickup', 3, STD], ['return', 6, STD], ['pickup', 10, STD], ['return', 13, STD], ['pickup', 17, STD], ['return', 18, STD], ['return', 20, STD]]),
      ...futureWindows({'return-1129-2000-2200': 1})];
    const actions = [
      {at: at(2, '08:30'), type: 'book', order: 'o1', choices: wf(2, 'scented', home.id, sid('pickup', 3, STD), sid('return', 6, STD))}, ...custody('o1', 3, 6),
      {at: at(9, '12:10'), type: 'book', order: 'o2', choices: dc({shirt: 5, pants: 2}, flat.id, sid('pickup', 10, STD), sid('return', 13, STD))}, ...custody('o2', 10, 13),
      {at: at(16, '08:00'), type: 'book', order: 'o3', choices: wf(1, 'scented', home.id, sid('pickup', 17, STD), sid('return', 18, STD))}, ...custody('o3', 17, 18),
      {at: at(16, '10:00'), type: 'book', order: 'o4', choices: dc({coat: 1}, home.id, sid('pickup', 17, STD), sid('return', 20, STD))},
      // Cancelled after the 6 PM pickup cutoff: free, as every cancellation before pickup.
      {at: at(17, '18:30'), type: 'cancel', order: 'o4'},
      {at: at(24, '07:30'), type: 'book', order: 'o5', choices: wf(1, 'scented', home.id, sid('pickup', 25, STD), sid('return', 26, STD))},
      {at: at(24, '11:20'), type: 'book', order: 'o6', choices: dc({shirt: 2, jacket: 1, tie_scarf: 1}, flat.id, sid('pickup', 28, STD), sid('return', 32, STD))},
      {at: at(24, '15:00'), type: 'book', order: 'w1', as: wren.id, choices: wf(2, 'scented', wrenHome.id, sid('pickup', 26, P19), sid('return', 27, STD))},
      {at: at(25, '09:00'), type: 'event', operation: 'slot.close', payload: {slot_id: sid('pickup', 25, STD), reason: 'route_closure'}}
    ];
    return {data: replay({base, accountId: theo.id, actions, until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor([theo], theo.id)};
  }
  if (kind === 'signup') {
    // A first-time customer who has not signed up yet: no email, password or address, and no orders. The website
    // opens signed out and Sign up registers them (src/operations.cjs).
    const noor = {id: 'acct-noor', name: 'Noor Haddad', email: null, phone: null, preferred_detergent: null, registered_at: null, login: null};
    const base = smokeBase(noor, []);
    base.slots = futureWindows();
    return {data: replay({base, accountId: noor.id, actions: [], until: instant(FIXTURE_CLOCK)}).data, binding: bindingFor(base.accounts, noor.id)};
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
// Provider-wide closures (fictional): announced two days ahead at 10:00.
const CLOSURES = {'2025-07-04': 'holiday', '2025-11-27': 'holiday', '2025-12-25': 'holiday', '2026-01-21': 'storm_warning',
  '2026-03-11': 'van_maintenance', '2026-07-03': 'holiday', '2026-09-16': 'van_maintenance', '2026-11-26': 'holiday', '2026-12-25': 'holiday'};
const VACATIONS = [['2025-08-11', '2025-08-24'], ['2025-12-20', '2026-01-02'], ['2026-06-15', '2026-06-28']];
// Seasonal garments by quarter (winter, spring, summer, autumn), from the Dry Cleaning price list.
const SEASON_ITEMS = [['coat', 'jacket', 'sweater', 'pants', 'shirt', 'blouse'], ['jacket', 'shirt', 'pants', 'skirt', 'blouse', 'vest'],
  ['casual_dress', 'skirt', 'shirt', 'shorts', 'polo', 'pants'], ['jacket', 'shirt', 'pants', 'coat', 'sweater', 'formal_dress']];
// Household and accessory items: a bedding refresh in spring and autumn (table linens are added before the holidays).
const BEDDING = ['comforter', 'duvet_cover', 'sheets', 'blanket', 'pillowcase', 'bath_mat'];
const DELAY_REASONS = ['stain_treatment', 'extra_drying_time', 'equipment_maintenance', 'pressing_backlog'];

const dateOf = stamp => stamp.slice(0, 10);
// Sheets and Blanket were one item ("Sheets/Blanket") until the price list split them in January 2026.
const offeredAt = (item, at) => {
  const rates = bookAt(at)?.rates || {};
  if (Number.isSafeInteger(rates[item])) return item;
  if ((item === 'sheets' || item === 'blanket') && Number.isSafeInteger(rates.sheets_blanket)) return 'sheets_blanket';
  return null;
};

function evaluationPlan() {
  const rand = mulberry32(RANDOM_SEED);
  const pick = list => list[Math.floor(rand() * list.length)];
  const chance = p => rand() < p;
  const between = (a, b) => a + Math.floor(rand() * (b - a + 1));
  const lena = customer('acct-lena', 'Lena Ortiz', 'hypoallergenic', 'lena.ortiz@example.com', '(415) 555-0123', '2024-12-29T20:05:00-08:00');
  const home = {id: 'addr-lena-home', account_id: lena.id, label: 'Home', line1: '221 Tidewater Row, Apt 3B', city: 'San Francisco', postal_code: '94110', instructions: 'Concierge desk accepts parcels after 6 PM.'};
  const partner = {id: 'addr-lena-quarry', account_id: lena.id, label: "Sam's place", line1: '7 Quarry Mews', city: 'Oakland', postal_code: '94610', instructions: 'Leave by the green door.'};
  const windows = new Map();
  const use = new Map();
  const win = (kind, date, w) => {
    const s = slot(kind, date, w, 'long');
    if (!windows.has(s.id)) windows.set(s.id, s);
    return windows.get(s.id);
  };
  const free = s => (use.get(s.id) || 0) < s.capacity;
  const take = s => use.set(s.id, (use.get(s.id) || 0) + 1);
  const closedAt = date => CLOSURES[date] ? localStamp(addDays(date, -2), 10) : null;
  const usable = (s, when) => free(s) && !(CLOSURES[dateOf(s.start)] && instant(when) >= instant(closedAt(dateOf(s.start))));
  const actions = [];
  const book = (stamp, rest) => actions.push({at: stamp, ...rest});
  // Every closure is a provider event on all windows of that date.
  for (const [date, reason] of Object.entries(CLOSURES)) {
    for (const kind of ['pickup', 'return']) for (const w of WINDOWS) actions.push({at: closedAt(date), type: 'event', operation: 'slot.close', payload: {slot_id: win(kind, date, w).id, reason}});
  }

  // Lena mostly books the standard 8–10 PM window; some evenings she pays for a 1-hour Priority Window,
  // usually the early 7–8 PM one.
  const pickWindow = () => chance(0.72) ? STD : chance(0.7) ? P19 : pick([P20, P21]);
  // Standard turnaround is 3–4 days: the return is on the evening 3 days after the pickup date, or 4 when she
  // picks a later day; Wash & Fold can come back the next evening as a rush.
  function returnFor(service, pickup, earliest, when, {extraDay = false, rush = false, prefer = STD} = {}) {
    const days = service === 'wash_fold' && rush ? 1 : extraDay ? 4 : 3;
    const floor = Math.max(earliest, instant(localStamp(addDays(dateOf(pickup.start), days), 0)));
    for (let d = 0; d < 8; d++) {
      const date = addDays(localDate(floor), d);
      for (const w of [prefer, ...WINDOWS.filter(x => x !== prefer)]) {
        const s = win('return', date, w);
        if (instant(s.start) >= floor && usable(s, when)) return s;
      }
    }
    throw new Error('No return window');
  }
  function itemsFor(service, bookAt, season, flexOffered, routine) {
    if (routine) return routine();
    if (service === 'wash_fold') return flexOffered && chance(0.45) ? [{item: 'flex_bag', quantity: 1}] : [{item: 'bag', quantity: pick([1, 1, 1, 1, 2])}];
    const chosen = [...new Set([pick(season), pick(season), ...(chance(0.4) ? [pick(season)] : [])])];
    return chosen.map(item => ({item, quantity: item === 'shirt' ? between(2, 5) : between(1, 2)}));
  }

  let n = 0;
  function order(service, pickupDate, w, routine = null) {
    const ref = 'L' + (++n);
    let pickup = win('pickup', pickupDate, w);
    const bookAt = chance(0.55) ? localStamp(addDays(pickupDate, -1), between(7, 21), between(0, 11) * 5)
      : localStamp(pickupDate, between(7, w.start - 3), between(0, 11) * 5);
    if (!usable(pickup, bookAt)) pickup = win('pickup', pickupDate, w === STD ? P19 : STD);
    if (!usable(pickup, bookAt)) return null;
    const rush = service === 'wash_fold' && chance(0.3);
    const prefer = pickWindow();
    let ret = returnFor(service, pickup, 0, bookAt, {extraDay: chance(0.35), rush, prefer});
    take(pickup); take(ret);
    const month = Number(pickupDate.slice(5, 7));
    const season = SEASON_ITEMS[Math.floor((month % 12) / 3)];
    // The Flex bag exists from the first price book that prices it (April 2026).
    const flexOffered = EVAL_BOOKS.some(b => b.rates.flex_bag && instant(b.effective_at) <= instant(bookAt));
    const items = itemsFor(service, bookAt, season, flexOffered, routine);
    const care = service === 'wash_fold' ? (chance(0.88) ? 'hypoallergenic' : 'scented') : null;
    const address = service === 'dry_clean' && chance(0.25) ? partner.id : home.id;
    const choices = {service_id: service, items, care, address_id: address, pickup_slot_id: pickup.id, return_slot_id: ret.id};
    book(bookAt, {type: 'book', order: ref, choices});
    const cutoff = instant(pickup.start) - 2 * HOUR;
    // Cancellations are free until pickup, so some come after the 2-hour cutoff too.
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
        const moved = win('pickup', addDays(dateOf(pickup.start), 1), WINDOWS.find(x => x.type === pickup.type && localStamp(dateOf(pickup.start), x.start) === pickup.start) || STD);
        if (usable(moved, when)) {
          const patch = {pickup_slot_id: moved.id};
          pickup = moved; take(moved);
          const earliest = instant(localStamp(addDays(dateOf(moved.start), rush ? 1 : 3), 0));
          if (instant(ret.start) < earliest) { ret = returnFor(service, moved, 0, when, {rush, prefer}); take(ret); patch.return_slot_id = ret.id; }
          book(when, {type: 'amend', order: ref, choices: patch});
        }
      } else if (kind === 'return') {
        const later = returnFor(service, pickup, instant(ret.start) + 2 * HOUR, when, {rush, prefer});
        take(later); ret = later;
        book(when, {type: 'amend', order: ref, choices: {return_slot_id: later.id}});
      } else if (kind === 'care') {
        book(when, {type: 'amend', order: ref, choices: {care: care === 'scented' ? 'hypoallergenic' : 'scented'}});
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
        const moved = win('pickup', addDays(date, 1), STD);
        take(moved); pickup = moved;
        const patch = {pickup_slot_id: moved.id};
        if (instant(ret.start) < instant(localStamp(addDays(dateOf(moved.start), rush ? 1 : 3), 0)) || CLOSURES[dateOf(ret.start)]) {
          ret = returnFor(service, moved, 0, when, {rush, prefer}); take(ret); patch.return_slot_id = ret.id;
        }
        book(when, {type: 'amend', order: ref, choices: patch});
      } else {
        ret = returnFor(service, pickup, instant(ret.start), when, {rush, prefer}); take(ret);
        book(when, {type: 'amend', order: ref, choices: {return_slot_id: ret.id}});
      }
      delayable = false;
    }
    // Physical progress, optionally with a provider delay and the customer's rebooking.
    const span = (instant(pickup.end) - instant(pickup.start)) / MINUTE;
    const pickedUp = instant(pickup.start) + between(10, span - 10) * MINUTE;
    const cleaning = instant(localStamp(addDays(dateOf(pickup.start), 1), between(7, 9), between(0, 11) * 5));
    actions.push({at: iso(pickedUp), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'picked_up'}});
    actions.push({at: iso(cleaning), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'cleaning'}});
    if (delayable && chance(0.1)) {
      const delayAt = cleaning + between(60, 180) * MINUTE;
      const earliest = instant(ret.start) + between(18, 30) * HOUR;
      actions.push({at: iso(delayAt), type: 'event', operation: 'order.delay', order: ref, payload: {earliest_return_at: iso(earliest), reason: pick(DELAY_REASONS)}});
      const when = iso(delayAt + between(60, 240) * MINUTE);
      ret = returnFor(service, pickup, earliest, when, {rush, prefer}); take(ret);
      book(when, {type: 'amend', order: ref, choices: {return_slot_id: ret.id}});
    }
    const readyAt = Math.max(cleaning + 3 * HOUR, instant(localStamp(dateOf(ret.start), between(13, 16), between(0, 11) * 5)));
    const retSpan = (instant(ret.end) - instant(ret.start)) / MINUTE;
    actions.push({at: iso(readyAt), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'ready'}});
    actions.push({at: iso(instant(ret.start) - between(10, 40) * MINUTE), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'dispatched'}});
    actions.push({at: iso(instant(ret.start) + between(5, retSpan - 5) * MINUTE), type: 'event', operation: 'order.progress', order: ref, payload: {status: 'delivered'}});
    return ref;
  }

  // An item list for a Dry Cleaning order of household or accessory items, mapped to what the price book in effect offers.
  const household = (pool, bookAt, count) => () => [...new Set(Array.from({length: count}, () => pick(pool)))]
    .map(item => offeredAt(item, bookAt)).filter(Boolean).filter((item, i, all) => all.indexOf(item) === i)
    .map(item => ({item, quantity: item === 'napkin' ? between(6, 12) : item === 'pillowcase' ? between(2, 4) : 1}));

  const inVacation = date => VACATIONS.some(([a, b]) => date >= a && date <= b);
  for (let week = '2024-12-30'; week <= '2026-12-28'; week = addDays(week, 7)) {
    const wfDay = addDays(week, between(0, 6));
    if (wfDay >= '2025-01-02' && wfDay <= '2026-12-31' && !inVacation(wfDay) && chance(0.66)) order('wash_fold', wfDay, pickWindow());
    const dcDay = addDays(week, between(0, 4));
    if (dcDay >= '2025-01-02' && dcDay <= '2026-12-31' && !inVacation(dcDay) && chance(0.33)) order('dry_clean', dcDay, pickWindow());
    const month = Number(week.slice(5, 7));
    // Bedding in spring and autumn, a few times a year.
    const hhDay = addDays(week, between(1, 5));
    if ([3, 4, 9, 10].includes(month) && hhDay >= '2025-01-02' && hhDay <= '2026-12-31' && !inVacation(hhDay) && chance(0.22)) {
      const at = localStamp(addDays(hhDay, -1), 19);
      order('dry_clean', hhDay, STD, household(BEDDING, at, between(1, 3)));
    }
    if (chance(0.08)) {
      const day = addDays(week, between(2, 6));
      const quoteAt = localStamp(addDays(day, -2), between(8, 21), between(0, 11) * 5);
      const pickup = win('pickup', day, STD);
      if (day >= '2025-01-02' && day <= '2026-12-31' && usable(pickup, quoteAt)) {
        const item = pick(SEASON_ITEMS[Math.floor((Number(day.slice(5, 7)) % 12) / 3)]);
        const ret = returnFor('dry_clean', pickup, 0, quoteAt);
        actions.push({at: quoteAt, type: 'quote', choices: {service_id: 'dry_clean', items: [{item, quantity: between(1, 3)}], care: null,
          address_id: home.id, pickup_slot_id: pickup.id, return_slot_id: ret.id}});
      }
    }
  }
  // Table linens before the holidays, once a year: a tablecloth and a set of napkins.
  for (const day of ['2025-12-04', '2026-11-18']) {
    order('dry_clean', day, STD, () => [{item: 'tablecloth', quantity: 1}, {item: 'napkin', quantity: between(6, 12)}]);
  }
  // Monthly routine: a batch of work shirts (and sometimes pants, and a suit with a tie in winter) early in each
  // month, skipped during travel.
  for (let m = 0; m < 24; m++) {
    const first = new Date(Date.UTC(2025, m, 3, 12)).toISOString().slice(0, 10);
    const day = addDays(first, between(0, 4));
    const winter = [12, 1, 2].includes(Number(day.slice(5, 7)));
    if (!inVacation(day)) {
      order('dry_clean', day, STD, () => [{item: 'shirt', quantity: between(4, 7)}, ...(chance(0.45) ? [{item: 'pants', quantity: between(1, 2)}] : []),
        ...(winter && chance(0.5) ? [{item: 'suit', quantity: 1}, {item: 'tie_scarf', quantity: between(1, 2)}] : [])]);
    }
  }
  // One booking spans the dataset boundary: collected on Dec 31, finished by staged events.
  order('wash_fold', '2026-12-31', STD);
  // Advertised windows after the history clock, available to Tasks that start from the full history.
  for (let d = 0; d < 7; d++) for (const kind of ['pickup', 'return']) for (const w of WINDOWS) win(kind, addDays('2027-01-01', d), w);
  const base = {account_id: lena.id, provider: PROVIDER, accounts: [lena], addresses: [home, partner], services: structuredClone(SERVICES), items: structuredClone(ITEMS),
    service_areas: structuredClone(SERVICE_AREAS), pricebooks: structuredClone(EVAL_BOOKS), slots: [...windows.values()].sort((a, b) => instant(a.start) - instant(b.start) || a.id.localeCompare(b.id)),
    quotes: [], orders: [], notices: [], invoices: [], session: {...SESSION}};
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
  for (const [kind, name] of [['ordinary', 'minimal'], ['delay', 'delay'], ['boundary', 'boundary'], ['signup', 'new-customer']]) {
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
  // The declared example event for the default seed (app:verify applies it): the first provider event staged after the
  // evaluation clock, the in-progress order going into cleaning on New Year's Day.
  files['examples/scenario.json'] = pretty(full.staged[0]);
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

module.exports = {smoke, evaluation, evaluationPlan, outputs, GENERATOR_VERSION, RANDOM_SEED, FIXTURE_CLOCK, EVALUATION_CLOCK, CLOSURES, VACATIONS, EVAL_BOOKS, DEMO_PASSWORD};
