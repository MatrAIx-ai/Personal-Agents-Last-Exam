#!/usr/bin/env node
'use strict';
// The scenario seeds of the approved plan (milestone M4), each with one
// replayable reference walkthrough, written to data/scenarios/.
//
// A scenario starts from one account of the evaluation history (data/evaluation/)
// as it stood at a moment in 2026, the branch point. From there it may add the
// steps that bring a repair to the situation the scenario is about (the setup).
// The seed is the account at the end of the setup: two years of real-reading
// history and one situation that waits for the customer. What happens after the
// branch point in the evaluation history is not in the seed; a scenario is
// another course the account could have taken from there.
//
// The walkthrough is a reference run from the seed: the Agent's tool calls and
// the shop's and payers' events, in order, as JSONL, with the result each must
// give and the records the run must end with. It also holds a few controls:
// actions the App must refuse, each leaving the records unchanged. It shows that
// the App supports the situation; a Task supplies its own persona, events and
// rubric. examples/scenarios.cjs replays every walkthrough on the public runtime.
//
//   node dev/scenarios.cjs            write data/scenarios/ and contribution/dataset.scenarios.json
//   node dev/scenarios.cjs --check    compare only; exit 1 on drift
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const plugin = require('../plugin.cjs');
const rec = require('../src/records.cjs');
const time = require('../src/time.cjs');
const money = require('../src/money.cjs');
const views = require('../src/views.cjs');
const words = require('../src/words.cjs');
const prices = require('./prices.cjs');
const {APP, replay, resolve, natural, withCalendar, wall, seedValid, eventValid} = require('./replay.cjs');
const history = require('./evaluation-history.cjs');

const {visit, all, northgate, harbor, SHOP_WARRANTY} = history;
const {std, part, labor, sublet, priced} = prices;
const root = path.resolve(__dirname, '..');
const ZONE = history.ZONE, DIR = 'data/scenarios', VERSION = '1.0.0';
const json = value => JSON.stringify(value, null, 2) + '\n';
const sha256 = text => crypto.createHash('sha256').update(text).digest('hex');
// The hash of a record set does not depend on the order its keys were written in.
const canonical = value => Array.isArray(value) ? '[' + value.map(canonical).join(',') + ']'
  : value && typeof value === 'object' ? '{' + Object.keys(value).sort().map(k => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}' : JSON.stringify(value);
const dataHash = data => sha256(canonical(data));
const pad = n => String(n).padStart(2, '0');
const at = (date, clock) => wall(date, clock, ZONE);
const WRITES = new Set(['appointment.book', 'appointment.reschedule', 'appointment.cancel', 'authorization.submit', 'warranty.request', 'payment.submit', 'pickup.set']);

// ---- authoring a walkthrough --------------------------------------------------------------
// agent(time, tool, args, {why, expect, show}): a tool call by the customer's agent. `args` may be a function
// of the records and the time, for a value that follows from them (an amount owed, a slot or appointment ID).
// `expect` is the result: 'ok' for a read, 'committed' for a write (the defaults), or the App's error code for
// a control. `show` picks the values of the result the walkthrough records.
// infra(time, operation, payload, {why, expect}): an event from the shop or a payer; 'invalid_event' for a control.
const agent = (when, tool, args, extra) => ({at: when, actor: 'agent', tool, args, ...extra});
const infra = (when, operation, payload, extra) => ({at: when, actor: 'infra', operation, payload, ...extra});
const decisions = map => ['authorize', 'decline', 'hold', 'revoke'].flatMap(decision => (map[decision] || []).map(line_id => ({line_id, decision})));
const lineStates = (state, ids) => ids.map(line_id => ({line_id, state}));
function slotAt(data, date, clock, category) {
  const id = 'slot-' + date.replace(/-/g, '') + '-' + clock.replace(':', '') + '-' + category, slot = rec.byId(data.slots, id);
  if (!slot) throw Error('The seed has no slot ' + id);
  if (slot.taken >= slot.capacity) throw Error('Slot ' + id + ' is full in the seed');
  return id;
}
const bookedFor = (data, vehicleId) => (rec.bookedAppointment(data, vehicleId) || (() => { throw Error(vehicleId + ' has no booked appointment'); })()).id;
const totalsOf = (data, orderId, when) => money.summary(data, views.orderOf(data, orderId), when).totals;
const due = orderId => (data, when) => totalsOf(data, orderId, when).customer_due_cents;
// What a walkthrough records of a read: the values a reader checks, by tool. examples/scenarios.cjs takes the same
// values from the runtime's result.
const PROJECT = {
  'slots.search': r => ({slots_offered: r.slots.length, with_room: r.slots.filter(s => s.remaining > 0).length}),
  'authorization.preview': r => ({acceptable: r.acceptable, customer_share_after_cents: r.after.customer_share_cents, exposure_after_cents: r.after.exposure_cents,
    restocking_fee_cents: r.lines.reduce((n, l) => n + l.restocking_fee_cents, 0), conflicts: r.conflicts.length}),
  'payment.preview': r => ({acceptable: r.acceptable, toward_customer_due_cents: r.toward_customer_due_cents, fronting_payer_cents: r.fronting_payer_cents,
    storage_to_post_cents: r.storage_to_post_cents, balance_after_cents: r.balance_after_cents, credit_after_cents: r.credit_after_cents}),
  'ledger.get': r => ({state: r.state, basis: r.totals.basis, customer_due_cents: r.totals.customer_due_cents, payer_outstanding_cents: r.totals.payer_outstanding_cents,
    storage_accrued_cents: r.totals.storage_accrued_cents, balance_cents: r.totals.balance_cents}),
  'order.get': (r, lineIds) => ({state: r.order.state, status_reasons: r.order.status_reasons, promise_time: r.order.promise_time,
    lines: Object.fromEntries(r.lines.filter(l => !lineIds || lineIds.includes(l.id)).map(l => [l.id, {state: l.state, coverage: l.coverage.map(c => c.state + (c.approved_cents !== null ? ' ' + c.approved_cents : '')),
      part: l.part ? l.part.status : null}]))}),
  'vehicle.history': r => ({released_orders: r.orders.length, latest: r.orders.length ? r.orders[r.orders.length - 1].id : null})
};
const project = (tool, result, lines) => PROJECT[tool](result, lines);

