'use strict';
// Record consistency. Core calls validateSeed when a seed is loaded and again
// after every committed tool call and event, so these are the standing
// invariants of the account: an operation that would break one is rolled
// back. None of them depends on the current time, so a seed can describe a
// repair at any stage (awaiting an estimate, mid-repair with a supplement,
// ready with a balance, released) and a seed dated after the clock still loads.
const {fail, references} = require('./domain-utils.cjs');
const time = require('./time.cjs');
const rec = require('./records.cjs');

const bad = message => fail('invalid_seed', message);
const at = value => time.instant(value);
const unique = values => new Set(values).size === values.length;
const need = (condition, message) => { if (!condition) bad(message); };

// Core counts records and objects and requires the two to agree.
const records = data => rec.rows(data);
const objects = data => records(data).map(row => row.id);

function validateShop(data) {
  need(time.validZone(data.shop.timezone), 'The shop time zone ' + data.shop.timezone + ' is not a known IANA zone.');
  const hours = data.policy.business_hours;
  need(unique(hours.map(h => h.day)), 'Business hours list a weekday once.');
  need(hours.every(h => h.open < h.close), 'Business hours must open before they close.');
  need(unique(data.authorized_persons.map(p => p.id)) && !data.authorized_persons.some(p => p.id === rec.ACCOUNT_HOLDER),
    'Authorized-person IDs must be unique, and "account_holder" is reserved.');
}

// The price list: a labor item is priced by its book time at the list's rate; a part has a grade.
function validateCatalog(data) {
  for (const item of data.catalog) {
    const what = 'Catalog item ' + item.id;
    need((item.kind === 'labor') === (item.minutes !== null), what + ' must state a book time exactly when it is a labor item.');
    need((item.kind === 'part') === (item.grade !== null), what + ' must state a grade exactly when it is a part.');
    need(item.kind !== 'labor' || item.price_cents === Math.round(item.minutes * data.price_list.labor_rate_cents / 60),
      what + ' must be priced at its book time times the hourly rate of the price list.');
  }
}

function validateAppointments(data) {
  const booked = new Set();
  for (const slot of data.slots) {
    need(rec.remaining(data, slot) >= 0, 'Slot ' + slot.id + ' holds more vehicles than its capacity.');
  }
  for (const a of data.appointments) {
    const what = 'Appointment ' + a.id;
    need(rec.byId(data.vehicles, a.vehicle_id), what + ' refers to an unknown vehicle.');
    const slot = rec.byId(data.slots, a.slot_id), type = rec.byId(data.service_types, a.service_type_id);
    need(slot && type, what + ' refers to an unknown slot or service type.');
    need(slot.category === type.category, what + ' is booked on a slot of another service category.');
    need(a.history.every(h => rec.byId(data.slots, h.slot_id)), what + ' has an unknown slot in its history.');
    if (a.status === 'booked') {
      need(a.arrived_at === null && a.order_id === null && a.closed_at === null, what + ' is booked and cannot carry an arrival, an order or an end.');
      need(!booked.has(a.vehicle_id), 'Vehicle ' + a.vehicle_id + ' has more than one booked appointment.');
      booked.add(a.vehicle_id);
    } else if (a.status === 'checked_in') {
      const order = a.order_id && rec.byId(data.orders, a.order_id);
      need(a.arrived_at !== null && order && order.appointment_id === a.id && order.vehicle_id === a.vehicle_id,
        what + ' is checked in and must record its arrival and the repair order it opened.');
      need(a.closed_at === null, what + ' is checked in and has no end.');
    } else {
      need(a.closed_at !== null && a.arrived_at === null && a.order_id === null, what + ' is ' + a.status + ' and must record only when that happened.');
    }
  }
}

