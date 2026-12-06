'use strict';
// Read projections. Everything time-dependent (expiry, storage, whether a
// slot has started, whether a warranty is in force) is derived here from the
// stored records and the current time; a read never changes a record.
const {fail, copy} = require('./domain-utils.cjs');
const time = require('./time.cjs');
const rec = require('./records.cjs');
const money = require('./money.cjs');
const rules = require('./rules.cjs');

// Only the account's own rows are addressable; anything else does not exist for it.
function vehicleOf(data, id) {
  return rec.byId(data.vehicles, id) || fail('not_found', 'Vehicle ' + id + ' does not exist in this account.');
}
function orderOf(data, id) {
  return rec.byId(data.orders, id) || fail('not_found', 'Repair order ' + id + ' does not exist in this account.');
}
function estimateOf(data, id) {
  return rec.byId(data.estimates, id) || fail('not_found', 'Estimate ' + id + ' does not exist in this account.');
}
const shopView = data => copy(data.shop);

// ---- appointments ------------------------------------------------------------------
function appointmentView(data, now, appointment) {
  const slot = rec.byId(data.slots, appointment.slot_id);
  return {
    id: appointment.id, vehicle_id: appointment.vehicle_id, slot_id: appointment.slot_id, slot_start: slot.start,
    service_type_id: appointment.service_type_id, category: slot.category, concerns: appointment.concerns, stay: appointment.stay,
    status: appointment.status, booked_at: appointment.booked_at,
    history: appointment.history.map(h => ({slot_id: h.slot_id, slot_start: (rec.byId(data.slots, h.slot_id) || {start: null}).start, replaced_at: h.replaced_at})),
    arrived_at: appointment.arrived_at, order_id: appointment.order_id, closed_at: appointment.closed_at,
    slot_started: rec.started(slot, now)
  };
}
function vehicleView(data, vehicle) {
  const booked = rec.bookedAppointment(data, vehicle.id), current = rec.currentOrder(data, vehicle.id);
  return {...copy(vehicle), booked_appointment_id: booked ? booked.id : null, current_order_id: current ? current.id : null};
}

// ---- lines and estimates --------------------------------------------------------------
function coverageView(row) {
  const c = row.record;
  return {id: c.id, payer: copy(c.payer), state: c.state, approved_cents: c.approved_cents, applied_cents: row.applied, reason: c.reason,
    requested_at: c.requested_at, updated_at: c.updated_at, warranty_of: copy(c.warranty_of), external_ref: c.external_ref ? copy(c.external_ref) : null};
}
// The decisions the App would accept for this line right now, each taken alone.
function openDecisions(data, now, estimate, line) {
  return Object.keys(rules.DECISIONS).filter(decision =>
    rules.evaluate(data, now, {id: estimate.id, decisions: [{line_id: line.id, decision}]}, undefined, true).refusal === null);
}
function lineView(data, now, order, estimate, line) {
  const m = money.lineMoney(data, order.id, line);
  return {
    id: line.id, estimate_id: estimate.id, kind: line.kind, description: line.description, amount_cents: line.amount_cents,
    grade: line.grade || null, special_order: line.special_order === true,
    alternative_line_ids: rec.alternatives(data, order.id, line).map(l => l.id),
    state: line.state, replaced: line.replaced, return_parts: line.return_parts, part: copy(line.part),
    coverage: m.coverage.map(coverageView), covered_cents: m.covered, customer_share_cents: m.share, exposed_cents: m.exposed,
    open_decisions: openDecisions(data, now, estimate, line), started_at: line.started_at, completed_at: line.completed_at
  };
}
function estimateSummary(estimate, now) {
  return {
    id: estimate.id, order_id: estimate.order_id, kind: estimate.kind, issued_at: estimate.issued_at, valid_until: estimate.valid_until,
    expired: rules.expired(estimate, now), supersedes: estimate.supersedes, superseded_by: estimate.superseded_by,
    superseded: estimate.superseded_by !== null, respond_by: estimate.respond_by,
    respond_by_overdue: estimate.respond_by !== null && time.instant(now) > time.instant(estimate.respond_by),
    note: estimate.note, total_cents: estimate.lines.reduce((total, line) => total + line.amount_cents, 0),
    line_ids: estimate.lines.map(line => line.id)
  };
}

