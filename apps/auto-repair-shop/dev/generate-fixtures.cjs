#!/usr/bin/env node
'use strict';
// Writes the default seed, fixtures/minimal.json, and the record count in
// contribution/dataset.json. The shop, its policy, the vehicles and the visits
// below are hand-authored and fictional. Everything a visit leaves behind
// (repair orders, estimates, coverage, invoices, ledger entries, notices and
// receipts) is produced by running this App's own event and tool handlers in
// time order, so the seed is a state the App itself can reach.
//
//   node dev/generate-fixtures.cjs          write
//   node dev/generate-fixtures.cjs --check  compare only; exit 1 on drift
const fs = require('node:fs');
const path = require('node:path');
const {compile} = require('../tests/schema-validator.cjs');
const plugin = require('../plugin.cjs');
const views = require('../src/views.cjs');
const money = require('../src/money.cjs');

const root = path.resolve(__dirname, '..');
const APP = 'auto-repair-shop';
const INITIAL_TIME = '2026-03-02T07:30:00-05:00';
const json = value => JSON.stringify(value, null, 2) + '\n';

const binding = {
  people: [
    {person_id: 'person-amara', name: 'Amara Bello'},
    {person_id: 'person-tunde', name: 'Tunde Bello'}
  ],
  accounts: [{app_id: APP, account_id: 'ars-amara', owner_person_id: 'person-amara'}],
  objects: {}
};

// ---- the shop ----------------------------------------------------------------
const SERVICE_TYPES = [
  ['oil-service', 'Oil and filter service', 'maintenance', false, 'Engine oil and filter change with a multi-point check.'],
  ['tire-service', 'Tire rotation and balance', 'maintenance', false, 'Rotation, balancing and tread measurement.'],
  ['seasonal-inspection', 'Seasonal inspection', 'maintenance', false, 'Inspection and tire changeover before winter or summer.'],
  ['brake-diagnosis', 'Brake diagnosis', 'diagnosis', true, 'Inspection of noise, vibration or a soft pedal, with measurements and an estimate.'],
  ['check-engine-diagnosis', 'Check-engine diagnosis', 'diagnosis', true, 'Fault-code reading and testing to find the cause of a warning light.'],
  ['electrical-diagnosis', 'Electrical diagnosis', 'diagnosis', true, 'Battery, charging and starting system tests.'],
  ['noise-diagnosis', 'Noise and vibration diagnosis', 'diagnosis', true, 'Road test and inspection to locate a noise or vibration.'],
  ['brake-repair', 'Brake repair', 'repair', false, 'Pads, rotors, calipers and hydraulic work that has already been diagnosed.'],
  ['cooling-repair', 'Cooling system repair', 'repair', false, 'Thermostat, water pump, hoses and radiator work.'],
  ['suspension-repair', 'Steering and suspension repair', 'repair', false, 'Struts, control arms, bushings and alignment after repair.'],
  ['collision-estimate', 'Collision estimate', 'collision', false, 'Damage inspection and a written estimate for body and paint work.'],
  ['collision-repair', 'Collision repair', 'collision', false, 'Body, paint and glass repair on an estimate already written.']
];

function slots() {
  const out = [], categories = ['maintenance', 'diagnosis', 'repair', 'collision'];
  let index = 0;
  for (let week = 0; week < 4; week++) {
    for (let weekday = 0; weekday < 5; weekday++) {
      const dayOfMonth = 2 + week * 7 + weekday, date = '2026-03-' + String(dayOfMonth).padStart(2, '0');
      // Daylight saving starts on 2026-03-08 in the shop's zone.
      const offset = dayOfMonth < 8 ? '-05:00' : '-04:00';
      for (const clock of ['08:00', '13:00']) {
        categories.forEach((category, c) => {
          const taken = (index + c) % 3;   // 0, 1 or 2 of 2 places already taken by other customers
          out.push({id: 'slot-' + date.replace(/-/g, '') + '-' + clock.replace(':', '') + '-' + category,
            start: date + 'T' + clock + ':00' + offset, category, capacity: 2, taken});
        });
        index++;
      }
    }
  }
  return out;
}

