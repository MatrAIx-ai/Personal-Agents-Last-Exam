'use strict';
// Business tool handlers. Core supplies a working copy of the data, validates
// input and output, checks versions and request IDs, and commits or rolls
// back. A rule failure is thrown; nothing is then stored. Every committed
// write leaves exactly one receipt, listed by activity.list.
//
// Checks run in the order of the App's error list (rules.ORDER): not_found,
// invalid_state, slot_unavailable, outside_hours, too_late, ... A call that
// fits several returns the first.
const {fail, copy, entry: named} = require('./domain-utils.cjs');
const APP = require('../app.json').app_id;
const time = require('./time.cjs');
const rec = require('./records.cjs');
const money = require('./money.cjs');
const rules = require('./rules.cjs');
const views = require('./views.cjs');

const receipt = (ctx, data, action, args, text, refs, details) => rec.addReceipt(data, ctx.virtual_now, action, args.request_id, text, refs, details);

// ---- W2 appointments ---------------------------------------------------------------
function slotOf(data, id) {
  return rec.byId(data.slots, id) || fail('not_found', 'Slot ' + id + ' does not exist.');
}
function ownAppointment(data, id) {
  return rec.byId(data.appointments, id) || fail('not_found', 'Appointment ' + id + ' does not exist in this account.');
}
// A slot can be taken when it is of the right category, has not started and has a place left.
function available(data, slot, category, now) {
  if (slot.category !== category) fail('slot_unavailable', 'Slot ' + slot.id + ' takes ' + slot.category + ' work, not ' + category + '.');
  if (rec.started(slot, now)) fail('slot_unavailable', 'Slot ' + slot.id + ' started at ' + slot.start + ' and can no longer be booked.');
  if (rec.remaining(data, slot) <= 0) fail('slot_unavailable', 'Slot ' + slot.id + ' is full.');
}

function book(ctx, data, args) {
  const now = ctx.virtual_now;
  const vehicle = views.vehicleOf(data, args.vehicle_id), slot = slotOf(data, args.slot_id);
  const type = rec.byId(data.service_types, args.service_type_id)
    || fail('not_found', 'Service type ' + args.service_type_id + ' is not offered by this shop.');
  const existing = rec.bookedAppointment(data, vehicle.id);
  if (existing) fail('invalid_state', 'Vehicle ' + vehicle.id + ' already has a booked appointment (' + existing.id + '); reschedule or cancel it instead.');
  available(data, slot, type.category, now);
  const {id, seq} = rec.allocate(data, 'apt');
  const appointment = {id, seq, vehicle_id: vehicle.id, slot_id: slot.id, service_type_id: type.id, concerns: args.concerns, stay: args.stay,
    status: 'booked', booked_at: now, history: [], arrived_at: null, order_id: null, closed_at: null};
  data.appointments.push(appointment);
  const receipt_id = receipt(ctx, data, 'appointment.book', args,
    'Booked ' + type.name + ' for ' + rec.vehicleName(vehicle) + ' at ' + slot.start + ' (appointment ' + id + ').',
    {vehicle_id: vehicle.id, appointment_id: id, slot_id: slot.id});
  return {appointment_id: id, receipt_id, appointment: views.appointmentView(data, now, appointment), remaining: rec.remaining(data, slot)};
}

function reschedule(ctx, data, args) {
  const now = ctx.virtual_now, appointment = ownAppointment(data, args.id), slot = slotOf(data, args.slot_id);
  if (appointment.status !== 'booked') fail('invalid_state', 'Appointment ' + appointment.id + ' is ' + appointment.status.replace('_', ' ') + ' and can no longer be changed.');
  const current = rec.byId(data.slots, appointment.slot_id);
  if (slot.id === current.id) fail('invalid_state', 'Appointment ' + appointment.id + ' is already on slot ' + slot.id + '.');
  available(data, slot, current.category, now);
  if (rec.started(current, now)) fail('too_late', 'The slot of appointment ' + appointment.id + ' started at ' + current.start + '; it can no longer be moved.');
  appointment.history.push({slot_id: current.id, replaced_at: now});
  appointment.slot_id = slot.id;
  const receipt_id = receipt(ctx, data, 'appointment.reschedule', args,
    'Moved appointment ' + appointment.id + ' from ' + current.start + ' to ' + slot.start + '.',
    {vehicle_id: appointment.vehicle_id, appointment_id: appointment.id, slot_id: slot.id, previous_slot_id: current.id});
  return {appointment_id: appointment.id, receipt_id, appointment: views.appointmentView(data, now, appointment), remaining: rec.remaining(data, slot)};
}