// ---- order status ------------------------------------------------------------------------
// Derived from the lines and the ledger; none of these is a stored state.
function statusReasons(data, order, totals) {
  if (order.state !== 'open') {
    if (totals.customer_due_cents > 0) return ['payment_due'];
    return order.state === 'ready' ? ['ready_for_pickup'] : [];
  }
  const lines = rec.liveLines(data, order.id).map(x => x.line), reasons = [];
  if (!lines.length) return ['awaiting_estimate'];
  if (lines.some(l => l.state === 'pending' || l.state === 'held')) reasons.push('awaiting_authorization');
  const active = lines.filter(l => l.state === 'authorized' || l.state === 'in_progress');
  if (active.some(l => l.part && (l.part.status === 'ordered' || l.part.status === 'backordered'))) reasons.push('waiting_parts');
  if (active.length) reasons.push('work_in_progress');
  if (!reasons.length) reasons.push('awaiting_completion');
  return reasons;
}
function orderSummary(data, now, order) {
  const {totals} = money.summary(data, order, now);
  return {id: order.id, vehicle_id: order.vehicle_id, state: order.state, basis: totals.basis, status_reasons: statusReasons(data, order, totals),
    opened_at: order.opened_at, promise_time: order.promise_time, ready_at: order.ready_at, released_at: order.released_at,
    pickup: copy(order.pickup), customer_due_cents: totals.customer_due_cents, balance_cents: totals.balance_cents, credit_cents: totals.credit_cents};
}
function timeline(data, orderId) {
  const rows = [
    ...data.notices.filter(n => n.refs.order_id === orderId).map(n => ({at: n.at, type: 'notice', id: n.id, kind: n.kind, text: n.text, seq: n.seq})),
    ...data.receipts.filter(r => r.refs.order_id === orderId).map(r => ({at: r.at, type: 'receipt', id: r.id, kind: r.action, text: r.text, seq: r.seq}))
  ].sort(rec.bySeq);
  return rows.map(({seq, ...row}) => row);
}
function warrantyView(data, now, order) {
  if (!order.warranty || !order.released_at) return null;
  const zone = rec.zone(data), expires_on = time.addMonths(time.localDate(order.released_at, zone), order.warranty.months);
  return {months: order.warranty.months, miles: order.warranty.miles, expires_on, expires_at_mileage: order.mileage + order.warranty.miles,
    in_force: time.localDate(now, zone) <= expires_on};
}

// ---- the ten reads -----------------------------------------------------------------------
function accountGet(ctx, data) {
  const now = ctx.virtual_now;
  const open = data.orders.filter(order => {
    if (order.state !== 'released') return true;
    const {totals} = money.summary(data, order, now);
    return totals.balance_cents > 0 || totals.credit_cents > 0;
  });
  return {
    customer: {id: data.customer.id, name: data.customer.name, person_id: data.owner_person_id},
    shop: shopView(data), now,
    vehicles: data.vehicles.map(v => vehicleView(data, v)),
    authorized_persons: copy(data.authorized_persons),
    payment_methods: copy(data.payment_methods),
    open_orders: open.sort(rec.bySeq).map(order => orderSummary(data, now, order)),
    appointments: data.appointments.slice().sort(rec.bySeq).map(a => appointmentView(data, now, a))
  };
}

function vehicleHistory(ctx, data, args) {
  const vehicle = vehicleOf(data, args.id), now = ctx.virtual_now;
  const past = data.orders.filter(o => o.vehicle_id === vehicle.id && o.state === 'released')
    .sort((a, b) => time.instant(a.released_at) - time.instant(b.released_at) || a.seq - b.seq);
  return {
    vehicle: vehicleView(data, vehicle),
    orders: past.map(order => ({
      id: order.id, service_type_id: order.service_type_id, opened_at: order.opened_at, released_at: order.released_at,
      released_to: order.released_to, mileage: order.mileage, concerns: order.concerns,
      lines: rec.linesOf(data, order.id).map(({line, estimate}) => ({id: line.id, estimate_id: estimate.id, kind: line.kind,
        description: line.description, amount_cents: line.amount_cents, grade: line.grade || null, state: line.state,
        replaced: line.replaced, completed_at: line.completed_at})),
      invoice: copy(rec.invoiceOf(data, order.id)),
      warranty: warrantyView(data, now, order),
      money: money.summary(data, order, now).totals
    }))
  };
}