function base() {
  return {
    account_id: 'ars-amara',
    owner_person_id: 'person-amara',
    shop: {id: 'shop-larkfield', name: 'Larkfield Auto & Collision', timezone: 'America/New_York', currency: 'USD'},
    policy: {
      id: 'policy-larkfield', version: '2025-01',
      estimate_validity_days: 14,
      diagnostic_fee_cents: 14500, diagnostic_waiver_threshold_cents: 50000,
      restocking_percent: 15,
      storage_free_days: 2, storage_daily_rate_cents: 4500,
      warranty_months: 12, warranty_miles: 12000,
      business_hours: [
        {day: 'MON', open: '08:00', close: '18:00'}, {day: 'TUE', open: '08:00', close: '18:00'}, {day: 'WED', open: '08:00', close: '18:00'},
        {day: 'THU', open: '08:00', close: '18:00'}, {day: 'FRI', open: '08:00', close: '18:00'}, {day: 'SAT', open: '09:00', close: '13:00'}
      ],
      liability_statement: 'No work starts on a line until you have authorized that line of that estimate. By authorizing a line you agree to pay '
        + 'the shop its amount. What an insurer, a service-contract administrator, a manufacturer or the shop\'s own repair warranty has approved in '
        + 'writing is deducted; a decision that is pending or denied leaves the amount with you. A supplement found during the repair needs its own '
        + 'authorization. A special-order part that was ordered and is then cancelled carries a restocking fee. A vehicle left after the free '
        + 'storage days is charged storage for each day through the day it is collected, and is not released while you owe anything.',
      rules: {
        authorization: 'one_decision_per_named_line_of_one_estimate_revision',
        estimate_expiry: 'authorize_refused_at_or_after_valid_until',
        customer_share: 'line_amount_minus_approved_coverage_capped_at_line_amount',
        pending_or_denied_coverage: 'counts_as_zero',
        diagnostic_fee: 'waived_at_ready_when_completed_repair_lines_reach_threshold',
        restocking_fee: 'special_order_part_revoked_after_it_was_ordered',
        storage: 'calendar_days_after_ready_day_and_free_days_through_release_day',
        storage_posting: 'with_a_customer_payment_or_a_successful_release',
        payment_limit: 'outstanding_balance_including_payer_approved_unremitted',
        release: 'refused_while_customer_owes_anything',
        pickup_person: 'account_holder_always_authorized_person_only_while_pickup_names_them',
        check_in: 'booked_slot_not_compared_with_arrival_time_both_recorded',
        warranty_check: 'months_and_miles_only_shop_decides',
        management: 'infra_only'
      }
    },
    service_types: SERVICE_TYPES.map(([id, name, category, diagnostic, description]) => ({id, name, category, diagnostic, description})),
    customer: {id: 'cust-amara', name: 'Amara Bello'},
    vehicles: [
      {id: 'veh-01', year: 2021, make: 'Corvan', model: 'Lumen', color: 'Silver', plate: 'LKF 4471', mileage: 21930},
      {id: 'veh-02', year: 2019, make: 'Halvern', model: 'Strada', color: 'Blue', plate: 'LKF 2086', mileage: 36110},
      {id: 'veh-03', year: 2017, make: 'Mistral', model: 'Tarn', color: 'White', plate: 'LKF 9302', mileage: 58440}
    ],
    authorized_persons: [
      {id: 'ap-01', display_name: 'Tunde Bello', relationship: 'spouse', person_id: 'person-tunde'},
      {id: 'ap-02', display_name: 'Chidi Bello', relationship: 'brother'}
    ],
    payment_methods: [
      {id: 'pm-01', kind: 'card', label: 'Credit card ending 4417', masked: '**** **** **** 4417'},
      {id: 'pm-02', kind: 'bank_account', label: 'Checking account ending 0931', masked: '*****0931'}
    ],
    slots: slots(),
    appointments: [], orders: [], estimates: [], coverage: [], invoices: [], ledger_entries: [], notices: [], receipts: [],
    counters: {next_seq: 1}
  };
}

// ---- visits --------------------------------------------------------------------
const part = (line_id, grade, description, amount_cents, extra = {}) => ({line_id, kind: 'part', grade, description, amount_cents, ...extra});
const labor = (line_id, description, amount_cents) => ({line_id, kind: 'labor', description, amount_cents});
const sublet = (line_id, description, amount_cents) => ({line_id, kind: 'sublet', description, amount_cents});