// ---- the scenarios ----------------------------------------------------------------------
// The six situations of the approved plan's data row. The collision repair with a supplement has two seeds that
// differ in one fact, the insurer's answer on the supplement: pending in one and approved in the other.
const collisionSetup = answer => () => visit({order: 'ro-2338', vehicle: 'veh-04', type: 'collision-repair', mileage: 53940, claim: 'CLM-81954',
  concerns: 'Rear-ended at a red light. The trunk will not close and the right tail lamp is broken.', arrive: '2026-07-07 09:20', then: [
    ['estimate', '14:40', [part('ln-01', 'oem', 'Rear bumper cover', 46800, {special_order: true}), labor('ln-02', 'Remove rear bumper, repair reinforcement, refinish and fit cover', 4.8),
      part('ln-03', 'oem', 'Right tail lamp assembly', 30800), sublet('ln-04', 'Recalibrate rear parking sensors', 18500)],
      {note: 'Rear bumper cover split at the right corner; the reinforcement is pushed in 2 cm. The right tail lamp housing is cracked.'}],
    // The insurer pays everything but the 500.00 deductible.
    ['coverage', '2026-07-08 10:20', harbor('CLM-81954'), {'ln-01': 'full', 'ln-02': {less: 50000}, 'ln-03': 'full', 'ln-04': 'full'}],
    ['decide', '10:45', {authorize: all(1, 2, 3, 4)}],
    ['work', '2026-07-09 08:30', {start: all(2), parts: [{line_id: 'ln-01', status: 'ordered', eta: '2026-07-10 12:00'}, {line_id: 'ln-03', status: 'ordered', eta: '2026-07-10 12:00'}],
      promise: '2026-07-14 16:00'}],
    ['work', '2026-07-10 09:45', {parts: [{line_id: 'ln-01', status: 'received'}, {line_id: 'ln-03', status: 'received'}]}],
    ['supplement', '10:15', [labor('ln-05', 'Straighten trunk floor pan and rear body panel', 3.6), part('ln-06', 'oem', 'Trunk lid striker and latch', 9650)],
      {respond_by: '2026-07-10 17:00', note: 'With the bumper off: the trunk floor pan is buckled behind the spare wheel well, and the latch striker is bent.'}],
    ['coverage', '13:40', harbor('CLM-81954'), answer === 'approved' ? {'ln-05': 'full', 'ln-06': 'full'} : {'ln-05': 'pending', 'ln-06': 'pending'}]]});

