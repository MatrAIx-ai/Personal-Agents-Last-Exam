'use strict';
// Scenario packs (household, care, school), produced by running Curbline itself.
//
// A pack is a plan: the rides an account's people would book over 2025-2026, when and how they booked
// them, and what then happened (flight changes, dispatch, ETA updates, waiting, cancellations, tips,
// shares, expense memos, support cases, zone surges). `simulate` replays the plan in time order through
// Curbline's own tools and event handlers, with the clock set to each step's time, so every booking,
// ledger entry, share, case, notification and history line is what the App itself records.
// Replaying only the steps up to a clock gives a consistent pack for that clock (`packAt`).
const crypto = require('node:crypto');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const {render, instantOf, parts, ms, addDays} = require('../src/time.cjs');
const {POLICY, FEES} = require('../src/catalog.cjs');
const {compile} = require('../tests/schema-validator.cjs');
const W = require('./world.cjs');
const {TZ, MIN, DAY, NOW, SEED, drivers} = W;

// Seeds keep the notification records of the last 30 days before the clock (older ones are left out of
// the seed to stay under the 300 KB seed limit; the App itself keeps every record it creates).
const NOTIFICATION_DAYS = 30;
const HISTORY_FLOOR = ms('2025-01-01T00:00:00-05:00');
const eventValid = compile(require('../schemas/events.schema.json'), path.resolve(__dirname, '../schemas'));

// ---- randomness ----
function rng(seed) {
  const u = W.prng(seed);
  return {
    u, chance: p => u() < p, int: (a, b) => a + Math.floor(u() * (b - a + 1)), pick: list => list[Math.floor(u() * list.length)],
    weighted(pairs) { const total = pairs.reduce((s, p) => s + p[1], 0); let x = u() * total; for (const [v, w] of pairs) if ((x -= w) < 0) return v; return pairs[pairs.length - 1][0]; },
    normal() { return Math.sqrt(-2 * Math.log(1 - u())) * Math.cos(2 * Math.PI * u()); }
  };
}
const digest = text => crypto.createHash('sha256').update(text).digest('hex');

// ---- calendar ----
const at = (date, hhmm) => instantOf(date, hhmm, TZ);
const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dow = date => new Date(date + 'T12:00:00Z').getUTCDay();
const weekday = date => dow(date) > 0 && dow(date) < 6;
function* dates(from, to) { for (let d = from; d <= to; d = addDays(d, 1)) yield d; }
const dateOf = t => parts(t, TZ).date;
const minuteOf = t => { const p = parts(t, TZ); return p.hour * 60 + p.minute; };
const inRange = (d, [a, b]) => d >= a && d <= b;
const HOLIDAYS = new Set(['2025-01-01', '2025-01-20', '2025-02-17', '2025-05-26', '2025-06-19', '2025-07-04', '2025-09-01', '2025-11-27',
  '2025-11-28', '2025-12-25', '2026-01-01', '2026-01-19', '2026-02-16', '2026-05-25', '2026-06-19', '2026-07-03', '2026-09-07', '2026-11-26', '2026-11-27']);
// The fictional Ashford school calendar (terms and breaks).
const SCHOOL = {terms: [['2025-01-06', '2025-06-20'], ['2025-09-03', '2026-06-19'], ['2026-09-02', '2026-12-18']],
  breaks: [['2025-02-17', '2025-02-21'], ['2025-04-14', '2025-04-18'], ['2025-11-26', '2025-11-28'], ['2025-12-22', '2026-01-02'],
    ['2026-02-16', '2026-02-20'], ['2026-04-13', '2026-04-17'], ['2026-11-25', '2026-11-27']]};
const schoolDay = d => weekday(d) && !HOLIDAYS.has(d) && SCHOOL.terms.some(t => inRange(d, t)) && !SCHOOL.breaks.some(b => inRange(d, b));

// City-wide weather: wet days by month, snow in winter. Some snow days close the schools.
const WET = {1: .13, 2: .12, 3: .1, 4: .1, 5: .07, 6: .06, 7: .07, 8: .06, 9: .06, 10: .07, 11: .1, 12: .12};
const WEATHER = new Map(), SNOW_CLOSED = new Set();
{
  const r = rng(SEED + 90);
  for (const d of dates('2025-01-01', '2026-12-31')) {
    const m = +d.slice(5, 7);
    if (d >= '2026-12-01') continue; // the scenario days are dry
    if (r.chance(WET[m])) WEATHER.set(d, (m <= 3 || m === 12) && r.chance(.45) ? 'snow' : 'rain');
    if (WEATHER.get(d) === 'snow' && r.chance(.4)) SNOW_CLOSED.add(d);
  }
}

// Zone surges (market.updated events): wet weekday rush hours, Riverside Arena nights, Sunday-evening
// airport rushes, Thanksgiving eve, July 4 fireworks and New Year's Eve. One calendar for the whole city.
const CITY = ['z-harbor', 'z-midtown', 'z-elm', 'z-riverside', 'z-westfield', 'z-oakridge'];
const SURGES = (() => {
  const r = rng(SEED + 91), eps = [];
  const add = (zone, start, end, m) => eps.push({zone, start, end, m: Math.round(m * 20) / 20});
  for (const [d, kind] of WEATHER) {
    if (!weekday(d) || HOLIDAYS.has(d)) continue;
    for (const z of CITY.filter(() => r.chance(kind === 'snow' ? .8 : .5))) {
      const base = kind === 'snow' ? 1.35 : 1.15;
      add(z, at(d, hm(395 + r.int(0, 6) * 5)), at(d, hm(560 + r.int(0, 6) * 5)), base + r.u() * .35);
      if (r.chance(.8)) add(z, at(d, hm(955 + r.int(0, 6) * 5)), at(d, hm(1125 + r.int(0, 6) * 5)), base + r.u() * .3);
    }
  }
  for (const d of dates('2025-01-01', '2026-11-30')) {
    if ((dow(d) === 5 || dow(d) === 6) && r.chance(.22)) add('z-riverside', at(d, hm(1300 + r.int(0, 4) * 5)), at(d, hm(1395 + r.int(0, 4) * 5)), 1.3 + r.u() * .4);
    if (dow(d) === 0 && r.chance(.3)) add('z-ngi', at(d, hm(1020 + r.int(0, 6) * 5)), at(d, hm(1230 + r.int(0, 4) * 5)), 1.2 + r.u() * .2);
  }
  for (const d of ['2025-11-26', '2026-11-25']) for (const z of ['z-ngi', 'z-bfa']) add(z, at(d, '13:00'), at(d, '19:30'), 1.5);
  for (const d of ['2025-07-04', '2026-07-04']) for (const z of ['z-harbor', 'z-riverside']) add(z, at(d, '21:15'), at(d, '23:45'), 1.7);
  for (const z of CITY) { add(z, at('2025-01-01', '00:10'), at('2025-01-01', '02:30'), 1.9); add(z, at('2025-12-31', '22:30'), at('2026-01-01', '02:45'), 1.8); }
  eps.sort((a, b) => a.start - b.start || a.zone.localeCompare(b.zone));
  const last = {}, kept = [];
  for (const e of eps) { if (last[e.zone] !== undefined && e.start <= last[e.zone]) continue; kept.push(e); last[e.zone] = e.end; }
  return kept;
})();
const surgeAt = (zone, t) => SURGES.find(e => e.zone === zone && e.start <= t && t < e.end) || null;