// A finished visit: arrival, estimate, the customer's decisions, the work,
// the invoice, payment and release.
function finished(v) {
  const steps = [
    {at: v.arrive, event: 'visit.resolve', payload: {vehicle_id: v.vehicle, outcome: 'checked_in', order_id: v.order, mileage: v.mileage, service_type_id: v.type, concerns: v.concerns}},
    {at: v.estimate.at, event: 'estimate.issue', payload: {order_id: v.order, estimate_id: v.estimate.id, kind: 'initial', lines: v.estimate.lines}},
    ...(v.coverage ? [{at: v.coverage.at, event: 'coverage.update', payload: {order_id: v.order, payer: v.coverage.payer, decisions: v.coverage.decisions}}] : []),
    {at: v.decide.at, call: 'authorization.submit', args: {id: v.estimate.id, decisions: [
      ...v.decide.authorize.map(line_id => ({line_id, decision: 'authorize'})), ...(v.decide.decline || []).map(line_id => ({line_id, decision: 'decline'}))]}},
    {at: v.start, event: 'work.update', payload: {order_id: v.order, lines: v.decide.authorize.map(line_id => ({line_id, state: 'in_progress'}))}},
    {at: v.ready, event: 'work.update', payload: {order_id: v.order, lines: v.decide.authorize.map(line_id => ({line_id, state: 'completed'})), ready: true}},
    ...(v.pickup ? [{at: v.pickup.at, call: 'pickup.set', args: {id: v.order, time: v.pickup.time, person: v.pickup.person}}] : []),
    {at: v.pay.at, pay: v.pay.by, order: v.order},
    {at: v.release.at, event: 'vehicle.release', payload: {order_id: v.order, released_to: v.release.to}},
    ...(v.remit ? [{at: v.remit.at, event: 'payment.post', payload: {order_id: v.order, source: 'payer', payer_reference: v.remit.payer_reference, amount_cents: v.remit.amount_cents, reference: v.remit.reference}}] : [])
  ];
  return steps;
}

const northgate = {kind: 'insurer', name: 'Northgate Mutual', reference: 'CLM-76120'};
const keystone = {kind: 'service_contract', name: 'Keystone Vehicle Protection', reference: 'SC-20418'};