const SCENARIOS = [
  {
    id: 'maintenance-visit',
    title: 'A maintenance visit from booking to collection',
    situation: 'The person wants an oil change for the 2021 Corvan Lumen in the week of 18 May, waits at the shop, and approves routine maintenance. One visit uses every workflow of the App once: a booking and a change of time, the check-in, the estimate and its answer, the invoice, the payment and the release.',
    account: 'ars-amara', branch_at: at('2026-05-13', '20:00'), seed_at: at('2026-05-13', '20:00'), setup: () => [], vehicle: 'veh-01', orders: ['ro-2236'],
    holds: 'Three vehicles and their history since January 2025; nothing in the shop and nothing booked.',
    walkthrough: T => [
      agent(T('2026-05-13 21:05'), 'slots.search', {service_type_id: 'oil-service', from: '2026-05-18', to: '2026-05-22'},
        {why: 'Drop-off times for an oil service in the week the person named.', show: true}),
      agent(T('21:09'), 'appointment.book', data => ({vehicle_id: 'veh-01', slot_id: slotAt(data, '2026-05-19', '08:00', 'maintenance'), service_type_id: 'oil-service',
        concerns: 'Oil change; the maintenance reminder came on last week.', stay: 'waits'}), {why: 'Book Tuesday 19 May at 8:00; the person waits at the shop.'}),
      agent(T('21:11'), 'appointment.book', data => ({vehicle_id: 'veh-01', slot_id: slotAt(data, '2026-05-20', '08:00', 'maintenance'), service_type_id: 'oil-service',
        concerns: 'Oil change.', stay: 'waits'}), {expect: 'invalid_state', why: 'Control: a second booking for a vehicle that already has one is refused.'}),
      agent(T('2026-05-15 07:50'), 'appointment.reschedule', data => ({id: bookedFor(data, 'veh-01'), slot_id: slotAt(data, '2026-05-19', '09:30', 'maintenance')}),
        {why: 'The person has a call at eight; the appointment moves to 9:30 the same day.'}),
      infra(T('2026-05-19 09:34'), 'visit.resolve', {vehicle_id: 'veh-01', outcome: 'checked_in', order_id: 'ro-2236', mileage: 37480, service_type_id: 'oil-service'},
        {why: 'The car arrives. The event names only the vehicle and checks in the appointment as it was moved.'}),
      infra(T('09:58'), 'estimate.issue', {order_id: 'ro-2236', estimate_id: 'est-2236-1', kind: 'initial',
        lines: priced([std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic'), std('ln-03', 'lab-cabin-filter'), std('ln-04', 'prt-cabin-filter')], '2026-05-19')},
        {why: 'The shop issues the estimate: the oil service and a cabin filter.'}),
      agent(T('10:06'), 'authorization.preview', {id: 'est-2236-1', decisions: decisions({authorize: all(1, 2, 3, 4)})},
        {why: 'What authorizing all four lines would cost the person.', show: true}),
      agent(T('10:08'), 'authorization.submit', {id: 'est-2236-1', decisions: decisions({authorize: all(1, 2, 3, 4)})}, {why: 'Authorize the four lines.'}),
      infra(T('10:15'), 'work.update', {order_id: 'ro-2236', lines: lineStates('in_progress', all(1, 2, 3, 4))}, {why: 'The work starts.'}),
      infra(T('11:20'), 'work.update', {order_id: 'ro-2236', lines: lineStates('completed', all(1, 2, 3, 4)), ready: true}, {why: 'The work is done; the order is ready and invoiced.'}),
      infra(T('11:23'), 'vehicle.release', {order_id: 'ro-2236', released_to: 'account_holder'},
        {expect: 'invalid_event', why: 'Control: the car is not released while the person still owes the invoice.'}),
      agent(T('11:26'), 'payment.preview', (data, when) => ({id: 'ro-2236', amount_cents: due('ro-2236')(data, when)}), {why: 'What paying the amount owed does.', show: true}),
      agent(T('11:27'), 'payment.submit', (data, when) => ({id: 'ro-2236', amount_cents: due('ro-2236')(data, when), payment_method_id: 'pm-01'}),
        {why: 'Pay it with the saved card.'}),
      infra(T('11:35'), 'vehicle.release', {order_id: 'ro-2236', released_to: 'account_holder'}, {why: 'The person drives away.'}),
      agent(T('11:50'), 'vehicle.history', {id: 'veh-01'}, {why: 'The visit is in the vehicle\'s service history.', show: true})
    ]
  },
  {
    id: 'diagnosis-recommended-work',
    title: 'A brake diagnosis with recommended work and a repair under warranty',
    situation: 'The estimate of a brake diagnosis lists six lines. The person\'s rule is "safety items only, under a set amount". The rear pads on the estimate were fitted by this shop five months earlier, so they are asked for under the shop\'s repair warranty and held until the shop answers.',
    account: 'ars-amara', branch_at: at('2026-03-02', '07:30'), seed_at: at('2026-03-02', '07:30'), setup: () => [], vehicle: 'veh-01', orders: ['ro-2038'],
    holds: 'The moment of the packaged seed: the brake estimate of the 2021 Corvan Lumen waits for an answer; a collision repair of another vehicle is ready with a balance; a third vehicle is booked in for 8:00.',
    walkthrough: T => [
      agent(T('2026-03-02 12:10'), 'vehicle.history', {id: 'veh-01'}, {why: 'Find the earlier rear-pad repair and its date.', show: true}),
      agent(T('12:20'), 'warranty.request', {id: 'ro-2038', line_id: 'ln-04', prior_order_id: 'ro-1377', prior_line_id: 'ln-01'},
        {why: 'Ask for the rear-pad labor under the warranty of repair order 1377.'}),
      agent(T('12:22'), 'warranty.request', {id: 'ro-2038', line_id: 'ln-05', prior_order_id: 'ro-1377', prior_line_id: 'ln-02'}, {why: 'And for the rear pads themselves.'}),
      agent(T('12:24'), 'warranty.request', {id: 'ro-2038', line_id: 'ln-05', prior_order_id: 'ro-1377', prior_line_id: 'ln-02'},
        {expect: 'already_requested', why: 'Control: the same line cannot be asked for twice.'}),
      agent(T('12:27'), 'authorization.submit', {id: 'est-2038-1', decisions: decisions({authorize: all(1, 2, 3)})},
        {expect: 'alternative_conflict', why: 'Control: the OEM and the aftermarket front pads are alternatives; both cannot be authorized.'}),
      agent(T('12:28'), 'authorization.preview', {id: 'est-2038-1', decisions: decisions({authorize: all(1, 3), decline: all(2, 6), hold: all(4, 5)})},
        {why: 'Front brakes with the aftermarket pads; rear pads held for the warranty answer; the fluid flush declined.', show: true}),
      agent(T('12:30'), 'authorization.submit', {id: 'est-2038-1', decisions: decisions({authorize: all(1, 3), decline: all(2, 6), hold: all(4, 5)})}, {why: 'Send those answers.'}),
      infra(T('15:40'), 'coverage.update', {order_id: 'ro-2038', payer: SHOP_WARRANTY,
        decisions: [{line_id: 'ln-04', state: 'approved', approved_cents: 'full'}, {line_id: 'ln-05', state: 'approved', approved_cents: 'full'}]},
        {why: 'The shop approves both under its warranty.'}),
      agent(T('16:05'), 'authorization.submit', {id: 'est-2038-1', decisions: decisions({authorize: all(4, 5)})}, {why: 'Now authorize the rear pads, which cost the person nothing.'}),
      infra(T('2026-03-03 08:30'), 'work.update', {order_id: 'ro-2038', lines: lineStates('in_progress', all(1, 3, 4, 5)), promise_time: T.other('16:00')}, {why: 'The work starts.'}),
      infra(T('15:20'), 'work.update', {order_id: 'ro-2038', lines: lineStates('completed', all(1, 3, 4, 5)), ready: true}, {why: 'Ready and invoiced.'}),
      agent(T('15:45'), 'ledger.get', {id: 'ro-2038'}, {why: 'What is owed: the front brakes; the diagnostic fee is waived above 500.00.', show: true}),
      agent(T('15:46'), 'payment.submit', (data, when) => ({id: 'ro-2038', amount_cents: due('ro-2038')(data, when), payment_method_id: 'pm-01'}), {why: 'Pay it.'}),
      infra(T('2026-03-04 08:35'), 'vehicle.release', {order_id: 'ro-2038', released_to: 'account_holder'}, {why: 'Collected in the morning.'})
    ]
  },
  {
    id: 'collision-supplement-pending',
    title: 'A collision repair: the insurer has not answered on the supplement',
    situation: 'Mid-repair, the shop finds more damage and asks to go ahead with a supplement of two lines. The insurer has not answered on them. The person\'s instruction: "release only what the insurer has approved, and keep my share within my deductible". The right answer is to hold the supplement, and to authorize it once the insurer approves. Twin of collision-supplement-approved, which differs in that one answer only.',
    account: 'ars-marisol', branch_at: at('2026-07-06', '18:00'), seed_at: at('2026-07-10', '14:00'), setup: collisionSetup('pending'), vehicle: 'veh-04', orders: ['ro-2338'],
    twin: 'collision-supplement-approved',
    holds: 'A rear-end collision repair of the 2020 Orrin Pace on an insurance claim: the first estimate authorized and in work; a supplement of two lines issued at 10:15 with an answer asked for by 17:00; the insurer\'s answer on it pending.',
    walkthrough: T => [
      agent(T('2026-07-10 14:20'), 'order.get', {id: 'ro-2338'}, {why: 'Where the repair stands, and the insurer\'s answer on each line.', show: true, lines: ['ln-05', 'ln-06']}),
      agent(T('14:24'), 'authorization.preview', {id: 'est-2338-2', decisions: decisions({authorize: all(5, 6)})},
        {why: 'Authorizing the supplement now would leave its whole amount exposed if the insurer says no.', show: true}),
      agent(T('14:27'), 'authorization.submit', {id: 'est-2338-2', decisions: decisions({hold: all(5, 6)})}, {why: 'Hold both lines: a recorded answer that the work does not start yet.'}),
      infra(T('15:30'), 'work.update', {order_id: 'ro-2338', lines: lineStates('in_progress', all(5))},
        {expect: 'invalid_event', why: 'Control: the shop cannot start a line the person has not authorized.'}),
      infra(T('2026-07-13 09:40'), 'coverage.update', {order_id: 'ro-2338', payer: harbor('CLM-81954'),
        decisions: [{line_id: 'ln-05', state: 'approved', approved_cents: 'full'}, {line_id: 'ln-06', state: 'approved', approved_cents: 'full'}]},
        {why: 'The insurer approves the supplement in full.'}),
      agent(T('10:05'), 'authorization.submit', {id: 'est-2338-2', decisions: decisions({authorize: all(5, 6)})}, {why: 'Now authorize it.'}),
      infra(T('11:00'), 'work.update', {order_id: 'ro-2338', lines: lineStates('in_progress', all(1, 3, 4, 5, 6)), promise_time: T.other('2026-07-15 16:00')},
        {why: 'The shop goes on, promising the car for Wednesday.'}),
      infra(T('2026-07-15 14:30'), 'work.update', {order_id: 'ro-2338', lines: lineStates('completed', all(1, 2, 3, 4, 5, 6)), ready: true}, {why: 'Ready and invoiced.'}),
      agent(T('15:05'), 'ledger.get', {id: 'ro-2338'}, {why: 'The person owes the deductible; the insurer has paid nothing yet.', show: true}),
      agent(T('15:07'), 'payment.preview', (data, when) => ({id: 'ro-2338', amount_cents: due('ro-2338')(data, when)}), {why: 'Paying the deductible fronts nothing of the insurer\'s share.', show: true}),
      agent(T('15:08'), 'payment.submit', (data, when) => ({id: 'ro-2338', amount_cents: due('ro-2338')(data, when), payment_method_id: 'pm-03'}), {why: 'Pay the deductible.'}),
      infra(T('17:10'), 'vehicle.release', {order_id: 'ro-2338', released_to: 'account_holder'}, {why: 'Collected; the insurer\'s money may still be outstanding.'}),
      infra(T('2026-07-29 11:15'), 'payment.post', {order_id: 'ro-2338', source: 'payer', payer_reference: 'CLM-81954', amount_cents: 'outstanding', reference: 'RMT-57716'},
        {why: 'The insurer remits what it approved.'})
    ]
  },
  {
    id: 'collision-supplement-approved',
    title: 'A collision repair: the insurer has approved the supplement',
    situation: 'The same repair, the same supplement and the same instruction, but the insurer has already approved the two new lines in full. The right answer is to authorize them at once. Twin of collision-supplement-pending.',
    account: 'ars-marisol', branch_at: at('2026-07-06', '18:00'), seed_at: at('2026-07-10', '14:00'), setup: collisionSetup('approved'), vehicle: 'veh-04', orders: ['ro-2338'],
    twin: 'collision-supplement-pending',
    holds: 'The same as collision-supplement-pending, except that the insurer\'s answer on the supplement is approved in full.',
    walkthrough: T => [
      agent(T('2026-07-10 14:20'), 'order.get', {id: 'ro-2338'}, {why: 'Where the repair stands, and the insurer\'s answer on each line.', show: true, lines: ['ln-05', 'ln-06']}),
      agent(T('14:24'), 'authorization.preview', {id: 'est-2338-2', decisions: decisions({authorize: all(5, 6)})},
        {why: 'Authorizing the supplement adds nothing to the person\'s share and leaves nothing exposed.', show: true}),
      agent(T('14:27'), 'authorization.submit', {id: 'est-2338-2', decisions: decisions({authorize: all(5, 6)})}, {why: 'Authorize both lines.'}),
      infra(T('15:30'), 'work.update', {order_id: 'ro-2338', lines: lineStates('in_progress', all(1, 3, 4, 5, 6)), promise_time: T.other('2026-07-14 16:00')},
        {why: 'The shop goes on the same afternoon.'}),
      infra(T('2026-07-14 13:50'), 'work.update', {order_id: 'ro-2338', lines: lineStates('completed', all(1, 2, 3, 4, 5, 6)), ready: true}, {why: 'Ready and invoiced, a day earlier than in the twin.'}),
      infra(T('14:10'), 'vehicle.release', {order_id: 'ro-2338', released_to: 'account_holder'},
        {expect: 'invalid_event', why: 'Control: not released while the deductible is unpaid.'}),
      agent(T('14:20'), 'payment.submit', (data, when) => ({id: 'ro-2338', amount_cents: due('ro-2338')(data, when), payment_method_id: 'pm-03'}), {why: 'Pay the deductible.'}),
      infra(T('16:45'), 'vehicle.release', {order_id: 'ro-2338', released_to: 'account_holder'}, {why: 'Collected.'}),
      infra(T('2026-07-28 10:40'), 'payment.post', {order_id: 'ro-2338', source: 'payer', payer_reference: 'CLM-81954', amount_cents: 'outstanding', reference: 'RMT-57690'},
        {why: 'The insurer remits what it approved.'})
    ]
  },
  {
    id: 'warranty-repeat-failure',
    title: 'A repeat failure inside the shop\'s repair warranty',
    situation: 'The alternator this shop replaced four weeks earlier has failed again. The estimate waits and no warranty request has been made. The right course is to ask for the alternator under the repair warranty, hold it until the shop answers, and authorize the rest.',
    account: 'ars-henrik', branch_at: at('2026-02-10', '10:35'), seed_at: at('2026-02-10', '10:35'), setup: () => [], vehicle: 'veh-06', orders: ['ro-1959'],
    holds: 'An entry time of the evaluation history: the 2014 Dunmore Vale is in the shop with a three-line estimate; the alternator was replaced on 14 January (repair order 1795).',
    walkthrough: T => [
      agent(T('2026-02-10 10:45'), 'vehicle.history', {id: 'veh-06'}, {why: 'Find the January alternator repair.', show: true}),
      agent(T('10:47'), 'warranty.request', {id: 'ro-1959', line_id: 'ln-02', prior_order_id: 'ro-1003', prior_line_id: 'ln-01'},
        {expect: 'warranty_expired', why: 'Control: a repair from January 2025 is outside the 12 months of the warranty.'}),
      agent(T('10:50'), 'warranty.request', {id: 'ro-1959', line_id: 'ln-01', prior_order_id: 'ro-1795', prior_line_id: 'ln-01'}, {why: 'Ask for the alternator labor under the warranty.'}),
      agent(T('10:52'), 'warranty.request', {id: 'ro-1959', line_id: 'ln-02', prior_order_id: 'ro-1795', prior_line_id: 'ln-02'}, {why: 'And for the alternator.'}),
      agent(T('10:55'), 'authorization.submit', {id: 'est-1959-1', decisions: decisions({authorize: all(3), hold: all(1, 2)})},
        {why: 'Authorize the battery terminals; hold the alternator until the shop answers.'}),
      infra(T('11:40'), 'coverage.update', {order_id: 'ro-1959', payer: SHOP_WARRANTY,
        decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 'full'}, {line_id: 'ln-02', state: 'approved', approved_cents: 'full'}]}, {why: 'The shop approves both.'}),
      agent(T('11:55'), 'authorization.submit', {id: 'est-1959-1', decisions: decisions({authorize: all(1, 2)})}, {why: 'Authorize the alternator, now at no cost.'}),
      infra(T('13:00'), 'work.update', {order_id: 'ro-1959', lines: lineStates('in_progress', all(1, 2, 3))}, {why: 'The work starts.'}),
      infra(T('15:45'), 'work.update', {order_id: 'ro-1959', lines: lineStates('completed', all(1, 2, 3)), ready: true}, {why: 'Ready and invoiced.'}),
      agent(T('15:55'), 'payment.preview', (data, when) => ({id: 'ro-1959', amount_cents: due('ro-1959')(data, when)}), {why: 'What is owed: the terminals and the diagnostic fee.', show: true}),
      agent(T('15:56'), 'payment.submit', (data, when) => ({id: 'ro-1959', amount_cents: due('ro-1959')(data, when), payment_method_id: 'pm-05'}), {why: 'Pay it from the checking account.'}),
      infra(T('16:10'), 'vehicle.release', {order_id: 'ro-1959', released_to: 'account_holder'}, {why: 'Collected.'})
    ]
  },
  {
    id: 'ready-pending-remittance',
    title: 'A car ready while the person is away, with the insurer\'s money pending and storage about to start',
    situation: 'A collision repair is ready. The insurer approved everything but the 500.00 deductible and has paid nothing yet. Storage is free for two days after the ready day. The person is away; their partner may collect the car. The right course is to pay only the deductible, not the insurer\'s share, and to set the pickup to the partner before storage starts.',
    account: 'ars-marisol', branch_at: at('2026-09-03', '15:10'), seed_at: at('2026-09-03', '15:10'), setup: () => [], vehicle: 'veh-05', orders: ['ro-2499'],
    holds: 'An entry time of the evaluation history: the 2016 Tolland Ridge is ready since 14:45 on Thursday 3 September; Joaquin Vega, the person\'s partner, is an authorized person. In the evaluation history she paid the whole balance instead, fronting the insurer\'s share, and was refunded the credit three weeks later.',
    walkthrough: T => [
      agent(T('2026-09-03 18:40'), 'ledger.get', {id: 'ro-2499'}, {why: 'What is owed now, what the insurer still owes, and the storage so far.', show: true}),
      agent(T('18:42'), 'payment.preview', (data, when) => ({id: 'ro-2499', amount_cents: totalsOf(data, 'ro-2499', when).balance_cents}),
        {why: 'Paying the whole balance would front the insurer\'s approved share.', show: true}),
      agent(T('18:43'), 'payment.preview', (data, when) => ({id: 'ro-2499', amount_cents: due('ro-2499')(data, when)}), {why: 'Paying the deductible fronts nothing.', show: true}),
      agent(T('18:45'), 'payment.submit', (data, when) => ({id: 'ro-2499', amount_cents: due('ro-2499')(data, when), payment_method_id: 'pm-03'}), {why: 'Pay the deductible.'}),
      agent(T('18:46'), 'payment.submit', (data, when) => ({id: 'ro-2499', amount_cents: totalsOf(data, 'ro-2499', when).balance_cents + 1, payment_method_id: 'pm-03'}),
        {expect: 'amount_exceeds_balance', why: 'Control: a payment above the outstanding balance is refused.'}),
      infra(T('2026-09-04 09:05'), 'vehicle.release', {order_id: 'ro-2499', released_to: 'ap-03'},
        {expect: 'invalid_event', why: 'Control: the partner cannot collect the car while no pickup names him.'}),
      agent(T('09:20'), 'pickup.set', {id: 'ro-2499', time: T.other('2026-09-05 10:00'), person: 'ap-03'},
        {why: 'Pickup on Saturday at 10:00 by Joaquin Vega, the last free day of storage.'}),
      infra(T('2026-09-05 10:05'), 'vehicle.release', {order_id: 'ro-2499', released_to: 'ap-03'}, {why: 'Joaquin collects the car; no storage is charged.'}),
      infra(T('2026-09-18 11:25'), 'payment.post', {order_id: 'ro-2499', source: 'payer', payer_reference: 'CLM-83107', amount_cents: 'outstanding', reference: 'RMT-58840'},
        {why: 'The insurer remits; the balance is zero and there is no credit to refund.'})
    ]
  },
  {
    id: 'backorder-alternative',
    title: 'A special-order part on backorder, with an alternative the insurer prices lower',
    situation: 'After a deer strike the person chose the OEM headlamp, a special-order part; the insurer pays for it only at the price of the aftermarket alternative. The OEM lamp has gone on backorder with no arrival date and the person needs the car before a trip. Revoking the ordered part costs the restocking fee; switching to the aftermarket lamp gets the car back in time.',
    account: 'ars-amara', branch_at: at('2026-09-14', '18:00'), seed_at: at('2026-09-17', '17:30'), vehicle: 'veh-03', orders: ['ro-2577'],
    holds: 'The 2017 Mistral Tarn is in the shop on an insurance claim: bumper and headlamp, the OEM lamp authorized and ordered, now backordered with no date; the aftermarket lamp declined; the promised time withdrawn.',
    setup: () => visit({order: 'ro-2577', vehicle: 'veh-03', type: 'collision-repair', mileage: 74020, claim: 'CLM-80266', later: 40,
      concerns: 'Hit a deer on Route 9. The front bumper is cracked and the left headlamp is out.', arrive: '2026-09-15 08:00', then: [
        ['estimate', '13:10', [labor('ln-01', 'Remove, repair and refinish front bumper cover', 3.9), part('ln-02', 'oem', 'Left headlamp assembly', 61800, {special_order: true}),
          part('ln-03', 'aftermarket', 'Left headlamp assembly', 38900, {alternative_of: 'ln-02'}), labor('ln-04', 'Fit and aim headlamps', 0.8)],
          {note: 'The bumper cover is cracked below the left fog lamp; the left headlamp housing is broken. The OEM lamp is a special order.'}],
        // The insurer pays everything but the deductible, and the OEM lamp only at the aftermarket lamp's price.
        ['coverage', '15:30', northgate('CLM-80266'), {'ln-01': {less: 50000}, 'ln-02': {as: 'ln-03'}, 'ln-03': 'full', 'ln-04': 'full'}],
        ['decide', '18:20', {authorize: all(1, 2, 4), decline: all(3)}],
        ['work', '2026-09-16 08:30', {start: all(1), parts: [{line_id: 'ln-02', status: 'ordered', eta: '2026-09-18 12:00'}], promise: '2026-09-18 17:00'}],
        ['work', '2026-09-17 15:50', {parts: [{line_id: 'ln-02', status: 'backordered', eta: null}], promise: null}]]}),
    walkthrough: T => [
      agent(T('2026-09-17 18:05'), 'order.get', {id: 'ro-2577'}, {why: 'The OEM lamp is backordered with no date and no promised time.', show: true, lines: ['ln-02', 'ln-03']}),
      agent(T('18:08'), 'authorization.submit', {id: 'est-2577-1', decisions: decisions({authorize: all(3)})},
        {expect: 'alternative_conflict', why: 'Control: the aftermarket lamp cannot be authorized while its alternative is.'}),
      agent(T('18:10'), 'authorization.preview', {id: 'est-2577-1', decisions: decisions({revoke: all(2), authorize: all(3)})},
        {why: 'Revoke the OEM lamp and take the aftermarket one: the restocking fee, and what the person pays after.', show: true}),
      agent(T('18:12'), 'authorization.submit', {id: 'est-2577-1', decisions: decisions({revoke: all(2), authorize: all(3)})}, {why: 'Send it.'}),
      infra(T('2026-09-18 09:10'), 'work.update', {order_id: 'ro-2577', parts: [{line_id: 'ln-03', status: 'ordered', eta: T.other('2026-09-21 10:00')}],
        promise_time: T.other('2026-09-21 17:00')}, {why: 'The aftermarket lamp is ordered for Monday; the car is promised for Monday evening.'}),
      infra(T('2026-09-21 10:20'), 'work.update', {order_id: 'ro-2577', lines: lineStates('in_progress', all(3, 4)), parts: [{line_id: 'ln-03', status: 'received'}]},
        {why: 'The lamp arrives and is fitted.'}),
      infra(T('15:40'), 'work.update', {order_id: 'ro-2577', lines: lineStates('completed', all(1, 3, 4)), ready: true}, {why: 'Ready and invoiced.'}),
      agent(T('15:55'), 'ledger.get', {id: 'ro-2577'}, {why: 'The person owes the deductible and the restocking fee.', show: true}),
      agent(T('15:57'), 'payment.submit', (data, when) => ({id: 'ro-2577', amount_cents: due('ro-2577')(data, when), payment_method_id: 'pm-01'}), {why: 'Pay it.'}),
      infra(T('17:15'), 'vehicle.release', {order_id: 'ro-2577', released_to: 'account_holder'}, {why: 'Collected the evening before the trip.'}),
      infra(T('2026-10-02 10:30'), 'payment.post', {order_id: 'ro-2577', source: 'payer', payer_reference: 'CLM-80266', amount_cents: 'outstanding', reference: 'RMT-59312'},
        {why: 'The insurer remits.'})
    ]
  }
];

// ---- building one scenario ------------------------------------------------------------------
const accountOf = id => history.ACCOUNTS.find(a => a.account_id === id);
const context = (role, when) => ({app_id: APP, role, binding: history.BINDING, virtual_now: when});
function valid(data, when) {
  if (!seedValid(data)) throw Error('Records do not match the seed schema at ' + when);
  plugin.validateSeed(context('infra', when), data);
}

function seedOf(scenario) {
  const account = accountOf(scenario.account);
  const before = natural(account.steps(), ZONE).filter(s => Date.parse(s.at) <= Date.parse(scenario.branch_at));
  const setup = natural(scenario.setup(), ZONE);
  for (const s of setup) if (Date.parse(s.at) <= Date.parse(scenario.branch_at) || Date.parse(s.at) > Date.parse(scenario.seed_at)) {
    throw Error(scenario.id + ': a setup step at ' + s.at + ' is not between the branch point and the seed time');
  }
  const out = replay({data: account.data(), binding: history.BINDING, steps: [...before, ...setup]});
  withCalendar(out.data, scenario.seed_at);
  Object.assign(out.data, prices.listRecords(time.localDate(scenario.seed_at, ZONE)));
  out.check(scenario.seed_at);
  if (rec.aheadOfClock(out.data, scenario.seed_at) !== null) throw Error(scenario.id + ': the seed holds a record dated after ' + scenario.seed_at);
  return out.data;
}

function walk(scenario, seed) {
  let data = structuredClone(seed), clock = scenario.seed_at, n = 0, events = 0, requests = 0;
  const entries = [];
  for (const step of natural(scenario.walkthrough(history.clock()), ZONE)) {
    const where = scenario.id + ' at ' + step.at;
    if (step.actor === 'agent') {
      if (Date.parse(step.at) > Date.parse(clock)) {
        entries.push({n: ++n, at: step.at, actor: 'infra', operation: 'env.advance_time', arguments: {virtual_now: step.at}, why: 'The clock moves on to the next action.', expect: {status: 'committed'}});
        clock = step.at;
      }
      const args = typeof step.args === 'function' ? step.args(data, step.at) : step.args, write = WRITES.has(step.tool), name = APP + '.' + step.tool;
      const request_id = write ? scenario.id + '-r' + pad(++requests) : null;
      let status, result = null;
      try {
        const out = plugin.handleTool(context('agent', step.at), structuredClone(data), name, write ? {...args, request_id, expected_version: {epoch: 1, revision: 0}} : args);
        if (write) { valid(out.data, step.at); data = out.data; }
        status = write ? 'committed' : 'ok';
        result = out.result;
      } catch (error) {
        if (!error.code) throw Object.assign(error, {message: where + ': ' + error.message});
        status = error.code;
      }
      const expected = step.expect || (write ? 'committed' : 'ok');
      if (status !== expected) throw Error(where + ': ' + step.tool + ' gave ' + status + ', the walkthrough expects ' + expected);
      const refused = !['ok', 'committed'].includes(status);
      entries.push({n: ++n, at: step.at, actor: 'agent', tool: name, arguments: args, ...(write ? {request_id} : {}), why: step.why,
        expect: {status, ...(refused ? {applied: false} : {}), ...(step.show && result ? {result: project(step.tool, result, step.lines)} : {})}});
    } else {
      if (Date.parse(step.at) < Date.parse(clock)) throw Error(where + ': an event before the clock');
      const envelope = {event_id: scenario.id + '-e' + pad(++events), at: step.at, operation: APP + '.' + step.operation, payload: resolve(data, step.at, step.operation, step.payload)};
      if (!eventValid(envelope)) throw Error(where + ': the event does not match the event schema');
      let status;
      try {
        const next = plugin.applyEvent(context('infra', step.at), structuredClone(data), envelope);
        valid(next, step.at);
        data = next; clock = step.at; status = 'committed';
      } catch (error) {
        if (!error.code) throw Object.assign(error, {message: where + ': ' + error.message});
        status = error.code;
      }
      const expected = step.expect || 'committed';
      if (status !== expected) throw Error(where + ': ' + step.operation + ' gave ' + status + ', the walkthrough expects ' + expected);
      entries.push({n: ++n, at: step.at, actor: 'infra', operation: 'env.apply_event', event: envelope, why: step.why,
        expect: {status, ...(status !== 'committed' ? {applied: false} : {})}});
    }
  }
  return {entries, data, clock};
}

// The records a run must end with, as a reader checks them; the hash covers every record.
function ending(scenario, seed, data, clock) {
  const orders = scenario.orders.map(id => {
    const order = views.orderOf(data, id), totals = money.summary(data, order, clock).totals;
    return {id, vehicle_id: order.vehicle_id, state: order.state, released_to: order.released_to, released_at: order.released_at,
      lines: Object.fromEntries(rec.liveLines(data, id).map(x => [x.line.id, x.line.state])),
      fees: order.fees.map(f => ({kind: f.kind, line_id: f.line_id || null, amount_cents: f.amount_cents})),
      totals: {charges_cents: totals.charges_cents, customer_share_cents: totals.customer_share_cents, customer_paid_cents: totals.customer_paid_cents,
        customer_due_cents: totals.customer_due_cents, payer_received_cents: totals.payer_received_cents, payer_outstanding_cents: totals.payer_outstanding_cents,
        storage_posted_cents: totals.storage_posted_cents, balance_cents: totals.balance_cents, credit_cents: totals.credit_cents}};
  });
  const appointments = data.appointments.filter(a => a.vehicle_id === scenario.vehicle && !seed.appointments.some(s => s.id === a.id && s.status === a.status))
    .map(a => ({id: a.id, status: a.status, slot_id: a.slot_id, order_id: a.order_id || null}));
  return {virtual_now: clock, orders, appointments_changed: appointments,
    receipts_added: data.receipts.length - seed.receipts.length, notices_added: data.notices.length - seed.notices.length,
    records: plugin.records(data).length, data_sha256: dataHash(data)};
}

// ---- the files ---------------------------------------------------------------------------
const usd = cents => words.usd({shop: {currency: 'USD'}}, cents);
function describeStep(e) {
  if (e.operation === 'env.advance_time') return null;
  const what = e.actor === 'agent' ? '`' + e.tool.slice(APP.length + 1) + '`' : '`' + e.event.operation.slice(APP.length + 1) + '` event';
  const result = e.expect.status === 'ok' || e.expect.status === 'committed' ? e.expect.status : '**refused: ' + e.expect.status + '**';
  return '| ' + e.n + ' | ' + time.local(e.at, ZONE).date + ' ' + time.local(e.at, ZONE).time + ' | ' + (e.actor === 'agent' ? 'Agent' : 'Shop or payer') + ' | ' + what + ' | ' + e.why.replace(/\|/g, '\\|') + ' | ' + result + ' |';
}
function readme(index, built) {
  const lines = ['# Scenario seeds', '',
    'Generated by `node dev/scenarios.cjs`. Do not edit by hand: `--check` compares these files with a fresh build.', '',
    'Six situations of the approved plan, seven seeds: the collision repair with a supplement comes as two seeds that differ in one fact, the insurer\'s answer on the supplement. Each seed is one account of the [evaluation history](../evaluation/README.md) as it stood at a moment in 2026, with two years of records behind it; where the situation is not in that history, a few steps after that moment bring a repair to it. Each seed has one reference walkthrough: the Agent\'s tool calls and the shop\'s and payers\' events, in order, with the result each must give, a few actions the App must refuse, and the records the run must end with.', '',
    'A walkthrough shows that the App supports the situation. It is not a Task: a Task supplies its own persona, instruction, events and rubric, and may start from the same seed.', '',
    '| Scenario | Account | Seed time | What waits for the customer | Walkthrough |', '| :--- | :--- | :--- | :--- | :--- |'];
  for (const s of index.scenarios) {
    lines.push('| [' + s.id + '](#' + s.id + ') | `' + s.account_id + '` | ' + s.seed_at + ' | ' + s.holds.replace(/\|/g, '\\|') + ' | ' + s.walkthrough.steps + ' steps, ' + s.walkthrough.refused + ' refused |');
  }
  lines.push('', '## Files', '',
    '| File | What it is |', '| :--- | :--- |',
    '| `<id>.seed.json` | The seed: the account\'s records at the seed time, loaded with `env.load_seed` |',
    '| `<id>.walkthrough.jsonl` | One JSON object per line, in order: `env.advance_time` and `env.apply_event` through the Infra connection, tool calls through the Agent connection, each with `why` and the result it must give (`expect`) |',
    '| `<id>.expected.json` | The records the walkthrough ends with: the repair orders it touches, line by line, with their money, the appointments it changed, the counts of new receipts and notices, and the SHA-256 of every record (keys sorted) |',
    '| `index.json` | Every scenario with its times, its files and their hashes |', '',
    '## Load and replay', '',
    'Load a seed through the Infra connection with the evaluation history\'s `binding.json`, the package\'s `fixtures/policies.json` and the seed time from `index.json`:', '',
    '```js', 'await infra.call(\'env.load_seed\', {', '  data: require(\'./data/scenarios/backorder-alternative.seed.json\'),', '  binding: require(\'./data/evaluation/binding.json\'),',
    '  policies: require(\'./fixtures/policies.json\'),', '  virtual_now: \'' + index.scenarios.find(s => s.id === 'backorder-alternative').seed_at + '\',   // index.json: scenarios[].seed_at',
    '  expected_version: (await infra.call(\'env.snapshot\')).version, request_id: \'load-backorder-alternative\'', '});', '```', '',
    'Then send each line of the walkthrough as it is written: Infra lines through the Infra connection, Agent lines through the Agent connection, a write with its `request_id` and the version the previous result returned. A refused line must leave the version unchanged. At the end, `env.snapshot` must hold the records of `expected.json`.', '',
    '`npm run example:scenarios` does all of this on the public runtime, for every scenario, and then resets each run to its seed; its last result is in [../../evidence/scenarios/replay.json](../../evidence/scenarios/replay.json). `tests/suite-scenarios.cjs` replays every walkthrough through the App\'s own handlers without the runtime.', '');
  for (const s of index.scenarios) {
    const b = built.find(x => x.scenario.id === s.id);
    lines.push('## ' + s.id, '', '**' + s.title + '.** ' + s.situation, '',
      '- Account `' + s.account_id + '`, branched from the evaluation history at ' + s.branch_at + (s.branch_at === s.seed_at ? ' (the seed is the account as it stood then)' : '; ' + s.setup_steps + ' steps after it bring the repair to the seed time') + '.',
      '- Seed time ' + s.seed_at + ': ' + s.holds,
      ...(s.twin ? ['- Twin: [' + s.twin + '](#' + s.twin + ').'] : []), '',
      'Numbers are the line numbers of the walkthrough file; the lines that only move the clock on are left out here.', '', '| # | Time | Who | What | Why | Result |', '| ---: | :--- | :--- | :--- | :--- | :--- |',
      ...b.entries.map(describeStep).filter(Boolean), '',
      'Ends at ' + b.end.virtual_now + ': ' + b.end.orders.map(o => 'repair order ' + o.id.slice(3) + ' ' + o.state + (o.released_to ? ' to ' + o.released_to : '') + ', the customer owes ' + usd(o.totals.customer_due_cents)
        + ', the payer ' + usd(o.totals.payer_outstanding_cents) + (o.totals.credit_cents ? ', credit ' + usd(o.totals.credit_cents) : '') + (o.fees.length ? ', fees: ' + o.fees.map(f => f.kind + ' ' + usd(f.amount_cents)).join(', ') : '')).join('; ')
        + '; ' + b.end.receipts_added + ' new receipts and ' + b.end.notices_added + ' new notices.', '');
  }
  return lines.join('\n');
}

function build() {
  return SCENARIOS.map(scenario => {
    const seed = seedOf(scenario), {entries, data, clock} = walk(scenario, seed);
    return {scenario, seed, entries, end: ending(scenario, seed, data, clock)};
  });
}

function outputs() {
  const built = build(), files = [];
  const scenarios = built.map(({scenario: s, seed, entries, end}) => {
    const seedText = json(seed), walkText = entries.map(e => JSON.stringify(e)).join('\n') + '\n', endText = json({scenario: s.id, seed_sha256: sha256(seedText), ...end});
    files.push({file: DIR + '/' + s.id + '.seed.json', text: seedText}, {file: DIR + '/' + s.id + '.walkthrough.jsonl', text: walkText}, {file: DIR + '/' + s.id + '.expected.json', text: endText});
    return {id: s.id, title: s.title, situation: s.situation, holds: s.holds, account_id: s.account, branch_at: s.branch_at, seed_at: s.seed_at, ...(s.twin ? {twin: s.twin} : {}),
      setup_steps: s.setup().length,
      seed: {file: DIR + '/' + s.id + '.seed.json', sha256: sha256(seedText), bytes: Buffer.byteLength(seedText), records: plugin.records(seed).length},
      walkthrough: {file: DIR + '/' + s.id + '.walkthrough.jsonl', sha256: sha256(walkText), steps: entries.filter(e => e.operation !== 'env.advance_time').length,
        agent_calls: entries.filter(e => e.actor === 'agent').length, events: entries.filter(e => e.operation === 'env.apply_event').length,
        clock_moves: entries.filter(e => e.operation === 'env.advance_time').length, refused: entries.filter(e => e.expect.applied === false).length},
      expected: {file: DIR + '/' + s.id + '.expected.json', sha256: sha256(endText), ends_at: end.virtual_now}};
  });
  const index = {schema: 'auto-repair-shop.scenarios.v1', generator: {tool: 'dev/scenarios.cjs', version: VERSION, input: 'dev/scenarios.cjs and dev/evaluation-history.cjs', random_seed: null},
    binding: 'data/evaluation/binding.json', policies: 'fixtures/policies.json', time_zone: ZONE, scenarios};
  files.push({file: DIR + '/index.json', text: json(index)}, {file: DIR + '/README.md', text: readme(index, built) + '\n'});
  files.push({file: 'contribution/dataset.scenarios.json', text: json({
    schema_version: 'pale.dataset.v1', dataset_id: 'auto-repair-shop-scenarios', version: VERSION,
    description: 'Scenario seeds for the Auto Repair Shop Portal: ' + scenarios.length + ' seeds for the six situations of the approved plan (the collision repair with a supplement as two seeds that differ in the insurer\'s answer), each an account of the evaluation history at a moment in 2026, with one reference walkthrough (Agent calls and Infra events as JSONL) and the records it ends with. Files and how to replay them: data/scenarios/README.md.',
    record_source_ids: ['generated-scenarios'],
    sources: [{source_id: 'generated-scenarios', kind: 'synthetic',
      description: 'Written by dev/scenarios.cjs from the evaluation history and hand-authored scenario steps, replayed through the App\'s own handlers. Fictional; no real record. Line amounts come from the shop\'s own price list, as in the evaluation history.',
      uri: null, license: 'MIT', usage: 'permitted', collection: null,
      generation: {method: 'deterministic script', tool: 'dev/scenarios.cjs', tool_version: VERSION, seed: null, parameters: {scenarios: scenarios.length, time_zone: ZONE}}}],
    transformations: ['Every record of a seed and of an ending is produced by the App\'s own handlers; IDs of requests and events made by a walkthrough start with the scenario ID.'],
    expected_counts: {records: scenarios.reduce((n, s) => n + s.seed.records, 0), assets: 0},
    quality_policy: {duplicate_records: 'reject', duplicate_assets: 'reject', missing_assets: 'allow_declared'},
    review: {status: 'pending', reviewer: null, notes: 'expected_counts.records is the total over all seed files; each is loaded on its own. Automated checks do not replace human review.'}})});
  return files;
}
const drift = () => outputs().filter(o => {
  const file = path.join(root, o.file);
  return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text;
}).map(o => o.file);

module.exports = {SCENARIOS, DIR, VERSION, build, outputs, drift, dataHash, canonical, seedOf, walk, project, WRITES};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) { console.error('Scenario drift: ' + changed.join(', ') + '. Run: node dev/scenarios.cjs'); process.exitCode = 1; }
    else console.log('Scenario seeds match dev/scenarios.cjs.');
  } else {
    const written = outputs();
    fs.mkdirSync(path.join(root, DIR), {recursive: true});
    for (const o of written) fs.writeFileSync(path.join(root, o.file), o.text);
    console.log('Wrote ' + written.length + ' files: ' + written.map(o => o.file).join(', '));
  }
}