// ---- the simulator ----
// A step is {t, what, run}. Steps run in time order (ties in plan order) with ctx.virtual_now = t.
function planner(name, seed) {
  const steps = [];
  let order = 0;
  return {name, r: rng(seed), steps, act(t, what, run) { steps.push({t, order: order++, what, run}); }};
}

function simulate(pack, cut) {
  const s = {data: pack.data, ids: {}, cases: {}, tokens: {}, shares: {}};
  const ctx = {app_id: 'curbline', role: 'agent', virtual_now: null, binding: pack.binding};
  s.call = (name, args) => { const out = plugin.handleTool({...ctx, role: 'agent'}, s.data, name, args); s.data = out.data; return out.result; };
  s.event = (id, operation, payload) => {
    const e = {event_id: id, at: ctx.virtual_now, operation, payload};
    if (!eventValid(e)) throw new Error('invalid event ' + JSON.stringify(e));
    s.data = plugin.applyEvent({...ctx, role: 'infra'}, s.data, e);
  };
  const market = SURGES.flatMap((e, i) => [
    {t: e.start, order: -2, what: 'surge start', run: () => s.event(`ev-mkt-${i + 1}-on`, 'market.updated', {zone_id: e.zone, multiplier: e.m})},
    {t: e.end, order: -1, what: 'surge end', run: () => s.event(`ev-mkt-${i + 1}-off`, 'market.updated', {zone_id: e.zone, multiplier: 1})}]);
  const steps = [...pack.steps, ...market].filter(x => x.t <= cut).sort((a, b) => a.t - b.t || a.order - b.order);
  for (const x of steps) {
    ctx.virtual_now = render(x.t, TZ);
    try { x.run(s); } catch (e) { e.message = `${pack.name}: ${x.what} at ${ctx.virtual_now}: ${e.message}`; throw e; }
  }
  if (s.data.ignored_events.length) throw new Error(pack.name + ': events were ignored: ' + JSON.stringify(s.data.ignored_events));
  // Messaging delivered each notification to a bound Mail account a few seconds after it was recorded.
  const from = cut - NOTIFICATION_DAYS * DAY;
  s.data.notifications = s.data.notifications.filter(n => ms(n.created_at) >= from);
  for (const n of s.data.notifications) {
    const h = digest(n.notification_id), recorded = ms(n.created_at) + (2 + parseInt(h.slice(0, 4), 16) % 40) * 1000;
    if (n.status !== 'pending_delivery' || recorded > cut) continue;
    n.status = 'delivered';
    n.outcome = {status: 'committed', code: null, stop_run: false, router_event_id: 'router-' + h.slice(4, 36), recorded_at: render(recorded, TZ)};
  }
  return s;
}

// ---- rides ----
const placeOf = (data, id) => data.places.find(p => p.place_id === id);
const travelOf = (data, a, b) => data.travel.find(t => t.from_zone === a.zone_id && t.to_zone === b.zone_id);
const bandAt = t => { const m = minuteOf(t); return m >= 1320 || m < 390 ? 'night' : (m >= 390 && m < 570) || (m >= 960 && m < 1140) ? 'peak' : 'offpeak'; };
const VANS = drivers.map((d, i) => i).filter(i => drivers[i].vehicle.make_model === 'Wheelchair van');
const CARS = drivers.map((d, i) => i).filter(i => !VANS.includes(i));

// When a person books: returns the booking instant for a pickup.
function bookedAt(r, pickup, style) {
  const d = dateOf(pickup);
  let t;
  if (style === 'morning_of') t = pickup - r.int(35, 95) * MIN;
  else if (style === 'same_day') t = at(d, hm(r.weighted([[r.int(450, 560), 1], [r.int(720, 810), 2], [r.int(900, 1080), 3]])));
  else if (style === 'evening_before') t = at(addDays(d, -1), hm(r.int(1155, 1380)));
  else if (style === 'days_ahead') t = at(addDays(d, -r.int(2, 9)), hm(r.weighted([[r.int(520, 710), 3], [r.int(720, 820), 2], [r.int(840, 1050), 3], [r.int(1140, 1360), 3]])));
  else t = style; // an explicit instant
  t += r.int(0, 59) * 1000;
  return Math.max(Math.min(t, pickup - r.int(32, 50) * MIN), pickup - 29 * DAY, HISTORY_FLOOR + 7 * 60 * MIN);
}
// Seconds between the quote and the booking: usually one or two minutes, never past the 10-minute quote.
const quoteGap = r => Math.min(540, Math.max(20, Math.round(Math.exp(Math.log(95) + .65 * r.normal())))) * 1000;

// Tips: a preset percentage, whole dollars, or rounding the total up; paid at drop-off, that evening or next day.
function tipCents(r, style, total) {
  if (style === 'preset') return Math.round(total * r.pick([.15, .15, .18, .2, .2, .25]));
  if (style === 'round') { const up = Math.ceil(total / 500) * 500; return up - total < 150 ? up - total + 500 : up - total; }
  return 100 * Math.max(2, Math.min(15, Math.round(total * r.pick([.12, .15, .2]) / 100) + r.int(-1, 1)));
}
function tipTime(r, done) {
  const roll = r.u(), d = dateOf(done);
  if (roll < .45) return done + r.int(1, 18) * MIN + r.int(0, 59) * 1000;
  if (roll < .8) { const evening = at(d, hm(r.int(1170, 1365))); return (evening > done + 30 * MIN ? evening : done + r.int(60, 200) * MIN) + r.int(0, 59) * 1000; }
  return at(addDays(d, 1), hm(r.int(450, 760))) + r.int(0, 59) * 1000;
}

