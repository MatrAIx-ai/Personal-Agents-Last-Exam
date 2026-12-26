'use strict';
// Shared by the two data generators (dev/generate-fixtures.cjs and
// dev/generate-evaluation.cjs). A history is a list of dated steps: what the
// shop, its payers and the customer did. replay() runs them in time order
// through this App's own event and tool handlers and validates the records
// after every step, so whatever it returns is a state the App itself reaches.
// Nothing here is used at run time.
const path = require('node:path');
const {compile} = require('../tests/schema-validator.cjs');
const plugin = require('../plugin.cjs');
const views = require('../src/views.cjs');
const money = require('../src/money.cjs');
const rec = require('../src/records.cjs');
const time = require('../src/time.cjs');

const root = path.resolve(__dirname, '..');
const APP = require('../app.json').app_id;
const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));

// ---- wall-clock times in the shop's zone --------------------------------------
// The instant of a date and a time of day at the shop, written with the
// zone's own UTC offset on that day. The offset at 12:00 UTC is the day's
// offset for every time after the early-morning change of clocks.
function wall(date, clock, zone) {
  const offset = time.format(Date.parse(date + 'T12:00:00Z'), zone).slice(-6);
  const value = date + 'T' + clock + ':00' + offset, local = time.local(value, zone);
  if (local.date !== date || local.time !== clock) throw Error('No such time at the shop: ' + date + ' ' + clock);
  return value;
}
const weekday = (date, zone) => time.local(date + 'T12:00:00Z', zone).weekday;

// ---- the drop-off calendar ----------------------------------------------------
// The shop takes drop-offs Monday to Friday. Each service category has its own
// times of day and its own number of places: quick maintenance work is taken in
// five times a day, body work twice, and the last time of the day is not
// offered on a Friday.
//   category -> [time, places, weekdays it is offered (Monday 0 .. Friday 4; all when left out)]
const SLOT_PLAN = {
  maintenance: [['08:00', 3], ['09:30', 2], ['11:00', 2], ['13:00', 3], ['14:30', 2, [0, 1, 2, 3]]],
  diagnosis: [['08:00', 2], ['10:30', 1], ['13:00', 2]],
  repair: [['08:00', 2], ['13:00', 2, [0, 1, 2, 3]]],
  collision: [['08:00', 2], ['13:00', 1, [0, 1, 2, 3]]]
};
const SLOT_CATEGORIES = Object.keys(SLOT_PLAN);
const SLOT_ANCHOR = '2026-03-02';   // a Monday
// Days the shop takes no drop-off although they fall on a weekday.
const CLOSED = new Set(['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25', '2027-01-01']);
// Monday is 0.
const dayOfWeek = date => ((time.daysBetween(SLOT_ANCHOR, date) % 7) + 7) % 7;
const dropOffDay = date => dayOfWeek(date) < 5 && !CLOSED.has(date);
const planOf = (date, clock, category) => dropOffDay(date)
  ? (SLOT_PLAN[category] || []).find(([at, , days]) => at === clock && (!days || days.includes(dayOfWeek(date)))) || null : null;

