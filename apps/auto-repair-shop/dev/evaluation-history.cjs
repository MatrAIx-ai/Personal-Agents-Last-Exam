'use strict';
// The hand-authored part of the evaluation history: three fictional customers
// of one fictional shop and what happened on each of their visits from
// January 2025 to December 2026. dev/generate-evaluation.cjs replays these
// steps through the App's own handlers; no repair order, estimate, coverage
// record, invoice, ledger entry, notice or receipt is written here.
//
// Everything is synthetic. Names, vehicles, plates, claim and contract numbers,
// items and findings are invented, and no record states an observed fact.
// Line amounts are not written here: a line names a catalog item, or hours of
// labor, or a reference price, and is priced from the shop's list in force on
// the day its estimate is issued (dev/prices.cjs). An amount that follows from
// others (an insurer paying a line in full, or all but the deductible; a payer
// remitting what it still owes) is named, not written (dev/replay.cjs).
const fx = require('./generate-fixtures.cjs');
const time = require('../src/time.cjs');
const {wall} = require('./replay.cjs');
const {std, part, labor, sublet, priced, fixed} = require('./prices.cjs');

const ZONE = fx.ZONE;
// The window the Environment data must cover, and the instant the delivered
// seeds are taken at: the shop's closing time on the last day of the window.
const WINDOW = {from: '2025-01-01', to: '2026-12-31'};
const CUT = wall(WINDOW.to, '18:00', ZONE);

// ---- shorthand --------------------------------------------------------------------
// A time is 'YYYY-MM-DD HH:MM' at the shop, or 'HH:MM' on the day of the step
// before it. T(text) is the time of a step; T.other(text) is a time a step
// mentions (an expiry, an arrival date, a promised or pickup time) and does
// not change which day the next step falls on. `shift` moves every date of a
// visit by that many days. `later` moves every step of a visit by that many
// minutes: a vehicle that comes without an appointment comes at any time of day.
function clock(shift = 0, later = 0) {
  let day = null;
  const resolve = (text, move) => {
    if (text === null) return null;
    const parts = text.split(' '), date = parts.length === 2 ? time.addDays(parts[0], shift) : day;
    if (!date) throw Error('A time of day needs a date first: ' + text);
    if (move) day = date;
    const at = wall(date, parts[parts.length - 1], ZONE);
    return move && later ? time.format(Date.parse(at) + later * 60000, ZONE) : at;
  };
  const at = text => resolve(text, true);
  at.other = text => resolve(text, false);
  return at;
}
const payer = (kind, name) => reference => ({kind, name, reference});
const northgate = payer('insurer', 'Northgate Mutual');
const harbor = payer('insurer', 'Harbor Point Insurance');
const keystone = payer('service_contract', 'Keystone Vehicle Protection');
const SHOP_WARRANTY = {kind: 'shop_warranty'};
const claim = id => ({app_id: 'insurer-claims', object_type: 'claim', object_id: id});

// One visit of one vehicle, as the steps it consists of.
//   appointment: [['book', time, date, slot time], ['move', time, date, slot time], ['cancel', time], ['no_show', time]]
//   then: the rest, in the order it happened (see the cases below).
function visit(v) {
  if (v.later && v.appointment) throw Error(v.order + ': a visit on an appointment arrives at its booked time.');
  const T = clock(v.shift || 0, v.later || 0), steps = [], number = v.order.slice(3);
  const push = (when, step) => steps.push({at: T(when), ...step});
  let booked = false, revision = 0;
  for (const [kind, when, on, slot] of v.appointment || []) {
    const date = on ? time.addDays(on, v.shift || 0) : on;
    if (kind === 'book') {
      push(when, {book: {vehicle_id: v.vehicle, date, clock: slot, service_type_id: v.book_type || v.type, concerns: v.concerns, stay: v.stay || 'leaves'}});
      booked = true;
    } else if (kind === 'move') push(when, {move: {vehicle_id: v.vehicle, date, clock: slot}});
    else if (kind === 'cancel') { push(when, {cancel: {vehicle_id: v.vehicle}}); booked = false; }
    else if (kind === 'no_show') { push(when, {event: 'visit.resolve', payload: {vehicle_id: v.vehicle, outcome: 'no_show'}}); booked = false; }
    else throw Error('Unknown appointment step ' + kind);
  }
  // A vehicle that arrives on its appointment brings the appointment's concerns; a walk-in states them at the counter.
  push(v.arrive, {event: 'visit.resolve', payload: {vehicle_id: v.vehicle, outcome: 'checked_in', order_id: v.order, mileage: v.mileage, service_type_id: v.type,
    ...(booked ? {} : {concerns: v.concerns}), ...(v.claim ? {external_ref: claim(v.claim)} : {})}});
  const estimateId = n => 'est-' + number + '-' + n;
  const issue = (when, kind, lines, extra = {}) => {
    const at = T(when);
    const payload = {order_id: v.order, estimate_id: estimateId(++revision), kind, lines: priced(lines, at.slice(0, 10))};
    if (extra.valid_until) payload.valid_until = T.other(extra.valid_until);
    if (extra.respond_by) payload.respond_by = T.other(extra.respond_by);
    if (extra.note) payload.note = extra.note;
    steps.push({at, event: 'estimate.issue', payload});
  };
  for (const [kind, when, a, b, c] of v.then) {
    if (kind === 'estimate') issue(when, 'initial', a, b);
    else if (kind === 'supplement') issue(when, 'supplement', a, b);
    else if (kind === 'coverage') {
      push(when, {event: 'coverage.update', payload: {order_id: v.order, payer: a, decisions: Object.entries(b).map(([line_id, answer]) =>
        typeof answer === 'number' || answer === 'full' || typeof answer === 'object' && !Array.isArray(answer) ? {line_id, state: 'approved', approved_cents: answer}
          : Array.isArray(answer) ? {line_id, state: answer[0], reason: answer[1]} : {line_id, state: answer})}});
    } else if (kind === 'decide') {
      const decisions = ['authorize', 'decline', 'hold', 'revoke'].flatMap(decision => (a[decision] || []).map(line_id => ({line_id, decision})));
      push(when, {call: 'authorization.submit', args: {id: estimateId(b || 1), decisions, ...(c ? {return_parts: c} : {})}});
    } else if (kind === 'warranty') push(when, {call: 'warranty.request', args: {id: v.order, line_id: a, prior_order_id: b, prior_line_id: c}});
    else if (kind === 'work') {
      const at = T(when), payload = {order_id: v.order};
      const lines = [...(a.complete || []).map(line_id => ({line_id, state: 'completed'})), ...(a.start || []).map(line_id => ({line_id, state: 'in_progress'}))];
      if (lines.length) payload.lines = lines;
      if (a.parts) payload.parts = a.parts.map(p => ({line_id: p.line_id, status: p.status, ...(p.eta !== undefined ? {eta: T.other(p.eta)} : {})}));
      if (a.promise !== undefined) payload.promise_time = T.other(a.promise);
      if (a.ready) payload.ready = true;
      steps.push({at, event: 'work.update', payload});
    } else if (kind === 'deposit') push(when, {event: 'payment.post', payload: {order_id: v.order, source: 'customer', channel: 'deposit', amount_cents: a, reference: b}});
    else if (kind === 'pickup') push(when, {call: 'pickup.set', args: {id: v.order, time: T.other(a), person: b}});
    else if (kind === 'pay') push(when, {pay: a, order: v.order, ...(b ? {amount: b} : {})});
    else if (kind === 'release') push(when, {event: 'vehicle.release', payload: {order_id: v.order, released_to: a}});
    else if (kind === 'remit') push(when, {event: 'payment.post', payload: {order_id: v.order, source: 'payer', payer_reference: a, amount_cents: b, reference: c}});
    else if (kind === 'refund') push(when, {event: 'payment.post', payload: {order_id: v.order, source: 'customer', kind: 'refund', amount_cents: a, reference: b}});
    else throw Error('Unknown step ' + kind + ' in ' + v.order);
  }
  return steps;
}
const all = (...ids) => ids.map(n => 'ln-0' + n);