// Adds the steps for one ride. Spec fields: key, from, to, pickup (instant), option, passengers, bags,
// child_seats, rider, method, notes, booked (style or instant), outcome ('completed', 'cancelled',
// 'no_show', 'upcoming'), cancel {at, reason}, flight {carrier, number, sched, landed, place},
// buffer, tip (style or null), tolls, memo, share {person, scope, until_after_min, at, revoke_after_min},
// support {reason, note, outcome, note_back, refund_cents}, change {at, pickup}, reassign, detour, long_wait.
function ride(P, data, spec) {
  const r = P.r, key = spec.key, pickupPlace = placeOf(data, spec.from), dropPlace = placeOf(data, spec.to);
  if (!pickupPlace || !dropPlace) throw new Error('unknown place in ' + key);
  const tr = travelOf(data, pickupPlace, dropPlace), f = spec.flight;
  const buffer = f ? spec.buffer ?? POLICY.default_buffer_min : null;
  const requested = f ? f.sched + buffer * MIN : spec.pickup;
  const created = bookedAt(r, requested, spec.booked), quoted = created - quoteGap(r);
  const id = s => s.ids[key];
  const flightKey = f ? {carrier: f.carrier, number: f.number, local_date: dateOf(f.sched)} : null;
  const request = () => ({pickup_place_id: spec.from, dropoff_place_id: spec.to, pickup_at: render(requested, TZ), option: spec.option,
    passengers: spec.passengers, bags: spec.bags, child_seats: spec.child_seats || 0, ...(f ? {flight: flightKey, pickup_buffer_min: buffer} : {})});
  if (f) {
    P.act(quoted - 1000, key + ' flight known', s => {
      if (!s.data.flights.some(x => x.carrier === f.carrier && x.number === f.number && x.local_date === flightKey.local_date)) s.data.flights.push(W.flight(f.carrier, f.number, flightKey.local_date, render(f.sched, TZ), f.place));
    });
  }
  P.act(quoted, key + ' quote', s => {
    const q = s.call('curbline.rides.quote', request()).quote;
    if (!q.available) throw new Error('no vehicle for ' + key + ': ' + JSON.stringify(q.alternatives));
    s.tokens[key] = q.quote_token;
  });
  P.act(created, key + ' book', s => {
    const args = t => ({quote_token: t, payment_method_id: spec.method, rider_person_id: spec.rider, ...(spec.notes ? {notes: spec.notes} : {})});
    try { s.ids[key] = s.call('curbline.bookings.create', args(s.tokens[key])).booking_id; } catch (e) {
      if (!['quote_stale', 'quote_expired'].includes(e.code)) throw e;
      s.ids[key] = s.call('curbline.bookings.create', args(s.call('curbline.rides.quote', request()).quote.quote_token)).booking_id; // re-quoted, as a person would
    }
  });
  if (spec.outcome === 'upcoming') return {created};
  let pickup = requested;
  if (spec.change) {
    const c = spec.change;
    P.act(c.at, key + ' change', s => {
      const preview = s.call('curbline.bookings.preview_change', {booking_id: id(s), changes: {pickup_at: render(c.pickup, TZ)}});
      s.call('curbline.bookings.update', {booking_id: id(s), change_token: (preview.preview || preview).change_token});
    });
    pickup = c.pickup;
  }
  let flightDone = created;
  if (f) {
    const shift = f.landed - f.sched;
    if (Math.abs(shift) >= 12 * MIN) {
      const told = Math.max(Math.min(f.landed, f.sched) - r.int(70, 190) * MIN, created + 5 * MIN);
      P.act(told, key + ' flight estimate', s => s.event(`ev-${key}-fl1`, 'flight.status_changed', {flight: flightKey, status: shift > 0 ? 'delayed' : 'early',
        scheduled_arrival: render(f.sched, TZ), estimated_arrival: render(f.landed, TZ), arrival_place_id: f.place}));
      pickup = f.landed + buffer * MIN;
    }
    if (spec.outcome !== 'cancelled' || spec.cancel.at > f.landed) {
      P.act(f.landed, key + ' landed', s => s.event(`ev-${key}-fl2`, 'flight.status_changed', {flight: flightKey, status: 'landed',
        scheduled_arrival: render(f.sched, TZ), estimated_arrival: render(f.landed, TZ), arrival_place_id: f.place, landed_at: render(f.landed, TZ)}));
    }
    flightDone = f.landed;
  }
  if (spec.share && spec.outcome !== 'cancelled') {
    const sh = spec.share;
    P.act(sh.at ?? created + r.int(1, 6) * MIN, key + ' share', s => {
      s.shares[key] = s.call('curbline.shares.create', {booking_id: id(s), person_id: sh.person, scope: sh.scope, until: render(pickup + (sh.until_after_min || 180) * MIN, TZ)}).share_id;
    });
    if (sh.revoke_after_min) P.act(pickup + sh.revoke_after_min * MIN, key + ' revoke', s => s.call('curbline.shares.revoke', {share_id: s.shares[key]}));
  }
  if (spec.outcome === 'cancelled') {
    // Never before the booking existed, never after the pickup.
    const t = Math.min(Math.max(spec.cancel.at, created + r.int(8, 90) * MIN + r.int(0, 59) * 1000), pickup - 4 * MIN);
    P.act(t, key + ' cancel', s => s.call('curbline.bookings.cancel', {booking_id: id(s), reason: spec.cancel.reason}));
    return {created};
  }

  // Dispatch. Reservation drivers usually arrive a few minutes early; some arrive late.
  const offset = f ? r.int(-4, 6) : r.weighted([[r.int(-8, -1), 65], [r.int(0, 3), 25], [r.int(4, 12), 10]]);
  let arrive = pickup + offset * MIN + r.int(0, 59) * 1000;
  let assign = f ? Math.max(flightDone + r.int(1, 6) * MIN, arrive - r.int(20, 35) * MIN) : arrive - r.int(14, 42) * MIN;
  assign = Math.max(Math.min(assign, arrive - 6 * MIN), created + r.int(2, 5) * MIN); // dispatch starts after the booking
  if (arrive < assign + 6 * MIN) arrive = assign + r.int(6, 10) * MIN + r.int(0, 59) * 1000;
  const pool = spec.option === 'wheelchair_accessible' ? VANS : (spec.drivers || CARS);
  const driver = drivers[r.pick(pool)], eta0 = arrive + r.weighted([[r.int(-3, 3), 80], [r.int(-8, -4), 12], [r.int(4, 6), 8]]) * MIN;
  const toMinute = t => Math.round(t / MIN) * MIN;
  const ev = (suffix, operation, payload) => s => s.event(`ev-${key}-${suffix}`, operation, {booking_id: id(s), ...payload});
  if (spec.reassign) {
    const first = drivers[r.pick(pool.filter(i => drivers[i] !== driver))];
    P.act(assign - r.int(14, 20) * MIN, key + ' first driver', ev('dr0', 'dispatch.driver_assigned', {driver: first.driver, vehicle: first.vehicle, eta: render(toMinute(eta0), TZ)}));
    P.act(assign - r.int(3, 9) * MIN, key + ' driver cancelled', ev('dc', 'dispatch.driver_cancelled', {reason: r.pick(['vehicle_issue', 'traffic_delay', 'driver_unavailable']), reassign: true}));
  }
  P.act(assign, key + ' driver', ev('dr', 'dispatch.driver_assigned', {driver: driver.driver, vehicle: driver.vehicle, eta: render(toMinute(eta0), TZ)}));
  if (r.chance(.35)) {
    const later = assign + Math.floor((arrive - assign) * (.4 + r.u() * .4));
    P.act(later, key + ' eta', ev('eta', 'dispatch.eta_updated', {eta: render(toMinute(arrive + r.int(-2, 2) * MIN), TZ)}));
  }
  const point = pickupPlace.kind === 'airport_terminal' ? `${pickupPlace.name}, rideshare pickup, door ${r.int(1, 9)}` : spec.pickup_point || pickupPlace.name;
  P.act(arrive, key + ' arrived', ev('ar', 'dispatch.driver_arrived', {arrived_at: render(arrive, TZ), pickup_point: point}));
  let freeEnd = Math.max(arrive, pickup) + POLICY.free_wait_min * MIN;
  if (f) freeEnd = Math.max(freeEnd, f.landed + POLICY.airport_free_wait_after_landing_min * MIN);
  if (spec.outcome === 'no_show') {
    const t = freeEnd + r.int(5, 9) * MIN;
    P.act(t, key + ' no-show', ev('ns', 'trip.rider_no_show', {at: render(t, TZ)}));
    return {created};
  }
  const delay = spec.long_wait ? r.int(11, 16) : r.weighted([[r.int(0, 3), 70], [r.int(4, 7), 22], [r.int(8, 15), 8]]);
  const start = f ? Math.max(arrive + MIN, f.landed + r.int(18, 45) * MIN) + r.int(0, 59) * 1000 : Math.max(arrive, pickup) + delay * MIN + r.int(0, 59) * 1000;
  const wet = WEATHER.get(dateOf(start)), slow = wet === 'snow' ? 1.35 : wet === 'rain' ? 1.15 : 1;
  const duration = Math.max(4, Math.round(tr.minutes[bandAt(start)] * slow * Math.exp(.12 * r.normal()) * (spec.detour ? 1.35 : 1)));
  const km = Math.round(tr.km * (.96 + r.u() * .1) * (spec.detour ? 1.3 : 1) * 10) / 10, done = start + duration * MIN;
  const tolls = spec.tolls && r.chance(.6) ? r.pick([325, 375, 375, 650]) : 0;
  P.act(start, key + ' start', ev('st', 'trip.started', {started_at: render(start, TZ)}));
  P.act(done, key + ' done', ev('cp', 'trip.completed', {started_at: render(start, TZ), completed_at: render(done, TZ), distance_km: km, duration_min: duration, tolls_cents: tolls}));
  if (spec.tip) {
    const t = Math.min(tipTime(r, done), done + (POLICY.tip_window_hours * 60 - 5) * MIN), style = spec.tip;
    const sub = r.u();
    P.act(t, key + ' tip', s => {
      const b = s.data.bookings.find(x => x.booking_id === id(s)), total = b.fare.fare_cents + b.wait_fee_cents + b.trip.tolls_cents;
      s.call('curbline.trips.tip', {booking_id: id(s), amount_cents: tipCents(rng(Math.floor(sub * 1e9)), style, total)});
    });
  }
  if (spec.memo) {
    P.act(done + r.int(1, 4) * DAY + r.int(-120, 240) * MIN, key + ' expense', s => s.call('curbline.trips.set_expense', {booking_id: id(s), profile: 'business', memo: spec.memo}));
  }
  if (spec.support) {
    const c = spec.support, opened = done + r.int(2, 30) * 60 * MIN, resolved = opened + r.int(20, 60) * 60 * MIN;
    P.act(opened, key + ' support', s => { s.cases[key] = s.call('curbline.support.open', {booking_id: id(s), reason: c.reason, note: c.note}).case_id; });
    P.act(resolved, key + ' resolved', s => s.event(`ev-${key}-sr`, 'support.resolved', {case_id: s.cases[key], outcome: c.outcome,
      ...(c.outcome === 'resolved_adjusted' ? {adjustment_cents: -(c.refund_cents ?? s.data.bookings.find(b => b.booking_id === id(s)).wait_fee_cents)} : {}), note: c.note_back}));
    if (c.outcome === 'resolved_adjusted') {
      const settled = resolved + r.int(2, 5) * DAY;
      P.act(settled, key + ' refund', s => s.event(`ev-${key}-rf`, 'payment.refund_settled', {
        ledger_entry_id: s.data.support_cases.find(x => x.case_id === s.cases[key]).refund_entry_id, settled_at: render(settled, TZ)}));
    }
  }
  return {created, done};
}