// The places other customers hold. Every place of every slot has its own
// answer to two questions, fixed by the slot's ID alone: does another customer
// ever take it, and how many days ahead. A slot therefore fills as its day
// comes closer, a Monday or a Friday morning fills more than a Wednesday
// afternoon, and the same slot reads the same in every seed taken at the same
// time. There is no stored random number and no pattern over the calendar.
function unit(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const DEMAND = {category: {maintenance: 0.8, diagnosis: 0.7, repair: 0.62, collision: 0.55}, weekday: [1.1, 0.95, 0.9, 1, 1.15]};
function takenAt(slot, asOf) {
  const date = slot.start.slice(0, 10), clock = slot.start.slice(11, 16);
  const first = SLOT_PLAN[slot.category][0][0] === clock;
  const base = DEMAND.category[slot.category] * DEMAND.weekday[dayOfWeek(date)] * (first ? 1.15 : clock < '12:00' ? 1 : 0.85);
  let taken = 0;
  for (let place = 0; place < slot.capacity; place++) {
    const wanted = Math.min(0.97, base * (1 - 0.12 * place)), u = unit(slot.id + '/' + place);
    if (u >= wanted) continue;                                   // nobody else takes this place
    const daysAhead = 1 + Math.floor(24 * (u / wanted) ** 2);    // most places go in the last week
    if (Date.parse(asOf) >= Date.parse(slot.start) - daysAhead * 86400000) taken++;
  }
  return taken;
}
// The slot record as it reads at `asOf`.
function slotRecord(date, clock, category, zone, asOf) {
  const plan = planOf(date, clock, category);
  if (!plan) throw Error('The shop has no ' + category + ' drop-off slot on ' + date + ' at ' + clock + '.');
  const slot = {id: 'slot-' + date.replace(/-/g, '') + '-' + clock.replace(':', '') + '-' + category, start: wall(date, clock, zone), category, capacity: plan[1], taken: 0};
  slot.taken = takenAt(slot, asOf);
  return slot;
}
// The first day a drop-off can still be booked at `at`: today before the first
// slot, else the next day the shop takes drop-offs.
function firstOpenDay(at, zone) {
  const local = time.local(at, zone);
  let date = local.date;
  if (!(dropOffDay(date) && local.time < '08:00')) do { date = time.addDays(date, 1); } while (!dropOffDay(date));
  return date;
}
// The calendar a customer sees at `asOf`: the next `days` drop-off days from `first`.
function calendar(first, zone, asOf, days = 20) {
  const out = [];
  for (let date = first, n = 0; n < days; date = time.addDays(date, 1)) {
    if (!dropOffDay(date)) continue;
    const clocks = [...new Set(SLOT_CATEGORIES.flatMap(category => SLOT_PLAN[category].map(([clock]) => clock)))].sort();
    for (const clock of clocks) for (const category of SLOT_CATEGORIES) if (planOf(date, clock, category)) out.push(slotRecord(date, clock, category, zone, asOf));
    n++;
  }
  return out;
}
// A seed keeps the slots its appointments used, as history, and the calendar
// of the four weeks ahead of its own time. Every slot reads as it does at that
// time; a place this account holds is never counted as another customer's.
function withCalendar(data, at) {
  const zone = rec.zone(data), upcoming = calendar(firstOpenDay(at, zone), zone, at), ahead = new Set(upcoming.map(s => s.id));
  const used = new Set(data.appointments.flatMap(a => [a.slot_id, ...a.history.map(h => h.slot_id)]));
  const past = data.slots.filter(s => used.has(s.id) && !ahead.has(s.id))
    .sort((a, b) => time.instant(a.start) - time.instant(b.start) || SLOT_CATEGORIES.indexOf(a.category) - SLOT_CATEGORIES.indexOf(b.category));
  data.slots = [...past, ...upcoming];
  for (const slot of data.slots) {
    const own = data.appointments.filter(a => a.slot_id === slot.id && a.status === 'booked').length;
    slot.taken = Math.min(takenAt(slot, at), slot.capacity - own);
  }
  return data;
}

// ---- the time a step is recorded at ---------------------------------------------------
// A history is authored to the minute, mostly on round minutes: "the car arrived at 08:10". What a shop's
// system, a payer's system or a customer's phone records is not on a grid. natural() gives every step the
// instant it is recorded at: its authored minute plus up to about five minutes, to the second, fixed by the
// step's own content. Steps keep their order. A step marked `exact` keeps its instant (the proposal's own
// example events). Times a step only mentions (a slot, an expiry, a promised or pickup time) are not touched:
// those are set by people and are round.
function natural(steps, zone) {
  const ordered = steps.map((step, index) => ({step, index})).sort((a, b) => Date.parse(a.step.at) - Date.parse(b.step.at) || a.index - b.index);
  let last = -Infinity;
  const out = [];
  for (const {step} of ordered) {
    const authored = Date.parse(step.at), key = JSON.stringify(step);
    let at = authored;
    if (!step.exact) {
      at = authored + Math.floor(unit(key) * 290) * 1000;
      if (at <= last) at = last + (20 + Math.floor(unit(key + '+') * 70)) * 1000;
    } else if (at <= last) throw Error('The step at ' + step.at + ' keeps its exact time and the step before it now ends after it; move the earlier step.');
    last = at;
    const {exact: _, ...rest} = step;
    out.push({...rest, at: time.format(at, zone)});
  }
  return out;
}

// ---- replay ---------------------------------------------------------------------
// Step kinds:
//   {at, event, payload}                      an Infra event
//   {at, call, args}                          an Agent tool call by the customer
//   {at, pay, order[, amount: 'balance']}     the customer pays what they owe (or the whole balance):
//                                             'counter' at the shop, or online from a saved payment method ID
//   {at, book: {vehicle_id, date, clock, service_type_id, concerns, stay}}
//   {at, move: {vehicle_id, date, clock}}     reschedule the vehicle's booked appointment
//   {at, cancel: {vehicle_id}}                cancel it
//   {at, seed_appointment: {...}}             an appointment record placed as it stands (the packaged seed has one)
// An amount an event depends on can be named instead of written: a coverage decision approved 'full' (the line's
// amount), {as: line ID} (another line's amount) or {less: cents} (the line's amount less a deductible); a payer
// payment of 'outstanding' (what that payer still owes) or {approved_on: [line IDs]} (what it approved on those
// lines); and a customer refund of 'credit'.
// Steps run in time order; steps at the same instant keep their list order. Pass them through natural() first.
// `until` stops the replay: steps dated after it are not applied.
// An event payload with its named amounts written out, as they stand in `data` at `at`.
function resolve(data, at, operation, payload) {
  if (operation === 'coverage.update') {
    const amountOf = id => (rec.findLine(data, payload.order_id, id) || (() => { throw Error('No line ' + id); })()).line.amount_cents;
    return {...payload, decisions: payload.decisions.map(d => d.approved_cents === 'full' ? {...d, approved_cents: amountOf(d.line_id)}
      : d.approved_cents && d.approved_cents.as ? {...d, approved_cents: amountOf(d.approved_cents.as)}
        : d.approved_cents && d.approved_cents.less ? {...d, approved_cents: amountOf(d.line_id) - d.approved_cents.less} : d)};
  }
  if (operation === 'payment.post' && typeof payload.amount_cents !== 'number') {
    const named = payload.amount_cents, sums = money.summary(data, views.orderOf(data, payload.order_id), at);
    const amount = named === 'outstanding' ? (sums.payers.find(p => p.reference === payload.payer_reference) || {outstanding_cents: 0}).outstanding_cents
      : named === 'credit' ? sums.totals.credit_cents
        : named && named.approved_on ? data.coverage.filter(c => c.order_id === payload.order_id && c.payer.reference === payload.payer_reference
          && named.approved_on.includes(c.line_id) && c.state === 'approved').reduce((total, c) => total + c.approved_cents, 0) : null;
    if (!amount) throw Error('Nothing is ' + JSON.stringify(named) + ' on ' + payload.order_id + ' at ' + at);
    return {...payload, amount_cents: amount};
  }
  return payload;
}

function replay({data, binding, steps, until = null}) {
  let number = 0;
  const zone = rec.zone(data);
  const ctx = (role, at) => ({app_id: APP, role, binding, virtual_now: at});
  const check = at => {
    if (!seedValid(data)) throw Error('Generated data does not match the seed schema at ' + at);
    plugin.validateSeed(ctx('infra', at), data);
  };
  const event = (at, operation, raw) => {
    const payload = resolve(data, at, operation, raw);
    const envelope = {event_id: 'hist-' + String(++number).padStart(4, '0'), at, operation: APP + '.' + operation, payload};
    if (!eventValid(envelope)) throw Error('Invalid event ' + operation + ' at ' + at);
    data = plugin.applyEvent(ctx('infra', at), structuredClone(data), envelope);
    check(at);
  };
  const call = (at, name, args) => {
    data = plugin.handleTool(ctx('agent', at), structuredClone(data), APP + '.' + name,
      {...args, request_id: 'hist-req-' + String(++number).padStart(4, '0'), expected_version: {epoch: 1, revision: 0}}).data;
    check(at);
  };
  // The slot as it reads when it is booked. This account can only book a place that is still free then.
  const ensureSlot = (date, clock, category, at) => {
    const slot = slotRecord(date, clock, category, zone, at), known = rec.byId(data.slots, slot.id);
    if (known) known.taken = slot.taken; else data.slots.push(slot);
    if (slot.taken >= slot.capacity) throw Error('The ' + category + ' slot on ' + date + ' at ' + clock + ' is already full on ' + at + '; the history must book another.');
    return slot;
  };
  const booked = (step, vehicleId) => rec.bookedAppointment(data, vehicleId)
    || (() => { throw Error('Vehicle ' + vehicleId + ' has no booked appointment at ' + step.at); })();
  const ordered = steps.map((step, index) => ({...step, index})).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.index - b.index);
  let applied = 0;
  for (const step of ordered) {
    if (until !== null && Date.parse(step.at) > Date.parse(until)) break;
    try {
      if (step.seed_appointment) {
        const a = step.seed_appointment, category = rec.byId(data.service_types, a.service_type_id).category;
        const slot = ensureSlot(a.slot_id.slice(5, 9) + '-' + a.slot_id.slice(9, 11) + '-' + a.slot_id.slice(11, 13),
          a.slot_id.slice(14, 16) + ':' + a.slot_id.slice(16, 18), category, a.booked_at);
        if (slot.id !== a.slot_id) throw Error('Slot ' + a.slot_id + ' is not a slot of the calendar.');
        data.appointments.push({...a, booked_at: step.at, seq: data.counters.next_seq++});
      } else if (step.event) event(step.at, step.event, step.payload);
      else if (step.call) call(step.at, step.call, step.args);
      else if (step.book) {
        const b = step.book, type = rec.byId(data.service_types, b.service_type_id);
        const slot = ensureSlot(b.date, b.clock, type.category, step.at);
        call(step.at, 'appointment.book', {vehicle_id: b.vehicle_id, slot_id: slot.id, service_type_id: type.id, concerns: b.concerns, stay: b.stay});
      } else if (step.move) {
        const a = booked(step, step.move.vehicle_id), category = rec.byId(data.slots, a.slot_id).category;
        call(step.at, 'appointment.reschedule', {id: a.id, slot_id: ensureSlot(step.move.date, step.move.clock, category, step.at).id});
      } else if (step.cancel) call(step.at, 'appointment.cancel', {id: booked(step, step.cancel.vehicle_id).id});
      else if (step.pay) {
        // Pay what the customer owes (or the whole balance): at the counter, or online from a saved method.
        const order = views.orderOf(data, step.order), totals = money.summary(data, order, step.at).totals;
        const amount = step.amount === 'balance' ? totals.balance_cents : totals.customer_due_cents;
        if (step.pay === 'counter') event(step.at, 'payment.post', {order_id: step.order, source: 'customer', channel: 'counter', amount_cents: amount});
        else call(step.at, 'payment.submit', {id: step.order, amount_cents: amount, payment_method_id: step.pay});
      } else throw Error('Unknown step');
    } catch (error) {
      error.message = 'Step at ' + step.at + ' (' + (step.event || step.call || Object.keys(step).find(k => !['at', 'index', 'order', 'amount'].includes(k))) + '): ' + error.message;
      throw error;
    }
    applied++;
  }
  return {data, applied, total: ordered.length, check};
}

module.exports = {APP, replay, resolve, natural, wall, weekday, dayOfWeek, dropOffDay, planOf, takenAt, slotRecord, firstOpenDay, calendar, withCalendar, seedValid, eventValid, SLOT_PLAN, SLOT_CATEGORIES, CLOSED};