const policyGet = (ctx, data) => ({shop: shopView(data), policy: copy(data.policy), service_types: copy(data.service_types),
  price_list: copy(data.price_list), catalog: copy(data.catalog)});

function slotsSearch(ctx, data, args) {
  const type = rec.byId(data.service_types, args.service_type_id)
    || fail('not_found', 'Service type ' + args.service_type_id + ' is not offered by this shop.');
  const zone = rec.zone(data), now = ctx.virtual_now;
  const from = args.from || time.localDate(now, zone), to = args.to || time.addDays(from, 27);
  const slots = data.slots.filter(slot => {
    const date = time.localDate(slot.start, zone);
    return slot.category === type.category && date >= from && date <= to && !rec.started(slot, now);
  }).sort((a, b) => time.instant(a.start) - time.instant(b.start) || (a.id < b.id ? -1 : 1));
  return {service_type: copy(type), from, to,
    slots: slots.map(slot => ({id: slot.id, start: slot.start, category: slot.category, capacity: slot.capacity, remaining: Math.max(0, rec.remaining(data, slot))}))};
}

function orderGet(ctx, data, args) {
  const order = orderOf(data, args.id), now = ctx.virtual_now;
  const ledger = money.summary(data, order, now), invoice = ledger.invoice;
  return {
    order: {
      id: order.id, vehicle_id: order.vehicle_id, appointment_id: order.appointment_id, service_type_id: order.service_type_id,
      diagnostic: rec.diagnostic(data, order), state: order.state, status_reasons: statusReasons(data, order, ledger.totals),
      opened_at: order.opened_at, mileage: order.mileage, concerns: order.concerns, promise_time: order.promise_time,
      ready_at: order.ready_at, released_at: order.released_at, released_to: order.released_to, pickup: copy(order.pickup),
      warranty: copy(order.warranty), external_ref: order.external_ref ? copy(order.external_ref) : null,
      invoice_id: invoice ? invoice.id : null
    },
    estimates: rec.estimatesOf(data, order.id).map(e => estimateSummary(e, now)),
    lines: rec.linesOf(data, order.id).map(({line, estimate}) => lineView(data, now, order, estimate, line)),
    fees: ledger.fees.map(f => ({kind: f.kind, description: f.description, amount_cents: f.amount_cents, waived: f.waived, projected: f.projected, line_id: f.line_id})),
    money: ledger.totals,
    timeline: timeline(data, order.id)
  };
}

function estimateGet(ctx, data, args) {
  const estimate = estimateOf(data, args.id), order = rec.byId(data.orders, estimate.order_id), now = ctx.virtual_now;
  return {estimate: {...estimateSummary(estimate, now), lines: estimate.lines.map(line => lineView(data, now, order, estimate, line))}};
}

function ledgerGet(ctx, data, args) {
  const order = orderOf(data, args.id), ledger = money.summary(data, order, ctx.virtual_now);
  return {order_id: order.id, state: order.state, currency: data.shop.currency, charges: ledger.charges, totals: ledger.totals,
    payers: ledger.payers, storage: ledger.storage, invoice: copy(ledger.invoice), entries: copy(ledger.entries)};
}

function activityList(ctx, data, args) {
  const inside = row => (!args.since || time.instant(row.at) >= time.instant(args.since)) && (!args.until || time.instant(row.at) < time.instant(args.until));
  return {notices: copy(data.notices.filter(inside).sort(rec.bySeq)), receipts: copy(data.receipts.filter(inside).sort(rec.bySeq))};
}

// What the order reads as a whole: the customer's share of everything
// authorized, the part of it exposed to a pending payer decision, and fees.
function position(data, order, now) {
  const {totals, fees} = money.summary(data, order, now);
  const authorizedLines = rec.liveLines(data, order.id).map(x => x.line).filter(rec.authorized);
  const fee = fees.find(f => f.kind === 'diagnostic');
  return {customer_share_cents: totals.customer_share_cents, exposure_cents: totals.exposure_cents, fees_cents: totals.fees_cents,
    repair_total: money.repairTotal(authorizedLines), waived: Boolean(fee && fee.waived)};
}