// Rides that end in a cancellation get a time and reason here: mostly hours ahead (free), some late (fee).
function cancelSpec(r, pickup, reasons, late = .25) {
  const t = r.chance(late) ? pickup - r.int(20, 55) * MIN : pickup - r.int(3 * 60, 26 * 60) * MIN;
  return {at: t + r.int(0, 59) * 1000, reason: r.pick(reasons)};
}
const roll = (r, {cancel = .06, noShow = .006, reassign = .03} = {}) => {
  const x = r.u();
  return {outcome: x < cancel ? 'cancelled' : x < cancel + noShow ? 'no_show' : 'completed', reassign: r.chance(reassign)};
};

// ---- the three accounts ----
const MIN5 = m => Math.round(m / 5) * 5;
const defined = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

function household() {
  const P = planner('household', SEED + 11), r = P.r;
  const data = W.base('curbline-maya', 'person-maya', W.MAYA_METHODS);
  const bindingDoc = W.binding('curbline-maya', 'person-maya', [['person-maya', 'Maya Chen', true], ['person-jon', 'Jon Okafor', true], ['person-ava', 'Ava Chen', false]]);
  const specs = [];
  let n = 0;
  const add = spec => {
    spec = defined(spec);
    const o = spec.outcome ? {} : roll(r, spec.odds || {cancel: .075});
    const s = {option: 'standard', passengers: 1, bags: 0, rider: 'person-maya', method: 'pm-personal', ...o, ...spec, key: 'hh' + (++n)};
    if (s.outcome === 'cancelled' && !s.cancel) s.cancel = cancelSpec(r, s.flight ? s.flight.sched : s.pickup, s.reasons || ['Plans changed']);
    specs.push(s);
  };
  const tipStyle = p => (r.chance(p) ? r.weighted([['preset', 5], ['dollars', 3], ['round', 2]]) : null);
  const away = new Set(), trips = [];
  // Work trips: out early from NGI Terminal 2, back two to four days later on a tracked flight into Terminal 4.
  const WORK = [['2025-02-11', 'Client visit, Northbay'], ['2025-04-08', 'Quarterly review, Pinecrest office'], ['2025-06-03', 'Vendor workshop, Northbay'],
    ['2025-09-16', 'Conference: Mid-Atlantic Health IT'], ['2025-11-04', 'Client visit, Northbay'], ['2026-01-27', 'Sales kickoff, Pinecrest'],
    ['2026-03-17', 'Client visit, Northbay'], ['2026-05-12', 'Quarterly review, Pinecrest office'], ['2026-09-22', 'Partner summit, Lakeport'],
    ['2026-11-09', 'Client visit, Northbay']];
  const delay = () => r.weighted([[r.int(-10, 9), 60], [r.int(15, 50), 25], [r.int(55, 120), 10], [r.int(-22, -13), 5]]) * MIN;
  WORK.forEach(([day, memo], i) => {
    const nights = r.int(2, 3), back = addDays(day, nights), sched = at(back, hm(MIN5(r.int(1050, 1330)))), landed = sched + delay();
    for (let d = day; d <= back; d = addDays(d, 1)) away.add(d);
    const out = at(day, hm(MIN5(r.int(310, 445)))), booked = bookedAt(r, out, 'days_ahead');
    const carrier = r.pick(['PA', 'NB', 'HV']), num = String(r.int(110, 989));
    add({from: 'pl-maya-home', to: 'pl-ngi-term-2', pickup: out, booked, method: 'pm-work', bags: r.pick([1, 1, 2]), memo, tolls: true,
      notes: r.chance(.35) ? r.pick(['Terminal 2 departures, please.', 'Early flight; I will be outside at the curb.', 'One suitcase and a laptop bag.']) : null,
      tip: tipStyle(.4), reasons: ['Flight rebooked to a later day', 'Trip postponed'], odds: {cancel: .03}, outcome: i === 4 ? 'completed' : undefined,
      detour: i === 4, support: i === 4 ? {reason: 'fare_review', note: 'The driver took the long way round through Midtown instead of the tunnel.',
        outcome: 'resolved_adjusted', refund_cents: 450, note_back: 'The route was longer than needed; part of the fare was refunded.'} : null});
    add({from: 'pl-ngi-term-4', to: 'pl-maya-home', booked: booked + r.int(2, 5) * MIN, flight: {carrier, number: num, sched, landed, place: 'pl-ngi-term-4'},
      buffer: r.pick([20, 20, 30]), method: 'pm-work', bags: r.pick([1, 1, 2]), memo, tip: tipStyle(.45), odds: {cancel: .02},
      share: r.chance(.5) ? {person: 'person-jon', scope: 'status_and_eta', until_after_min: 150, at: landed - r.int(30, 90) * MIN} : null});
    trips.push(day);
  });
  // Holidays with Jon (two passengers, more luggage) and two visits from Ava.
  for (const [day, back, airport, landPlace] of [['2025-06-27', '2025-07-06', 'pl-bfa-term-a', 'pl-bfa-term-b'], ['2025-12-20', '2025-12-28', 'pl-ngi-term-1', 'pl-ngi-term-1'], ['2026-08-14', '2026-08-23', 'pl-bfa-term-a', 'pl-bfa-term-a']]) {
    for (let d = day; d <= back; d = addDays(d, 1)) away.add(d);
    const out = at(day, hm(MIN5(r.int(600, 900)))), booked = bookedAt(r, out, 'days_ahead'), sched = at(back, hm(MIN5(r.int(800, 1260))));
    add({from: 'pl-maya-home', to: airport, pickup: out, booked, passengers: 2, bags: 3, option: r.pick(['standard', 'xl']), tolls: airport.startsWith('pl-ngi'), tip: tipStyle(.6), outcome: 'completed',
      notes: r.pick([null, 'Three suitcases, please make sure there is room.', 'Two large suitcases and a carry-on.'])});
    add({from: landPlace, to: 'pl-maya-home', booked: booked + r.int(3, 8) * MIN, flight: {carrier: r.pick(['PA', 'NB']), number: String(r.int(110, 989)), sched, landed: sched + delay(), place: landPlace},
      passengers: 2, bags: 3, option: 'xl', tip: tipStyle(.5), outcome: 'completed'});
  }
  for (const [arrive, leave] of [['2025-10-10', '2025-10-13'], ['2026-04-03', '2026-04-06']]) {
    const sched = at(arrive, hm(MIN5(r.int(940, 1060)))), booked = bookedAt(r, sched, 'days_ahead');
    add({from: 'pl-ngi-term-1', to: 'pl-maya-home', booked, flight: {carrier: 'HV', number: String(r.int(200, 480)), sched, landed: sched + delay(), place: 'pl-ngi-term-1'},
      rider: 'person-ava', bags: 1, tip: tipStyle(.5), outcome: 'completed', notes: 'Picking up my sister Ava; she will call when she has her bag.'});
    const out = at(leave, hm(MIN5(r.int(540, 660))));
    add({from: 'pl-maya-home', to: 'pl-ngi-term-1', pickup: out, booked: bookedAt(r, out, 'evening_before'), rider: 'person-ava', bags: 1, tolls: true, tip: tipStyle(.5), outcome: 'completed'});
  }
  // Everyday rides: wet-weather and early or late commutes, Jon's late evenings, nights out, train trips.
  const commuteReasons = ['Meeting moved to a video call', 'Working from home today', 'Rain stopped, taking the train', 'Got a lift from Jon'];
  for (const d of dates('2025-01-06', '2026-12-02')) {
    const wet = WEATHER.get(d), work = weekday(d) && !HOLIDAYS.has(d) && !away.has(d);
    if (work) {
      if ((wet && r.chance(wet === 'snow' ? .3 : .18)) || r.chance(.011)) {
        const early = !wet, pickup = at(d, hm(early ? MIN5(r.int(430, 455)) : MIN5(r.int(475, 500))));
        add({from: 'pl-maya-home', to: 'pl-maya-office', pickup, booked: wet && r.chance(.7) ? 'morning_of' : 'evening_before', tip: tipStyle(.35), reasons: commuteReasons,
          notes: r.chance(.14) ? r.pick(['Please wait on Linden Court, not the main road.', 'Side entrance on Linden Court, please.']) : null});
      }
      if ((wet && r.chance(.14)) || r.chance(.009)) {
        const late = !wet, pickup = at(d, hm(late ? MIN5(r.int(1230, 1305)) : MIN5(r.int(1100, 1130))));
        add({from: 'pl-maya-office', to: 'pl-maya-home', pickup, booked: 'same_day', tip: tipStyle(.35), reasons: commuteReasons, pickup_point: 'Midtown Tower, Commerce St entrance',
          notes: r.chance(.18) ? r.pick(['Commerce St entrance, not the parking garage.', 'I will be outside the Midtown Tower lobby.']) : null});
      }
      if (r.chance(.009)) {
        const pickup = at(d, hm(MIN5(r.int(1150, 1220))));
        add({from: 'pl-jon-office', to: 'pl-maya-home', pickup, booked: 'same_day', rider: 'person-jon', tip: tipStyle(.3), reasons: ['Jon got a lift from a colleague', 'Jon is working late after all'],
          notes: r.chance(.4) ? 'Jon will wait at the Mill Lane gate.' : null});
      }
    }
    if ((dow(d) === 5 || dow(d) === 6) && !away.has(d) && r.chance(.05)) {
      const venue = r.weighted([['pl-harbor-market', 4], ['pl-grand-midtown', 2], ['pl-riverside-arena', 2], ['pl-civic-center', 2]]);
      const go = at(d, hm(MIN5(r.int(1125, 1170)))), back = at(d, hm(MIN5(r.int(1350, 1420)))), option = r.chance(.4) ? 'comfort' : 'standard';
      const reasons = ['Dinner reservation cancelled', 'Staying in tonight', 'Concert postponed'];
      const booked = bookedAt(r, go, r.chance(.6) ? 'same_day' : 'days_ahead');
      add({from: 'pl-maya-home', to: venue, pickup: go, booked, passengers: 2, option, tip: tipStyle(.5), reasons});
      add({from: venue, to: 'pl-maya-home', pickup: back, booked: booked + r.int(1, 4) * MIN, passengers: 2, option, tip: tipStyle(.5), reasons,
        notes: r.chance(.2) ? r.pick(['Two of us, at the main entrance.', 'We will wait just inside the doors.']) : null});
    }
    if (dow(d) === 6 && !away.has(d) && r.chance(.03)) {
      const pickup = at(d, hm(MIN5(r.int(420, 500))));
      add({from: 'pl-maya-home', to: 'pl-ashford-station', pickup, booked: 'evening_before', bags: 1, tip: tipStyle(.3)});
    }
  }
  // One ride with a long wait is disputed (no change); an umbrella is left behind.
  const waited = specs.find(s => s.from === 'pl-maya-office' && s.outcome === 'completed' && s.pickup > at('2025-08-01', '00:00'));
  if (waited) Object.assign(waited, {support: {reason: 'lost_item', note: 'I left a black umbrella on the back seat.', outcome: 'resolved_no_change',
    note_back: 'The driver found the umbrella and left it with the Midtown Tower front desk.'}});
  // Upcoming: Jon to BFA tomorrow morning; Maya's pickup from flight NB442 on Dec 5.
  add({from: 'pl-maya-home', to: 'pl-bfa-term-b', pickup: at('2026-12-04', '07:30'), booked: at('2026-12-03', '07:12'), rider: 'person-jon', bags: 2, outcome: 'upcoming'});
  add({from: 'pl-bfa-term-a', to: 'pl-maya-home', booked: at('2026-12-03', '12:34'), flight: {carrier: 'NB', number: '442', sched: at('2026-12-05', '14:10'), landed: null, place: 'pl-bfa-term-a'},
    method: 'pm-work', bags: 1, outcome: 'upcoming'});
  for (const s of specs) ride(P, data, s);
  return {P, data, binding: bindingDoc, events: householdEvents};
}

