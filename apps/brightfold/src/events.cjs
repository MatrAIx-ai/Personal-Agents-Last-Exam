'use strict';

const {instant} = require('./time.cjs');
const {STAGES, rule, find, activeReservation, earliestReturn} = require('./domain.cjs');
const {record} = require('./notices.cjs');
const {issueInvoice} = require('./operations.cjs');

const check = (ok, message) => rule(ok, message, 'invalid_event');

function closeSlot(data, at, now, event) {
  const {slot_id: slotId, reason} = event.payload;
  const slot = find(data.slots, slotId);
  check(slot, 'Unknown window ' + JSON.stringify(slotId) + '.');
  check(!slot.closed, 'Window ' + slot.id + ' is already closed.');
  check(now < instant(slot.start), 'Only a future window can close; ' + slot.id + ' has started or passed.');
  const affected = [];
  for (const order of data.orders) {
    for (const r of order.reservations) if (r.slot_id === slot.id && r.status === 'reserved') affected.push([order, r]);
  }
  const dispatched = affected.filter(([order]) => order.status === 'dispatched').map(([order]) => order.id);
  check(!dispatched.length, 'Window ' + slot.id + ' is reserved by dispatched order ' + dispatched.join(', ') +
    '; post-dispatch disruption is outside v1, so no reservation was changed.');
  slot.closed = true;
  slot.closure = {at, reason};
  for (const [order, r] of affected) {
    r.status = 'disrupted';
    r.ended_at = at;
    r.end_reason = 'provider_closure';
    record(data, order, at, 'window_closed', {event_id: event.event_id, slot_id: slot.id, leg: r.leg, reason, disrupted_reservation_id: r.id});
  }
}

function delay(data, at, now, event) {
  const {order_id: orderId, earliest_return_at: earliestAt, reason} = event.payload;
  const order = find(data.orders, orderId);
  check(order, 'Unknown order ' + JSON.stringify(orderId) + '.');
  check(['picked_up', 'cleaning', 'ready'].includes(order.status), 'A delay applies after pickup and before dispatch; order ' + order.id + ' is ' + order.status + '.');
  const pickupSlot = find(data.slots, activeReservation(order, 'pickup').slot_id);
  const current = earliestReturn(data, order.choices.service_id, pickupSlot, order);
  check(instant(earliestAt) > Math.max(now, current), 'A delay must move the earliest return later than both now and the current earliest return.');
  order.provider_earliest_return_at = earliestAt;
  const ret = activeReservation(order, 'return');
  const slot = find(data.slots, ret.slot_id);
  let disrupted = null;
  if (ret.status === 'reserved' && instant(slot.start) < instant(earliestAt)) {
    ret.status = 'disrupted';
    ret.ended_at = at;
    ret.end_reason = 'provider_delay';
    disrupted = ret.id;
  }
  record(data, order, at, 'delayed', {event_id: event.event_id, reason, earliest_return_at: earliestAt, slot_id: slot.id, disrupted_reservation_id: disrupted});
}

function progress(data, at, now, event) {
  const {order_id: orderId, status} = event.payload;
  const order = find(data.orders, orderId);
  check(order, 'Unknown order ' + JSON.stringify(orderId) + '.');
  check(STAGES.includes(order.status) && STAGES[STAGES.indexOf(order.status) + 1] === status,
    'Invalid custody transition ' + order.status + ' → ' + status + '; progress moves one step at a time.');
  const details = {event_id: event.event_id};
  if (status === 'picked_up' || status === 'dispatched' || status === 'delivered') {
    const leg = status === 'picked_up' ? 'pickup' : 'return';
    const r = activeReservation(order, leg);
    const slot = find(data.slots, r.slot_id);
    check(r.status === 'reserved' && !slot.closed, (status === 'picked_up' ? 'Pickup' : status === 'dispatched' ? 'Dispatch' : 'Delivery') +
      ' requires a valid confirmed ' + leg + ' reservation; order ' + order.id + ' has ' + r.status + ' ' + slot.id + '.');
    check(now < instant(slot.end), 'The ' + leg + ' window ' + slot.id + ' has ended.');
    if (status === 'dispatched') {
      const earliest = earliestReturn(data, order.choices.service_id, find(data.slots, activeReservation(order, 'pickup').slot_id), order);
      check(instant(slot.start) >= earliest, 'The return window starts before the earliest return time.');
    } else {
      check(now >= instant(slot.start), 'The ' + leg + ' happens inside its window; ' + slot.id + ' has not started.');
      r.status = 'fulfilled';
      r.ended_at = at;
      r.end_reason = status;
    }
    details.reservation_id = r.id;
  }
  order.status = status;
  if (status === 'delivered') {
    const historyId = order.id + '-h' + (order.history.length + 1);
    details.invoice_id = issueInvoice(data, order, at, 'service', [...order.price.lines, ...order.price.fees], historyId).id;
  }
  record(data, order, at, status, details);
}

function applyEvent(ctx, data, event) {
  const at = ctx.virtual_now;
  const now = instant(at);
  check(ctx.role === 'infra' && instant(event.at) === now, 'Provider events are applied by Infra at the event time.');
  if (event.operation === 'brightfold.slot.close') closeSlot(data, at, now, event);
  else if (event.operation === 'brightfold.order.delay') delay(data, at, now, event);
  else if (event.operation === 'brightfold.order.progress') progress(data, at, now, event);
  else check(false, 'Unsupported event ' + event.operation + '.');
  return data;
}

module.exports = {applyEvent};
