'use strict';
// Incoming Infra events: what the shop, its suppliers and third-party payers
// do. A Task writes them before the run; Core has already checked the
// envelope against schemas/events.schema.json, the declared event types, the
// event ID and the version, and has set ctx.virtual_now to the event's time.
//
// An event names vehicles and authorized persons by their seed IDs, and
// orders, estimates and lines by IDs from the seed or from an earlier event.
// It never needs the ID of a record an Agent write created.
//
// An event that breaks a rule is rejected as invalid_event: the handler
// throws, nothing is stored, the clock does not move and Core keeps no
// receipt. The message of a rejection is for the Task author and names
// records by ID. Each applied event writes exactly one notice, in the
// customer's words (words.cjs), with the record IDs in its refs.
const {fail, entry: named} = require('./domain-utils.cjs');
const APP = require('../app.json').app_id;
const time = require('./time.cjs');
const rec = require('./records.cjs');
const money = require('./money.cjs');
const words = require('./words.cjs');

const reject = message => fail('invalid_event', message);
const orderOf = (data, id) => rec.byId(data.orders, id) || reject('Repair order ' + id + ' does not exist.');
const lineOf = (data, order, id) => {
  const found = rec.findLine(data, order.id, id) || reject('Line ' + id + ' is not a line of repair order ' + order.id + '.');
  if (found.line.replaced) reject('Line ' + id + ' was replaced when estimate ' + found.estimate.id + ' was superseded.');
  return found;
};

// visit.resolve names the vehicle, not the appointment: it resolves the
// vehicle's one booked appointment as it stands now, whether it came from the
// seed or the Agent booked, moved or rebooked it during the run.
function visitResolve(ctx, data, payload, eventId) {
  const now = ctx.virtual_now;
  const vehicle = rec.byId(data.vehicles, payload.vehicle_id) || reject('Vehicle ' + payload.vehicle_id + ' does not exist in this account.');
  const booked = rec.bookedAppointment(data, vehicle.id);
  // An event that pins an appointment applies only while that one is the booked one.
  if (payload.appointment_id !== undefined && (!booked || booked.id !== payload.appointment_id)) {
    reject('Appointment ' + payload.appointment_id + ' is not the booked appointment of vehicle ' + vehicle.id + '.');
  }
  if (payload.outcome === 'no_show') {
    if (!booked) reject('Vehicle ' + vehicle.id + ' has no booked appointment to mark as missed.');
    const slot = rec.byId(data.slots, booked.slot_id);
    if (!rec.started(slot, now)) reject('The slot of appointment ' + booked.id + ' starts at ' + slot.start + ' and has not started; it cannot be marked as missed.');
    booked.status = 'no_show';
    booked.closed_at = now;
    rec.addNotice(data, now, 'no_show', 'The appointment for ' + words.vehicle(vehicle) + ' on ' + words.when(data, slot.start) + ' was missed.',
      {event_id: eventId, vehicle_id: vehicle.id, appointment_id: booked.id});
    return;
  }
  if (rec.rows(data).some(row => row.id === payload.order_id)) reject('ID ' + payload.order_id + ' is already in use.');
  const current = rec.currentOrder(data, vehicle.id);
  if (current) reject('Vehicle ' + vehicle.id + ' already has repair order ' + current.id + ', which is not released.');
  const typeId = payload.service_type_id !== undefined ? payload.service_type_id : booked ? booked.service_type_id : null;
  if (typeId !== null && !rec.byId(data.service_types, typeId)) reject('Service type ' + typeId + ' is not offered by this shop.');
  // An odometer does not run backwards. A reading below the last one on file is a mistake in the event, and it would
  // let a later warranty check count miles that were never driven.
  if (payload.mileage < vehicle.mileage) {
    reject('Vehicle ' + vehicle.id + ' was last recorded at ' + vehicle.mileage + ' miles; an arrival at ' + payload.mileage + ' miles is not accepted.');
  }
  // The booked slot is not compared with the arrival time. Both are kept:
  // the appointment keeps its slot and records when the vehicle arrived.
  let arrival = 'It arrived without a booked appointment.';
  if (booked) {
    const slot = rec.byId(data.slots, booked.slot_id);
    booked.status = 'checked_in';
    booked.arrived_at = now;
    booked.order_id = payload.order_id;
    arrival = 'The appointment booked for ' + words.when(data, slot.start) + ' was checked in.';
  }
  data.orders.push({id: payload.order_id, seq: rec.nextSeq(data), vehicle_id: vehicle.id, appointment_id: booked ? booked.id : null,
    service_type_id: typeId, state: 'open', opened_at: now, mileage: payload.mileage,
    concerns: payload.concerns !== undefined ? payload.concerns : booked ? booked.concerns : null,
    promise_time: null, ready_at: null, released_at: null, released_to: null, pickup: null, fees: [], storage_posted_days: 0, warranty: null,
    ...(payload.external_ref ? {external_ref: payload.external_ref} : {})});
  vehicle.mileage = payload.mileage;
  rec.addNotice(data, now, 'checked_in', words.vehicle(vehicle) + ' arrived on ' + words.when(data, now) + ' with ' + words.miles(payload.mileage) + '. ' + arrival
    + ' A repair order is open.',
    {event_id: eventId, vehicle_id: vehicle.id, appointment_id: booked ? booked.id : null, order_id: payload.order_id});
}