function validateOrders(data) {
  const active = new Set();
  for (const o of data.orders) {
    const what = 'Repair order ' + o.id;
    need(rec.byId(data.vehicles, o.vehicle_id), what + ' refers to an unknown vehicle.');
    need(o.service_type_id === null || rec.byId(data.service_types, o.service_type_id), what + ' refers to an unknown service type.');
    if (o.appointment_id !== null) {
      const a = rec.byId(data.appointments, o.appointment_id);
      need(a && a.status === 'checked_in' && a.order_id === o.id, what + ' must be linked to the checked-in appointment that opened it.');
    }
    if (o.state !== 'released') {
      need(!active.has(o.vehicle_id), 'Vehicle ' + o.vehicle_id + ' has more than one repair order that is not released.');
      active.add(o.vehicle_id);
    }
    need((o.state === 'open') === (o.ready_at === null), what + ' must record when it became ready exactly when it is ready or released.');
    need((o.state === 'released') === (o.released_at !== null) && (o.state === 'released') === (o.released_to !== null)
      && (o.state === 'released') === (o.warranty !== null), what + ' must record its release, who collected the vehicle and its warranty exactly when it is released.');
    need(o.ready_at === null || at(o.opened_at) <= at(o.ready_at), what + ' is ready before it was opened.');
    need(o.released_at === null || at(o.ready_at) <= at(o.released_at), what + ' is released before it was ready.');
    need(o.released_to === null || rec.personOnFile(data, o.released_to), what + ' was released to a person who is not on file.');
    need(!o.pickup || o.pickup.person === null || rec.personOnFile(data, o.pickup.person), what + ' names a pickup person who is not on file.');
    need(!o.pickup || o.pickup.time !== null || o.pickup.person !== null, what + ' has an empty pickup; a cleared pickup is null.');
    // An odometer does not run backwards: the vehicle's reading is at least every reading taken at a visit,
    // and a later visit never reads less than an earlier one.
    const vehicle = rec.byId(data.vehicles, o.vehicle_id);
    need(o.mileage <= vehicle.mileage, what + ' records more miles than its vehicle has on file.');
    need(!data.orders.some(p => p.vehicle_id === o.vehicle_id && at(p.opened_at) < at(o.opened_at) && p.mileage > o.mileage),
      what + ' records fewer miles than an earlier visit of the same vehicle.');
    const lines = rec.linesOf(data, o.id);
    need(unique(lines.map(x => x.line.id)), what + ' uses a line ID more than once; a line ID is unique within its order.');
    const byLine = new Map(lines.map(x => [x.line.id, x.line]));
    // Line states against the order state.
    if (o.state !== 'open') need(!lines.some(x => x.line.state === 'in_progress'), what + ' is ' + o.state + ' and cannot have a line in progress.');
    for (const fee of o.fees) need(byLine.has(fee.line_id) && byLine.get(fee.line_id).kind === 'part', what + ' has a restocking fee for a line that is not one of its part lines.');
    const storageDays = rec.entriesOf(data, o.id).filter(e => e.kind === 'storage').reduce((total, e) => total + e.days, 0);
    need(storageDays === o.storage_posted_days, what + ' must count exactly the storage days its ledger charges.');
    need(o.state !== 'open' || o.storage_posted_days === 0, what + ' is open and cannot have storage.');
    const invoices = data.invoices.filter(i => i.order_id === o.id);
    need(invoices.length === (o.state === 'open' ? 0 : 1), what + ' must have exactly one invoice once it is ready, and none before.');
    for (const {line} of lines) {
      for (const other of rec.alternatives(data, o.id, line)) {
        need(!(rec.authorized(line) && rec.authorized(other)), what + ' has both alternatives ' + line.id + ' and ' + other.id + ' authorized.');
      }
    }
  }
}

