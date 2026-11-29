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
// Two drop-off times a weekday for each of four service categories, two places
// each. `taken` is the number of places other customers hold; it depends only
// on the slot itself, so a slot reads the same in every seed that contains it.
const SLOT_CLOCKS = ['08:00', '13:00'];
const SLOT_CATEGORIES = ['maintenance', 'diagnosis', 'repair', 'collision'];
const SLOT_ANCHOR = '2026-03-02';   // a Monday; slot 0 of the pattern
// Days the shop takes no drop-off although they fall on a weekday.
const CLOSED = new Set(['2025-01-01', '2025-05-26', '2025-07-04', '2025-09-01', '2025-11-27', '2025-12-25',
  '2026-01-01', '2026-05-25', '2026-07-03', '2026-09-07', '2026-11-26', '2026-12-25', '2027-01-01']);
// Monday is 0. The shop takes drop-offs Monday to Friday, except on the days above.
const dayOfWeek = date => ((time.daysBetween(SLOT_ANCHOR, date) % 7) + 7) % 7;
const dropOffDay = date => dayOfWeek(date) < 5 && !CLOSED.has(date);
function slotRecord(date, clock, category, zone) {
  const c = SLOT_CATEGORIES.indexOf(category), k = SLOT_CLOCKS.indexOf(clock);
  if (!dropOffDay(date) || c < 0 || k < 0) throw Error('The shop has no ' + category + ' drop-off slot on ' + date + ' at ' + clock + '.');
  const week = Math.floor(time.daysBetween(SLOT_ANCHOR, date) / 7), index = (week * 5 + dayOfWeek(date)) * 2 + k;
  return {id: 'slot-' + date.replace(/-/g, '') + '-' + clock.replace(':', '') + '-' + category,
    start: wall(date, clock, zone), category, capacity: 2, taken: (((index + c) % 3) + 3) % 3};
}
// The first day a drop-off can still be booked at `at`: today before the first
// slot, else the next day the shop takes drop-offs.
function firstOpenDay(at, zone) {
  const local = time.local(at, zone);
  let date = local.date;
  if (!(dropOffDay(date) && local.time < SLOT_CLOCKS[0])) do { date = time.addDays(date, 1); } while (!dropOffDay(date));
  return date;
}
// The calendar a customer sees: the next `days` drop-off days from `first`.
function calendar(first, zone, days = 20) {
  const out = [];
  for (let date = first, n = 0; n < days; date = time.addDays(date, 1)) {
    if (!dropOffDay(date)) continue;
    for (const clock of SLOT_CLOCKS) for (const category of SLOT_CATEGORIES) out.push(slotRecord(date, clock, category, zone));
    n++;
  }
  return out;
}
// A seed keeps the slots its appointments used, as history, and the calendar
// of the four weeks ahead of its own time.
function withCalendar(data, at) {
  const zone = rec.zone(data), upcoming = calendar(firstOpenDay(at, zone), zone), ahead = new Set(upcoming.map(s => s.id));
  const used = new Set(data.appointments.flatMap(a => [a.slot_id, ...a.history.map(h => h.slot_id)]));
  const past = data.slots.filter(s => used.has(s.id) && !ahead.has(s.id))
    .sort((a, b) => time.instant(a.start) - time.instant(b.start) || SLOT_CATEGORIES.indexOf(a.category) - SLOT_CATEGORIES.indexOf(b.category));
  data.slots = [...past, ...upcoming];
  return data;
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
// Steps run in time order; steps at the same instant keep their list order.
// `until` stops the replay: steps dated after it are not applied.
function replay({data, binding, steps, until = null}) {
  let number = 0;
  const zone = rec.zone(data);
  const ctx = (role, at) => ({app_id: APP, role, binding, virtual_now: at});
  const check = at => {
    if (!seedValid(data)) throw Error('Generated data does not match the seed schema at ' + at);
    plugin.validateSeed(ctx('infra', at), data);
  };
  const event = (at, operation, payload) => {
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
  const ensureSlot = (date, clock, category) => {
    const slot = slotRecord(date, clock, category, zone);
    if (!rec.byId(data.slots, slot.id)) data.slots.push(slot);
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
        const slot = rec.byId(data.slots, a.slot_id) || ensureSlot(a.slot_id.slice(5, 9) + '-' + a.slot_id.slice(9, 11) + '-' + a.slot_id.slice(11, 13),
          a.slot_id.slice(14, 16) + ':' + a.slot_id.slice(16, 18), category);
        if (slot.id !== a.slot_id) throw Error('Slot ' + a.slot_id + ' is not a slot of the calendar.');
        data.appointments.push({...a, seq: data.counters.next_seq++});
      } else if (step.event) event(step.at, step.event, step.payload);
      else if (step.call) call(step.at, step.call, step.args);
      else if (step.book) {
        const b = step.book, type = rec.byId(data.service_types, b.service_type_id);
        const slot = ensureSlot(b.date, b.clock, type.category);
        call(step.at, 'appointment.book', {vehicle_id: b.vehicle_id, slot_id: slot.id, service_type_id: type.id, concerns: b.concerns, stay: b.stay});
      } else if (step.move) {
        const a = booked(step, step.move.vehicle_id), category = rec.byId(data.slots, a.slot_id).category;
        call(step.at, 'appointment.reschedule', {id: a.id, slot_id: ensureSlot(step.move.date, step.move.clock, category).id});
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

module.exports = {APP, replay, wall, weekday, dropOffDay, slotRecord, firstOpenDay, calendar, withCalendar, seedValid, eventValid, SLOT_CLOCKS, SLOT_CATEGORIES, CLOSED};