// An estimate is an immutable revision. A reissue supersedes the named
// revision: its lines that are not yet authorized are replaced; lines already
// authorized keep their revision and their state.
function estimateIssue(ctx, data, payload, eventId) {
  const now = ctx.virtual_now, order = orderOf(data, payload.order_id);
  if (order.state !== 'open') reject('Repair order ' + order.id + ' is ' + order.state + '; an estimate can be issued only while it is open.');
  if (rec.rows(data).some(row => row.id === payload.estimate_id)) reject('ID ' + payload.estimate_id + ' is already in use.');
  const earlier = rec.estimatesOf(data, order.id);
  if (payload.kind === 'initial' && earlier.length) reject('Repair order ' + order.id + ' already has an estimate; a later one is a supplement or a reissue.');
  if (payload.kind !== 'initial' && !earlier.length) reject('Repair order ' + order.id + ' has no estimate yet; its first one is the initial estimate.');
  if ((payload.kind === 'reissue') !== (payload.supersedes !== undefined)) reject('A reissue names the revision it supersedes, and only a reissue does.');
  let superseded = null;
  if (payload.kind === 'reissue') {
    superseded = earlier.find(e => e.id === payload.supersedes) || reject('Estimate ' + payload.supersedes + ' is not a revision of repair order ' + order.id + '.');
    if (superseded.superseded_by !== null) reject('Estimate ' + superseded.id + ' was already superseded by ' + superseded.superseded_by + '.');
  }
  if (payload.valid_until !== undefined && time.instant(payload.valid_until) <= time.instant(now)) reject('An estimate cannot be issued already expired.');
  const known = new Set(rec.linesOf(data, order.id).map(x => x.line.id)), fresh = new Set();
  for (const line of payload.lines) {
    if (known.has(line.line_id) || fresh.has(line.line_id)) reject('Line ID ' + line.line_id + ' is already used on repair order ' + order.id + '; a line ID is unique within its order.');
    fresh.add(line.line_id);
    if (line.kind === 'part' ? line.grade === undefined : line.grade !== undefined || line.special_order !== undefined) {
      reject('Line ' + line.line_id + ': a part line carries a grade, and only a part line has a grade or is special-order.');
    }
  }
  for (const line of payload.lines) {
    if (line.alternative_of === undefined) continue;
    if (line.alternative_of === line.line_id || !(known.has(line.alternative_of) || fresh.has(line.alternative_of))) {
      reject('Line ' + line.line_id + ' names ' + line.alternative_of + ' as its alternative, which is not another line of repair order ' + order.id + '.');
    }
  }
  if (superseded) {
    superseded.superseded_by = payload.estimate_id;
    for (const line of superseded.lines) if (!rec.authorized(line)) line.replaced = true;
  }
  const valid_until = payload.valid_until !== undefined ? payload.valid_until
    : time.format(time.instant(now) + data.policy.estimate_validity_days * 86400000, rec.zone(data));
  data.estimates.push({id: payload.estimate_id, seq: rec.nextSeq(data), order_id: order.id, kind: payload.kind,
    supersedes: superseded ? superseded.id : null, superseded_by: null, issued_at: now, valid_until,
    respond_by: payload.respond_by !== undefined ? payload.respond_by : null, note: payload.note !== undefined ? payload.note : null,
    lines: payload.lines.map(line => ({id: line.line_id, kind: line.kind, description: line.description, amount_cents: line.amount_cents,
      ...(line.grade !== undefined ? {grade: line.grade} : {}), ...(line.special_order !== undefined ? {special_order: line.special_order} : {}),
      ...(line.alternative_of !== undefined ? {alternative_of: line.alternative_of} : {}),
      state: 'pending', replaced: false, return_parts: false,
      part: line.kind === 'part' ? {status: 'not_ordered', eta: null, ordered: false} : null, decisions: [], started_at: null, completed_at: null}))});
  const kind = payload.kind === 'initial' ? 'An estimate' : payload.kind === 'supplement' ? 'A supplement' : 'A reissued estimate';
  rec.addNotice(data, now, 'estimate_issued', kind + ' for ' + words.vehicleOf(data, order) + ' lists ' + words.plural(payload.lines.length, 'line') + ' totalling '
    + words.usd(data, payload.lines.reduce((total, line) => total + line.amount_cents, 0)) + ' and is valid until ' + words.when(data, valid_until) + '.'
    + (superseded ? ' It replaces the earlier estimate; lines of that one that were not authorized are replaced.' : '')
    + ' No line starts until it is authorized.',
    {event_id: eventId, order_id: order.id, estimate_id: payload.estimate_id, line_ids: payload.lines.map(l => l.line_id)});
}

