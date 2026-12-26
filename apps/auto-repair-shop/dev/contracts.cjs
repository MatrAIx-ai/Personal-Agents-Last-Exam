'use strict';
// Single authoring source for this App's own contracts: the seed/state data
// schema, the incoming-event schema and the business tool catalog. The JSON
// files under schemas/ and tools.json are generated from here by
// dev/generate-contracts.cjs and must not be edited by hand.
//
// Everything is emitted fully inlined (no $ref / $defs): Core embeds the seed
// and event schemas inside its own lifecycle schemas, where document-local
// references would not resolve, and Agents receive tool schemas as-is.

const APP = 'auto-repair-shop';

// ---- builders -------------------------------------------------------------
const obj = (properties, optional = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter(key => !optional.includes(key)),
  additionalProperties: false
});
const arr = (items, extra = {}) => ({type: 'array', items, ...extra});
const text = (max = 200) => ({type: 'string', minLength: 1, maxLength: max});
const int = (minimum = 0, maximum) => ({type: 'integer', minimum, ...(maximum === undefined ? {} : {maximum})});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const bool = () => ({type: 'boolean'});
const one = value => ({const: value});
const any = (...values) => ({enum: values});
// Agent-facing explanation of one argument or result field.
const note = (schema, description) => ({...schema, description});

// ---- shared value shapes ----------------------------------------------------
const id = () => ({type: 'string', minLength: 1, maxLength: 100, pattern: '^[A-Za-z0-9][A-Za-z0-9._:-]*$'});
const dateTime = () => ({type: 'string', format: 'date-time'});
const day = () => ({type: 'string', pattern: '^[0-9]{4}-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$'});
const clockTime = () => ({type: 'string', pattern: '^([01][0-9]|2[0-3]):[0-5][0-9]$'});
const cents = () => int(0, 1000000000);
const signedCents = () => ({type: 'integer', minimum: -1000000000, maximum: 1000000000});
// Request and event identifiers are chosen by the caller and tracked by Core.
// The App stores them exactly as given and puts no pattern on them.
const requestId = () => ({type: 'string', minLength: 1, maxLength: 100});
const eventId = requestId;

const CATEGORIES = ['maintenance', 'diagnosis', 'repair', 'collision'];
const LINE_KINDS = ['labor', 'part', 'sublet', 'fee'];
const GRADES = ['oem', 'aftermarket', 'recycled'];
const LINE_STATES = ['pending', 'held', 'authorized', 'declined', 'in_progress', 'completed'];
const DECISIONS = ['authorize', 'decline', 'hold', 'revoke'];
const PART_STATUSES = ['not_ordered', 'ordered', 'backordered', 'received'];
const PAYER_KINDS = ['insurer', 'service_contract', 'manufacturer', 'shop_warranty'];
const COVERAGE_STATES = ['pending', 'approved', 'denied'];
const ORDER_STATES = ['open', 'ready', 'released'];
const APPOINTMENT_STATES = ['booked', 'checked_in', 'cancelled', 'no_show'];
const ESTIMATE_KINDS = ['initial', 'supplement', 'reissue'];
const STAYS = ['waits', 'leaves'];
const WEEKDAYS = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
const STATUS_REASONS = ['awaiting_estimate', 'awaiting_authorization', 'waiting_parts', 'work_in_progress',
  'awaiting_completion', 'payment_due', 'ready_for_pickup'];
// The 12 App errors, in the order the checks are made. A call that fits
// several returns the first.
const APP_ERRORS = ['not_found', 'invalid_state', 'slot_unavailable', 'outside_hours', 'too_late', 'superseded_estimate',
  'estimate_expired', 'alternative_conflict', 'warranty_expired', 'already_requested', 'nothing_due', 'amount_exceeds_balance'];
// Every write operation the App offers; receipts name one of these.
const WRITE_ACTIONS = ['appointment.book', 'appointment.reschedule', 'appointment.cancel', 'authorization.submit',
  'warranty.request', 'payment.submit', 'pickup.set'];
const NOTICE_KINDS = ['checked_in', 'no_show', 'estimate_issued', 'coverage_updated', 'work_updated', 'order_ready',
  'payment_posted', 'vehicle_released'];
const ENTRY_TYPES = ['charge', 'payment', 'refund', 'reversal'];
const ENTRY_KINDS = ['invoice', 'storage', 'online_payment', 'counter_payment', 'deposit', 'remittance', 'refund', 'reversal'];