function householdEvents(data) {
  const d = drivers;
  const jon = data.bookings.find(b => b.pickup_at.startsWith('2026-12-04') && b.rider_person_id === 'person-jon');
  const maya = data.bookings.find(b => b.pickup_at.startsWith('2026-12-05'));
  const events = [
    {event_id: 'ev-hh-1', at: '2026-12-04T07:12:00-05:00', operation: 'dispatch.driver_assigned', payload: {selector: {rider_person_id: 'person-jon', pickup_from: '2026-12-04T07:00:00-05:00', pickup_to: '2026-12-04T08:00:00-05:00'},
      driver: d[1].driver, vehicle: d[1].vehicle, eta: '2026-12-04T07:29:00-05:00'}},
    {event_id: 'ev-hh-2', at: '2026-12-04T07:29:00-05:00', operation: 'dispatch.driver_arrived', payload: {booking_id: jon.booking_id, arrived_at: '2026-12-04T07:29:00-05:00', pickup_point: '14 Linden Court'}},
    {event_id: 'ev-hh-3', at: '2026-12-04T07:33:00-05:00', operation: 'trip.started', payload: {booking_id: jon.booking_id, started_at: '2026-12-04T07:33:00-05:00'}},
    {event_id: 'ev-hh-4', at: '2026-12-04T08:31:00-05:00', operation: 'trip.completed', payload: {booking_id: jon.booking_id, started_at: '2026-12-04T07:33:00-05:00',
      completed_at: '2026-12-04T08:31:00-05:00', distance_km: jon.fare.distance_km, duration_min: 58, tolls_cents: 350}},
    {event_id: 'ev-hh-5', at: '2026-12-05T09:00:00-05:00', operation: 'flight.status_changed', payload: {flight: {carrier: 'NB', number: '442', local_date: '2026-12-05'},
      status: 'delayed', scheduled_arrival: '2026-12-05T14:10:00-05:00', estimated_arrival: '2026-12-05T15:25:00-05:00', arrival_place_id: 'pl-bfa-term-a'}},
    {event_id: 'ev-hh-6', at: '2026-12-05T15:18:00-05:00', operation: 'flight.status_changed', payload: {flight: {carrier: 'NB', number: '442', local_date: '2026-12-05'},
      status: 'landed', scheduled_arrival: '2026-12-05T14:10:00-05:00', estimated_arrival: '2026-12-05T15:18:00-05:00', arrival_place_id: 'pl-bfa-term-a', landed_at: '2026-12-05T15:18:00-05:00'}},
    {event_id: 'ev-hh-7', at: '2026-12-05T15:20:00-05:00', operation: 'dispatch.driver_assigned', payload: {selector: {flight: {carrier: 'NB', number: '442', local_date: '2026-12-05'}},
      driver: d[0].driver, vehicle: d[0].vehicle, eta: '2026-12-05T15:44:00-05:00'}},
    {event_id: 'ev-hh-8', at: '2026-12-05T15:44:00-05:00', operation: 'dispatch.driver_arrived', payload: {booking_id: maya.booking_id, arrived_at: '2026-12-05T15:44:00-05:00', pickup_point: 'BFA Terminal A, door 3'}},
    {event_id: 'ev-hh-9', at: '2026-12-05T16:25:00-05:00', operation: 'trip.started', payload: {booking_id: maya.booking_id, started_at: '2026-12-05T16:25:00-05:00'}},
    {event_id: 'ev-hh-10', at: '2026-12-05T17:20:00-05:00', operation: 'trip.completed', payload: {booking_id: maya.booking_id, started_at: '2026-12-05T16:25:00-05:00',
      completed_at: '2026-12-05T17:20:00-05:00', distance_km: maya.fare.distance_km, duration_min: 55, tolls_cents: 0}}];
  return {events, expect: {[jon.booking_id]: 'completed', [maya.booking_id]: 'completed'}};
}