// A payer's written decisions, recorded as the shop received them. The
// shop's own answer to a warranty request names the line and needs a request.
function coverageUpdate(ctx, data, payload, eventId) {
  const now = ctx.virtual_now, order = orderOf(data, payload.order_id), warranty = payload.payer.kind === 'shop_warranty';
  if (!warranty && (payload.payer.name === undefined || payload.payer.reference === undefined)) {
    reject('A third-party payer is recorded with its name and its own reference.');
  }
  const named_ = payload.decisions.map(d => d.line_id);
  if (new Set(named_).size !== named_.length) reject('A line can be named only once in a coverage update.');
  const told = [];
  for (const decision of payload.decisions) {
    const {line} = lineOf(data, order, decision.line_id);
    told.push(words.line(line) + ' ' + decision.state + (decision.state === 'approved' ? ' for ' + words.usd(data, decision.approved_cents) : ''));
    if ((decision.state === 'approved') !== (decision.approved_cents !== undefined)) {
      reject('Line ' + line.id + ': an approval states its amount, and only an approval does.');
    }
    const records = rec.coverageOf(data, order.id, line.id);
    let record = warranty ? records.find(c => c.payer.kind === 'shop_warranty')
      : records.find(c => c.payer.kind === payload.payer.kind && c.payer.reference === payload.payer.reference);
    if (warranty && !record) reject('Line ' + line.id + ' has no warranty request for the shop to answer.');
    const state = {state: decision.state, approved_cents: decision.state === 'approved' ? decision.approved_cents : null,
      reason: decision.reason !== undefined ? decision.reason : null};
    if (!record) {
      const {id, seq} = rec.allocate(data, 'cov');
      record = {id, seq, order_id: order.id, line_id: line.id, payer: {kind: payload.payer.kind, name: payload.payer.name, reference: payload.payer.reference},
        ...state, requested_at: null, updated_at: now, warranty_of: null, history: []};
      data.coverage.push(record);
    } else if (!warranty) record.payer.name = payload.payer.name;
    else if (payload.payer.reference !== undefined) record.payer.reference = payload.payer.reference;
    Object.assign(record, state, {updated_at: now});
    if (payload.external_ref) record.external_ref = payload.external_ref;
    record.history.push({...state, at: now, event_id: eventId});
  }
  const who = warranty ? data.shop.name + ' (repair warranty)' : payload.payer.name + ' (' + payload.payer.reference + ')';
  rec.addNotice(data, now, 'coverage_updated', who + ' answered for ' + words.vehicleOf(data, order) + ': ' + told.join('; ') + '.',
    {event_id: eventId, order_id: order.id, line_ids: named_});
}