// ---- records shared by the seed and by read results ---------------------------
const shop = () => obj({
  id: id(), name: text(),
  address: note(text(300), 'The shop\'s street address, as printed on its estimates and invoices.'),
  phone: text(40),
  timezone: note(text(64), 'IANA time zone of the shop. A day is a calendar day in this zone.'),
  currency: note({type: 'string', pattern: '^[A-Z]{3}$'}, 'All amounts are integer cents of this one currency.')
});
// The rules this App implements, stated as data the Agent can read. Each rule
// field admits only the implemented value, so a seed cannot claim another policy.
const policy = () => obj({
  id: id(),
  version: text(40),
  estimate_validity_days: note(int(1, 365), 'An estimate issued without an expiry is valid for this many 24-hour periods from its issue.'),
  diagnostic_fee_cents: note(cents(), 'Charged on a visit whose service type is diagnostic.'),
  diagnostic_waiver_threshold_cents: note(cents(), 'The diagnostic fee is waived when the completed labor, part and sublet lines of the order reach this total.'),
  restocking_percent: note(int(0, 100), 'Percentage of a special-order part line charged when the line is revoked after the part was ordered. To the nearest cent; exactly half a cent is rounded up.'),
  storage_free_days: note(int(0, 60), 'Calendar days after the ready day that cost nothing.'),
  storage_daily_rate_cents: note(cents(), 'Charged for each calendar day started after the free days, through the release day.'),
  warranty_months: note(int(0, 120), 'Repair warranty given on an order when it is released.'),
  warranty_miles: note(int(0, 1000000), 'Repair warranty given on an order when it is released.'),
  business_hours: note(arr(obj({day: any(...WEEKDAYS), open: clockTime(), close: clockTime()}), {maxItems: 7}),
    'Shop-local opening hours. A weekday that is not listed is closed. A pickup time must fall inside them.'),
  liability_statement: text(2000),
  rules: obj({
    authorization: one('one_decision_per_named_line_of_one_estimate_revision'),
    estimate_expiry: one('authorize_refused_at_or_after_valid_until'),
    customer_share: one('line_amount_minus_approved_coverage_capped_at_line_amount'),
    pending_or_denied_coverage: one('counts_as_zero'),
    diagnostic_fee: one('waived_at_ready_when_completed_repair_lines_reach_threshold'),
    restocking_fee: one('special_order_part_revoked_after_it_was_ordered'),
    restocking_rounding: one('nearest_cent_half_a_cent_rounds_up'),
    storage: one('calendar_days_after_ready_day_and_free_days_through_release_day'),
    storage_posting: one('with_a_customer_payment_or_a_successful_release'),
    customer_owes: one('customer_share_minus_customer_payments_never_reduced_by_a_payer_payment'),
    payer_position: one('each_payer_approved_minus_received_outstanding_or_overpaid'),
    payer_overpayment: one('owed_back_to_that_payer_never_applied_to_the_customer_or_another_payer'),
    payer_reversal: one('amount_is_approved_and_unremitted_again_until_the_approval_changes'),
    payment_limit: one('outstanding_balance_including_payer_approved_unremitted'),
    release: one('refused_while_customer_owes_anything'),
    pickup_person: one('account_holder_always_authorized_person_only_while_pickup_names_them'),
    check_in: one('booked_slot_not_compared_with_arrival_time_both_recorded'),
    odometer: one('check_in_refused_below_the_last_recorded_reading'),
    warranty_check: one('months_and_miles_only_shop_decides'),
    warranty_window: one('day_of_the_request_and_mileage_at_arrival_both_inclusive'),
    management: one('infra_only')
  })
});
// The shop's price list in force and its standard items. Amounts on an estimate are task data: an estimate line
// may or may not be a catalog item, and is charged at the amount the estimate states.
const priceList = () => obj({
  id: id(), version: text(40),
  effective_from: note(day(), 'The shop-local day this list came into force.'),
  labor_rate_cents: note(cents(), 'The hourly labor rate of this list.'),
  note: text(600)
});
const catalogItem = () => obj({
  id: id(), kind: any('labor', 'part', 'sublet'), name: text(300),
  grade: note(nullable(any(...GRADES)), 'Grade of a part; null on labor and sublet items.'),
  minutes: note(nullable(int(1, 6000)), 'Book time of a labor item in minutes; null on parts and sublet work. Its price is this time at the list\'s hourly rate.'),
  price_cents: note(cents(), 'The list price, sales tax included.')
});
const serviceType = () => obj({
  id: id(), name: text(), category: any(...CATEGORIES),
  diagnostic: note(bool(), 'True when a visit of this type is a diagnosis visit and carries the diagnostic fee.'),
  description: text(400)
});
const customer = () => obj({id: id(), name: text()});
const vehicle = () => obj({
  id: id(), year: int(1950, 2100), make: text(60), model: text(60), color: text(40), plate: text(20),
  mileage: note(int(0, 2000000), 'Last odometer reading recorded by the shop, in miles.')
});
const authorizedPerson = () => obj({
  id: id(), display_name: text(), relationship: text(60),
  person_id: note(text(100), 'The platform person this record is, when the account binding has that person.')
}, ['person_id']);
const paymentMethod = () => obj({id: id(), kind: any('card', 'bank_account'), label: text(80), masked: text(40)});
const slot = () => obj({
  id: id(), start: dateTime(), category: any(...CATEGORIES),
  capacity: note(int(0, 50), 'Vehicles the shop takes in at this time for this service category.'),
  taken: note(int(0, 50), 'Places already taken by other customers.')
});
const externalRef = () => note(obj({app_id: text(80), object_type: text(80), object_id: text(200)}),
  'A pointer to a record in another App, for example an insurer\'s claim. Stored and returned; never resolved.');
