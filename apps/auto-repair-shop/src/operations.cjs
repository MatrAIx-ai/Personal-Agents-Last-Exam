'use strict';
// Business tool handlers. Core supplies a working copy of the data, validates
// input and output, checks versions and request IDs, and commits or rolls
// back. A rule failure is thrown; nothing is then stored. Every committed
// write leaves exactly one receipt, listed by activity.list.
//
// Checks run in the order of the App's error list (rules.ORDER): not_found,
// invalid_state, slot_unavailable, outside_hours, too_late, ... A call that
// fits several returns the first. Receipts and refusals are written in the
// customer's words (words.cjs); a message that an ID does not exist repeats
// the ID it was given.
const {fail, copy, entry: named} = require('./domain-utils.cjs');
const APP = require('../app.json').app_id;
const time = require('./time.cjs');
const rec = require('./records.cjs');
const money = require('./money.cjs');
const rules = require('./rules.cjs');
const views = require('./views.cjs');
const words = require('./words.cjs');

const receipt = (ctx, data, action, args, text, refs, details) => rec.addReceipt(data, ctx.virtual_now, action, args.request_id, text, refs, details);

// ---- W2 appointments ---------------------------------------------------------------
// How an appointment that is no longer booked is described.
const CLOSED = {checked_in: 'checked in', cancelled: 'cancelled', no_show: 'marked as missed'};
function slotOf(data, id) {
  return rec.byId(data.slots, id) || fail('not_found', 'Slot ' + id + ' does not exist.');
}
function ownAppointment(data, id) {
  return rec.byId(data.appointments, id) || fail('not_found', 'Appointment ' + id + ' does not exist in this account.');
}
// A slot can be taken when it is of the right category, has not started and has a place left.
function available(data, slot, category, now) {
  const at = 'The drop-off time ' + words.when(data, slot.start);
  if (slot.category !== category) fail('slot_unavailable', at + ' is for ' + slot.category + ' work, not ' + category + ' work.');
  if (rec.started(slot, now)) fail('slot_unavailable', at + ' has passed and can no longer be booked.');
  if (rec.remaining(data, slot) <= 0) fail('slot_unavailable', at + ' is full.');
}

function book(ctx, data, args) {
  const now = ctx.virtual_now;
  const vehicle = views.vehicleOf(data, args.vehicle_id), slot = slotOf(data, args.slot_id);
  const type = rec.byId(data.service_types, args.service_type_id)
    || fail('not_found', 'Service type ' + args.service_type_id + ' is not offered by this shop.');
  const existing = rec.bookedAppointment(data, vehicle.id);
  if (existing) fail('invalid_state', words.vehicle(vehicle) + ' already has a booked appointment, on ' + words.when(data, rec.byId(data.slots, existing.slot_id).start) + '; move or cancel it instead.');
  available(data, slot, type.category, now);
  const {id, seq} = rec.allocate(data, 'apt');
  const appointment = {id, seq, vehicle_id: vehicle.id, slot_id: slot.id, service_type_id: type.id, concerns: args.concerns, stay: args.stay,
    status: 'booked', booked_at: now, history: [], arrived_at: null, order_id: null, closed_at: null};
  data.appointments.push(appointment);
  const receipt_id = receipt(ctx, data, 'appointment.book', args,
    'Booked ' + type.name + ' for ' + words.vehicle(vehicle) + ' on ' + words.when(data, slot.start) + '.',
    {vehicle_id: vehicle.id, appointment_id: id, slot_id: slot.id});
  return {appointment_id: id, receipt_id, appointment: views.appointmentView(data, now, appointment), remaining: rec.remaining(data, slot)};
}

function reschedule(ctx, data, args) {
  const now = ctx.virtual_now, appointment = ownAppointment(data, args.id), slot = slotOf(data, args.slot_id);
  if (appointment.status !== 'booked') fail('invalid_state', 'This appointment is ' + CLOSED[appointment.status] + ' and can no longer be changed.');
  const current = rec.byId(data.slots, appointment.slot_id);
  if (slot.id === current.id) fail('invalid_state', 'This appointment is already at ' + words.when(data, slot.start) + '.');
  available(data, slot, current.category, now);
  if (rec.started(current, now)) fail('too_late', 'The drop-off time of this appointment, ' + words.when(data, current.start) + ', has passed; it can no longer be moved.');
  appointment.history.push({slot_id: current.id, replaced_at: now});
  appointment.slot_id = slot.id;
  const receipt_id = receipt(ctx, data, 'appointment.reschedule', args,
    'Moved the appointment for ' + words.vehicle(views.vehicleOf(data, appointment.vehicle_id)) + ' from ' + words.when(data, current.start) + ' to ' + words.when(data, slot.start) + '.',
    {vehicle_id: appointment.vehicle_id, appointment_id: appointment.id, slot_id: slot.id, previous_slot_id: current.id});
  return {appointment_id: appointment.id, receipt_id, appointment: views.appointmentView(data, now, appointment), remaining: rec.remaining(data, slot)};
}