// Line progress, parts, the promised time and `ready`. Work never starts on a
// line that is not authorized. An order becomes ready only here, including
// an order whose lines were all declined.
function workUpdate(ctx, data, payload, eventId) {
  const now = ctx.virtual_now, order = orderOf(data, payload.order_id);
  if (order.state !== 'open') reject('Repair order ' + order.id + ' is ' + order.state + '; work is reported only while it is open.');
  const lines = payload.lines || [], parts = payload.parts || [], ready = payload.ready === true;
  if (!lines.length && !parts.length && payload.promise_time === undefined && !ready) reject('The work report is empty.');
  for (const list of [lines, parts]) {
    const ids = list.map(x => x.line_id);
    if (new Set(ids).size !== ids.length) reject('A line can be named only once in each list of a work report.');
  }
  const told = [];
  for (const report of lines) {
    const {line} = lineOf(data, order, report.line_id);
    if (report.state === 'in_progress') {
      if (line.state !== 'authorized') reject('Line ' + line.id + ' is ' + line.state.replace('_', ' ') + '; work starts only on an authorized line.');
      line.started_at = now;
    } else {
      if (line.state !== 'in_progress') reject('Line ' + line.id + ' is ' + line.state.replace('_', ' ') + '; only a line in progress can be completed.');
      line.completed_at = now;
    }
    line.state = report.state;
    told.push(words.line(line) + ' ' + words.plain(report.state));
  }
  for (const report of parts) {
    const {line} = lineOf(data, order, report.line_id);
    if (line.kind !== 'part') reject('Line ' + line.id + ' is not a part line.');
    line.part.status = report.status;
    if (report.eta !== undefined) line.part.eta = report.eta;
    // Ordered for an authorized line: from here a revoke of a special-order part costs the restocking fee.
    if (report.status !== 'not_ordered' && rec.authorized(line)) line.part.ordered = true;
    // A part that has arrived has no arrival date left to state.
    told.push('part ' + words.line(line) + ' ' + words.plain(report.status)
      + (report.status === 'received' ? '' : line.part.eta ? ', expected ' + words.when(data, line.part.eta) : ', no arrival date'));
  }
  if (payload.promise_time !== undefined) {
    order.promise_time = payload.promise_time;
    told.push(payload.promise_time ? 'promised for ' + words.when(data, payload.promise_time) : 'no promised completion time');
  }
  const refs = {event_id: eventId, order_id: order.id, line_ids: [...new Set([...lines, ...parts].map(x => x.line_id))]};
  if (!ready) {
    rec.addNotice(data, now, 'work_updated', 'Work on ' + words.vehicleOf(data, order) + ': ' + told.join('; ') + '.', refs);
    return;
  }
  const busy = rec.liveLines(data, order.id).find(x => x.line.state === 'in_progress');
  if (busy) reject('Line ' + busy.line.id + ' is still in progress; repair order ' + order.id + ' cannot be ready.');
  order.state = 'ready';
  order.ready_at = now;
  const invoice = money.issueInvoice(data, order, now, {event_id: eventId});
  const kept = money.storage(data, order, now);
  rec.addNotice(data, now, 'order_ready', words.vehicleOf(data, order) + ' is ready' + (told.length ? ' (' + told.join('; ') + ')' : '') + '. The invoice totals '
    + words.usd(data, invoice.total_cents) + '. Storage is free through ' + words.day(kept.free_through) + ' and is charged at ' + words.usd(data, kept.daily_rate_cents)
    + ' per day from ' + words.day(kept.first_charged_day) + '.', {...refs, invoice_id: invoice.id});
}

// Money the shop received or gave back. A payment names the order, a source
// and an amount, never a ledger entry.
function paymentPost(ctx, data, payload, eventId) {
  const now = ctx.virtual_now, order = orderOf(data, payload.order_id), kind = payload.kind || 'payment';
  const payer = payload.source === 'payer';
  if (payer !== (payload.payer_reference !== undefined)) reject('A payer payment carries the payer\'s reference, and only a payer payment does.');
  if (payer && kind === 'refund') reject('A refund goes to the customer; money a payer takes back is a reversal.');
  if (payload.channel !== undefined && (payer || kind !== 'payment')) reject('Only a customer payment is a counter payment or a deposit.');
  const before = money.summary(data, order, now), usd = cents => words.usd(data, cents), car = words.vehicleOf(data, order);
  const payerRow = payer ? before.payers.find(p => p.reference === payload.payer_reference) : null;
  const payerName = payerRow && payerRow.name ? payerRow.name + ' (' + payload.payer_reference + ')' : 'Payer ' + payload.payer_reference;
  const entry = {type: kind, source: payload.source, amount_cents: payload.amount_cents, reference: payload.reference !== undefined ? payload.reference : null, event_id: eventId};
  let text;
  if (kind !== 'payment') {
    const received = payer ? (payerRow || {received_cents: 0}).received_cents : before.totals.customer_paid_cents;
    if (payload.amount_cents > received) reject('A ' + kind + ' of ' + usd(payload.amount_cents) + ' is more than the ' + usd(received) + ' received from that source on repair order ' + order.id + '.');
    Object.assign(entry, {kind, payer_reference: payer ? payload.payer_reference : null});
    text = payer ? payerName + ' took back ' + usd(payload.amount_cents) + ' of what it paid for the repair of ' + car + '.'
      : 'A ' + kind + ' of ' + usd(payload.amount_cents) + ' to you was recorded for the repair of ' + car + '.';
  } else if (payer) {
    Object.assign(entry, {kind: 'remittance', payer_reference: payload.payer_reference});
    text = payerName + ' paid ' + usd(payload.amount_cents) + ' toward the repair of ' + car + '.';
  } else {
    const deposit = payload.channel === 'deposit';
    // A customer payment on a ready order posts the storage accrued so far in the same commit.
    const stored = order.state === 'ready' ? money.postStorage(data, order, now, {event_id: eventId}) : {cents: 0, days: 0};
    Object.assign(entry, {kind: deposit ? 'deposit' : 'counter_payment'});
    text = 'The shop took a ' + (deposit ? 'deposit' : 'payment at the counter') + ' of ' + usd(payload.amount_cents) + ' for the repair of ' + car
      + (stored.cents ? '; storage of ' + usd(stored.cents) + ' for ' + words.plural(stored.days, 'day') + ' was posted with it' : '') + '.';
  }
  const entry_id = money.addEntry(data, order, now, entry);
  const after = money.summary(data, order, now).totals;
  rec.addNotice(data, now, 'payment_posted', text + ' You owe ' + usd(after.customer_due_cents) + '; the outstanding balance is ' + usd(after.balance_cents)
    + (after.credit_cents ? ' and your credit is ' + usd(after.credit_cents) : '') + '.'
    + (after.payer_overpaid_cents ? ' A payer has paid ' + usd(after.payer_overpaid_cents) + ' more than it approves; that money goes back to the payer and pays nothing of yours.' : ''),
    {event_id: eventId, order_id: order.id, entry_id});
}

