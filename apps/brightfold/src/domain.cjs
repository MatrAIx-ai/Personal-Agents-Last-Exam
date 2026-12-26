'use strict';

const {HOUR, MINUTE, instant, localDate, localStamp, addDays} = require('./time.cjs');

// Approved v1 business constants (proposal §2 "Proposed business rules").
const QUOTE_TTL = 15 * MINUTE;          // valid while now < created_at + 15 min
const PICKUP_CUTOFF = 2 * HOUR;         // ordinary cutoff: 2 h before the pickup window starts
const STAGES = ['scheduled', 'picked_up', 'cleaning', 'ready', 'dispatched', 'delivered'];
const HOLDS_CAPACITY = ['reserved', 'fulfilled'];
const CHOICE_FIELDS = ['service_id', 'items', 'care', 'address_id', 'pickup_slot_id', 'return_slot_id'];
const AMENDABLE = ['service_id', 'items', 'care', 'pickup_slot_id', 'return_slot_id'];

function fail(message, code = 'invalid_operation') {
  throw Object.assign(new Error(message), {code});
}

function rule(condition, message, code) {
  if (!condition) fail(message, code);
}

const find = (rows, id) => rows.find(row => row.id === id);
// The items a service offers (seed records items[], each with its service_id).
const serviceItems = (data, serviceId) => data.items.filter(item => item.service_id === serviceId);

// The application, not policies.constraints, decides which records belong to the
// bound customer. Core supplies the trusted binding; data.account_id must be in it.
function boundAccount(ctx, data) {
  const bound = (ctx.binding?.accounts || []).some(row => row.app_id === 'brightfold' && row.account_id === data.account_id);
  rule(bound, 'The customer account is outside this session binding.', 'permission_denied');
  const account = find(data.accounts, data.account_id);
  rule(account, 'The bound customer account is missing.', 'permission_denied');
  return account;
}

// Foreign and missing IDs produce the same answer so IDs cannot be probed.
function owned(rows, id, accountId, noun) {
  const row = typeof id === 'string' ? find(rows, id) : null;
  rule(row && row.account_id === accountId, 'No ' + noun + ' ' + JSON.stringify(id) + ' is available to this customer.', 'permission_denied');
  return row;
}

function nextId(rows, prefix) {
  let max = 0;
  for (const row of rows) {
    const match = typeof row.id === 'string' && row.id.match(new RegExp('^' + prefix + '-(\\d+)$'));
    if (match) max = Math.max(max, Number(match[1]));
  }
  return prefix + '-' + String(max + 1).padStart(3, '0');
}

function occupied(data, slotId, exceptOrderId) {
  let count = 0;
  for (const order of data.orders) {
    if (order.id === exceptOrderId) continue;
    for (const r of order.reservations) if (r.slot_id === slotId && HOLDS_CAPACITY.includes(r.status)) count++;
  }
  return count;
}

function remaining(data, slot) {
  return slot.closed ? 0 : Math.max(0, slot.capacity - occupied(data, slot.id));
}

const activeReservation = (order, leg) => find(order.reservations, order[leg + '_reservation_id']);
const pickupCutoff = slot => instant(slot.start) - PICKUP_CUTOFF;

function pricebookAt(data, ms) {
  return data.pricebooks.filter(book => instant(book.effective_at) <= ms)
    .sort((a, b) => instant(b.effective_at) - instant(a.effective_at) || b.revision - a.revision)[0] || null;
}

// Turnaround is counted in days on the provider's calendar, as Rinse publishes it ("Standard
// turnaround is 3–4 days"): the earliest standard return is a window on the evening three days after the pickup
// date (the lower end of the range); next-day rush (Wash & Fold only) allows the next evening. A return earlier
// than the standard turnaround is a rush.
const returnFloor = (pickupSlot, days) => instant(localStamp(addDays(localDate(pickupSlot.start), days), 0));
const fastestDays = service => service.rush ? service.rush.turnaround_days : service.turnaround_days[0];
const standardReturn = (service, pickupSlot) => returnFloor(pickupSlot, service.turnaround_days[0]);
const rushApplies = (service, pickupSlot, returnSlot) => Boolean(service.rush) && instant(returnSlot.start) < standardReturn(service, pickupSlot);
const servedCity = (data, city) => !(data.service_areas || []).length || data.service_areas.some(area => area.city === city);

function earliestReturn(data, serviceId, pickupSlot, order) {
  const service = find(data.services, serviceId);
  const byTurnaround = returnFloor(pickupSlot, fastestDays(service));
  const provider = order?.provider_earliest_return_at ? instant(order.provider_earliest_return_at) : 0;
  return Math.max(byTurnaround, provider);
}

function itemKey(items) {
  return JSON.stringify(items.map(line => [line.item, line.quantity]));
}

// Booking/rebooking availability of a window for one customer action.
function windowStatus(data, slot, now) {
  if (slot.closed) return 'closed';
  if (slot.kind === 'pickup' && now >= pickupCutoff(slot)) return 'past_cutoff';
  if (slot.kind === 'return' && now >= instant(slot.start)) return 'started';
  if (remaining(data, slot) <= 0) return 'full';
  return 'available';
}

function needsRebooking(order) {
  if (['cancelled', 'delivered'].includes(order.status)) return [];
  return ['pickup', 'return'].filter(leg => activeReservation(order, leg)?.status === 'disrupted');
}

module.exports = {QUOTE_TTL, PICKUP_CUTOFF, STAGES, HOLDS_CAPACITY, CHOICE_FIELDS, AMENDABLE, fail, rule, find, serviceItems,
  boundAccount, owned, nextId, occupied, remaining, activeReservation, pickupCutoff, pricebookAt, earliestReturn,
  itemKey, windowStatus, needsRebooking, fastestDays, standardReturn, rushApplies, servedCity};