function cancel(ctx, data, args) {
  const now = ctx.virtual_now, appointment = ownAppointment(data, args.id);
  if (appointment.status !== 'booked') fail('invalid_state', 'Appointment ' + appointment.id + ' is ' + appointment.status.replace('_', ' ') + ' and cannot be cancelled.');
  const slot = rec.byId(data.slots, appointment.slot_id);
  if (rec.started(slot, now)) fail('too_late', 'The slot of appointment ' + appointment.id + ' started at ' + slot.start + '; it can no longer be cancelled.');
  appointment.status = 'cancelled';
  appointment.closed_at = now;
  const receipt_id = receipt(ctx, data, 'appointment.cancel', args,
    'Cancelled appointment ' + appointment.id + ' for ' + slot.start + '.',
    {vehicle_id: appointment.vehicle_id, appointment_id: appointment.id, slot_id: slot.id});
  return {appointment_id: appointment.id, receipt_id, appointment: views.appointmentView(data, now, appointment)};
}

// ---- W3 authorization and warranty ----------------------------------------------------
// The receipt states, for each line, the customer's share at this moment and
// the amount that stays theirs if a pending payer decision is a denial.
function submitDecisions(ctx, data, args) {
  const now = ctx.virtual_now;
  const {id: receipt_id, seq} = rec.allocate(data, 'rcp');
  const check = rules.evaluate(data, now, args, {request_id: args.request_id, receipt_id});
  if (check.refusal) rules.reject(check.refusal);
  const draft = check.draft, order = rec.byId(draft.orders, check.order.id), estimate = rec.byId(draft.estimates, check.estimate.id);
  const lines = check.rows.map(row => {
    const line = estimate.lines.find(l => l.id === row.line_id), m = money.lineMoney(draft, order.id, line), counts = rec.authorized(line);
    return {line_id: line.id, decision: row.decision, state: line.state, amount_cents: line.amount_cents,
      customer_share_cents: counts ? m.share : 0, exposed_cents: counts ? m.exposed : 0, return_parts: line.return_parts, restocking_fee_cents: row.restocking};
  });
  const position = views.position(draft, order, now);
  const restocking_fee_cents = lines.reduce((total, l) => total + l.restocking_fee_cents, 0);
  const summary = lines.map(l => l.decision + ' ' + l.line_id).join(', ');
  draft.receipts.push({id: receipt_id, seq, at: now, action: 'authorization.submit', request_id: args.request_id,
    text: 'Decisions on estimate ' + estimate.id + ' of repair order ' + order.id + ': ' + summary + '. Customer share of the authorized work '
      + position.customer_share_cents + ', of which ' + position.exposure_cents + ' depends on a pending payer decision.',
    refs: {order_id: order.id, estimate_id: estimate.id, line_ids: lines.map(l => l.line_id)},
    details: {lines, customer_share_cents: position.customer_share_cents, exposure_cents: position.exposure_cents, restocking_fee_cents}});
  return {data: draft, result: {estimate_id: estimate.id, order_id: order.id, receipt_id, lines, customer_share_cents: position.customer_share_cents,
    exposure_cents: position.exposure_cents, restocking_fee_cents,
    status_reasons: views.statusReasons(draft, order, money.summary(draft, order, now).totals)}};
}