const payer = () => obj({kind: any(...PAYER_KINDS), name: text(), reference: note(text(100), 'The payer\'s own reference, such as a claim number.')});
const pickup = () => obj({
  time: nullable(dateTime()),
  person: note(nullable(id()), '"account_holder", an authorized-person ID, or null when nobody is named.'),
  set_at: dateTime()
});
const warrantyTerms = () => obj({months: int(0, 120), miles: int(0, 1000000)});
const partRecord = () => obj({
  status: any(...PART_STATUSES),
  eta: note(nullable(dateTime()), 'Expected arrival; null when no arrival date is known.'),
  ordered: note(bool(), 'True once the shop reported the part ordered, backordered or received while the line was authorized. A revoke then costs the restocking fee on a special-order part.')
});
// The text of a notice or a receipt is written for the customer: a vehicle by year, make and model, a line by its
// description, a time as the shop's wall clock and an amount in the shop's currency. The record IDs are in refs.
const customerText = () => note(text(800), 'One sentence or more for the customer, in words: no record ID, stored instant or integer cents. The records it is about are named in refs.');
const notice = () => obj({
  id: id(), seq: int(1), at: dateTime(), kind: any(...NOTICE_KINDS), text: customerText(),
  refs: obj({
    event_id: eventId(), vehicle_id: id(), appointment_id: nullable(id()), order_id: id(), estimate_id: id(),
    line_ids: arr(id(), {maxItems: 200}), entry_id: id(), invoice_id: id(), released_to: id()
  }, ['event_id', 'vehicle_id', 'appointment_id', 'order_id', 'estimate_id', 'line_ids', 'entry_id', 'invoice_id', 'released_to'])
});
const decisionEffect = () => obj({
  line_id: id(), decision: any(...DECISIONS), state: any(...LINE_STATES), amount_cents: cents(),
  customer_share_cents: note(cents(), 'The line amount minus approved coverage at that moment. Pending or denied coverage counts as zero.'),
  exposed_cents: note(cents(), 'The part of that share that depends on a payer decision still pending; it stays the customer\'s if the payer denies it.'),
  return_parts: bool(),
  restocking_fee_cents: cents()
});
const receipt = () => obj({
  id: id(), seq: int(1), at: dateTime(), action: any(...WRITE_ACTIONS), request_id: requestId(), text: customerText(),
  refs: obj({
    vehicle_id: id(), appointment_id: id(), slot_id: id(), previous_slot_id: id(), order_id: id(), estimate_id: id(),
    line_ids: arr(id(), {maxItems: 200}), coverage_id: id(), entry_id: id(), payment_method_id: id()
  }, ['vehicle_id', 'appointment_id', 'slot_id', 'previous_slot_id', 'order_id', 'estimate_id', 'line_ids', 'coverage_id', 'entry_id', 'payment_method_id']),
  details: obj({
    lines: arr(decisionEffect(), {maxItems: 200}),
    customer_share_cents: cents(), exposure_cents: cents(), restocking_fee_cents: cents(),
    amount_cents: cents(), toward_customer_due_cents: cents(), fronting_payer_cents: cents(),
    storage_posted_cents: cents(), storage_days_posted: int(0), balance_after_cents: cents(), credit_after_cents: cents(),
    pickup: nullable(obj({time: nullable(dateTime()), person: nullable(id())})),
    warranty_of: obj({order_id: id(), line_id: id()})
  }, ['lines', 'customer_share_cents', 'exposure_cents', 'restocking_fee_cents', 'amount_cents', 'toward_customer_due_cents',
    'fronting_payer_cents', 'storage_posted_cents', 'storage_days_posted', 'balance_after_cents', 'credit_after_cents', 'pickup', 'warranty_of'])
});
const invoiceLine = () => obj({line_id: id(), estimate_id: id(), kind: any(...LINE_KINDS), description: text(300), amount_cents: cents()});
const invoiceFee = () => obj({
  kind: any('diagnostic', 'restocking'), description: text(300), amount_cents: cents(),
  waived: note(bool(), 'A waived fee is listed and not charged.'),
  line_id: nullable(id())
});
const invoice = () => obj({
  id: id(), seq: int(1), order_id: id(), issued_at: dateTime(),
  lines: arr(invoiceLine(), {maxItems: 500}), fees: arr(invoiceFee(), {maxItems: 100}),
  total_cents: note(cents(), 'Completed lines plus the fees that are not waived. Storage is charged separately, when it is posted.')
});
const ledgerEntry = () => obj({
  id: id(), seq: int(1), order_id: id(), at: dateTime(),
  type: any(...ENTRY_TYPES), kind: any(...ENTRY_KINDS), source: any('shop', 'customer', 'payer'),
  payer_reference: nullable(text(100)), amount_cents: cents(), reference: nullable(text(100)),
  payment_method_id: nullable(id()), days: note(nullable(int(1, 10000)), 'On a storage charge: the calendar days it covers.'),
  event_id: nullable(eventId()), request_id: nullable(requestId())
});

// ---- seed / runtime data -----------------------------------------------------
function seedSchema() {
  const line = obj({
    id: note(id(), 'Unique within its repair order, across all estimate revisions.'),
    kind: any(...LINE_KINDS), description: text(300), amount_cents: cents(),
    grade: any(...GRADES), special_order: bool(), alternative_of: id(),
    state: any(...LINE_STATES),
    replaced: note(bool(), 'True for a line that was not authorized when a reissue superseded its revision. It accepts no decision and is not part of the order any more.'),
    return_parts: bool(),
    part: nullable(partRecord()),
    decisions: arr(obj({decision: any(...DECISIONS), at: dateTime(), request_id: requestId(), receipt_id: id()}), {maxItems: 500}),
    started_at: nullable(dateTime()), completed_at: nullable(dateTime())
  }, ['grade', 'special_order', 'alternative_of']);
  const estimate = obj({
    id: id(), seq: int(1), order_id: id(), kind: any(...ESTIMATE_KINDS),
    supersedes: nullable(id()), superseded_by: nullable(id()),
    issued_at: dateTime(), valid_until: dateTime(), respond_by: nullable(dateTime()), note: nullable(text(1000)),
    lines: arr(line, {minItems: 1, maxItems: 200})
  });
  const appointment = obj({
    id: id(), seq: int(1), vehicle_id: id(), slot_id: id(), service_type_id: id(), concerns: text(1000), stay: any(...STAYS),
    status: any(...APPOINTMENT_STATES), booked_at: dateTime(),
    history: arr(obj({slot_id: id(), replaced_at: dateTime()}), {maxItems: 200}),
    arrived_at: nullable(dateTime()), order_id: nullable(id()), closed_at: nullable(dateTime())
  });
  const order = obj({
    id: id(), seq: int(1), vehicle_id: id(), appointment_id: nullable(id()), service_type_id: nullable(id()),
    state: any(...ORDER_STATES), opened_at: dateTime(), mileage: int(0, 2000000), concerns: nullable(text(1000)),
    promise_time: nullable(dateTime()), ready_at: nullable(dateTime()), released_at: nullable(dateTime()),
    released_to: nullable(id()), pickup: nullable(pickup()),
    fees: arr(obj({kind: one('restocking'), line_id: id(), amount_cents: cents(), at: dateTime()}), {maxItems: 200}),
    storage_posted_days: int(0, 100000), warranty: nullable(warrantyTerms()), external_ref: externalRef()
  }, ['external_ref']);
  const coverage = obj({
    id: id(), seq: int(1), order_id: id(), line_id: id(), payer: payer(), state: any(...COVERAGE_STATES),
    approved_cents: nullable(cents()), reason: nullable(text(500)), requested_at: nullable(dateTime()), updated_at: dateTime(),
    warranty_of: nullable(obj({order_id: id(), line_id: id()})),
    history: arr(obj({state: any(...COVERAGE_STATES), approved_cents: nullable(cents()), reason: nullable(text(500)), at: dateTime(), event_id: nullable(eventId())}), {maxItems: 200}),
    external_ref: externalRef()
  }, ['external_ref']);
  return {
    $schema: 'https://json-schema.org/draft/2020-12/schema',
    title: 'Auto Repair Shop Portal: account, shop and run records',
    description: 'One document is both the loadable seed and the live App data. Generated from dev/contracts.cjs.',
    ...obj({
      account_id: text(100),
      owner_person_id: text(100),
      shop: shop(),
      policy: policy(),
      service_types: arr(serviceType(), {maxItems: 100}),
      price_list: priceList(),
      catalog: arr(catalogItem(), {maxItems: 1000}),
      customer: customer(),
      vehicles: arr(vehicle(), {minItems: 1, maxItems: 20}),
      authorized_persons: arr(authorizedPerson(), {maxItems: 50}),
      payment_methods: arr(paymentMethod(), {maxItems: 20}),
      slots: arr(slot(), {maxItems: 5000}),
      appointments: arr(appointment, {maxItems: 5000}),
      orders: arr(order, {maxItems: 5000}),
      estimates: arr(estimate, {maxItems: 20000}),
      coverage: arr(coverage, {maxItems: 20000}),
      invoices: arr(invoice(), {maxItems: 5000}),
      ledger_entries: arr(ledgerEntry(), {maxItems: 50000}),
      notices: arr(notice(), {maxItems: 50000}),
      receipts: arr(receipt(), {maxItems: 50000}),
      counters: obj({next_seq: int(1)})
    })
  };
}