function validateEstimates(data) {
  const byOrder = new Map();
  for (const e of data.estimates.slice().sort(rec.bySeq)) {
    const what = 'Estimate ' + e.id, order = rec.byId(data.orders, e.order_id);
    need(order, what + ' refers to an unknown repair order.');
    const earlier = byOrder.get(e.order_id) || [];
    need((e.kind === 'initial') === (earlier.length === 0), what + ': the first estimate of an order is the initial one, and only the first.');
    need((e.kind === 'reissue') === (e.supersedes !== null), what + ': a reissue names the revision it supersedes, and only a reissue does.');
    if (e.supersedes !== null) {
      const old = earlier.find(x => x.id === e.supersedes);
      need(old && old.superseded_by === e.id, what + ' must supersede an earlier revision of the same order that names it back.');
    }
    if (e.superseded_by !== null) {
      const next = rec.byId(data.estimates, e.superseded_by);
      need(next && next.order_id === e.order_id && next.supersedes === e.id, what + ' is superseded by a revision that does not supersede it.');
    }
    need(at(e.issued_at) < at(e.valid_until), what + ' must expire after it is issued.');
    need(at(order.opened_at) <= at(e.issued_at), what + ' is issued before its repair order was opened.');
    const ids = new Set(rec.linesOf(data, e.order_id).map(x => x.line.id));
    for (const line of e.lines) {
      const label = 'Line ' + line.id + ' of estimate ' + e.id;
      need(line.kind === 'part' ? line.grade !== undefined && line.part !== null
        : line.grade === undefined && line.special_order === undefined && line.part === null,
      label + ': a part line carries a grade and a parts status, and only a part line does.');
      need(line.alternative_of === undefined || (line.alternative_of !== line.id && ids.has(line.alternative_of)),
        label + ' names an alternative that is not another line of its order.');
      need(!line.replaced || (e.superseded_by !== null && !rec.authorized(line)), label + ' can be replaced only by a reissue, and only while not authorized.');
      need(e.superseded_by === null || line.replaced || rec.authorized(line), label + ' belongs to a superseded revision and was not authorized, so it is replaced.');
      need(!line.return_parts || (line.kind === 'part' && rec.authorized(line)), label + ' can ask for replaced parts only as an authorized part line.');
      need((line.state === 'in_progress' || line.state === 'completed') === (line.started_at !== null), label + ' must record its start exactly when work has started.');
      need((line.state === 'completed') === (line.completed_at !== null), label + ' must record its completion exactly when it is completed.');
    }
    byOrder.set(e.order_id, [...earlier, e]);
  }
}

function validateCoverage(data) {
  const keys = new Set();
  for (const c of data.coverage) {
    const what = 'Coverage record ' + c.id, order = rec.byId(data.orders, c.order_id);
    need(order && rec.findLine(data, c.order_id, c.line_id), what + ' refers to an unknown repair-order line.');
    need((c.state === 'approved') === (c.approved_cents !== null), what + ' must state an approved amount exactly when it is approved.');
    const key = c.order_id + '|' + c.line_id + '|' + (c.payer.kind === 'shop_warranty' ? 'shop_warranty' : c.payer.kind + '|' + c.payer.reference);
    need(!keys.has(key), what + ' repeats a payer on the same line; one record holds a payer\'s current decision.');
    keys.add(key);
    need((c.payer.kind === 'shop_warranty') === (c.warranty_of !== null), what + ': a shop-warranty record names the earlier repair it relies on, and only it does.');
    if (c.warranty_of !== null) {
      const prior = rec.byId(data.orders, c.warranty_of.order_id);
      need(prior && prior.id !== c.order_id && prior.vehicle_id === order.vehicle_id && rec.findLine(data, prior.id, c.warranty_of.line_id),
        what + ' relies on a line that is not an earlier repair of the same vehicle.');
    }
  }
}