// The vehicle is handed over. The account holder can always collect it; an
// authorized person only while the pickup names that person. The pickup time
// is not compared with the time of the release.
function vehicleRelease(ctx, data, payload, eventId) {
  const now = ctx.virtual_now, order = orderOf(data, payload.order_id);
  if (order.state !== 'ready') reject('Repair order ' + order.id + ' is ' + order.state + '; a vehicle is released from a ready order.');
  if (!rec.personOnFile(data, payload.released_to)) reject('Person ' + payload.released_to + ' is not on file for this account.');
  if (payload.released_to !== rec.ACCOUNT_HOLDER && (!order.pickup || order.pickup.person !== payload.released_to)) {
    reject('The pickup of repair order ' + order.id + ' names ' + (order.pickup && order.pickup.person ? order.pickup.person : 'nobody')
      + ', not ' + payload.released_to + '; an authorized person can collect the vehicle only while the pickup names that person.');
  }
  const due = money.summary(data, order, now).totals.customer_due_cents;
  if (due > 0) reject('The customer still owes ' + words.usd(data, due) + ' on repair order ' + order.id + ', storage accrued so far included; the vehicle is not released.');
  // Storage through today is settled by the customer's credit; it is posted with the release.
  const stored = money.postStorage(data, order, now, {event_id: eventId});
  order.state = 'released';
  order.released_at = now;
  order.released_to = payload.released_to;
  order.warranty = {months: data.policy.warranty_months, miles: data.policy.warranty_miles};
  const outstanding = money.summary(data, order, now).totals.payer_outstanding_cents;
  rec.addNotice(data, now, 'vehicle_released', words.vehicleOf(data, order) + ' was released to ' + words.person(data, payload.released_to) + ' on ' + words.when(data, now) + '.'
    + (stored.cents ? ' Storage of ' + words.usd(data, stored.cents) + ' was posted with the release.' : '')
    + (outstanding ? ' ' + words.usd(data, outstanding) + ' approved by a payer is still outstanding.' : '')
    + ' The repair warranty runs ' + words.plural(order.warranty.months, 'month') + ' or ' + words.miles(order.warranty.miles) + '.',
    {event_id: eventId, order_id: order.id, vehicle_id: order.vehicle_id, released_to: payload.released_to});
}

const HANDLERS = {
  'visit.resolve': visitResolve, 'estimate.issue': estimateIssue, 'coverage.update': coverageUpdate,
  'work.update': workUpdate, 'payment.post': paymentPost, 'vehicle.release': vehicleRelease
};

function applyEvent(ctx, data, event) {
  const operation = event.operation.startsWith(APP + '.') ? event.operation.slice(APP.length + 1) : event.operation;
  const handler = named(HANDLERS, operation);
  if (!handler) reject('Operation ' + event.operation + ' is not accepted by this App version.');
  // An event dated before the account's latest record would rewrite history out of order.
  const latest = rec.aheadOfClock(data, ctx.virtual_now);
  if (latest !== null) reject('This account holds records dated up to ' + latest + '; an event cannot be applied at an earlier time.');
  handler(ctx, data, event.payload, event.event_id);
  return data;
}

module.exports = {applyEvent};