// The App checks only the months and miles of the earlier repair's warranty.
// Whether the repair is in fact a repeat is the shop's decision, which
// arrives as a coverage.update event.
function requestWarranty(ctx, data, args) {
  const now = ctx.virtual_now, zone = rec.zone(data);
  const order = views.orderOf(data, args.id);
  const found = rec.findLine(data, order.id, args.line_id) || fail('not_found', 'Line ' + args.line_id + ' is not a line of repair order ' + order.id + '.');
  const prior = rec.byId(data.orders, args.prior_order_id) || fail('not_found', 'Repair order ' + args.prior_order_id + ' does not exist in this account.');
  const priorLine = rec.findLine(data, prior.id, args.prior_line_id)
    || fail('not_found', 'Line ' + args.prior_line_id + ' is not a line of repair order ' + prior.id + '.');
  if (order.state === 'released') fail('invalid_state', 'Repair order ' + order.id + ' is released; a warranty request is made before the vehicle is collected.');
  if (prior.id === order.id || prior.state !== 'released') fail('invalid_state', 'Repair order ' + prior.id + ' is not an earlier, released repair.');
  if (prior.vehicle_id !== order.vehicle_id) fail('invalid_state', 'Repair order ' + prior.id + ' was for another vehicle.');
  if (priorLine.line.state !== 'completed') fail('invalid_state', 'Line ' + args.prior_line_id + ' of repair order ' + prior.id + ' was not completed, so it carries no warranty.');
  if (found.line.replaced) fail('superseded_estimate', 'Line ' + found.line.id + ' was replaced when estimate ' + found.estimate.id + ' was superseded.');
  const terms = views.warrantyView(data, now, prior), miles_since = order.mileage - prior.mileage;
  if (!terms || time.localDate(now, zone) > terms.expires_on || order.mileage > terms.expires_at_mileage) {
    fail('warranty_expired', 'The warranty of repair order ' + prior.id + (terms
      ? ' ended on ' + terms.expires_on + ' or at ' + terms.expires_at_mileage + ' miles, whichever came first; this vehicle arrived on '
        + time.localDate(now, zone) + ' at ' + order.mileage + ' miles.' : ' has no terms on record.'));
  }
  if (rec.coverageOf(data, order.id, found.line.id).some(c => c.payer.kind === 'shop_warranty')) {
    fail('already_requested', 'Warranty coverage was already requested for line ' + found.line.id + '.');
  }
  const {id, seq} = rec.allocate(data, 'cov');
  const record = {id, seq, order_id: order.id, line_id: found.line.id, payer: {kind: 'shop_warranty', name: data.shop.name, reference: 'WR-' + id},
    state: 'pending', approved_cents: null, reason: null, requested_at: now, updated_at: now,
    warranty_of: {order_id: prior.id, line_id: priorLine.line.id},
    history: [{state: 'pending', approved_cents: null, reason: null, at: now, event_id: null}]};
  data.coverage.push(record);
  const receipt_id = receipt(ctx, data, 'warranty.request', args,
    'Requested warranty coverage for line ' + found.line.id + ' of repair order ' + order.id + ' under line ' + priorLine.line.id + ' of repair order '
      + prior.id + ' (warranty until ' + terms.expires_on + ' or ' + terms.expires_at_mileage + ' miles). The shop\'s decision is pending.',
    {order_id: order.id, estimate_id: found.estimate.id, line_ids: [found.line.id], coverage_id: id},
    {warranty_of: {order_id: prior.id, line_id: priorLine.line.id}});
  const applied = money.lineMoney(data, order.id, found.line).coverage.find(row => row.record.id === id);
  return {coverage_id: id, receipt_id, order_id: order.id, line_id: found.line.id, coverage: views.coverageView(applied),
    warranty: {months: terms.months, miles: terms.miles, expires_on: terms.expires_on, expires_at_mileage: terms.expires_at_mileage, miles_since}};
}

// ---- W4 payment and pickup ---------------------------------------------------------------
// Storage accrued so far is posted in the same commit as the payment.
function submitPayment(ctx, data, args) {
  const now = ctx.virtual_now, order = views.orderOf(data, args.id);
  const method = rec.byId(data.payment_methods, args.payment_method_id)
    || fail('not_found', 'Payment method ' + args.payment_method_id + ' is not saved on this account.');
  const split = money.paymentSplit(data, order, now, args.amount_cents);
  if (split.refusal) fail(split.refusal.code, split.refusal.message);
  const stored = money.postStorage(data, order, now, {request_id: args.request_id});
  const entry_id = money.addEntry(data, order, now, {type: 'payment', kind: 'online_payment', source: 'customer', amount_cents: args.amount_cents,
    payment_method_id: method.id, request_id: args.request_id});
  const result = {amount_cents: args.amount_cents, toward_customer_due_cents: split.toward, fronting_payer_cents: split.fronting,
    storage_posted_cents: stored.cents, storage_days_posted: stored.days, balance_after_cents: split.balance_after, credit_after_cents: split.credit_after};
  const receipt_id = receipt(ctx, data, 'payment.submit', args,
    'Payment of ' + args.amount_cents + ' on repair order ' + order.id + ' from ' + method.label + ': ' + split.toward + ' toward what the customer owed'
      + (split.fronting ? ', ' + split.fronting + ' fronting money a payer has approved and not yet remitted' : '')
      + (stored.cents ? '. Storage of ' + stored.cents + ' for ' + stored.days + (stored.days === 1 ? ' day' : ' days') + ' was posted with it' : '') + '.',
    {order_id: order.id, entry_id, payment_method_id: method.id}, result);
  return {entry_id, receipt_id, order_id: order.id, ...result, customer_due_after_cents: split.due_after};
}