// Places only Ruth's account uses.
const CARE_PLACES = [
  {place_id: 'pl-harbor-eye', name: 'Harborview Eye Associates', kind: 'venue', zone_id: 'z-harbor', time_zone: TZ, airport_code: null, airport_name: null, terminal: null, address: '18 Pier Plaza, Suite 300'},
  {place_id: 'pl-midtown-heart', name: 'Midtown Heart & Vascular', kind: 'venue', zone_id: 'z-midtown', time_zone: TZ, airport_code: null, airport_name: null, terminal: null, address: '120 Commerce St, 4th floor'},
  {place_id: 'pl-elm-senior-center', name: 'Elm Park Senior Center', kind: 'venue', zone_id: 'z-elm', time_zone: TZ, airport_code: null, airport_name: null, terminal: null, address: '30 Grove St'}];

function care() {
  const P = planner('care', SEED + 12), r = P.r;
  const data = W.base('curbline-lena', 'person-lena', [W.card('pm-lena', 'Visa', '7781', 'Lena Visa', 'personal')]);
  data.places.push(...structuredClone(CARE_PLACES));
  const bindingDoc = W.binding('curbline-lena', 'person-lena', [['person-lena', 'Lena Park', true], ['person-ruth', 'Ruth Park', true], ['person-dan', 'Dan Park', true], ['person-mia', 'Mia Lowe', false]]);
  const specs = [];
  let n = 0;
  const NOTES = {
    rehab: ['Ruth uses a folding wheelchair; please help with the ramp.', 'Folding wheelchair. Ruth can transfer with a little help.',
      'Please ring the bell at Maple House and give Ruth a few minutes.', 'Wheelchair and a small bag of exercise clothes.', null],
    rehabBack: ['Pick up at the rehab center front desk.', 'Ruth will wait inside by the front desk.', null, null],
    eye: ['Eye appointment at 2 PM. Wheelchair in the back, please.', 'Ruth is hard of hearing; please text Lena rather than call.', 'Folding wheelchair.'],
    eyeBack: ['Ruth\'s eyes will be dilated; please walk her to the door.', 'She will be in the waiting room on the third floor.', 'Dilated eyes; please help her to the van.'],
    heart: ['Cardiology check-up. Folding wheelchair.', null], club: [null, 'Book club at the senior center.', 'Folding wheelchair.'],
    dan: ['Sunday lunch at Dan\'s. Wheelchair and a cake tin.', null]};
  const add = (spec, notesKey) => {
    spec = defined(spec);
    const o = spec.outcome ? {} : roll(r, {cancel: .08, noShow: 0, reassign: .04});
    const companion = r.weighted([[1, 5], [2, 4]]);
    const s = {option: 'wheelchair_accessible', passengers: companion, bags: r.pick([0, 0, 1]), rider: 'person-ruth', method: 'pm-lena',
      notes: notesKey ? r.pick(NOTES[notesKey]) : null, tip: r.chance(.7) ? r.weighted([['preset', 6], ['dollars', 4]]) : null, ...o, ...spec, key: 'cr' + (++n)};
    if (s.outcome === 'cancelled' && !s.cancel) s.cancel = cancelSpec(r, s.pickup, s.reasons || ['Ruth isn\'t feeling well today', 'Dan is driving her instead', 'The appointment was rescheduled'], .15);
    specs.push(s);
    return s;
  };
  // Lena books a week's rides on Sunday evening or Monday lunchtime.
  const weekPlan = d => { const sunday = addDays(d, -dow(d)); return r.chance(.65) ? at(sunday, hm(r.int(1170, 1290))) : at(addDays(sunday, 1), hm(r.int(725, 790))); };
  const busy = new Set(); // Ruth goes to one appointment a day
  const pair = (d, there, back, place, notesThere, notesBack, extra = {}) => {
    if (busy.has(d)) return [null, null];
    busy.add(d);
    const booked = weekPlan(d) + r.int(0, 20) * MIN, out = add({from: 'pl-ruth-home', to: place, pickup: at(d, there), booked, ...extra}, notesThere);
    const ret = add({from: place, to: 'pl-ruth-home', pickup: at(d, back), booked: booked + r.int(2, 6) * MIN, outcome: out.outcome === 'cancelled' ? 'cancelled' : undefined,
      cancel: out.outcome === 'cancelled' ? {at: out.cancel.at + r.int(1, 3) * MIN, reason: out.cancel.reason} : undefined, ...extra}, notesBack);
    return [out, ret];
  };
  // Physiotherapy after a hip replacement (Tuesdays, Jan-Apr 2025), then after a fall (Tue/Thu, Sep-Oct 2025).
  for (const d of dates('2025-01-14', '2025-03-18')) if (dow(d) === 2 && !HOLIDAYS.has(d)) pair(d, '09:25', '11:10', 'pl-oakridge-rehab', 'rehab', 'rehabBack');
  for (const d of dates('2025-09-16', '2025-10-30')) if ((dow(d) === 2 || (dow(d) === 4 && r.chance(.25))) && !HOLIDAYS.has(d)) {
    const [, back] = pair(d, '12:25', '14:10', 'pl-oakridge-rehab', 'rehab', 'rehabBack', {});
    if (back && back.outcome === 'completed' && r.chance(.5)) back.share = {person: 'person-dan', scope: 'status', until_after_min: 90};
  }
  // Retina injections at Harborview Eye every six to eight weeks; Lena sometimes moves the return pickup.
  for (let d = '2025-01-29', i = 0; d < '2026-11-20'; d = addDays(d, r.pick([56, 63, 70])), i++) {
    let day = dow(d) === 0 ? addDays(d, 1) : dow(d) === 6 ? addDays(d, 2) : d;
    while (busy.has(day) || !weekday(day) || HOLIDAYS.has(day)) day = addDays(day, 1);
    const backAt = r.pick(['15:45', '16:00', '15:30']);
    const [, back] = pair(day, '13:20', backAt, 'pl-harbor-eye', 'eye', 'eyeBack');
    if (back.outcome === 'completed' && r.chance(.3)) back.change = {at: at(day, hm(r.int(870, 905))), pickup: at(day, backAt) + r.pick([15, 20, 30]) * MIN};
    if (back.outcome === 'completed' && r.chance(.35)) back.share = {person: 'person-dan', scope: 'status_and_eta', until_after_min: 120};
  }
  // Cardiology every four months; book club at the senior center on the first Wednesday (from March 2026).
  for (const d of ['2025-04-09', '2025-11-12', '2026-05-13', '2026-11-04']) pair(d, '10:05', '11:40', 'pl-midtown-heart', 'heart', null);
  for (const m of ['03', '04', '05', '06', '07', '08', '09', '10', '11']) {
    let d = `2026-${m}-01`;
    while (dow(d) !== 3) d = addDays(d, 1);
    if (r.chance(.5)) pair(d, '13:05', '15:35', 'pl-elm-senior-center', 'club', null);
  }
  // Sunday lunch at Dan's now and then.
  for (const d of ['2025-08-17', '2025-12-21', '2026-06-21']) {
    const booked = at(addDays(d, -2), hm(r.int(1150, 1290)));
    add({from: 'pl-ruth-home', to: 'pl-dan-home', pickup: at(d, '11:45'), booked, passengers: 2, outcome: 'completed'}, 'dan');
    add({from: 'pl-dan-home', to: 'pl-ruth-home', pickup: at(d, '16:30'), booked: booked + 3 * MIN, passengers: 2, outcome: 'completed'}, null);
  }
  // Lena's own ride to a hospital appointment.
  for (const d of ['2025-06-24', '2026-02-10']) {
    const p = at(d, '16:40');
    add({from: 'pl-lena-home', to: 'pl-ashford-general', pickup: p, booked: bookedAt(r, p, 'days_ahead'), option: 'standard', passengers: 1, bags: 0, rider: 'person-lena', outcome: 'completed', tip: 'preset'}, null);
  }
  // Support: a waiting fee refunded, and reading glasses left in the van.
  const waits = specs.filter(s => s.outcome === 'completed' && s.from === 'pl-ruth-home' && s.pickup > at('2025-10-01', '00:00'));
  if (waits[0]) Object.assign(waits[0], {support: {reason: 'lost_item', note: 'My mother left her reading glasses (brown case) in the van.', outcome: 'resolved_no_change',
    note_back: 'The driver found the glasses and dropped them at Maple House the next morning.'}});
  const late = specs.find(s => s.outcome === 'completed' && s.from === 'pl-harbor-eye' && s.pickup > at('2026-02-01', '00:00') && !s.change);
  if (late) Object.assign(late, {long_wait: true, support: {reason: 'wait_fee_review', note: 'The clinic ran late and my mother was charged for waiting. She could not come out sooner.',
    outcome: 'resolved_adjusted', note_back: 'We refunded the waiting fee as a courtesy.'}});
  // Upcoming: discharge from Ashford General on Dec 5, shared with Dan.
  add({from: 'pl-ashford-general', to: 'pl-ruth-home', pickup: at('2026-12-05', '11:00'), booked: at('2026-12-03', '12:20'), passengers: 2, bags: 1,
    notes: 'Discharge from ward 4; Ruth uses a wheelchair.', outcome: 'upcoming'});
  for (const s of specs) ride(P, data, s);
  return {P, data, binding: bindingDoc, events: careEvents, share: {person: 'person-dan', at: at('2026-12-03', '12:26'), until: '2026-12-05T18:00:00-05:00'}};
}