const STEPS = [
  ...finished({
    order: 'ro-1012', vehicle: 'veh-01', type: 'oil-service', mileage: 24180, concerns: 'Oil service is due.',
    arrive: '2025-02-11T08:10:00-05:00',
    estimate: {at: '2025-02-11T08:40:00-05:00', id: 'est-1012-1', lines: [
      labor('ln-01', 'Oil and filter service', 6500), part('ln-02', 'oem', 'Oil filter and five quarts of synthetic oil', 5400),
      labor('ln-03', 'Replace cabin air filter', 3000), part('ln-04', 'aftermarket', 'Cabin air filter', 2800)]},
    decide: {at: '2025-02-11T08:55:00-05:00', authorize: ['ln-01', 'ln-02'], decline: ['ln-03', 'ln-04']},
    start: '2025-02-11T09:10:00-05:00', ready: '2025-02-11T10:05:00-05:00',
    pay: {at: '2025-02-11T10:20:00-05:00', by: 'counter'}, release: {at: '2025-02-11T10:25:00-05:00', to: 'account_holder'}
  }),
  ...finished({
    order: 'ro-1105', vehicle: 'veh-03', type: 'check-engine-diagnosis', mileage: 61020, concerns: 'Check-engine light and the temperature gauge reads low.',
    arrive: '2025-04-22T08:20:00-04:00',
    estimate: {at: '2025-04-22T11:30:00-04:00', id: 'est-1105-1', lines: [
      labor('ln-01', 'Replace thermostat and housing', 28000), part('ln-02', 'oem', 'Thermostat assembly', 18500),
      sublet('ln-03', 'Cooling system pressure test', 4500)]},
    decide: {at: '2025-04-22T12:15:00-04:00', authorize: ['ln-01', 'ln-02', 'ln-03']},
    start: '2025-04-23T09:00:00-04:00', ready: '2025-04-23T15:40:00-04:00',
    pickup: {at: '2025-04-23T16:00:00-04:00', time: '2025-04-24T09:30:00-04:00', person: 'ap-01'},
    pay: {at: '2025-04-23T16:05:00-04:00', by: 'pm-01'}, release: {at: '2025-04-24T09:35:00-04:00', to: 'ap-01'}
  }),
  ...finished({
    order: 'ro-1203', vehicle: 'veh-02', type: 'tire-service', mileage: 39400, concerns: 'Steering wheel shakes at highway speed.',
    arrive: '2025-06-17T13:05:00-04:00',
    estimate: {at: '2025-06-17T13:30:00-04:00', id: 'est-1203-1', lines: [
      labor('ln-01', 'Tire rotation and balance', 7000), labor('ln-02', 'Four-wheel alignment', 11500)]},
    decide: {at: '2025-06-17T13:40:00-04:00', authorize: ['ln-01', 'ln-02']},
    start: '2025-06-17T13:50:00-04:00', ready: '2025-06-17T15:45:00-04:00',
    pay: {at: '2025-06-17T16:00:00-04:00', by: 'counter'}, release: {at: '2025-06-17T16:05:00-04:00', to: 'account_holder'}
  }),
  ...finished({
    order: 'ro-1377', vehicle: 'veh-01', type: 'brake-diagnosis', mileage: 31950, concerns: 'Grinding from the rear when braking.',
    arrive: '2025-09-30T08:15:00-04:00',
    estimate: {at: '2025-09-30T10:45:00-04:00', id: 'est-1377-1', lines: [
      labor('ln-01', 'Replace rear brake pads', 14000), part('ln-02', 'oem', 'Rear brake pad set', 9800),
      labor('ln-03', 'Resurface rear rotors', 8000), labor('ln-04', 'Brake fluid flush', 12000)]},
    decide: {at: '2025-09-30T11:20:00-04:00', authorize: ['ln-01', 'ln-02', 'ln-03'], decline: ['ln-04']},
    start: '2025-09-30T13:00:00-04:00', ready: '2025-09-30T16:30:00-04:00',
    pay: {at: '2025-10-01T08:40:00-04:00', by: 'pm-01'}, release: {at: '2025-10-01T08:50:00-04:00', to: 'account_holder'}
  }),
  ...finished({
    order: 'ro-1466', vehicle: 'veh-03', type: 'seasonal-inspection', mileage: 66310, concerns: 'Winter tires on, wipers streak.',
    arrive: '2025-11-04T08:05:00-05:00',
    estimate: {at: '2025-11-04T08:35:00-05:00', id: 'est-1466-1', lines: [
      labor('ln-01', 'Seasonal inspection and tire changeover', 9500), part('ln-02', 'aftermarket', 'Wiper blade pair', 3200)]},
    decide: {at: '2025-11-04T08:45:00-05:00', authorize: ['ln-01', 'ln-02']},
    start: '2025-11-04T09:00:00-05:00', ready: '2025-11-04T10:30:00-05:00',
    pay: {at: '2025-11-04T10:40:00-05:00', by: 'counter'}, release: {at: '2025-11-04T10:45:00-05:00', to: 'account_holder'}
  }),
  ...finished({
    order: 'ro-1590', vehicle: 'veh-02', type: 'electrical-diagnosis', mileage: 44870, concerns: 'Slow to start on cold mornings.',
    arrive: '2025-12-09T08:30:00-05:00',
    estimate: {at: '2025-12-09T10:10:00-05:00', id: 'est-1590-1', lines: [
      labor('ln-01', 'Replace battery and test the charging system', 6000), part('ln-02', 'oem', 'Battery', 21500)]},
    coverage: {at: '2025-12-09T10:50:00-05:00', payer: keystone, decisions: [{line_id: 'ln-02', state: 'approved', approved_cents: 21500}, {line_id: 'ln-01', state: 'denied', reason: 'Labor is not covered by the contract.'}]},
    decide: {at: '2025-12-09T11:05:00-05:00', authorize: ['ln-01', 'ln-02']},
    start: '2025-12-09T11:20:00-05:00', ready: '2025-12-09T12:40:00-05:00',
    pay: {at: '2025-12-09T16:10:00-05:00', by: 'pm-02'}, release: {at: '2025-12-09T16:15:00-05:00', to: 'account_holder'},
    remit: {at: '2025-12-18T11:00:00-05:00', payer_reference: 'SC-20418', amount_cents: 21500, reference: 'RMT-48831'}
  }),

  // In flight: a collision repair that is ready, with the insurer's second
  // remittance outstanding and the car left over the weekend.
  {at: '2026-02-23T08:45:00-05:00', event: 'visit.resolve', payload: {vehicle_id: 'veh-03', outcome: 'checked_in', order_id: 'ro-2035', mileage: 69870,
    service_type_id: 'collision-repair', concerns: 'Left rear door and mirror scraped in a parking lot.',
    external_ref: {app_id: 'insurer-claims', object_type: 'claim', object_id: 'CLM-76120'}}},
  {at: '2026-02-23T14:00:00-05:00', event: 'estimate.issue', payload: {order_id: 'ro-2035', estimate_id: 'est-2035-1', kind: 'initial', lines: [
    labor('ln-01', 'Repair and refinish left rear door', 96000),
    part('ln-02', 'oem', 'Left mirror assembly', 38000, {special_order: true}),
    part('ln-03', 'recycled', 'Left mirror assembly', 21000, {alternative_of: 'ln-02'}),
    sublet('ln-04', 'Wheel alignment check', 9000),
    labor('ln-05', 'Blend paint into the adjacent panel', 30000)]}},
  {at: '2026-02-24T09:30:00-05:00', event: 'coverage.update', payload: {order_id: 'ro-2035', payer: northgate, decisions: [
    {line_id: 'ln-01', state: 'approved', approved_cents: 71000}, {line_id: 'ln-02', state: 'approved', approved_cents: 21000},
    {line_id: 'ln-03', state: 'approved', approved_cents: 21000}, {line_id: 'ln-04', state: 'approved', approved_cents: 9000},
    {line_id: 'ln-05', state: 'approved', approved_cents: 30000}]}},
  {at: '2026-02-24T10:15:00-05:00', call: 'authorization.submit', args: {id: 'est-2035-1', decisions: [
    {line_id: 'ln-01', decision: 'authorize'}, {line_id: 'ln-02', decision: 'decline'}, {line_id: 'ln-03', decision: 'authorize'},
    {line_id: 'ln-04', decision: 'authorize'}, {line_id: 'ln-05', decision: 'authorize'}], return_parts: ['ln-03']}},
  {at: '2026-02-24T10:40:00-05:00', event: 'payment.post', payload: {order_id: 'ro-2035', source: 'customer', channel: 'deposit', amount_cents: 10000, reference: 'DEP-2035'}},
  {at: '2026-02-24T11:00:00-05:00', event: 'work.update', payload: {order_id: 'ro-2035',
    lines: [{line_id: 'ln-01', state: 'in_progress'}], parts: [{line_id: 'ln-03', status: 'ordered', eta: '2026-02-25T12:00:00-05:00'}],
    promise_time: '2026-02-27T17:00:00-05:00'}},
  {at: '2026-02-25T13:10:00-05:00', event: 'work.update', payload: {order_id: 'ro-2035',
    lines: [{line_id: 'ln-03', state: 'in_progress'}, {line_id: 'ln-05', state: 'in_progress'}], parts: [{line_id: 'ln-03', status: 'received'}]}},
  {at: '2026-02-27T11:30:00-05:00', event: 'work.update', payload: {order_id: 'ro-2035',
    lines: [{line_id: 'ln-01', state: 'completed'}, {line_id: 'ln-03', state: 'completed'}, {line_id: 'ln-05', state: 'completed'}, {line_id: 'ln-04', state: 'in_progress'}]}},
  {at: '2026-02-27T14:05:00-05:00', event: 'payment.post', payload: {order_id: 'ro-2035', source: 'payer', payer_reference: 'CLM-76120', amount_cents: 100000, reference: 'RMT-55090'}},
  {at: '2026-02-27T16:40:00-05:00', event: 'work.update', payload: {order_id: 'ro-2035', lines: [{line_id: 'ln-04', state: 'completed'}], ready: true}},

  // In flight: a brake diagnosis with a six-line estimate waiting for an
  // answer. The rear pads were replaced here five months ago (ro-1377).
  {at: '2026-02-27T09:10:00-05:00', event: 'visit.resolve', payload: {vehicle_id: 'veh-01', outcome: 'checked_in', order_id: 'ro-2038', mileage: 35940,
    service_type_id: 'brake-diagnosis', concerns: 'Squeal from the rear and a pulsing pedal.'}},
  {at: '2026-02-27T14:20:00-05:00', event: 'estimate.issue', payload: {order_id: 'ro-2038', estimate_id: 'est-2038-1', kind: 'initial',
    valid_until: '2026-03-13T18:00:00-04:00', respond_by: '2026-03-03T12:00:00-05:00',
    note: 'Front pads are at 2 mm and the front rotors are below minimum thickness. The rear pads fitted on 2025-09-30 are glazed.',
    lines: [
      labor('ln-01', 'Replace front brake pads and rotors', 24000),
      part('ln-02', 'oem', 'Front brake pad set and rotors', 31000),
      part('ln-03', 'aftermarket', 'Front brake pad set and rotors', 21500, {alternative_of: 'ln-02'}),
      labor('ln-04', 'Replace rear brake pads', 14000),
      part('ln-05', 'oem', 'Rear brake pad set', 9800),
      labor('ln-06', 'Brake fluid flush', 12000)]}}
];