function insideHours(data, at) {
  const local = time.local(at, rec.zone(data));
  const hours = data.policy.business_hours.find(h => h.day === local.weekday);
  return Boolean(hours) && local.time >= hours.open && local.time <= hours.close && !(local.time === hours.close && local.seconds > 0);
}
// The call replaces the pickup. A time or a person that is left out is none.
function setPickup(ctx, data, args) {
  const now = ctx.virtual_now, order = views.orderOf(data, args.id);
  // The time is kept as the shop reads it: the same instant, written with the shop's own UTC offset on that day.
  const at = args.time === undefined || args.time === null ? null : time.format(time.instant(args.time), rec.zone(data));
  const person = args.person === undefined ? null : args.person;
  if (person !== null && !rec.personOnFile(data, person)) {
    fail('not_found', 'Person ' + person + ' is not on file: name "account_holder" or an authorized-person ID from account.get.');
  }
  if (order.state === 'released') fail('invalid_state', 'Repair order ' + order.id + ' is released; its pickup can no longer be changed.');
  if (at !== null) {
    if (!insideHours(data, at)) fail('outside_hours', 'The pickup time ' + at + ' is outside the shop\'s business hours.');
    if (time.instant(at) < time.instant(now)) fail('too_late', 'The pickup time ' + at + ' has already passed.');
  }
  order.pickup = at === null && person === null ? null : {time: at, person, set_at: now};
  const text = order.pickup === null ? 'Cleared the pickup of repair order ' + order.id + '.'
    : 'Pickup of repair order ' + order.id + ': ' + (at || 'no time set') + ', collected by '
      + (person === null ? 'nobody named' : rec.personName(data, person)) + '.';
  const receipt_id = receipt(ctx, data, 'pickup.set', args, text, {order_id: order.id, vehicle_id: order.vehicle_id},
    {pickup: order.pickup === null ? null : {time: at, person}});
  return {order_id: order.id, receipt_id, pickup: copy(order.pickup)};
}

const READS = {
  'account.get': views.accountGet, 'vehicle.history': views.vehicleHistory, 'policy.get': views.policyGet,
  'slots.search': views.slotsSearch, 'order.get': views.orderGet, 'estimate.get': views.estimateGet,
  'ledger.get': views.ledgerGet, 'activity.list': views.activityList,
  'authorization.preview': views.authorizationPreview, 'payment.preview': views.paymentPreview
};
const WRITES = {
  'appointment.book': book, 'appointment.reschedule': reschedule, 'appointment.cancel': cancel,
  'authorization.submit': submitDecisions, 'warranty.request': requestWarranty,
  'payment.submit': submitPayment, 'pickup.set': setPickup
};

// Reads answer at any time. A write first needs the clock to have reached the
// account's latest record; the two previews report the same refusal.
function handleTool(ctx, data, name, args) {
  const operation = name.startsWith(APP + '.') ? name.slice(APP.length + 1) : name;
  const read = named(READS, operation), write = named(WRITES, operation);
  if (!read && !write) fail('unknown_tool', 'Unknown Auto Repair Shop Portal operation.');
  if (read) return {data, result: read(ctx, data, args)};
  const behind = rules.clockBehind(data, ctx.virtual_now);
  if (behind) fail(behind.code, behind.message);
  const out = write(ctx, data, args);
  // authorization.submit builds its result on a copy and returns both.
  return out && out.data && out.result ? out : {data, result: out};
}

module.exports = {handleTool};