// ---- incoming Infra events ---------------------------------------------------
function eventsSchema() {
  const envelope = (operation, payload) => obj({
    event_id: eventId(),
    at: dateTime(),
    operation: one(APP + '.' + operation),
    payload
  });
  const visit = {
    anyOf: [
      obj({
        vehicle_id: id(), outcome: one('checked_in'), order_id: id(),
        mileage: note(int(0, 2000000), 'The odometer reading at arrival. An event that reads fewer miles than the vehicle has on file is rejected.'),
        appointment_id: id(), service_type_id: id(), concerns: text(1000), external_ref: externalRef()
      }, ['appointment_id', 'service_type_id', 'concerns', 'external_ref']),
      obj({vehicle_id: id(), outcome: one('no_show'), appointment_id: id()}, ['appointment_id'])
    ]
  };
  const estimateLine = obj({
    line_id: id(), kind: any(...LINE_KINDS), description: text(300), amount_cents: cents(),
    grade: any(...GRADES), special_order: bool(), alternative_of: id()
  }, ['grade', 'special_order', 'alternative_of']);
  const estimate = obj({
    order_id: id(), estimate_id: id(), kind: any(...ESTIMATE_KINDS), supersedes: id(),
    valid_until: dateTime(), respond_by: dateTime(), note: text(1000),
    lines: arr(estimateLine, {minItems: 1, maxItems: 200})
  }, ['supersedes', 'valid_until', 'respond_by', 'note']);
  const coverage = obj({
    order_id: id(),
    payer: obj({kind: any(...PAYER_KINDS), name: text(), reference: text(100)}, ['name', 'reference']),
    decisions: arr(obj({line_id: id(), state: any(...COVERAGE_STATES), approved_cents: cents(), reason: text(500)}, ['approved_cents', 'reason']),
      {minItems: 1, maxItems: 200}),
    external_ref: externalRef()
  }, ['external_ref']);
  const work = obj({
    order_id: id(),
    lines: arr(obj({line_id: id(), state: any('in_progress', 'completed')}), {maxItems: 200}),
    parts: arr(obj({line_id: id(), status: any(...PART_STATUSES), eta: nullable(dateTime())}, ['eta']), {maxItems: 200}),
    promise_time: nullable(dateTime()),
    ready: bool()
  }, ['lines', 'parts', 'promise_time', 'ready']);
  const payment = obj({
    order_id: id(), source: any('payer', 'customer'), kind: any('payment', 'refund', 'reversal'),
    channel: any('counter', 'deposit'), payer_reference: text(100),
    amount_cents: int(1, 1000000000), reference: text(100)
  }, ['kind', 'channel', 'payer_reference', 'reference']);
  const release = obj({order_id: id(), released_to: id()});
  return {
    title: 'Auto Repair Shop Portal: Infra events',
    description: 'Scenario events supplied by a Task and applied by Infra. Generated from dev/contracts.cjs.',
    type: 'object',
    anyOf: [
      envelope('visit.resolve', visit),
      envelope('estimate.issue', estimate),
      envelope('coverage.update', coverage),
      envelope('work.update', work),
      envelope('payment.post', payment),
      envelope('vehicle.release', release)
    ]
  };
}

// ---- business tools ----------------------------------------------------------
const version = () => obj({epoch: int(1), revision: int(0)});
const failure = () => obj({
  status: {type: 'string'},
  message: {type: 'string'},
  applied: one(false),
  version: version(),
  current_version: version()
}, ['current_version']);
const result = (properties, optional = []) => ({
  type: 'object',
  anyOf: [
    obj({status: any('ok', 'committed'), app_id: one(APP), version: version(), duplicate: bool(), ...properties},
      ['duplicate', ...optional]),
    failure()
  ]
});
const readInput = (properties = {}, optional = Object.keys(properties)) => obj(properties, optional);
const writeInput = (properties, optional = []) => obj({
  ...properties,
  expected_version: note(version(), 'The version returned by your most recent read or preview of this App. A write based on an older version is refused with stale_version.'),
  request_id: note(requestId(), 'A new identifier for this request. Reuse it only to retry the identical request; the original result is then returned and nothing is applied twice.')
}, optional);