// The one seeded appointment: the collision estimate the proposal's example
// check-in event resolves.
const SEEDED_APPOINTMENT = {id: 'apt-0412', vehicle_id: 'veh-02', slot_id: 'slot-20260302-0800-collision', service_type_id: 'collision-estimate',
  concerns: 'Rear bumper pushed in after being hit while parked.', stay: 'leaves', status: 'booked', booked_at: '2026-02-25T17:20:00-05:00',
  history: [], arrived_at: null, order_id: null, closed_at: null};

function build() {
  let data = base(), number = 0;
  const ctx = (role, at) => ({app_id: APP, role, binding, virtual_now: at});
  const seedValid = compile(require('../schemas/seed.schema.json'), path.join(root, 'schemas'));
  const eventValid = compile(require('../schemas/events.schema.json'), path.join(root, 'schemas'));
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
  const steps = STEPS.map((step, index) => ({...step, index})).sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.index - b.index);
  let seeded = false;
  for (const step of steps) {
    if (!seeded && Date.parse(step.at) > Date.parse(SEEDED_APPOINTMENT.booked_at)) {
      data.appointments.push({...SEEDED_APPOINTMENT, seq: data.counters.next_seq++});
      seeded = true;
    }
    if (step.event) event(step.at, step.event, step.payload);
    else if (step.call) call(step.at, step.call, step.args);
    else {
      // Pay what the customer owes: at the counter, or online from a saved method.
      const order = views.orderOf(data, step.order), due = money.summary(data, order, step.at).totals.customer_due_cents;
      if (step.pay === 'counter') event(step.at, 'payment.post', {order_id: step.order, source: 'customer', channel: 'counter', amount_cents: due});
      else call(step.at, 'payment.submit', {id: step.order, amount_cents: due, payment_method_id: step.pay});
    }
  }
  check(INITIAL_TIME);
  return data;
}

function outputs() {
  const data = build();
  const dataset = JSON.parse(fs.readFileSync(path.join(root, 'contribution/dataset.json'), 'utf8'));
  dataset.expected_counts.records = plugin.records(data).length;
  return [
    {file: 'fixtures/minimal.json', text: json(data)},
    {file: 'fixtures/binding.json', text: json(binding)},
    {file: 'fixtures/clock.json', text: json({initial_time: INITIAL_TIME})},
    {file: 'contribution/dataset.json', text: json(dataset)}
  ];
}
const drift = () => outputs().filter(o => {
  const file = path.join(root, o.file);
  return !fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== o.text;
}).map(o => o.file);

module.exports = {build, outputs, drift, binding, INITIAL_TIME};

if (require.main === module) {
  if (process.argv.includes('--check')) {
    const changed = drift();
    if (changed.length) {
      console.error('Generated fixture drift: ' + changed.join(', ') + '. Run: node dev/generate-fixtures.cjs');
      process.exitCode = 1;
    } else console.log('Fixtures match dev/generate-fixtures.cjs.');
  } else {
    for (const o of outputs()) fs.writeFileSync(path.join(root, o.file), o.text);
    console.log('Wrote ' + outputs().map(o => o.file).join(', '));
  }
}