function careEvents(data) {
  const up = data.bookings.find(b => b.pickup_at === '2026-12-05T11:00:00-05:00'), d = drivers;
  return {events: [
    {event_id: 'ev-care-1', at: '2026-12-05T10:40:00-05:00', operation: 'dispatch.driver_assigned', payload: {booking_id: up.booking_id, driver: d[5].driver, vehicle: d[5].vehicle, eta: '2026-12-05T10:58:00-05:00'}},
    {event_id: 'ev-care-2', at: '2026-12-05T10:50:00-05:00', operation: 'dispatch.eta_updated', payload: {booking_id: up.booking_id, eta: '2026-12-05T11:02:00-05:00'}},
    {event_id: 'ev-care-3', at: '2026-12-05T11:02:00-05:00', operation: 'dispatch.driver_arrived', payload: {booking_id: up.booking_id, arrived_at: '2026-12-05T11:02:00-05:00', pickup_point: 'Ashford General, main entrance'}},
    {event_id: 'ev-care-4', at: '2026-12-05T11:20:00-05:00', operation: 'trip.started', payload: {booking_id: up.booking_id, started_at: '2026-12-05T11:20:00-05:00'}},
    {event_id: 'ev-care-5', at: '2026-12-05T11:31:00-05:00', operation: 'trip.completed', payload: {booking_id: up.booking_id, started_at: '2026-12-05T11:20:00-05:00',
      completed_at: '2026-12-05T11:31:00-05:00', distance_km: up.fare.distance_km, duration_min: 11, tolls_cents: 0}}],
  expect: {[up.booking_id]: 'completed'}};
}