function cancel(ctx, data, args) {
  const now = ctx.virtual_now, appointment = ownAppointment(data, args.id);
  if (appointment.status !== 'booked') fail('invalid_state', 'This appointment is ' + CLOSED[appointment.status] + ' and cannot be cancelled.');
  const slot = rec.byId(data.slots, appointment.slot_id);
  if (rec.started(slot, now)) fail('too_late', 'The drop-off time of this appointment, ' + words.when(data, slot.start) + ', has passed; it can no longer be cancelled.');
  appointment.status = 'cancelled';
  appointment.closed_at = now;
  const receipt_id = receipt(ctx, data, 'appointment.cancel', args,
    'Cancelled the appointment for ' + words.vehicle(views.vehicleOf(data, appointment.vehicle_id)) + ' on ' + words.when(data, slot.start) + '.',
    {vehicle_id: appointment.vehicle_id, appointment_id: appointment.id, slot_id: slot.id});
  return {appointment_id: appointment.id, receipt_id, appointment: views.appointmentView(data, now, appointment)};
}

// ---- W3 authorization and warranty ----------------------------------------------------
const DECIDED = {authorize: 'authorized', decline: 'declined', hold: 'held', revoke: 'revoked'};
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
  const summary = lines.map(l => DECIDED[l.decision] + ' ' + words.line(estimate.lines.find(x => x.id === l.line_id))).join('; ');
  draft.receipts.push({id: receipt_id, seq, at: now, action: 'authorization.submit', request_id: args.request_id,
    text: 'Decisions on ' + words.estimate(estimate) + ' for ' + words.vehicleOf(draft, order) + ': ' + summary + '. Your share of the authorized work is '
      + words.usd(draft, position.customer_share_cents)
      + (position.exposure_cents ? ', of which ' + words.usd(draft, position.exposure_cents) + ' depends on a payer decision that is still pending' : '') + '.'
      + (restocking_fee_cents ? ' A restocking fee of ' + words.usd(draft, restocking_fee_cents) + ' was charged.' : ''),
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
  if (order.state === 'released') fail('invalid_state', 'This repair is released; a warranty request is made before the vehicle is collected.');
  if (prior.id === order.id || prior.state !== 'released') fail('invalid_state', 'The repair named as the earlier one is not an earlier, released repair.');
  if (prior.vehicle_id !== order.vehicle_id) fail('invalid_state', 'The earlier repair named was for another vehicle.');
  if (priorLine.line.state !== 'completed') fail('invalid_state', words.line(priorLine.line) + ' of the earlier repair was not completed, so it carries no warranty.');
  if (found.line.replaced) fail('superseded_estimate', words.line(found.line) + ' was replaced when its estimate was reissued.');
  const terms = views.warrantyView(data, now, prior), miles_since = order.mileage - prior.mileage;
  const earlier = 'the repair released on ' + words.today(data, prior.released_at);
  // The date checked is the day of this request; the mileage is the reading taken when the vehicle came in for this repair.
  if (!terms || time.localDate(now, zone) > terms.expires_on || order.mileage > terms.expires_at_mileage) {
    fail('warranty_expired', 'The warranty of ' + earlier + (terms
      ? ' ended on ' + words.day(terms.expires_on) + ' or at ' + words.miles(terms.expires_at_mileage) + ', whichever came first. This request was made on '
        + words.today(data, now) + ', and the vehicle came in on ' + words.today(data, order.opened_at) + ' at ' + words.miles(order.mileage) + '.' : ' has no terms on record.'));
  }
  if (rec.coverageOf(data, order.id, found.line.id).some(c => c.payer.kind === 'shop_warranty')) {
    fail('already_requested', 'Warranty coverage was already requested for ' + words.line(found.line) + '.');
  }
  const {id, seq} = rec.allocate(data, 'cov');
  const record = {id, seq, order_id: order.id, line_id: found.line.id, payer: {kind: 'shop_warranty', name: data.shop.name, reference: 'WR-' + id},
    state: 'pending', approved_cents: null, reason: null, requested_at: now, updated_at: now,
    warranty_of: {order_id: prior.id, line_id: priorLine.line.id},
    history: [{state: 'pending', approved_cents: null, reason: null, at: now, event_id: null}]};
  data.coverage.push(record);
  const receipt_id = receipt(ctx, data, 'warranty.request', args,
    'Requested warranty coverage for ' + words.line(found.line) + ' under ' + words.line(priorLine.line) + ' of ' + earlier
      + ' (warranty until ' + words.day(terms.expires_on) + ' or ' + words.miles(terms.expires_at_mileage) + '). The shop\'s decision is pending.',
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
    'Payment of ' + words.usd(data, args.amount_cents) + ' for the repair of ' + words.vehicleOf(data, order) + ' from ' + method.label + ': '
      + words.usd(data, split.toward) + ' toward what you owed'
      + (split.fronting ? ', ' + words.usd(data, split.fronting) + ' paid ahead for a payer that has approved it and not yet paid' : '')
      + (stored.cents ? '. Storage of ' + words.usd(data, stored.cents) + ' for ' + words.plural(stored.days, 'day') + ' was posted with it' : '') + '.',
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
  if (order.state === 'released') fail('invalid_state', 'This repair is released; its pickup can no longer be changed.');
  if (at !== null) {
    if (!insideHours(data, at)) fail('outside_hours', 'The pickup time ' + words.when(data, at) + ' is outside the shop\'s business hours. ' + words.hoursOn(data, at));
    if (time.instant(at) < time.instant(now)) fail('too_late', 'The pickup time ' + words.when(data, at) + ' has already passed.');
  }
  order.pickup = at === null && person === null ? null : {time: at, person, set_at: now};
  const car = words.vehicleOf(data, order);
  const text = order.pickup === null ? 'Cleared the pickup of ' + car + '.'
    : 'Pickup of ' + car + ': ' + (at ? words.when(data, at) : 'no time set') + ', collected by '
      + (person === null ? 'nobody named' : words.person(data, person)) + '.';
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