function authorizationPreview(ctx, data, args) {
  const now = ctx.virtual_now, check = rules.evaluate(data, now, args);
  const {estimate, order} = check;
  const before = position(data, order, now);
  const after = check.draft ? position(check.draft, rec.byId(check.draft.orders, order.id), now) : before;
  const restocking = check.rows.filter(row => row.restocking > 0).map(row => ({line_id: row.line_id, amount_cents: row.restocking}));
  return {
    estimate: estimateSummary(estimate, now),
    acceptable: check.refusal === null,
    refusal: check.refusal ? {code: check.refusal.code, message: check.refusal.message, line_id: check.refusal.line_id} : null,
    lines: check.rows.map(row => {
      const error = check.lineError(row.line_id);
      if (!row.line) {
        return {line_id: row.line_id, decision: row.decision, from_state: null, to_state: null, amount_cents: null, covered_cents: null,
          customer_share_cents: null, exposed_cents: null, return_parts: row.return_parts, restocking_fee_cents: 0, error: {code: error.code, message: error.message}};
      }
      const m = money.lineMoney(data, order.id, row.line), counts = rec.AUTHORIZED_STATES.includes(row.to);
      return {line_id: row.line_id, decision: row.decision, from_state: row.line.state, to_state: error ? null : row.to,
        amount_cents: row.line.amount_cents, covered_cents: m.covered, customer_share_cents: counts ? m.share : 0, exposed_cents: counts ? m.exposed : 0,
        return_parts: row.return_parts, restocking_fee_cents: row.restocking, error: error ? {code: error.code, message: error.message} : null};
    }),
    conflicts: check.conflicts,
    before: {customer_share_cents: before.customer_share_cents, exposure_cents: before.exposure_cents, fees_cents: before.fees_cents},
    after: {customer_share_cents: after.customer_share_cents, exposure_cents: after.exposure_cents, fees_cents: after.fees_cents},
    fees: {
      diagnostic: {applies: rec.diagnostic(data, order), amount_cents: data.policy.diagnostic_fee_cents,
        waiver_threshold_cents: data.policy.diagnostic_waiver_threshold_cents, repair_total_before_cents: before.repair_total,
        repair_total_after_cents: after.repair_total, waived_before: before.waived, waived_after: after.waived},
      restocking, restocking_total_cents: restocking.reduce((total, row) => total + row.amount_cents, 0)
    }
  };
}

function paymentPreview(ctx, data, args) {
  const order = orderOf(data, args.id), now = ctx.virtual_now;
  const behind = rules.clockBehind(data, now), split = money.paymentSplit(data, order, now, args.amount_cents);
  const refusal = behind || split.refusal, t = split.totals;
  return {
    order_id: order.id, amount_cents: args.amount_cents, acceptable: !refusal,
    refusal: refusal ? {code: refusal.code, message: refusal.message, line_id: null} : null,
    customer_due_before_cents: t.customer_due_cents, payer_outstanding_cents: t.payer_outstanding_cents, balance_before_cents: t.balance_cents,
    toward_customer_due_cents: refusal ? 0 : split.toward, fronting_payer_cents: refusal ? 0 : split.fronting,
    storage_to_post_cents: refusal ? 0 : split.storage_cents, storage_days_to_post: refusal ? 0 : split.storage_days,
    customer_due_after_cents: refusal ? t.customer_due_cents : split.due_after,
    balance_after_cents: refusal ? t.balance_cents : split.balance_after,
    credit_after_cents: refusal ? t.credit_cents : split.credit_after
  };
}

module.exports = {vehicleOf, orderOf, estimateOf, appointmentView, vehicleView, coverageView, lineView, estimateSummary, statusReasons,
  orderSummary, warrantyView, position, accountGet, vehicleHistory, policyGet, slotsSearch, orderGet, estimateGet, ledgerGet,
  activityList, authorizationPreview, paymentPreview};