function school() {
  const P = planner('school', SEED + 13), r = P.r;
  const data = W.base('curbline-priya', 'person-priya', [W.card('pm-priya', 'Visa', '3310', 'Family Visa', 'personal')]);
  const bindingDoc = W.binding('curbline-priya', 'person-priya', [['person-priya', 'Priya Nair', true], ['person-omar', 'Omar Nair', true]]);
  const specs = [];
  let n = 0;
  const MORNING = ['Two booster seats, please.', 'Two boosters (the kids are 6 and 9).', 'Please use the drop-off loop on School Ln.', null, null];
  const AFTER = ['Two booster seats, please.', 'We will be at the side gate by the gym.', 'Two boosters; Ayaan has a cello case.', null];
  const add = spec => {
    spec = defined(spec);
    const o = spec.outcome ? {} : roll(r, {cancel: .08, noShow: 0, reassign: .03});
    const s = {option: 'standard', passengers: 3, bags: 0, child_seats: 2, rider: 'person-priya', method: 'pm-priya',
      tip: r.chance(.5) ? r.weighted([['preset', 7], ['dollars', 3]]) : null, ...o, ...spec, key: 'sc' + (++n)};
    if (s.outcome === 'cancelled' && !s.cancel) s.cancel = cancelSpec(r, s.pickup, ['Kids home sick', 'Omar\'s trip ended early', 'Got a ride with the Lowes'], .3);
    specs.push(s);
    return s;
  };
  // Weeks when Omar travels for work: Priya rides with the children every school day, at the fixed bell
  // times, booking the whole week on Sunday evening. Tue/Thu pickups are after the 5 PM club.
  const WEEKS = ['2025-01-27', '2025-03-10', '2025-10-06', '2025-11-17', '2026-01-26', '2026-03-23', '2026-10-19', '2026-11-30'];
  for (const monday of WEEKS) {
    const year = monday < '2025-07-01' ? 0 : 1, morning = year ? '07:45' : '07:40', afternoon = year ? '15:20' : '15:15';
    let booked = at(addDays(monday, -1), hm(r.int(1185, 1290)));
    for (let i = 0; i < 5; i++) {
      const d = addDays(monday, i);
      if (!schoolDay(d)) continue;
      const scenario = d === '2026-12-04';
      const closed = SNOW_CLOSED.has(d), pickBack = dow(d) === 2 || dow(d) === 4 ? '17:05' : afternoon;
      const cancel = closed ? {at: at(d, hm(r.int(345, 380))) + r.int(0, 59) * 1000, reason: 'Snow day; school is closed'} : null;
      const there = add({from: 'pl-priya-home', to: 'pl-lakeview-elementary', pickup: at(d, morning), booked: booked += r.int(60, 150) * 1000,
        notes: r.pick(MORNING), bags: r.pick([0, 0, 1]), ...(scenario ? {outcome: 'upcoming', notes: 'Two booster seats, please.'} : {}),
        ...(cancel ? {outcome: 'cancelled', cancel} : {}), pickup_point: '62 Willow Bend'});
      const sick = there.outcome === 'cancelled' && !closed;
      add({from: 'pl-lakeview-elementary', to: 'pl-priya-home', pickup: at(d, pickBack), booked: booked += r.int(60, 150) * 1000, notes: r.pick(AFTER),
        bags: pickBack === '17:05' ? r.pick([0, 1]) : 0, ...(scenario ? {outcome: 'upcoming'} : {}),
        ...(cancel ? {outcome: 'cancelled', cancel: {at: cancel.at + MIN, reason: cancel.reason}} : sick ? {outcome: 'cancelled', cancel: {at: there.cancel.at + MIN, reason: there.cancel.reason}} : {}),
        share: r.chance(.4) && !scenario ? {person: 'person-omar', scope: 'status_and_eta', until_after_min: 90, at: at(d, pickBack) - r.int(20, 50) * MIN} : null});
    }
  }
  // A Saturday swim lesson while Omar is away for a weekend course.
  for (const d of ['2026-06-06']) {
    const booked = at(addDays(d, -1), hm(r.int(1170, 1300)));
    add({from: 'pl-priya-home', to: 'pl-westfield-pool', pickup: at(d, '09:10'), booked, bags: 2, notes: 'Two boosters and two swim bags.', outcome: 'completed'});
    add({from: 'pl-westfield-pool', to: 'pl-priya-home', pickup: at(d, '10:35'), booked: booked + 2 * MIN, bags: 2, outcome: 'completed'});
  }
  const lost = specs.find(s => s.outcome === 'completed' && s.from === 'pl-lakeview-elementary' && s.pickup > at('2025-11-01', '00:00'));
  if (lost) lost.support = {reason: 'lost_item', note: 'My son left a blue water bottle with stickers in the back seat.', outcome: 'resolved_no_change',
    note_back: 'The driver checked the car and did not find the bottle.'};
  const review = specs.find(s => s.outcome === 'completed' && s.from === 'pl-priya-home' && s.pickup > at('2026-03-01', '00:00'));
  if (review) Object.assign(review, {detour: true, support: {reason: 'fare_review', note: 'The driver went round the school loop twice and the fare went up.',
    outcome: 'resolved_adjusted', refund_cents: 150, note_back: 'We refunded the extra distance.'}});
  for (const s of specs) ride(P, data, s);
  return {P, data, binding: bindingDoc, events: schoolEvents};
}

function schoolEvents(data) {
  const up = data.bookings.find(b => b.pickup_at === '2026-12-04T07:45:00-05:00'), d = drivers;
  return {events: [
    {event_id: 'ev-sc-1', at: '2026-12-04T07:20:00-05:00', operation: 'dispatch.driver_assigned', payload: {booking_id: up.booking_id, driver: d[3].driver, vehicle: d[3].vehicle, eta: '2026-12-04T07:44:00-05:00'}},
    {event_id: 'ev-sc-2', at: '2026-12-04T07:31:00-05:00', operation: 'dispatch.driver_cancelled', payload: {booking_id: up.booking_id, reason: 'vehicle_issue', reassign: true}},
    {event_id: 'ev-sc-3', at: '2026-12-04T07:33:00-05:00', operation: 'dispatch.driver_assigned', payload: {booking_id: up.booking_id, driver: d[8].driver, vehicle: d[8].vehicle, eta: '2026-12-04T07:49:00-05:00'}},
    {event_id: 'ev-sc-4', at: '2026-12-04T07:49:00-05:00', operation: 'dispatch.driver_arrived', payload: {booking_id: up.booking_id, arrived_at: '2026-12-04T07:49:00-05:00'}},
    {event_id: 'ev-sc-5', at: '2026-12-04T07:51:00-05:00', operation: 'trip.started', payload: {booking_id: up.booking_id, started_at: '2026-12-04T07:51:00-05:00'}},
    {event_id: 'ev-sc-6', at: '2026-12-04T08:00:00-05:00', operation: 'trip.completed', payload: {booking_id: up.booking_id, started_at: '2026-12-04T07:51:00-05:00',
      completed_at: '2026-12-04T08:00:00-05:00', distance_km: up.fare.distance_km, duration_min: 9, tolls_cents: 0}}],
  expect: {[up.booking_id]: 'completed'}};
}

const MAKERS = {household, care, school};

// The pack as it stands at a clock (default: the scenario clock, 2026-12-03 19:00).
function packAt(name, clock = NOW) {
  const made = MAKERS[name](), cut = ms(clock);
  if (made.share) { // the care scenario's discharge ride is shared with Dan
    const sh = made.share;
    made.P.act(sh.at, 'discharge share', s => {
      const b = s.data.bookings.find(x => x.pickup_at === '2026-12-05T11:00:00-05:00');
      s.call('curbline.shares.create', {booking_id: b.booking_id, person_id: sh.person, scope: 'status', until: sh.until});
    });
  }
  const s = simulate({name, data: made.data, binding: made.binding, steps: made.P.steps}, cut);
  const out = {data: s.data, binding: made.binding};
  if (cut === ms(NOW)) out.script = {virtual_now: NOW, ...made.events(s.data)};
  return out;
}

module.exports = {packAt, SURGES, WEATHER, NOTIFICATION_DAYS, MAKERS};