function validateLedger(data) {
  for (const invoice of data.invoices) {
    const what = 'Invoice ' + invoice.id, order = rec.byId(data.orders, invoice.order_id);
    need(order && order.state !== 'open', what + ' belongs to a repair order that is not ready.');
    need(unique(invoice.lines.map(l => l.line_id)), what + ' lists a line more than once.');
    for (const row of invoice.lines) {
      const found = rec.findLine(data, order.id, row.line_id);
      need(found && found.line.state === 'completed' && found.line.amount_cents === row.amount_cents && found.estimate.id === row.estimate_id,
        what + ' must list completed lines of its order at their estimated amounts.');
    }
    const completed = rec.liveLines(data, order.id).filter(x => x.line.state === 'completed');
    need(completed.length === invoice.lines.length, what + ' must list every completed line of its order.');
    const total = invoice.lines.reduce((sum, l) => sum + l.amount_cents, 0) + invoice.fees.filter(f => !f.waived).reduce((sum, f) => sum + f.amount_cents, 0);
    need(total === invoice.total_cents, what + ' totals ' + invoice.total_cents + ' but its lines and fees add up to ' + total + '.');
    const charges = data.ledger_entries.filter(e => e.order_id === invoice.order_id && e.kind === 'invoice');
    need(charges.length === 1 && charges[0].amount_cents === invoice.total_cents, what + ' must be charged to the ledger exactly once, at its total.');
  }
  const shape = {
    invoice: ['charge', 'shop'], storage: ['charge', 'shop'], online_payment: ['payment', 'customer'], counter_payment: ['payment', 'customer'],
    deposit: ['payment', 'customer'], remittance: ['payment', 'payer']
  };
  for (const e of data.ledger_entries) {
    const what = 'Ledger entry ' + e.id;
    need(rec.byId(data.orders, e.order_id), what + ' refers to an unknown repair order.');
    if (shape[e.kind]) need(e.type === shape[e.kind][0] && e.source === shape[e.kind][1], what + ' has a kind that does not fit its type and source.');
    else need(e.type === e.kind && e.source !== 'shop' && !(e.kind === 'refund' && e.source === 'payer'), what + ' has a kind that does not fit its type and source.');
    need((e.source === 'payer') === (e.payer_reference !== null), what + ' must carry a payer reference exactly when a payer is its source.');
    need(e.payment_method_id === null || (e.kind === 'online_payment' && rec.byId(data.payment_methods, e.payment_method_id)), what + ' names a payment method that is not saved on the account.');
    need((e.kind === 'storage') === (e.days !== null), what + ' must count days exactly when it is a storage charge.');
    need(e.kind !== 'storage' || e.amount_cents === e.days * data.policy.storage_daily_rate_cents, what + ' must charge its days at the daily storage rate.');
    need(e.type === 'charge' || e.amount_cents > 0, what + ' must move a positive amount.');
  }
}

// Notices and receipts point at records. A pointer to a record that does not
// exist is rejected; event and request IDs belong to Core and are not resolved.
function validateActivity(data) {
  const known = {vehicle_id: data.vehicles, appointment_id: data.appointments, order_id: data.orders, estimate_id: data.estimates,
    slot_id: data.slots, previous_slot_id: data.slots, coverage_id: data.coverage, entry_id: data.ledger_entries,
    invoice_id: data.invoices, payment_method_id: data.payment_methods};
  for (const row of [...data.notices, ...data.receipts]) {
    for (const [key, value] of Object.entries(row.refs)) {
      if (known[key] && value !== null) need(rec.byId(known[key], value), 'Activity record ' + row.id + ' refers to unknown ' + key.replace('_id', '').replace('_', ' ') + ' ' + value + '.');
    }
  }
}

function validateSeed(ctx, data) {
  references(ctx, data);
  need(unique(objects(data)), 'Record IDs must be unique across the whole account.');
  const seqs = rec.SEQUENCED.flatMap(name => data[name].map(row => row.seq));
  need(unique(seqs), 'Sequence numbers must be unique across appointments, orders, estimates, coverage, invoices, ledger entries, notices and receipts.');
  need(seqs.every(seq => seq < data.counters.next_seq), 'The next sequence number must be greater than every sequence already used.');
  validateShop(data);
  validateCatalog(data);
  validateAppointments(data);
  validateEstimates(data);
  validateOrders(data);
  validateCoverage(data);
  validateLedger(data);
  validateActivity(data);
}

module.exports = {validateSeed, records, objects, references: () => []};