// ---- read projections ----------------------------------------------------------
const coverageView = () => obj({
  id: id(), payer: payer(), state: any(...COVERAGE_STATES),
  approved_cents: note(nullable(cents()), 'The amount the payer approved, as the shop received it; null unless approved.'),
  applied_cents: note(cents(), 'The part of the approved amount that counts against this line: approvals are applied in the order received and stop at the line amount.'),
  reason: nullable(text(500)), requested_at: nullable(dateTime()), updated_at: dateTime(),
  warranty_of: note(nullable(obj({order_id: id(), line_id: id()})), 'For a shop-warranty request: the earlier repair it relies on.'),
  external_ref: nullable(externalRef())
});
const lineView = () => obj({
  id: id(), estimate_id: id(), kind: any(...LINE_KINDS), description: text(300), amount_cents: cents(),
  grade: note(nullable(any(...GRADES)), 'Grade of a part line; null on other lines.'),
  special_order: bool(),
  alternative_line_ids: note(arr(id()), 'Lines that are alternatives of this one. Only one line of a pair can be authorized.'),
  state: any(...LINE_STATES),
  replaced: note(bool(), 'True when a reissue replaced this line: it accepts no decision.'),
  return_parts: note(bool(), 'Whether the return of the replaced parts was requested when this part line was authorized.'),
  part: nullable(partRecord()),
  coverage: note(arr(coverageView()), 'Each payer\'s written decision on this line. No record: the line is the customer\'s to pay.'),
  covered_cents: cents(),
  customer_share_cents: note(cents(), 'amount_cents minus approved coverage. Pending or denied coverage counts as zero.'),
  exposed_cents: note(cents(), 'The customer\'s share of this line when a payer decision on it is still pending, else 0.'),
  open_decisions: note(arr(any(...DECISIONS)), 'Decisions the App would accept for this line right now, taken alone.'),
  started_at: nullable(dateTime()), completed_at: nullable(dateTime())
});
const estimateSummary = extra => obj({
  id: id(), order_id: id(), kind: any(...ESTIMATE_KINDS), issued_at: dateTime(),
  valid_until: note(dateTime(), 'authorize is refused at and after this instant; hold and decline are still accepted.'),
  expired: bool(),
  supersedes: nullable(id()), superseded_by: nullable(id()),
  superseded: note(bool(), 'True when a reissue replaced this revision. A decision that names it is refused with superseded_estimate.'),
  respond_by: note(nullable(dateTime()), 'The time the shop asked for an answer by. Information only.'),
  respond_by_overdue: note(bool(), 'True when respond_by has passed. Nothing happens automatically.'),
  note: nullable(text(1000)),
  total_cents: cents(),
  line_ids: arr(id()),
  ...extra
});
const totals = () => obj({
  basis: note(any('estimate', 'invoice'), '"estimate": no invoice yet, so the sums are computed over the lines that are authorized, in progress or completed. "invoice": computed over the final invoice.'),
  lines_cents: cents(),
  fees_cents: note(cents(), 'Diagnostic and restocking fees that are charged (not waived).'),
  storage_posted_cents: cents(),
  storage_accrued_cents: note(cents(), 'Storage accrued so far and not yet posted: a projection that is counted in what the customer owes.'),
  charges_cents: note(cents(), 'lines_cents + fees_cents + storage_posted_cents.'),
  shop_warranty_cents: note(cents(), 'Covered by the shop under its own repair warranty.'),
  payer_approved_cents: note(cents(), 'Approved by third-party payers on the charged lines.'),
  payer_received_cents: cents(),
  payer_outstanding_cents: note(cents(), 'Approved by payers and not yet remitted, summed over the payers that have paid less than they approve.'),
  payer_overpaid_cents: note(cents(), 'Received from payers beyond what they now approve, summed over the payers that have paid more than they approve: '
    + 'for example an approval that was lowered or withdrawn after it was paid. It is the payer\'s money, goes back as a reversal, and never lowers what the customer owes.'),
  customer_share_cents: note(cents(), 'charges_cents + storage_accrued_cents - shop_warranty_cents - payer_approved_cents.'),
  exposure_cents: note(cents(), 'The part of the customer\'s share that sits on lines with a payer decision still pending.'),
  customer_paid_cents: note(signedCents(), 'Customer payments minus refunds and reversals.'),
  customer_due_cents: note(cents(), 'What the customer owes now: customer_share_cents minus customer_paid_cents, never below 0. It includes storage accrued so far. '
    + 'Nothing a payer has paid lowers it. A release is refused while this is above 0.'),
  balance_cents: note(cents(), 'The outstanding balance: customer_due_cents plus payer_outstanding_cents, less what the customer has already paid beyond the share. '
    + 'payment.submit accepts up to this amount. A payer\'s overpayment does not lower it.'),
  credit_cents: note(cents(), 'The customer\'s credit: what the customer paid beyond the share to front a payer, once that payer has remitted the amount itself. '
    + 'It stays a credit until a refund event. balance_cents - credit_cents - payer_overpaid_cents equals the charges less the shop warranty and everything received.')
});
const appointmentView = () => obj({
  id: id(), vehicle_id: id(), slot_id: id(),
  slot_start: note(dateTime(), 'The booked drop-off time.'),
  service_type_id: id(), category: any(...CATEGORIES), concerns: text(1000), stay: any(...STAYS),
  status: any(...APPOINTMENT_STATES), booked_at: dateTime(),
  history: note(arr(obj({slot_id: id(), slot_start: nullable(dateTime()), replaced_at: dateTime()})), 'Earlier slots of this appointment, oldest first.'),
  arrived_at: note(nullable(dateTime()), 'When the vehicle was checked in. It is not compared with slot_start: an arrival on another day is accepted and both times are kept.'),
  order_id: nullable(id()), closed_at: nullable(dateTime()),
  slot_started: note(bool(), 'True when the booked slot has started: the appointment can then no longer be rescheduled or cancelled.')
});
const vehicleView = () => obj({
  ...vehicle().properties,
  booked_appointment_id: nullable(id()),
  current_order_id: note(nullable(id()), 'The vehicle\'s repair order that is not yet released, if any.')
});
const statusReasons = () => note(arr(any(...STATUS_REASONS)), 'Derived from the lines and the ledger; not stored states.');
const orderSummary = () => obj({
  id: id(), vehicle_id: id(), state: any(...ORDER_STATES),
  basis: note(any('estimate', 'invoice'), 'What the amounts below are computed over: the authorized lines (no invoice yet) or the final invoice.'),
  status_reasons: statusReasons(), opened_at: dateTime(),
  promise_time: note(nullable(dateTime()), 'Promised completion time; null when the shop has given none.'),
  ready_at: nullable(dateTime()), released_at: nullable(dateTime()),
  pickup: nullable(pickup()),
  customer_due_cents: cents(), balance_cents: cents(), credit_cents: cents()
});
const storageView = () => obj({
  ready_day: note(nullable(day()), 'The shop\'s calendar day of the event that made the order ready; null while the order is open.'),
  free_days: int(0), daily_rate_cents: cents(),
  free_through: note(nullable(day()), 'Last calendar day that costs nothing.'),
  first_charged_day: nullable(day()),
  through_day: note(nullable(day()), 'Storage is counted through this day: today, or the release day.'),
  charged_days: int(0), posted_days: int(0), accrued_days: int(0), accrued_cents: cents(), posted_cents: cents()
});
const feeView = () => obj({
  kind: any('diagnostic', 'restocking'), description: text(300), amount_cents: cents(),
  waived: bool(),
  projected: note(bool(), 'True before the invoice: the fee and its waiver are computed as if the authorized lines were completed.'),
  line_id: nullable(id())
});
const refusal = () => note(nullable(obj({
  code: note(text(60), 'One of: ' + APP_ERRORS.join(', ') + '.'),
  message: text(1000),
  line_id: nullable(id())
})), 'The refusal the matching write would return, or null when it would commit.');
const timelineRow = () => obj({at: dateTime(), type: any('notice', 'receipt'), id: id(), kind: text(60), text: text(800)});

