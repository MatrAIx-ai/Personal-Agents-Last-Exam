'use strict';
// Lookups over the stored records, ID allocation, notices and receipts.
// Nothing here decides a business rule.
const time = require('./time.cjs');

// Every collection whose rows are objects with an id. Core counts these.
const COLLECTIONS = ['service_types', 'vehicles', 'authorized_persons', 'payment_methods', 'slots', 'appointments', 'orders',
  'estimates', 'coverage', 'invoices', 'ledger_entries', 'notices', 'receipts'];
// Rows the App numbers in the order they were made.
const SEQUENCED = ['appointments', 'orders', 'estimates', 'coverage', 'invoices', 'ledger_entries', 'notices', 'receipts'];
const ACCOUNT_HOLDER = 'account_holder';
// A line in one of these states has been authorized by the customer.
const AUTHORIZED_STATES = ['authorized', 'in_progress', 'completed'];

const collections = data => COLLECTIONS.map(name => data[name]);
const rows = data => collections(data).flat();
const byId = (list, id) => list.find(row => row.id === id) || null;
const zone = data => data.shop.timezone;
const bySeq = (a, b) => a.seq - b.seq;

function allocate(data, prefix) {
  const used = new Set(rows(data).map(row => row.id));
  let seq, id;
  do { seq = data.counters.next_seq++; id = prefix + '-' + String(seq).padStart(5, '0'); } while (used.has(id));
  return {id, seq};
}
const nextSeq = data => data.counters.next_seq++;

// ---- appointments and slots ---------------------------------------------------
const bookedAppointment = (data, vehicleId) => data.appointments.find(a => a.vehicle_id === vehicleId && a.status === 'booked') || null;
const remaining = (data, slot) => slot.capacity - slot.taken - data.appointments.filter(a => a.slot_id === slot.id && a.status === 'booked').length;
const started = (slot, now) => time.instant(slot.start) <= time.instant(now);

// ---- orders, estimates and lines -----------------------------------------------
const currentOrder = (data, vehicleId) => data.orders.find(o => o.vehicle_id === vehicleId && o.state !== 'released') || null;
const estimatesOf = (data, orderId) => data.estimates.filter(e => e.order_id === orderId).sort(bySeq);
// Every line of an order with the revision that carries it, in revision order.
const linesOf = (data, orderId) => estimatesOf(data, orderId).flatMap(estimate => estimate.lines.map(line => ({line, estimate})));
const findLine = (data, orderId, lineId) => linesOf(data, orderId).find(x => x.line.id === lineId) || null;
// Lines that still belong to the order: everything a reissue did not replace.
const liveLines = (data, orderId) => linesOf(data, orderId).filter(x => !x.line.replaced);
const authorized = line => AUTHORIZED_STATES.includes(line.state);
// Two lines are alternatives when either names the other.
const alternatives = (data, orderId, line) => liveLines(data, orderId).map(x => x.line)
  .filter(other => other.id !== line.id && (other.alternative_of === line.id || line.alternative_of === other.id));
const invoiceOf = (data, orderId) => data.invoices.find(i => i.order_id === orderId) || null;
const coverageOf = (data, orderId, lineId) => data.coverage.filter(c => c.order_id === orderId && c.line_id === lineId).sort(bySeq);
const entriesOf = (data, orderId) => data.ledger_entries.filter(e => e.order_id === orderId).sort(bySeq);
const serviceType = (data, order) => order.service_type_id ? byId(data.service_types, order.service_type_id) : null;
const diagnostic = (data, order) => Boolean(serviceType(data, order) && serviceType(data, order).diagnostic);
const personOnFile = (data, person) => person === ACCOUNT_HOLDER || data.authorized_persons.some(p => p.id === person);
const personName = (data, person) => person === ACCOUNT_HOLDER ? 'the account holder'
  : ((byId(data.authorized_persons, person) || {}).display_name || person) + ' (' + person + ')';
const vehicleName = vehicle => vehicle.year + ' ' + vehicle.make + ' ' + vehicle.model + ' (' + vehicle.id + ')';

// ---- activity -------------------------------------------------------------------
function addNotice(data, at, kind, text, refs) {
  const {id, seq} = allocate(data, 'ntc');
  data.notices.push({id, seq, at, kind, text, refs});
  return id;
}
function addReceipt(data, at, action, requestId, text, refs, details = {}) {
  const {id, seq} = allocate(data, 'rcp');
  data.receipts.push({id, seq, at, action, request_id: requestId, text, refs, details});
  return id;
}
// The latest instant any run record carries. Slots, expiries, promised and
// pickup times lie in the future by nature and are not records of something
// that happened.
function latestRecord(data) {
  const stamps = [];
  const add = value => { if (value) stamps.push(value); };
  for (const a of data.appointments) { add(a.booked_at); add(a.arrived_at); add(a.closed_at); a.history.forEach(h => add(h.replaced_at)); }
  for (const o of data.orders) { add(o.opened_at); add(o.ready_at); add(o.released_at); add(o.pickup && o.pickup.set_at); o.fees.forEach(f => add(f.at)); }
  for (const e of data.estimates) {
    add(e.issued_at);
    for (const line of e.lines) { add(line.started_at); add(line.completed_at); line.decisions.forEach(d => add(d.at)); }
  }
  for (const c of data.coverage) { add(c.requested_at); add(c.updated_at); }
  for (const i of data.invoices) add(i.issued_at);
  for (const list of [data.ledger_entries, data.notices, data.receipts]) for (const row of list) add(row.at);
  return stamps.reduce((latest, value) => latest === null || time.instant(value) > time.instant(latest) ? value : latest, null);
}
// Null, or the latest record when it is dated after `now`.
function aheadOfClock(data, now) {
  const latest = latestRecord(data);
  return latest !== null && time.instant(latest) > time.instant(now) ? latest : null;
}

module.exports = {COLLECTIONS, SEQUENCED, ACCOUNT_HOLDER, AUTHORIZED_STATES, collections, rows, byId, zone, bySeq, allocate, nextSeq,
  bookedAppointment, remaining, started, currentOrder, estimatesOf, linesOf, findLine, liveLines, authorized, alternatives,
  invoiceOf, coverageOf, entriesOf, serviceType, diagnostic, personOnFile, personName, vehicleName, addNotice, addReceipt,
  latestRecord, aheadOfClock};