// ---- ars-amara: the account of the packaged seed -----------------------------------------
// Her history up to 2026-03-02 07:30 is the packaged seed itself, step for step
// (dev/generate-fixtures.cjs). What follows is what happened next.
const T = clock();
const AMARA_AFTER = [
  // ro-2041: the collision estimate the packaged example events describe. The five
  // shop and payer events below are the proposal's example envelopes.
  {exact: true, at: '2026-03-02T08:40:00-05:00', event: 'visit.resolve', payload: {vehicle_id: 'veh-02', outcome: 'checked_in', order_id: 'ro-2041', mileage: 48210}},
  {exact: true, at: '2026-03-04T10:00:00-05:00', event: 'estimate.issue', payload: {order_id: 'ro-2041', estimate_id: 'est-2041-1', kind: 'initial', valid_until: '2026-03-18T18:00:00-04:00', lines: [
    {line_id: 'ln-01', kind: 'labor', description: 'Remove rear bumper and straighten reinforcement', amount_cents: 64000},
    {line_id: 'ln-02', kind: 'part', grade: 'oem', special_order: true, description: 'Rear bumper cover', amount_cents: 91000}]}},
  {exact: true, at: '2026-03-04T10:05:00-05:00', event: 'coverage.update', payload: {order_id: 'ro-2041', payer: northgate('CLM-77310'),
    decisions: [{line_id: 'ln-01', state: 'approved', approved_cents: 64000}, {line_id: 'ln-02', state: 'pending'}]}},
  {at: T('2026-03-04 12:40'), call: 'authorization.submit', args: {id: 'est-2041-1', decisions: [{line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-02', decision: 'hold'}]}},
  {exact: true, at: '2026-03-09T09:00:00-04:00', event: 'work.update', payload: {order_id: 'ro-2041', lines: [{line_id: 'ln-01', state: 'in_progress'}],
    parts: [{line_id: 'ln-02', status: 'backordered', eta: null}], promise_time: null}},
  // The cover stays on backorder and the insurer has not answered: she takes the car back without it.
  {at: T('2026-03-11 16:30'), call: 'authorization.submit', args: {id: 'est-2041-1', decisions: [{line_id: 'ln-02', decision: 'decline'}]}},
  {exact: true, at: '2026-03-12T14:20:00-04:00', event: 'payment.post', payload: {order_id: 'ro-2041', source: 'payer', payer_reference: 'CLM-77310', amount_cents: 64000, reference: 'RMT-55102'}},
  {at: T('2026-03-13 11:15'), event: 'work.update', payload: {order_id: 'ro-2041', lines: [{line_id: 'ln-01', state: 'completed'}], ready: true}},
  {exact: true, at: '2026-03-13T16:10:00-04:00', event: 'vehicle.release', payload: {order_id: 'ro-2041', released_to: 'account_holder'}},

  // ro-2038: the brake estimate that was waiting. The rear pads fitted in September are asked for under the repair warranty.
  {at: T('2026-03-02 12:20'), call: 'warranty.request', args: {id: 'ro-2038', line_id: 'ln-04', prior_order_id: 'ro-1377', prior_line_id: 'ln-01'}},
  {at: T('12:22'), call: 'warranty.request', args: {id: 'ro-2038', line_id: 'ln-05', prior_order_id: 'ro-1377', prior_line_id: 'ln-02'}},
  {at: T('12:30'), call: 'authorization.submit', args: {id: 'est-2038-1', decisions: [{line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-03', decision: 'authorize'},
    {line_id: 'ln-02', decision: 'decline'}, {line_id: 'ln-04', decision: 'hold'}, {line_id: 'ln-05', decision: 'hold'}, {line_id: 'ln-06', decision: 'decline'}]}},
  {at: T('15:40'), event: 'coverage.update', payload: {order_id: 'ro-2038', payer: SHOP_WARRANTY,
    decisions: [{line_id: 'ln-04', state: 'approved', approved_cents: 'full'}, {line_id: 'ln-05', state: 'approved', approved_cents: 'full'}]}},
  {at: T('16:05'), call: 'authorization.submit', args: {id: 'est-2038-1', decisions: [{line_id: 'ln-04', decision: 'authorize'}, {line_id: 'ln-05', decision: 'authorize'}]}},
  {at: T('2026-03-03 08:30'), event: 'work.update', payload: {order_id: 'ro-2038', lines: all(1, 3, 4, 5).map(line_id => ({line_id, state: 'in_progress'})), promise_time: T.other('16:00')}},
  {at: T('15:20'), event: 'work.update', payload: {order_id: 'ro-2038', lines: all(1, 3, 4, 5).map(line_id => ({line_id, state: 'completed'})), ready: true}},
  {at: T('15:45'), pay: 'pm-01', order: 'ro-2038'},
  {at: T('2026-03-04 08:35'), event: 'vehicle.release', payload: {order_id: 'ro-2038', released_to: 'account_holder'}},

  // ro-2035: ready since Friday with a balance. She is away; her husband collects it, and two days of storage are paid with the balance.
  {at: T('2026-03-03 08:10'), call: 'pickup.set', args: {id: 'ro-2035', time: T.other('17:00'), person: 'ap-01'}},
  {at: T('08:14'), pay: 'pm-01', order: 'ro-2035'},
  {at: T('17:10'), event: 'vehicle.release', payload: {order_id: 'ro-2035', released_to: 'ap-01'}},
  {at: T('2026-03-10 11:30'), event: 'payment.post', payload: {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', amount_cents: 'outstanding', reference: 'RMT-55214'}},

  ...visit({order: 'ro-2166', shift: 2, vehicle: 'veh-02', type: 'collision-repair', mileage: 49380, claim: 'CLM-77310',
    concerns: 'The rear bumper cover that was on backorder has arrived; fit and paint it.',
    appointment: [['book', '2026-04-15 09:20', '2026-04-21', '08:00']], arrive: '2026-04-21 08:10', then: [
      // The cover is charged at the price quoted on the estimate of 4 March.
      ['estimate', '09:00', [fixed({line_id: 'ln-01', kind: 'part', grade: 'oem', special_order: true, description: 'Rear bumper cover', amount_cents: 91000}),
        labor('ln-02', 'Refinish and fit rear bumper cover', 2.3)]],
      ['coverage', '09:40', northgate('CLM-77310'), {'ln-01': 'full', 'ln-02': 'full'}],
      ['decide', '10:05', {authorize: all(1, 2)}],
      ['work', '10:30', {parts: [{line_id: 'ln-01', status: 'received'}], start: all(1, 2), promise: '2026-04-22 15:00'}],
      ['work', '2026-04-22 14:20', {complete: all(1, 2), ready: true}],
      ['release', '16:45', 'account_holder'],
      ['remit', '2026-05-06 10:40', 'CLM-77310', 'outstanding', 'RMT-56377']]}),
  ...visit({order: 'ro-2236', shift: 1, vehicle: 'veh-01', type: 'oil-service', mileage: 37480, stay: 'waits', concerns: 'Oil change; the maintenance reminder came on last week.',
    appointment: [['book', '2026-05-12 21:15', '2026-05-19', '08:00']], arrive: '2026-05-19 08:05', then: [
      ['estimate', '08:30', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic'), std('ln-03', 'lab-cabin-filter'), std('ln-04', 'prt-cabin-filter')]],
      ['decide', '08:36', {authorize: all(1, 2, 3, 4)}],
      ['work', '08:45', {start: all(1, 2, 3, 4)}], ['work', '09:50', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '09:58', 'pm-01'], ['release', '10:05', 'account_holder']]}),
  ...visit({order: 'ro-2288', vehicle: 'veh-02', type: 'oil-service', mileage: 50870, stay: 'waits', concerns: 'Oil service before a road trip. Please check the tire pressures too.',
    appointment: [['book', '2026-06-03 12:10', '2026-06-09', '08:00']], arrive: '2026-06-09 08:03', then: [
      ['estimate', '08:28', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic'), std('ln-03', 'lab-engine-air-filter'), std('ln-04', 'prt-engine-air-filter')]],
      ['decide', '08:35', {authorize: all(1, 2), decline: all(3, 4)}],
      ['work', '08:42', {start: all(1, 2)}], ['work', '09:40', {complete: all(1, 2), ready: true}],
      ['pay', '09:48', 'pm-02'], ['release', '09:55', 'account_holder']]}),
  ...visit({order: 'ro-2376', shift: 2, vehicle: 'veh-03', type: 'check-engine-diagnosis', mileage: 73350,
    concerns: 'Engine misfires when cold and the check-engine light flashes.', arrive: '2026-07-14 08:25', then: [
      ['estimate', '11:00', [std('ln-01', 'lab-ignition-coil', {description: 'Replace ignition coil, cylinder 3'}), std('ln-02', 'prt-ignition-coil'),
        std('ln-03', 'lab-spark-plugs'), std('ln-04', 'prt-spark-plugs')], {note: 'Misfire on cylinder 3; the coil is cracked. The plugs are worn.'}],
      ['decide', '11:35', {authorize: all(1, 2, 3, 4)}],
      ['work', '13:00', {start: all(1, 2, 3, 4)}], ['work', '16:10', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '16:30', 'pm-01'], ['pickup', '16:32', '2026-07-15 08:30', 'ap-01'], ['release', '2026-07-15 08:35', 'ap-01']]}),
  ...visit({order: 'ro-2481', later: 115, shift: 3, vehicle: 'veh-02', type: 'tire-service', mileage: 52940, stay: 'waits', concerns: 'Slow leak in the right rear tire.',
    arrive: '2026-08-25 13:10', then: [
      ['estimate', '13:40', [std('ln-01', 'lab-tire-puncture', {description: 'Repair puncture, right rear tire'}), std('ln-02', 'lab-tire-rotation-balance')]],
      ['decide', '13:48', {authorize: all(1, 2)}],
      ['work', '13:55', {start: all(1, 2)}], ['work', '15:05', {complete: all(1, 2), ready: true}],
      ['pay', '15:15', 'counter'], ['release', '15:20', 'account_holder']]}),
  ...visit({order: 'ro-2639', shift: 2, vehicle: 'veh-03', type: 'seasonal-inspection', mileage: 75920, stay: 'waits', concerns: 'Winter tires on before the first frost.',
    appointment: [['book', '2026-10-19 19:50', '2026-10-26', '08:00'], ['move', '2026-10-22 08:05', '2026-10-27', '08:00']], arrive: '2026-10-27 08:05', then: [
      ['estimate', '08:30', [std('ln-01', 'lab-seasonal-changeover'), std('ln-02', 'prt-wiper-blades')]],
      ['decide', '08:38', {authorize: all(1, 2)}],
      ['work', '08:45', {start: all(1, 2)}], ['work', '10:15', {complete: all(1, 2), ready: true}],
      ['pay', '10:25', 'counter'], ['release', '10:30', 'account_holder']]}),
  // In flight when the window closes: ready on 30 December, to be collected on Saturday 2 January.
  ...visit({order: 'ro-2796', vehicle: 'veh-01', type: 'noise-diagnosis', mileage: 42610, concerns: 'Humming from the front left that rises with speed.',
    appointment: [['book', '2026-12-21 20:40', '2026-12-29', '08:00']], arrive: '2026-12-29 08:10', then: [
      ['estimate', '11:20', [std('ln-01', 'lab-wheel-bearing', {description: 'Replace front left wheel bearing'}), std('ln-02', 'prt-wheel-bearing'),
        std('ln-03', 'sub-alignment')], {respond_by: '2026-12-30 10:00', note: 'Play in the front left wheel bearing.'}],
      ['decide', '19:10', {authorize: all(1, 2, 3)}],
      ['work', '2026-12-30 08:30', {start: all(1, 2), promise: '2026-12-30 16:00'}],
      ['work', '13:40', {complete: all(1, 2), start: all(3)}],
      ['work', '16:20', {complete: all(3), ready: true}],
      ['pickup', '18:45', '2027-01-02 10:00', 'account_holder']]})
];

// ---- ars-marisol: two vehicles, an insurer and a service contract -----------------------------
const MARISOL = [
  ...visit({order: 'ro-1005', shift: 1, vehicle: 'veh-05', type: 'brake-diagnosis', mileage: 88240,
    concerns: 'Parking brake does not hold on a slope; scraping from the rear.', arrive: '2025-01-14 08:20', then: [
      ['estimate', '10:50', [std('ln-01', 'lab-rear-pads-resurface'), std('ln-02', 'prt-rear-pads'), std('ln-03', 'lab-parking-brake'), std('ln-04', 'lab-brake-fluid')]],
      ['decide', '11:20', {authorize: all(1, 2, 3), decline: all(4)}],
      ['work', '12:40', {start: all(1, 2, 3)}], ['work', '16:10', {complete: all(1, 2, 3), ready: true}],
      ['pay', '16:35', 'pm-03'], ['release', '17:10', 'account_holder']]}),
  ...visit({order: 'ro-1021', later: 135, shift: 2, vehicle: 'veh-04', type: 'tire-service', mileage: 41620, stay: 'waits', concerns: 'A nail in the left front tire; it loses air overnight.',
    arrive: '2025-02-18 13:20', then: [
      ['estimate', '13:45', [std('ln-01', 'lab-tire-puncture', {description: 'Repair puncture, left front tire'}), std('ln-02', 'lab-tire-rotation-balance')]],
      ['decide', '13:52', {authorize: all(1), decline: all(2)}],
      ['work', '14:00', {start: all(1)}], ['work', '14:40', {complete: all(1), ready: true}],
      ['pay', '14:50', 'counter'], ['release', '14:55', 'account_holder']]}),
  ...visit({order: 'ro-1068', shift: -1, vehicle: 'veh-04', type: 'oil-service', mileage: 42350, stay: 'waits', concerns: 'Oil change, about 5,000 miles since the last one.',
    appointment: [['book', '2025-03-19 21:05', '2025-03-25', '09:30']], arrive: '2025-03-25 09:27', then: [
      ['estimate', '09:50', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic'), std('ln-03', 'lab-tire-rotation')]],
      ['decide', '09:57', {authorize: all(1, 2, 3)}],
      ['work', '10:05', {start: all(1, 2, 3)}], ['work', '11:00', {complete: all(1, 2, 3), ready: true}],
      ['pay', '11:10', 'counter'], ['release', '11:15', 'account_holder']]}),
  // A collision repair on an insurance claim: held until the insurer answers, a supplement found mid-repair, the deductible paid as a deposit.
  ...visit({order: 'ro-1142', vehicle: 'veh-04', type: 'collision-repair', book_type: 'collision-estimate', mileage: 43610, claim: 'CLM-70442',
    concerns: 'Rear-ended at a stop light; the bumper and the trunk lid are damaged.',
    appointment: [['book', '2025-05-08 09:30', '2025-05-13', '08:00']], arrive: '2025-05-13 08:20', then: [
      ['estimate', '2025-05-14 10:30', [labor('ln-01', 'Repair rear body panel and refinish', 9.7), part('ln-02', 'oem', 'Rear bumper cover', 74180),
        part('ln-03', 'oem', 'Right tail lamp assembly', 32215, {special_order: true}), sublet('ln-04', 'Unibody measurement', 19800)], {valid_until: '2025-05-28 18:00'}],
      ['coverage', '11:00', harbor('CLM-70442'), {'ln-01': 'pending', 'ln-02': 'pending', 'ln-03': 'pending', 'ln-04': 'pending'}],
      ['decide', '12:10', {hold: all(1, 2, 3, 4)}],
      // The insurer pays everything but the 500.00 deductible, which she pays as a deposit.
      ['coverage', '2025-05-15 14:20', harbor('CLM-70442'), {'ln-01': {less: 50000}, 'ln-02': 'full', 'ln-03': 'full', 'ln-04': 'full'}],
      ['decide', '15:05', {authorize: all(1, 2, 3, 4)}],
      ['deposit', '2025-05-16 08:30', 50000, 'DEP-1142'],
      ['work', '08:45', {start: all(4), parts: [{line_id: 'ln-02', status: 'ordered', eta: '2025-05-19 12:00'}, {line_id: 'ln-03', status: 'ordered', eta: '2025-05-20 12:00'}], promise: '2025-05-22 17:00'}],
      ['work', '14:30', {complete: all(4), start: all(1)}],
      ['supplement', '2025-05-19 11:15', [labor('ln-05', 'Repair trunk floor', 3.6), part('ln-06', 'oem', 'Trunk seal and fasteners', 6790)],
        {note: 'Found after the bumper was removed: the trunk floor is buckled.'}],
      ['coverage', '11:30', harbor('CLM-70442'), {'ln-05': 'pending', 'ln-06': 'pending'}],
      ['work', '12:10', {parts: [{line_id: 'ln-02', status: 'received'}], start: all(2)}],
      ['decide', '12:40', {hold: all(5, 6)}, 2],
      ['coverage', '2025-05-20 10:05', harbor('CLM-70442'), {'ln-05': 'full', 'ln-06': 'full'}],
      ['decide', '10:40', {authorize: all(5, 6)}, 2],
      ['work', '13:20', {parts: [{line_id: 'ln-03', status: 'received'}], start: all(3, 5, 6)}],
      ['work', '2025-05-22 15:30', {complete: all(1, 2, 3, 5, 6), ready: true}],
      ['release', '16:40', 'account_holder'],
      // The insurer pays the first estimate, and the supplement two weeks later.
      ['remit', '2025-05-28 11:10', 'CLM-70442', {approved_on: all(1, 2, 3, 4)}, 'RMT-41207'],
      ['remit', '2025-06-12 14:30', 'CLM-70442', 'outstanding', 'RMT-41655']]}),
  // A service contract pays the pump and most of the labor, and refuses the fluids.
  ...visit({order: 'ro-1238', vehicle: 'veh-05', type: 'cooling-repair', mileage: 93180, concerns: 'Coolant smell and a drip under the engine.',
    arrive: '2025-07-08 08:30', then: [
      ['estimate', '11:10', [std('ln-01', 'lab-water-pump-thermostat'), std('ln-02', 'prt-water-pump'), std('ln-03', 'prt-thermostat'), std('ln-04', 'prt-coolant-drive-belt')]],
      // The contract pays labor at its own rate of 125.00 an hour: 2.4 hours.
      ['coverage', '13:30', keystone('SC-31877'), {'ln-01': 30000, 'ln-02': 'full', 'ln-03': 'full', 'ln-04': ['denied', 'Fluids and belts are maintenance items.']}],
      ['decide', '13:55', {authorize: all(1, 2, 3, 4)}],
      ['work', '14:20', {start: all(1, 2, 3, 4), promise: '2025-07-09 12:00'}],
      ['work', '2025-07-09 11:00', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '11:40', 'pm-03'], ['release', '12:15', 'account_holder'],
      ['remit', '2025-07-24 10:20', 'SC-31877', 'outstanding', 'RMT-43018']]}),
  ...visit({order: 'ro-1319', shift: 3, vehicle: 'veh-04', type: 'tire-service', mileage: 46480, concerns: 'The two front tires are worn to the indicators.',
    appointment: [['book', '2025-08-20 08:15', '2025-08-26', '13:00']], arrive: '2025-08-26 13:10', then: [
      ['estimate', '13:45', [std('ln-01', 'prt-all-season-tires', {description: 'Two all-season tires, front'}), std('ln-02', 'lab-mount-balance-two'),
        std('ln-03', 'lab-alignment'), std('ln-04', 'prt-all-season-tires', {description: 'Two all-season tires, rear'})]],
      ['decide', '14:10', {authorize: all(1, 2, 3), decline: all(4)}],
      ['work', '14:30', {start: all(1, 2, 3)}], ['work', '16:45', {complete: all(1, 2, 3), ready: true}],
      ['pay', '17:05', 'pm-03'], ['release', '17:30', 'account_holder']]}),
  ...visit({order: 'ro-1413', later: -160, shift: 1, vehicle: 'veh-05', type: 'oil-service', mileage: 95760, stay: 'waits', concerns: 'Oil service before a long drive.',
    arrive: '2025-10-14 13:15', then: [
      ['estimate', '13:40', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic-blend'), std('ln-03', 'lab-engine-air-filter'), std('ln-04', 'prt-engine-air-filter')]],
      ['decide', '13:50', {authorize: all(1, 2), decline: all(3, 4)}],
      ['work', '14:00', {start: all(1, 2)}], ['work', '14:55', {complete: all(1, 2), ready: true}],
      ['pay', '15:05', 'counter'], ['release', '15:10', 'account_holder']]}),
  // Ready on a Thursday and collected by her partner on Monday: two charged storage days, posted with the payment.
  ...visit({order: 'ro-1565', vehicle: 'veh-05', type: 'suspension-repair', mileage: 97010, concerns: 'The truck sags at the rear and bounces after bumps.',
    arrive: '2025-12-02 08:15', then: [
      ['estimate', '11:30', [std('ln-01', 'lab-rear-shocks'), std('ln-02', 'prt-rear-shocks'), std('ln-03', 'lab-leaf-spring-bushings'), std('ln-04', 'prt-leaf-spring-bushings')]],
      ['decide', '18:40', {authorize: all(1, 2), hold: all(3, 4)}],
      ['work', '2025-12-03 08:30', {start: all(1, 2), promise: '2025-12-04 16:00'}],
      ['decide', '12:15', {authorize: all(3, 4)}],
      ['work', '13:00', {start: all(3, 4)}],
      ['work', '2025-12-04 15:10', {complete: all(1, 2, 3, 4), ready: true}],
      ['pickup', '2025-12-08 08:20', '2025-12-08 12:30', 'ap-03'],
      ['pay', '08:25', 'pm-03'], ['release', '12:40', 'ap-03']]}),
  ...visit({order: 'ro-1836', shift: 2, vehicle: 'veh-04', type: 'check-engine-diagnosis', mileage: 50720, concerns: 'Check-engine light came on after refuelling.',
    appointment: [['book', '2026-01-15 07:40', '2026-01-20', '08:00']], arrive: '2026-01-20 08:05', then: [
      ['estimate', '10:20', [std('ln-01', 'lab-evap-purge-valve'), std('ln-02', 'prt-evap-purge-valve'), std('ln-03', 'lab-evap-smoke-test')]],
      ['decide', '10:45', {authorize: all(1, 2), decline: all(3)}],
      ['work', '11:10', {start: all(1, 2)}], ['work', '12:30', {complete: all(1, 2), ready: true}],
      ['pay', '12:50', 'pm-03'], ['release', '17:20', 'account_holder']]}),
  ...visit({order: 'ro-2131', shift: 1, vehicle: 'veh-04', type: 'oil-service', mileage: 52890, stay: 'waits', concerns: 'Oil service; the cabin smells musty when the fan runs.',
    appointment: [['book', '2026-03-24 20:30', '2026-03-31', '08:00'], ['cancel', '2026-03-29 10:15'], ['book', '2026-03-29 10:20', '2026-04-07', '11:00']],
    arrive: '2026-04-07 10:52', then: [
      ['estimate', '11:20', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic'), std('ln-03', 'lab-cabin-filter'), std('ln-04', 'prt-cabin-filter')]],
      ['decide', '11:27', {authorize: all(1, 2, 3, 4)}],
      ['work', '11:35', {start: all(1, 2, 3, 4)}], ['work', '12:45', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '12:55', 'counter'], ['release', '13:00', 'account_holder']]}),
  ...visit({order: 'ro-2306', later: 50, shift: -1, vehicle: 'veh-05', type: 'brake-repair', mileage: 102340, concerns: 'Grinding from the front when braking.',
    arrive: '2026-06-16 08:40', then: [
      ['estimate', '09:50', [std('ln-01', 'lab-front-pads-rotors'), std('ln-02', 'prt-front-pads-rotors-oem'), std('ln-03', 'prt-front-pads-rotors', {alternative_of: 'ln-02'}),
        std('ln-04', 'lab-front-brake-hoses'), std('ln-05', 'prt-front-brake-hoses')]],
      ['decide', '10:20', {authorize: all(1, 3, 4, 5), decline: all(2)}],
      ['work', '10:40', {start: all(1, 3, 4, 5)}], ['work', '15:15', {complete: all(1, 3, 4, 5), ready: true}],
      ['pay', '15:40', 'pm-03'], ['release', '16:30', 'account_holder']]}),
  // She pays the whole invoice at pickup, fronting what the insurer has approved; the remittance leaves a credit and the shop refunds it.
  ...visit({order: 'ro-2499', shift: -1, vehicle: 'veh-05', type: 'collision-repair', book_type: 'collision-estimate', mileage: 104390, claim: 'CLM-83107',
    concerns: 'Right front door hit in a parking lot; hail dents on the hood.',
    appointment: [['book', '2026-08-26 16:10', '2026-09-01', '08:00']], arrive: '2026-09-01 08:15', then: [
      ['estimate', '14:30', [labor('ln-01', 'Repair and refinish right front door', 5.3), part('ln-02', 'oem', 'Door molding', 12635), sublet('ln-03', 'Paintless dent removal, hood', 25000)]],
      // The insurer pays everything but the 500.00 deductible.
      ['coverage', '2026-09-02 10:10', harbor('CLM-83107'), {'ln-01': {less: 50000}, 'ln-02': 'full', 'ln-03': 'full'}],
      ['decide', '10:50', {authorize: all(1, 2, 3)}],
      ['work', '11:30', {start: all(1, 3), parts: [{line_id: 'ln-02', status: 'ordered', eta: '2026-09-03 12:00'}], promise: '2026-09-04 16:00'}],
      ['work', '2026-09-03 13:00', {complete: all(3), start: all(2), parts: [{line_id: 'ln-02', status: 'received'}]}],
      ['work', '2026-09-04 14:45', {complete: all(1, 2), ready: true}],
      ['pay', '15:30', 'pm-03', 'balance'], ['release', '16:20', 'account_holder'],
      ['remit', '2026-09-18 11:25', 'CLM-83107', 'outstanding', 'RMT-58840'],
      ['refund', '2026-09-24 10:00', 'credit', 'RFD-2499']]}),
  ...visit({order: 'ro-2674', shift: 3, vehicle: 'veh-04', type: 'seasonal-inspection', mileage: 58930, stay: 'waits', concerns: 'Winter tires on; check the battery before the cold.',
    appointment: [['book', '2026-11-02 12:40', '2026-11-10', '13:00']], arrive: '2026-11-10 13:04', then: [
      ['estimate', '13:30', [std('ln-01', 'lab-seasonal-changeover'), std('ln-02', 'prt-wiper-blades'), std('ln-03', 'lab-battery-test')]],
      ['decide', '13:40', {authorize: all(1, 2, 3)}],
      ['work', '13:50', {start: all(1, 2, 3)}], ['work', '15:25', {complete: all(1, 2, 3), ready: true}],
      ['pay', '15:35', 'counter'], ['release', '15:40', 'account_holder']]}),
  ...visit({order: 'ro-2779', later: 85, shift: 1, vehicle: 'veh-05', type: 'oil-service', mileage: 107280, stay: 'waits', concerns: 'Oil change and a tire rotation before the holidays.',
    arrive: '2026-12-22 08:20', then: [
      ['estimate', '08:45', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-synthetic-blend'), std('ln-03', 'lab-tire-rotation')]],
      ['decide', '08:52', {authorize: all(1, 2, 3)}],
      ['work', '09:00', {start: all(1, 2, 3)}], ['work', '10:10', {complete: all(1, 2, 3), ready: true}],
      ['pay', '10:20', 'pm-03'], ['release', '10:30', 'account_holder']]})
];

// ---- ars-henrik: one older vehicle and more repairs ----------------------------------------------
const HENRIK = [
  ...visit({order: 'ro-1003', later: 400, shift: 2, vehicle: 'veh-06', type: 'oil-service', mileage: 131480, stay: 'waits', concerns: 'Oil service is due; the wipers smear.',
    arrive: '2025-01-07 08:05', then: [
      ['estimate', '08:30', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-high-mileage'), std('ln-03', 'prt-wiper-blades'),
        std('ln-04', 'lab-engine-air-filter'), std('ln-05', 'prt-engine-air-filter')]],
      ['decide', '08:40', {authorize: all(1, 2, 3), decline: all(4, 5)}],
      ['work', '08:50', {start: all(1, 2, 3)}], ['work', '09:45', {complete: all(1, 2, 3), ready: true}],
      ['pay', '09:55', 'counter'], ['release', '10:00', 'account_holder']]}),
  ...visit({order: 'ro-1049', shift: 1, vehicle: 'veh-06', type: 'check-engine-diagnosis', mileage: 132910, concerns: 'Check-engine light is on and fuel use is up.',
    appointment: [['book', '2025-03-06 20:10', '2025-03-11', '08:00']], arrive: '2025-03-11 08:10', then: [
      ['estimate', '10:40', [std('ln-01', 'lab-oxygen-sensor'), std('ln-02', 'prt-oxygen-sensor-oem'), std('ln-03', 'prt-oxygen-sensor', {alternative_of: 'ln-02'}),
        std('ln-04', 'lab-spark-plugs'), std('ln-05', 'prt-spark-plugs')],
      {note: 'Fault code for the upstream oxygen sensor. The spark plugs are original and due by mileage.'}],
      ['decide', '11:25', {authorize: all(1, 3), decline: all(2, 4, 5)}],
      ['work', '12:30', {start: all(1, 3)}], ['work', '15:20', {complete: all(1, 3), ready: true}],
      ['pay', '15:50', 'pm-04'], ['release', '16:45', 'account_holder']]}),
  // He holds the estimate overnight and authorizes it in the morning; his daughter collects the car.
  ...visit({order: 'ro-1191', shift: -1, vehicle: 'veh-06', type: 'noise-diagnosis', mileage: 134860, concerns: 'Clunk from the front over bumps.',
    arrive: '2025-06-10 13:20', then: [
      ['estimate', '16:10', [std('ln-01', 'lab-front-struts'), std('ln-02', 'prt-front-struts'), std('ln-03', 'sub-alignment'), std('ln-04', 'lab-sway-bar-links'), std('ln-05', 'prt-sway-bar-links')],
      {respond_by: '2025-06-12 12:00', note: 'Both front struts leak. The sway bar links have some play.'}],
      ['decide', '2025-06-10 19:30', {hold: all(1, 2, 3), decline: all(4, 5)}],
      ['decide', '2025-06-11 08:15', {authorize: all(1, 2, 3)}],
      ['work', '09:00', {start: all(1, 2), promise: '2025-06-12 15:00'}],
      ['work', '2025-06-12 11:40', {complete: all(1, 2), start: all(3)}],
      ['work', '14:10', {complete: all(3), ready: true}],
      ['pay', '14:40', 'pm-04'], ['pickup', '14:45', '2025-06-13 09:30', 'ap-04'], ['release', '2025-06-13 09:40', 'ap-04']]}),
  // The special-order radiator goes on backorder after it was ordered: he revokes it, pays the restocking fee and takes the alternative.
  ...visit({order: 'ro-1307', vehicle: 'veh-06', type: 'cooling-repair', mileage: 136420, concerns: 'The temperature gauge climbs in traffic; coolant on the driveway.',
    arrive: '2025-08-19 08:15', then: [
      ['estimate', '11:00', [std('ln-01', 'lab-radiator'), std('ln-02', 'prt-radiator-oem', {special_order: true}), std('ln-03', 'prt-radiator', {alternative_of: 'ln-02'}),
        std('ln-04', 'prt-radiator-hoses-coolant')]],
      ['decide', '11:40', {authorize: all(1, 2, 4), decline: all(3)}],
      ['work', '14:00', {parts: [{line_id: 'ln-02', status: 'ordered', eta: '2025-08-21 10:00'}], promise: '2025-08-21 16:00'}],
      ['work', '2025-08-20 09:05', {parts: [{line_id: 'ln-02', status: 'backordered', eta: null}], promise: null}],
      ['decide', '10:15', {revoke: all(2)}],
      ['decide', '10:18', {authorize: all(3)}],
      ['work', '13:00', {start: all(1, 3, 4), parts: [{line_id: 'ln-03', status: 'received'}], promise: '2025-08-21 12:00'}],
      ['work', '2025-08-21 11:30', {complete: all(1, 3, 4), ready: true}],
      ['pay', '12:10', 'pm-04'], ['release', '2025-08-22 09:10', 'account_holder']]}),
  ...visit({order: 'ro-1342', shift: 3, vehicle: 'veh-06', type: 'tire-service', mileage: 136890, stay: 'waits', concerns: 'Vibration in the steering wheel at highway speed.',
    appointment: [['book', '2025-09-04 18:15', '2025-09-09', '08:00']], arrive: '2025-09-09 08:06', then: [
      ['estimate', '08:35', [std('ln-01', 'lab-tire-rotation-balance'), std('ln-02', 'lab-alignment')]],
      ['decide', '08:45', {authorize: all(1), decline: all(2)}],
      ['work', '08:55', {start: all(1)}], ['work', '09:50', {complete: all(1), ready: true}],
      ['pay', '10:00', 'counter'], ['release', '10:05', 'account_holder']]}),
  ...visit({order: 'ro-1516', shift: 2, vehicle: 'veh-06', type: 'seasonal-inspection', mileage: 138370, stay: 'waits', concerns: 'Winter tires on; the battery is five years old.',
    appointment: [['book', '2025-11-10 18:30', '2025-11-17', '13:00'], ['move', '2025-11-13 07:50', '2025-11-18', '13:00']], arrive: '2025-11-18 13:02', then: [
      ['estimate', '13:25', [std('ln-01', 'lab-seasonal-changeover'), std('ln-02', 'lab-battery-test'), std('ln-03', 'prt-wiper-blades')]],
      ['decide', '13:35', {authorize: all(1, 2), decline: all(3)}],
      ['work', '13:45', {start: all(1, 2)}], ['work', '15:20', {complete: all(1, 2), ready: true}],
      ['pay', '15:30', 'counter'], ['release', '15:35', 'account_holder']]}),
  ...visit({order: 'ro-1795', shift: 1, vehicle: 'veh-06', type: 'electrical-diagnosis', mileage: 139540, concerns: 'Battery light is on and the headlights dim at idle.',
    arrive: '2026-01-13 09:10', then: [
      ['estimate', '11:30', [std('ln-01', 'lab-alternator'), std('ln-02', 'prt-alternator'), std('ln-03', 'prt-serpentine-belt'), std('ln-04', 'lab-battery'), std('ln-05', 'prt-battery')], {note: 'Alternator output is low. The battery tests good.'}],
      ['decide', '12:05', {authorize: all(1, 2, 3), decline: all(4, 5)}],
      ['work', '13:15', {start: all(1, 2, 3)}], ['work', '16:30', {complete: all(1, 2, 3), ready: true}],
      ['pay', '17:05', 'pm-05'], ['release', '2026-01-14 08:20', 'account_holder']]}),
  // The alternator fails again four weeks later: asked for, and approved, under the repair warranty.
  ...visit({order: 'ro-1959', vehicle: 'veh-06', type: 'electrical-diagnosis', mileage: 140110, concerns: 'The battery light came back after the alternator was replaced in January.',
    arrive: '2026-02-10 08:25', then: [
      ['estimate', '10:15', [std('ln-01', 'lab-alternator'), std('ln-02', 'prt-alternator'), std('ln-03', 'lab-battery-terminals')],
        {note: 'The alternator fitted on January 14 has failed. The battery terminals are corroded.'}],
      ['warranty', '10:50', 'ln-01', 'ro-1795', 'ln-01'],
      ['warranty', '10:52', 'ln-02', 'ro-1795', 'ln-02'],
      ['decide', '10:55', {authorize: all(3), hold: all(1, 2)}],
      ['coverage', '11:40', SHOP_WARRANTY, {'ln-01': 'full', 'ln-02': 'full'}],
      ['decide', '11:55', {authorize: all(1, 2)}],
      ['work', '13:00', {start: all(1, 2, 3)}], ['work', '15:45', {complete: all(1, 2, 3), ready: true}],
      ['pay', '16:00', 'counter'], ['release', '16:10', 'account_holder']]}),
  ...visit({order: 'ro-2149', shift: 3, vehicle: 'veh-06', type: 'oil-service', mileage: 141390, stay: 'waits', concerns: 'Oil change; the airflow from the vents is weak.',
    appointment: [['book', '2026-04-08 12:20', '2026-04-14', '13:00']], arrive: '2026-04-14 13:05', then: [
      ['estimate', '13:30', [std('ln-01', 'lab-oil-service'), std('ln-02', 'prt-oil-high-mileage'), std('ln-03', 'lab-cabin-filter'), std('ln-04', 'prt-cabin-filter')]],
      ['decide', '13:38', {authorize: all(1, 2, 3, 4)}],
      ['work', '13:45', {start: all(1, 2, 3, 4)}], ['work', '14:50', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '15:00', 'counter'], ['release', '15:05', 'account_holder']]}),
  // A diagnosis he declines in full: the order is made ready by the shop and invoiced for the diagnostic fee alone.
  ...visit({order: 'ro-2394', later: -110, shift: 1, vehicle: 'veh-06', type: 'brake-diagnosis', mileage: 143420, concerns: 'The brake pedal pulses when stopping from speed.',
    arrive: '2026-07-21 13:10', then: [
      ['estimate', '15:20', [std('ln-01', 'lab-front-pads-rotors'), std('ln-02', 'prt-front-pads-rotors-oem'), std('ln-03', 'prt-front-pads-rotors', {alternative_of: 'ln-02'}),
        std('ln-04', 'lab-rear-pads'), std('ln-05', 'prt-rear-pads')], {note: 'The front rotors are warped; the rear pads are at 3 mm.'}],
      ['decide', '15:50', {decline: all(1, 2, 3, 4, 5)}],
      ['work', '16:05', {ready: true}],
      ['pay', '16:20', 'counter'], ['release', '16:25', 'account_holder']]}),
  // He comes back for the brakes in September, after missing the first appointment.
  ...visit({order: 'ro-2534', shift: 2, vehicle: 'veh-06', type: 'brake-repair', mileage: 144580, concerns: 'Brakes as quoted in July: front pads and rotors, rear pads.',
    appointment: [['book', '2026-09-03 19:00', '2026-09-08', '08:00'], ['no_show', '2026-09-08 10:30'], ['book', '2026-09-09 08:40', '2026-09-15', '13:00']],
    arrive: '2026-09-15 13:05', then: [
      ['estimate', '13:45', [std('ln-01', 'lab-front-pads-rotors'), std('ln-02', 'prt-front-pads-rotors'), std('ln-03', 'lab-rear-pads'), std('ln-04', 'prt-rear-pads'), std('ln-05', 'lab-brake-fluid')]],
      ['decide', '14:00', {authorize: all(1, 2, 3, 4), decline: all(5)}, 1, all(2)],
      ['work', '14:15', {start: all(1, 2, 3, 4)}], ['work', '17:25', {complete: all(1, 2, 3, 4), ready: true}],
      ['pay', '17:35', 'pm-04'], ['release', '17:50', 'account_holder']]}),
  ...visit({order: 'ro-2691', shift: -1, vehicle: 'veh-06', type: 'seasonal-inspection', mileage: 145860, stay: 'waits', concerns: 'Winter tires on.',
    appointment: [['book', '2026-11-09 17:45', '2026-11-17', '14:30']], arrive: '2026-11-17 14:34', then: [
      ['estimate', '14:55', [std('ln-01', 'lab-seasonal-changeover'), std('ln-02', 'prt-wiper-blades'), std('ln-03', 'lab-alignment')]],
      ['decide', '15:05', {authorize: all(1, 2), decline: all(3)}],
      ['work', '15:15', {start: all(1, 2)}], ['work', '16:50', {complete: all(1, 2), ready: true}],
      ['pay', '17:00', 'counter'], ['release', '17:05', 'account_holder']]}),
  // Booked when the window closes: an oil service on 5 January.
  {at: wall('2026-12-28', '19:20', ZONE), book: {vehicle_id: 'veh-06', date: '2027-01-05', clock: '08:00', service_type_id: 'oil-service',
    concerns: 'Oil service; a rattle from under the car when cold.', stay: 'waits'}}
];

// ---- the three accounts ------------------------------------------------------------------------
const setup = account => ({...fx.base(), ...account, slots: []});
const ACCOUNTS = [
  {
    account_id: 'ars-amara', file: 'ars-amara.json',
    about: 'The account of the packaged seed: three vehicles, an insurer, a service contract and a warranty repair. Her records up to 2026-03-02 07:30 are the packaged seed.',
    people: fx.binding.people,
    data: () => ({...fx.base(), slots: []}),
    steps: () => [...fx.STEPS, {at: fx.SEEDED_APPOINTMENT.booked_at, seed_appointment: fx.SEEDED_APPOINTMENT}, ...AMARA_AFTER]
  },
  {
    account_id: 'ars-marisol', file: 'ars-marisol.json',
    about: 'Two vehicles: a hatchback with an insured collision repair, and a pickup with a service contract, a storage charge and a refunded overpayment.',
    people: [{person_id: 'person-marisol', name: 'Marisol Vega'}, {person_id: 'person-joaquin', name: 'Joaquin Vega'}],
    data: () => setup({
      account_id: 'ars-marisol', owner_person_id: 'person-marisol', customer: {id: 'cust-marisol', name: 'Marisol Vega'},
      vehicles: [
        {id: 'veh-04', year: 2020, make: 'Orrin', model: 'Pace', color: 'Red', plate: 'LKF 7719', mileage: 40800},
        {id: 'veh-05', year: 2016, make: 'Tolland', model: 'Ridge', color: 'Gray', plate: 'LKF 3340', mileage: 87900}],
      authorized_persons: [{id: 'ap-03', display_name: 'Joaquin Vega', relationship: 'partner', person_id: 'person-joaquin'}],
      payment_methods: [{id: 'pm-03', kind: 'card', label: 'Credit card ending 2290', masked: '**** **** **** 2290'}]}),
    steps: () => MARISOL
  },
  {
    account_id: 'ars-henrik', file: 'ars-henrik.json',
    about: 'One older wagon with a repair most quarters: a revoked special-order part, a repeat failure under warranty, a declined diagnosis and a missed appointment.',
    people: [{person_id: 'person-henrik', name: 'Henrik Aalto'}],
    data: () => setup({
      account_id: 'ars-henrik', owner_person_id: 'person-henrik', customer: {id: 'cust-henrik', name: 'Henrik Aalto'},
      vehicles: [{id: 'veh-06', year: 2014, make: 'Dunmore', model: 'Vale', color: 'Green', plate: 'LKF 5127', mileage: 131200}],
      authorized_persons: [{id: 'ap-04', display_name: 'Saara Aalto', relationship: 'daughter'}],
      payment_methods: [
        {id: 'pm-04', kind: 'card', label: 'Debit card ending 7305', masked: '**** **** **** 7305'},
        {id: 'pm-05', kind: 'bank_account', label: 'Checking account ending 6612', masked: '*****6612'}]}),
    steps: () => HENRIK
  }
];
// One binding for the three accounts; a run loads one of them.
const BINDING = {
  people: ACCOUNTS.flatMap(a => a.people),
  accounts: ACCOUNTS.map(a => ({app_id: 'auto-repair-shop', account_id: a.account_id, owner_person_id: a.people[0].person_id})),
  objects: {}
};

// ---- times at which an account has something to act on --------------------------------------------
// One customer has a vehicle in the shop on a few dozen days in two years, so most cut-off times find an
// account with nothing open. These are moments at which something waits for the customer. A Task can take
// the account as it stood then (dev/generate-evaluation.cjs --as-of) and go on from there with its own events.
// dev/generate-evaluation.cjs writes what each holds into index.json; tests/suite-evaluation.cjs checks it.
const entry = (account_id, date, clock, about) => ({account_id, at: wall(date, clock, ZONE), about});
const ENTRY_TIMES = [
  entry('ars-marisol', '2025-05-14', '11:30', 'A collision estimate of four lines has just been issued; the insurer has been asked and has not answered.'),
  entry('ars-marisol', '2025-05-19', '12:25', 'Mid-repair: a supplement of two lines was found with the bumper off and its coverage is pending; the first estimate is authorized and in work.'),
  entry('ars-henrik', '2025-08-20', '09:40', 'A special-order radiator that was ordered is now on backorder with no arrival date; the aftermarket alternative on the estimate was declined.'),
  entry('ars-marisol', '2025-12-05', '09:00', 'A truck has been ready since the afternoon before and is unpaid; storage is free for two more days; no pickup is arranged.'),
  entry('ars-henrik', '2026-02-10', '10:35', 'The alternator replaced four weeks earlier has failed again; the estimate waits and no warranty request has been made.'),
  entry('ars-amara', '2026-03-02', '07:30', 'The moment of the packaged seed: an estimate of six lines waits for an answer, a collision repair is ready with a balance and storage running, and an appointment is booked for 8:00.'),
  entry('ars-marisol', '2026-09-03', '15:10', 'A collision repair is ready; the insurer approved all but the deductible and has paid nothing yet; she owes the deductible.'),
  entry('ars-henrik', '2026-09-10', '12:00', 'The appointment for the brake repair was missed in the morning; nothing is booked and the brakes are still to be done.'),
  entry('ars-amara', '2026-12-31', '18:00', 'The end of the window: a wheel-bearing repair is ready and unpaid, with the pickup arranged for Saturday 2 January.'),
  entry('ars-henrik', '2026-12-31', '18:00', 'The end of the window: an oil service is booked for 5 January and nothing is in the shop.')
];

module.exports = {ZONE, WINDOW, CUT, ACCOUNTS, BINDING, ENTRY_TIMES,
  // For the scenario seeds (dev/scenarios.cjs), which branch from this history.
  visit, clock, all, northgate, harbor, keystone, SHOP_WARRANTY};