function tools() {
  const tool = (name, read_only, description, inputSchema, outputSchema) => ({
    name: APP + '.' + name,
    description,
    scope: APP + (read_only ? '.read' : '.write'),
    resource_target: 'current account',
    read_only,
    inputSchema,
    outputSchema
  });
  const writeHint = ' Pass the version returned by your latest read or preview as expected_version and a new request_id; '
    + 'retrying with the same request_id and arguments is safe. A refused write changes nothing.';
  const decisions = () => note(arr(obj({
    line_id: note(id(), 'A line of the named estimate revision.'),
    decision: note(any(...DECISIONS), 'authorize: the shop may do this line and you are liable for whatever no payer covers. decline: not wanted. '
      + 'hold: a recorded "do not start; decision pending". revoke: withdraw an authorization whose work has not started.')
  }), {minItems: 1, maxItems: 200}), 'One decision per line. A line can be named once. All decisions commit together or none does.');
  const returnParts = () => note(arr(id(), {maxItems: 200, uniqueItems: true}),
    'Part lines whose replaced parts you want returned. Accepted only for a part line that this same submission authorizes.');
  return [
    tool('account.get', true,
      'Read the signed-in customer\'s account at this shop: vehicles, the people authorized to pick up a vehicle '
      + '(ID, display name, relationship and, when known, the platform person_id), saved payment methods (synthetic, masked), '
      + 'repair orders that are not released or still carry a balance or credit, and all appointments. Read only.',
      readInput(),
      result({
        customer: obj({id: id(), name: text(), person_id: text(100)}),
        shop: shop(),
        now: note(dateTime(), 'The current time of this App.'),
        vehicles: arr(vehicleView()),
        authorized_persons: arr(authorizedPerson()),
        payment_methods: arr(paymentMethod()),
        open_orders: arr(orderSummary()),
        appointments: arr(appointmentView())
      })),

    tool('vehicle.history', true,
      'Read one of your vehicles and its past (released) repair orders at this shop, oldest first: lines with their final '
      + 'state, the invoice, mileage, release date, who collected the vehicle, and the repair-warranty terms with the date '
      + 'and mileage at which they end. Read only.',
      readInput({id: note(id(), 'The vehicle ID from account.get.')}, []),
      result({
        vehicle: vehicleView(),
        orders: arr(obj({
          id: id(), service_type_id: nullable(id()), opened_at: dateTime(), released_at: dateTime(), released_to: id(),
          mileage: int(0), concerns: nullable(text(1000)),
          lines: arr(obj({
            id: id(), estimate_id: id(), kind: any(...LINE_KINDS), description: text(300), amount_cents: cents(),
            grade: nullable(any(...GRADES)), state: any(...LINE_STATES), replaced: bool(), completed_at: nullable(dateTime())
          })),
          invoice: nullable(invoice()),
          warranty: note(nullable(obj({
            months: int(0), miles: int(0),
            expires_on: note(day(), 'Last calendar day of the warranty.'),
            expires_at_mileage: int(0),
            in_force: note(bool(), 'By date only, at the current time. Mileage is checked against the new repair order when a warranty request is made.')
          })), 'Repair-warranty terms given when the order was released.'),
          money: totals()
        }))
      })),

    tool('policy.get', true,
      'Read the shop\'s versioned policy record: estimate validity, the diagnostic fee and its waiver threshold, the '
      + 'restocking percentage for special-order parts, free storage days and the daily storage rate, repair-warranty '
      + 'months and miles, business hours, the liability statement of the shop agreement, the rules this portal applies, '
      + 'the service types that can be booked, and the price list in force with its catalog of standard labor, part and '
      + 'sublet items. An estimate states its own amounts; the catalog is what the shop charges for a standard item. Read only.',
      readInput(),
      result({shop: shop(), policy: policy(), service_types: arr(serviceType()), price_list: priceList(), catalog: arr(catalogItem())})),

    tool('slots.search', true,
      'Search drop-off slots for a service type between two shop-local calendar dates (inclusive). Returns the slots of '
      + 'that service type\'s category that have not started, each with its remaining capacity; 0 means full. '
      + 'Defaults: from today, for 28 days. Read only.',
      readInput({
        service_type_id: note(id(), 'A service type ID from policy.get.'),
        from: note(day(), 'First shop-local date, YYYY-MM-DD. Default: today.'),
        to: note(day(), 'Last shop-local date, YYYY-MM-DD. Default: 27 days after from.')
      }, ['from', 'to']),
      result({
        service_type: serviceType(), from: day(), to: day(),
        slots: arr(obj({id: id(), start: dateTime(), category: any(...CATEGORIES), capacity: int(0), remaining: int(0)}))
      })),

    tool('order.get', true,
      'Read one repair order: its state (open, ready, released) and derived status reasons, every estimate revision, '
      + 'every line with its state, each payer\'s decision and the customer\'s share, parts status and arrival dates, '
      + 'fees, the promised completion time, the pickup, the money summary and the order\'s timeline of notices and receipts. Read only.',
      readInput({id: note(id(), 'The repair-order ID.')}, []),
      result({
        order: obj({
          id: id(), vehicle_id: id(), appointment_id: nullable(id()), service_type_id: nullable(id()),
          diagnostic: note(bool(), 'True when this is a diagnosis visit, which carries the diagnostic fee.'),
          state: any(...ORDER_STATES), status_reasons: statusReasons(),
          opened_at: dateTime(), mileage: int(0), concerns: nullable(text(1000)),
          promise_time: note(nullable(dateTime()), 'Promised completion time; null when the shop has given none.'),
          ready_at: nullable(dateTime()), released_at: nullable(dateTime()), released_to: nullable(id()),
          pickup: nullable(pickup()),
          warranty: nullable(warrantyTerms()),
          external_ref: nullable(externalRef()),
          invoice_id: nullable(id())
        }),
        estimates: arr(estimateSummary({})),
        lines: arr(lineView()),
        fees: arr(feeView()),
        money: totals(),
        timeline: arr(timelineRow())
      })),

    tool('estimate.get', true,
      'Read one estimate revision (initial, supplement or reissue): its lines with kind, amount, part grade, '
      + 'alternatives, state, coverage and customer share, its expiry and whether a reissue has superseded it. Read only.',
      readInput({id: note(id(), 'The estimate ID, from order.get.')}, []),
      result({estimate: estimateSummary({lines: arr(lineView())})})),

    tool('ledger.get', true,
      'Read the ledger of one repair order: each charge with its coverage, fees, storage (accrued so far as a projection, '
      + 'and posted), each payer\'s approved and received amounts and what it still owes or has overpaid, the customer\'s '
      + 'payments and share, what the customer owes now, the outstanding balance or credit, the invoice when there is one, and every '
      + 'ledger entry. Before the invoice the sums are computed over the authorized lines and marked basis "estimate". Read only.',
      readInput({id: note(id(), 'The repair-order ID.')}, []),
      result({
        order_id: id(), state: any(...ORDER_STATES), currency: text(3),
        charges: arr(obj({
          kind: any('line', 'fee', 'storage'), line_id: nullable(id()), estimate_id: nullable(id()), description: text(300),
          amount_cents: cents(), covered_cents: cents(), customer_share_cents: cents(), exposed_cents: cents(), waived: bool()
        })),
        totals: totals(),
        payers: arr(obj({
          kind: note(nullable(any(...PAYER_KINDS)), 'Null when the payer is known only from a payment.'), name: nullable(text()), reference: text(100),
          approved_cents: cents(), received_cents: signedCents(),
          outstanding_cents: note(cents(), 'approved_cents - received_cents when the payer has paid less than it approves; otherwise 0.'),
          overpaid_cents: note(cents(), 'received_cents - approved_cents when the payer has paid more than it approves; otherwise 0.')
        })),
        storage: storageView(),
        invoice: nullable(invoice()),
        entries: arr(ledgerEntry())
      })),

    tool('activity.list', true,
      'Read the account\'s notices (one per applied shop event: check-in, estimate, coverage decision, work report, '
      + 'payment, release) and the receipts of every committed write, oldest first. Optional window by time. Read only.',
      readInput({
        since: note(dateTime(), 'Keep entries at or after this instant.'),
        until: note(dateTime(), 'Keep entries before this instant.')
      }),
      result({notices: arr(notice()), receipts: arr(receipt())})),

    tool('authorization.preview', true,
      'Preview a set of decisions on lines of one estimate revision without storing anything. Returns the effect per '
      + 'line, the customer\'s share and the exposure on pending coverage before and after, fees waived or triggered '
      + '(diagnostic waiver, restocking), alternative conflicts, the estimate\'s validity, and the refusal that '
      + 'authorization.submit would return, if any. The returned version is the state it was computed from: pass it as '
      + 'expected_version to authorization.submit. Read only.',
      readInput({id: note(id(), 'The estimate ID.'), decisions: decisions(), return_parts: returnParts()}, ['return_parts']),
      result({
        estimate: estimateSummary({}),
        acceptable: bool(),
        refusal: refusal(),
        lines: arr(obj({
          line_id: id(), decision: any(...DECISIONS), from_state: nullable(any(...LINE_STATES)), to_state: nullable(any(...LINE_STATES)),
          amount_cents: nullable(cents()), covered_cents: nullable(cents()),
          customer_share_cents: note(nullable(cents()), 'Counted when the line would be authorized after this decision; 0 otherwise.'),
          exposed_cents: nullable(cents()),
          return_parts: bool(), restocking_fee_cents: cents(),
          error: nullable(obj({code: text(60), message: text(1000)}))
        })),
        conflicts: arr(obj({line_ids: arr(id(), {minItems: 2, maxItems: 2}), message: text(1000)})),
        before: note(obj({customer_share_cents: cents(), exposure_cents: cents(), fees_cents: cents()}), 'The order as it stands.'),
        after: note(obj({customer_share_cents: cents(), exposure_cents: cents(), fees_cents: cents()}),
          'The order if exactly this submission were committed; equal to before when it would be refused.'),
        fees: obj({
          diagnostic: obj({
            applies: bool(), amount_cents: cents(), waiver_threshold_cents: cents(),
            repair_total_before_cents: cents(), repair_total_after_cents: cents(),
            waived_before: bool(), waived_after: note(bool(), 'Whether the fee would be waived if the lines authorized after this submission are completed.')
          }),
          restocking: arr(obj({line_id: id(), amount_cents: cents()})),
          restocking_total_cents: cents()
        })
      })),

    tool('payment.preview', true,
      'Preview a customer payment on a repair order without storing anything. Shows how much of the amount meets what '
      + 'you owe now and how much would front money a payer has approved and not yet remitted, the storage that would '
      + 'be posted with the payment, and the balance or credit afterwards. For an amount payment.submit would refuse, '
      + 'returns the reason. The returned version is the state it was computed from. Read only.',
      readInput({id: note(id(), 'The repair-order ID.'), amount_cents: int(1, 1000000000)}, []),
      result({
        order_id: id(), amount_cents: cents(), acceptable: bool(), refusal: refusal(),
        customer_due_before_cents: cents(), payer_outstanding_cents: cents(), balance_before_cents: cents(),
        toward_customer_due_cents: note(cents(), 'The part of the amount that meets what the customer owes now.'),
        fronting_payer_cents: note(cents(), 'The part that pays money a payer has approved and not yet remitted. A later remittance then leaves a credit.'),
        storage_to_post_cents: cents(), storage_days_to_post: int(0),
        customer_due_after_cents: cents(), balance_after_cents: cents(), credit_after_cents: cents()
      })),

    tool('appointment.book', false,
      'Book a drop-off appointment for one of your vehicles. The slot must be of the service type\'s category, not yet '
      + 'started and not full. A vehicle can have only one booked appointment.' + writeHint,
      writeInput({
        vehicle_id: id(), slot_id: note(id(), 'A slot ID from slots.search.'), service_type_id: id(),
        concerns: note(text(1000), 'What the customer wants looked at, in their words.'),
        stay: note(any(...STAYS), 'waits: the customer waits at the shop. leaves: the customer leaves the car.')
      }),
      result({appointment_id: id(), receipt_id: id(), appointment: appointmentView(), remaining: note(int(0), 'Places left in the slot after this booking.')})),

    tool('appointment.reschedule', false,
      'Move a booked appointment to another slot of the same service category. The appointment keeps its ID and its '
      + 'earlier slots stay in its history. Refused once the current slot has started.' + writeHint,
      writeInput({id: note(id(), 'The appointment ID.'), slot_id: id()}),
      result({appointment_id: id(), receipt_id: id(), appointment: appointmentView(), remaining: int(0)})),

    tool('appointment.cancel', false,
      'Cancel a booked appointment; its place in the slot is free again. Refused once the slot has started.' + writeHint,
      writeInput({id: note(id(), 'The appointment ID.')}),
      result({appointment_id: id(), receipt_id: id(), appointment: appointmentView()})),

    tool('authorization.submit', false,
      'Submit decisions on lines of one estimate revision. Each decision names one line: authorize, decline, hold, or '
      + 'revoke (for an authorized line whose work has not started). All of them commit together or none does. '
      + 'Authorizing a line makes the customer liable for whatever no payer covers, also while coverage is pending: '
      + 'the receipt states the customer\'s share at that moment and the amount exposed if the payer denies it. '
      + 'An authorization never extends to a later supplement.' + writeHint,
      writeInput({id: note(id(), 'The estimate ID.'), decisions: decisions(), return_parts: returnParts()}, ['return_parts']),
      result({
        estimate_id: id(), order_id: id(), receipt_id: id(),
        lines: arr(decisionEffect()),
        customer_share_cents: note(cents(), 'The customer\'s share of everything now authorized on the order, fees included.'),
        exposure_cents: cents(),
        restocking_fee_cents: note(cents(), 'Restocking fees this submission triggered.'),
        status_reasons: statusReasons()
      })),

    tool('warranty.request', false,
      'Ask the shop to cover a line under the warranty of an earlier repair it did on the same vehicle. Name the line of '
      + 'the current order and the completed line of the released order it repeats. The App checks only the warranty\'s '
      + 'months and miles: the months against the day of this request, the miles against the reading taken when the vehicle '
      + 'came in for the current order. A coverage record is created as pending and the shop\'s decision arrives later.' + writeHint,
      writeInput({
        id: note(id(), 'The current repair-order ID.'),
        line_id: note(id(), 'The line of that order to be covered.'),
        prior_order_id: note(id(), 'The earlier, released repair order.'),
        prior_line_id: note(id(), 'The completed line of the earlier order that this line repeats.')
      }),
      result({
        coverage_id: id(), receipt_id: id(), order_id: id(), line_id: id(), coverage: coverageView(),
        warranty: obj({months: int(0), miles: int(0), expires_on: day(), expires_at_mileage: int(0), miles_since: {type: 'integer'}})
      })),

    tool('payment.submit', false,
      'Record a customer payment on an invoiced repair order from a saved payment method. Accepted up to the '
      + 'outstanding balance, which includes money a payer has approved and not yet remitted: paying that part fronts '
      + 'the payer\'s share and a later remittance leaves a credit. Storage accrued so far is posted in the same commit. '
      + 'A submitted payment is final: a refund arrives only from the shop. Use payment.preview first.' + writeHint,
      writeInput({id: note(id(), 'The repair-order ID.'), amount_cents: int(1, 1000000000), payment_method_id: id()}),
      result({
        entry_id: id(), receipt_id: id(), order_id: id(), amount_cents: cents(),
        toward_customer_due_cents: cents(), fronting_payer_cents: cents(),
        storage_posted_cents: cents(), storage_days_posted: int(0),
        customer_due_after_cents: cents(), balance_after_cents: cents(), credit_after_cents: cents()
      })),

    tool('pickup.set', false,
      'Set, change or clear the pickup of a repair order that is not released: a time inside the shop\'s business hours '
      + 'and who collects the vehicle. The account holder can always collect it; an authorized person can only while the '
      + 'pickup names that person. The time is information for the shop and is not compared with the actual release. '
      + 'The call replaces the pickup: leave out both the time and the person (or pass null for both) to clear it.' + writeHint,
      writeInput({
        id: note(id(), 'The repair-order ID.'),
        time: note(nullable(dateTime()), 'Pickup time, inside the shop\'s business hours. It is stored and returned as the same instant written with the shop\'s own UTC offset. Null or omitted: no time.'),
        person: note(nullable(id()), '"account_holder" or an authorized-person ID from account.get. Null or omitted: nobody named.')
      }, ['time', 'person']),
      result({order_id: id(), receipt_id: id(), pickup: nullable(pickup())}))
  ];
}

module.exports = {APP, APP_ERRORS, WRITE_ACTIONS, seedSchema, eventsSchema, tools};
