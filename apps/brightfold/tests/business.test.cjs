'use strict';

// App-only business tests (no shared runtime). Run: npm test
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {session, FIXTURES, local, wf, dc, plugin} = require('./harness.cjs');

const root = path.resolve(__dirname, '..');
const denied = /No (order|quote|address) "[^"]*" is available to this customer/;
const price = q => q.terms.price.total_cents;
// Compare text independent of checkout line endings (core.autocrlf on Windows).
const lf = file => fs.readFileSync(path.join(root, file), 'utf8').replace(/\r\n/g, '\n');
const addBook = (s, effective, rates) => s.data.pricebooks.push({...structuredClone(s.data.pricebooks[0]), id: 'pb-test', revision: 9,
  effective_at: effective, rates: {...s.data.pricebooks[0].rates, ...rates}});
const SEEDS = ['data/evaluation.json', 'fixtures/minimal.json', 'fixtures/delay.json', 'fixtures/boundary.json', 'fixtures/new-customer.json'];
const HEADINGS = ['Tops', 'Bottoms', 'Full body', 'Household', 'Accessories'];
// Every string in a seed with its path, for the text checks below.
function* strings(value, at = '') {
  if (typeof value === 'string') yield [at, value];
  else if (Array.isArray(value)) for (const [i, v] of value.entries()) yield* strings(v, at + '[' + i + ']');
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) yield* strings(v, at ? at + '.' + k : k);
}

// ------------------------------------------------------------------ fixtures

test('four replaceable smoke fixtures: two services, two bags, the full Dry Cleaning list, two detergents, the window schedule', () => {
  const prefs = {minimal: [null, 'unset'], delay: ['hypoallergenic', 'saved'], boundary: ['scented', 'saved'], newCustomer: [null, 'unset']};
  // Every window of the schedule (one standard, three Priority) for pickups Nov 25-30 and returns Nov 25-Dec 4, plus each fixture's past windows.
  const windows = {minimal: 70, delay: 70, boundary: 71, newCustomer: 64};
  const orders = {minimal: 6, delay: 6, boundary: 6, newCustomer: 0};
  for (const name of Object.keys(FIXTURES)) {
    const s = session(name);
    const seed = s.data;
    const account = s.call('account.get');
    assert.deepEqual([account.account.preferred_detergent, account.preference.status], prefs[name]);
    assert.equal(seed.services.length, 2);
    const dry = seed.services.find(x => x.id === 'dry_clean');
    assert.deepEqual(dry.categories.map(c => c.label), HEADINGS);
    assert.equal(seed.items.filter(i => i.service_id === 'dry_clean' && i.id in seed.pricebooks[0].rates).length, 22, name + ': the current Dry Cleaning list has 22 items');
    assert.deepEqual(seed.items.filter(i => i.service_id === 'wash_fold').map(i => i.label), ['Full bag', 'Flex bag']);
    assert.deepEqual(seed.services.find(x => x.id === 'wash_fold').care_options, ['scented', 'hypoallergenic']);
    assert.equal(seed.slots.length, windows[name], name + ' windows');
    assert.equal(seed.service_areas.length, 66);
    assert.equal(s.call('orders.list').orders.length, orders[name], name + ' customer orders');
    assert.equal(account.addresses.length, name === 'newCustomer' ? 0 : 2);
    assert.deepEqual(s.call('session.get').session, {status: 'signed_out', since: null}, name + ' opens signed out');
    s.validate();
  }
  // Each fixture is reproduced byte-for-byte by the generator.
  const {outputs} = require('../data/generate.cjs');
  for (const [file, text] of Object.entries(outputs())) assert.equal(lf(file), text, file + ' is stale');
});

test('catalog, preferences and window availability are read-only and explicit', () => {
  const s = session('boundary');
  const catalog = s.call('catalog.get');
  assert.equal(catalog.pricebook.id, 'pb-2026-05-05');
  const r = catalog.pricebook.rates;
  assert.deepEqual([r.bag, r.flex_bag, r.shirt, r.pants, r.casual_dress, r.coat, r.suit, r.comforter, r.tablecloth, r.tie_scarf], [7500, 4500, 595, 1595, 2295, 3495, 3290, 4995, 2995, 695]);
  assert.equal(r.sheets_blanket, undefined, 'Sheets/Blanket is a 2025 item');
  assert.deepEqual(catalog.pricebook.fees, {pickup_delivery_cents: 1495, service_cents: 0, rush_cents: 995, minimum_order_cents: 3000, priority_window_cents: 495});
  assert.equal('late_cancellation_fee_cents' in catalog.pricebook, false, 'no cancellation fee in the price book');
  assert.deepEqual(catalog.services.map(x => [x.id, x.turnaround_days, x.rush?.turnaround_days ?? null]), [['wash_fold', [3, 4], 1], ['dry_clean', [3, 4], null]]);
  assert.ok(catalog.service_areas.some(a => a.city === 'San Mateo') && catalog.provider.service_area === 'San Francisco Bay Area');
  assert.deepEqual([catalog.policy.quote_valid_minutes, catalog.policy.pickup_cutoff_hours, catalog.policy.cancellation_fee_cents, catalog.policy.priority_window_fee_cents], [15, 2, 0, 495]);
  const slots = Object.fromEntries(s.call('slots.list').slots.map(x => [x.id, x]));
  assert.equal(slots['pickup-1125-2000-2200'].availability, 'closed');
  assert.equal(slots['pickup-1126-1900-2000'].availability, 'full');
  assert.equal(slots['pickup-1127-1900-2000'].remaining, 1);
  assert.equal(slots['pickup-1127-1900-2000'].booking_cutoff_at, '2026-11-27T17:00:00-08:00');
  assert.deepEqual(['pickup-1127-1900-2000', 'pickup-1127-2000-2100', 'pickup-1127-2000-2200', 'pickup-1127-2100-2200'].map(id => [slots[id].type, slots[id].capacity]),
    [['priority', 1], ['priority', 1], ['standard', 3], ['priority', 1]]);
  assert.ok(!slots['pickup-1103-2000-2200'], 'ended windows are not listed');
  s.clock(local(27, '17:00'));
  assert.equal(s.call('slots.list', {kind: 'pickup'}).slots.find(x => x.id === 'pickup-1127-1900-2000').availability, 'past_cutoff');
  assert.equal(s.call('slots.list', {kind: 'pickup'}).slots.find(x => x.id === 'pickup-1127-2000-2200').availability, 'available');
  assert.ok(s.call('slots.list', {kind: 'return'}).slots.every(x => x.kind === 'return'));
});

// ---------------------------------------------------------------- W1 quotes

test('W1: a quote is itemized, bound to owner/action/pricebook, expires in 15 minutes and holds no capacity', () => {
  const s = session();
  const before = s.remaining('pickup-1126-2000-2200');
  const q = s.quote('create', dc({shirt: 2, coat: 1}, 'pickup-1126-2000-2200', 'return-1129-2000-2200'));
  assert.equal(s.remaining('pickup-1126-2000-2200'), before, 'quotes do not reserve');
  assert.deepEqual([q.account_id, q.action, q.order_id, q.created_at, q.expires_at], ['acct-ada', 'create', null, '2026-11-25T10:00:00-08:00', '2026-11-25T10:15:00-08:00']);
  assert.deepEqual(q.terms.price.lines.map(l => [l.item, l.label, l.quantity, l.unit_cents, l.amount_cents]), [['shirt', 'All Shirts', 2, 595, 1190], ['coat', 'Coat', 1, 3495, 3495]]);
  assert.deepEqual(q.terms.price.fees.map(l => [l.item, l.amount_cents]), [['pickup_delivery', 1495]]);
  assert.deepEqual([q.terms.price.subtotal_cents, price(q), q.terms.price.pricebook_id, q.terms.price.pricebook_revision, q.terms.price_basis], [4685, 6180, 'pb-2026-05-05', 8, 'current_rates']);
  assert.deepEqual([q.terms.address.line1, q.terms.address.city, q.terms.pickup.slot_id, q.terms.return.slot_id], ['18 Bobbin Lane', 'Alameda', 'pickup-1126-2000-2200', 'return-1129-2000-2200']);
  // Standard turnaround 3–4 days: the earliest return is the evening three days after the pickup date.
  assert.deepEqual([q.terms.pickup.cutoff_at, q.terms.earliest_return_at, q.terms.service.turnaround_days, q.terms.rush], ['2026-11-26T18:00:00-08:00', '2026-11-29T00:00:00-08:00', [3, 4], false]);
  assert.deepEqual(q.terms.cancellation, {fee_cents: 0, available_until: 'pickup'});
  // Wash & Fold back the next evening is a rush: Full bag $75 + rush $9.95 + pickup & delivery $14.95, either detergent.
  const rush = s.quote('create', wf(1, 'hypoallergenic', 'pickup-1126-2000-2200', 'return-1127-2000-2200'));
  assert.deepEqual([price(rush), rush.terms.rush, rush.terms.earliest_return_at, rush.terms.standard_return_at], [9990, true, '2026-11-27T00:00:00-08:00', '2026-11-29T00:00:00-08:00']);
  // Three or four days later it is the standard turnaround, with no rush fee; a Flex bag is $45.
  assert.equal(price(s.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1129-2000-2200'))), 8995);
  assert.equal(price(s.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1130-2000-2200'))), 8995);
  assert.equal(price(s.quote('create', {...wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1129-2000-2200'), items: [{item: 'flex_bag', quantity: 1}]})), 5995);
  // A 1-hour Priority Window adds the Priority Window fee, for the pickup and for the return.
  const priority = s.quote('create', wf(1, 'scented', 'pickup-1126-1900-2000', 'return-1129-2100-2200'));
  assert.deepEqual([priority.terms.pickup.type, priority.terms.return.type, priority.terms.price.fees.map(l => [l.item, l.label, l.amount_cents])],
    ['priority', 'priority', [['priority_pickup', 'Priority Window (pickup)', 495], ['priority_return', 'Priority Window (return)', 495], ['pickup_delivery', 'Pickup & delivery', 1495]]]);
  assert.equal(price(priority), 7500 + 495 + 495 + 1495);
});

test('W1: fees are itemized from the price book: minimum-order top-up, next-day rush, Priority Window, pickup & delivery; the invoice repeats them', () => {
  const s = session();
  const small = s.quote('create', dc({skirt: 1}, 'pickup-1126-2000-2200', 'return-1129-2000-2200'));
  assert.deepEqual(small.terms.price.fees.map(l => [l.item, l.label, l.amount_cents]), [['minimum_order', 'Minimum order top-up', 1805], ['pickup_delivery', 'Pickup & delivery', 1495]]);
  assert.equal(price(small), 4495);
  // Household items from the list are priced per item like garments.
  const linens = s.quote('create', dc({tablecloth: 1, napkin: 8}, 'pickup-1126-2000-2200', 'return-1130-2000-2200'));
  assert.deepEqual(linens.terms.price.lines.map(l => [l.label, l.amount_cents]), [['Tablecloth', 2995], ['Napkin', 8 * 695]]);
  const s2 = session('boundary');
  s2.data.pricebooks[0].fees.service_cents = 500;
  const q = s2.quote('create', wf(1, 'scented', 'pickup-1127-1900-2000', 'return-1128-2000-2200', 'addr-theo-home'));
  assert.deepEqual(q.terms.price.fees.map(l => l.item), ['rush', 'priority_pickup', 'pickup_delivery', 'service_fee']);
  const order = s2.confirm(q).order;
  for (const [at, status] of [[local(27, '19:30'), 'picked_up'], [local(28, '08:00'), 'cleaning'], [local(28, '15:00'), 'ready'], [local(28, '19:40'), 'dispatched'], [local(28, '20:10'), 'delivered']]) {
    s2.event(at, 'order.progress', {order_id: order.id, status});
  }
  const invoice = s2.data.invoices.find(i => i.order_id === order.id);
  assert.deepEqual([invoice.lines.map(l => l.item), invoice.total_cents], [['bag', 'rush', 'priority_pickup', 'pickup_delivery', 'service_fee'], 7500 + 995 + 495 + 1495 + 500]);
});

test('W1: a booking address outside the cities BrightFold serves is rejected', () => {
  const s = session();
  s.data.addresses.find(a => a.id === 'addr-ada-home').city = 'Sacramento';
  s.rejects(() => s.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1129-2000-2200')), /BrightFold does not serve Sacramento/);
  assert.throws(() => s.validate(), /outside the service area/);
});

test('W1: unsupported care, items, quantities, addresses and windows are rejected without side effects', () => {
  const s = session('boundary');
  const ok = wf(1, 'scented', 'pickup-1127-1900-2000', 'return-1128-2000-2200', 'addr-theo-home');
  const cases = [
    [{...dc({shirt: 1}, 'pickup-1127-2000-2200', 'return-1130-2000-2200', 'addr-theo-home'), care: 'hypoallergenic'}, /takes no detergent/],
    [{...ok, care: null}, /Choose scented or hypoallergenic/],
    [{...ok, care: 'fragrance_free'}, /Choose scented or hypoallergenic/],
    [{...ok, items: [{item: 'shirt', quantity: 1}]}, /not offered by Wash & Fold/],
    [{...ok, items: [{item: 'bag', quantity: 1}, {item: 'bag', quantity: 2}]}, /appears twice/],
    [dc({sheets_blanket: 1}, 'pickup-1127-2000-2200', 'return-1130-2000-2200', 'addr-theo-home'), /Sheets\/Blanket is not offered under the price book in effect/],
    [{...ok, service_id: 'ironing'}, /Unknown service/],
    [{...ok, address_id: 'addr-wren-home'}, denied],
    [{...ok, pickup_slot_id: 'pickup-1125-2000-2200'}, /closed by BrightFold/],
    [{...ok, pickup_slot_id: 'pickup-1126-1900-2000'}, /is full/],
    [{...ok, pickup_slot_id: 'return-1128-2000-2200'}, /valid pickup window/],
    [{...ok, return_slot_id: 'return-1127-2000-2200'}, /before the earliest return time .*the day after pickup, with next-day rush/],
    [{...dc({shirt: 1}, 'pickup-1127-2000-2200', 'return-1129-2000-2200', 'addr-theo-home')}, /before the earliest return time .*3 days after the pickup date, the lower end of the 3–4 day turnaround/],
    [(({return_slot_id, ...rest}) => rest)(ok), /Missing choice: return_slot_id/]
  ];
  for (const [choices, pattern] of cases) s.rejects(() => s.quote('create', choices), pattern);
  s.clock(local(27, '17:00'));
  s.rejects(() => s.quote('create', ok), /past its booking cutoff/);
  s.rejects(() => s.quote('create', ok, 'order-005'), /cannot target an existing order/);
});

// ---------------------------------------------------------------- W2 booking

test('W2: confirming a valid quote books one order, two coupled reservations and one notice, then consumes the quote', () => {
  const s = session();
  const q = s.quote('create', wf(2, 'hypoallergenic', 'pickup-1126-2000-2200', 'return-1127-2000-2200'));
  const notices = s.data.notices.length;
  const {order, quote} = s.confirm(q);
  assert.deepEqual([order.status, order.price.total_cents, order.accepted_quote_id, quote.consumed_by], ['scheduled', 2 * 7500 + 995 + 1495, q.id, order.id]);
  assert.equal('late_cancellation_fee_cents' in order, false);
  assert.deepEqual(order.reservations.map(r => [r.leg, r.slot_id, r.status]), [['pickup', 'pickup-1126-2000-2200', 'reserved'], ['return', 'return-1127-2000-2200', 'reserved']]);
  assert.equal(s.data.notices.length, notices + 1);
  assert.equal(s.data.notices.at(-1).type, 'booked');
  assert.deepEqual([s.remaining('pickup-1126-2000-2200'), s.remaining('return-1127-2000-2200')], [2, 2]);
  s.rejects(() => s.confirm(q), /already used/);
});

test('W2: wrong-action, foreign, expired and price-changed quotes are rejected and preserve state', () => {
  const s = session();
  const q = s.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1127-2000-2200'));
  s.rejects(() => s.confirm(q, 'update'), /is for "create", not "update"/);
  s.rejects(() => s.confirm(q, 'cancel'), /is for "create", not "cancel"/);
  const foreign = session('boundary');
  foreign.rejects(() => foreign.call('orders.create', {quote_id: 'quote-008'}), denied);
  for (const [at, accepted] of [['10:14:59', true], ['10:15:00', false], ['10:15:01', false]]) {
    const t = session();
    const quote = t.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1127-2000-2200'));
    t.clock('2026-11-25T' + at + '-08:00');
    if (accepted) assert.equal(t.confirm(quote).order.status, 'scheduled');
    else t.rejects(() => t.confirm(quote), /expired at Wed, Nov 25, 10:15 AM \(2026-11-25T10:15:00-08:00\)/);
  }
  const p = session();
  addBook(p, '2026-11-25T10:05:00-08:00', {bag: 8000});
  const old = p.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1127-2000-2200'));
  p.clock('2026-11-25T10:06:00-08:00');
  p.rejects(() => p.confirm(old), /quoted terms changed \(price\)/);
  assert.equal(price(p.quote('create', wf(1, 'scented', 'pickup-1126-2000-2200', 'return-1127-2000-2200'))), 8000 + 995 + 1495);
});

test('W2: two confirmations for the final place cannot both succeed; the loser leaves no order or reservation', () => {
  const s = session('boundary');
  const choices = wf(1, 'scented', 'pickup-1127-1900-2000', 'return-1129-2000-2200', 'addr-theo-home');
  const first = s.quote('create', choices);
  const second = s.quote('create', choices);
  s.confirm(first);
  const orders = s.data.orders.length;
  s.rejects(() => s.confirm(second), /pickup window pickup-1127-1900-2000 is full/);
  assert.equal(s.data.orders.length, orders);
  assert.deepEqual([s.remaining('pickup-1127-1900-2000'), s.remaining('return-1129-2000-2200')], [0, 0]);
});

// ------------------------------------------------------------- W3 amendments

test('W3: time and care changes keep the accepted price after a pricebook update; quantity and service changes use current rates', () => {
  const s = session();
  addBook(s, '2026-11-25T10:05:00-08:00', {bag: 2500, shirt: 1100});
  s.clock('2026-11-25T10:06:00-08:00');
  // order-004: one Full bag picked up in the 7–8 PM Priority Window, back the next evening with rush (7500 + 995 + 495 + 1495).
  assert.equal(s.order('order-004').price.total_cents, 10485);
  let order = s.change('order-004', {return_slot_id: 'return-1127-2000-2200'});
  assert.deepEqual([order.price.total_cents, order.history.at(-1).price_basis], [10485, 'accepted_price']);
  // A return after the standard turnaround keeps the accepted rates but drops the rush fee.
  order = s.change('order-004', {return_slot_id: 'return-1128-2000-2200'});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [9490, 'pb-2026-05-05', 'accepted_rates']);
  assert.match(s.data.notices.at(-1).body, /window fees now come to \$4\.95 \(next-day rush and Priority Windows\), so the total is \$94\.90 \(was \$104\.85\)/);
  order = s.change('order-004', {care: 'hypoallergenic'});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [9490, 'pb-2026-05-05', 'accepted_price']);
  assert.match(s.data.notices.at(-1).body, /Detergent changed to hypoallergenic/);
  order = s.change('order-004', {items: [{item: 'bag', quantity: 2}]});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [2 * 2500 + 495 + 1495, 'pb-test', 'current_rates']);
  order = s.change('order-004', {service_id: 'dry_clean', items: [{item: 'shirt', quantity: 2}], care: null});
  assert.deepEqual([order.price.subtotal_cents, order.price.total_cents], [2200, 3000 + 495 + 1495]);
  s.rejects(() => s.quote('update', {address_id: 'addr-ada-studio'}, 'order-004'), /address of an existing order cannot be changed/);
  s.rejects(() => s.quote('update', {care: null}, 'order-004'), /Choose a change/);
});

test('W3: a pickup move must keep an eligible return or replace it in the same amendment; released windows stay in history', () => {
  const s = session();
  s.rejects(() => s.quote('update', {pickup_slot_id: 'pickup-1126-1900-2000'}, 'order-004'), /Choose a later return window in the same change/);
  const order = s.change('order-004', {pickup_slot_id: 'pickup-1126-1900-2000', return_slot_id: 'return-1127-2000-2200'});
  assert.deepEqual(order.reservations.map(r => [r.slot_id, r.status, r.end_reason]), [
    ['pickup-1125-1900-2000', 'released', 'customer_change'], ['return-1126-2000-2200', 'released', 'customer_change'],
    ['pickup-1126-1900-2000', 'reserved', null], ['return-1127-2000-2200', 'reserved', null]]);
  assert.equal(s.remaining('pickup-1125-1900-2000'), 1);
});

test('W3: pickup cutoff immediately before, exactly at and after the boundary', () => {
  // order-004 is picked up in the 7–8 PM Priority Window, so its cutoff is 5 PM.
  for (const [at, pickupAllowed] of [['16:59:59', true], ['17:00:00', false], ['17:00:01', false]]) {
    const s = session();
    s.clock('2026-11-25T' + at + '-08:00');
    const move = {pickup_slot_id: 'pickup-1126-2000-2200', return_slot_id: 'return-1127-2000-2200'};
    if (pickupAllowed) s.change('order-004', move);
    else {
      s.rejects(() => s.quote('update', move, 'order-004'), /pickup cutoff .* has passed/);
      assert.equal(s.change('order-004', {return_slot_id: 'return-1127-2000-2200'}).choices.return_slot_id, 'return-1127-2000-2200');
    }
  }
});

test('W3: cancellation is free at any time before pickup, before and after the cutoff; the $0.00 record and releases happen once', () => {
  for (const at of ['16:59:59', '17:00:00', '17:00:01', '19:20:00']) {
    const s = session();
    s.clock('2026-11-25T' + at + '-08:00');
    const q = s.quote('cancel', undefined, 'order-004');
    assert.deepEqual(q.terms, {action: 'cancel', account_id: 'acct-ada', order_id: 'order-004', order_revision: 1, fee_cents: 0,
      releases: ['order-004-r1', 'order-004-r2'], accepted_total_cents: 10485});
    assert.deepEqual(s.call('orders.get', {order_id: 'order-004'}).options.cancellation_fee_cents, 0);
    const {order, invoice} = s.confirm(q);
    assert.deepEqual([order.status, invoice.kind, invoice.total_cents, invoice.simulated, invoice.lines.map(l => [l.item, l.label, l.amount_cents])],
      ['cancelled', 'cancellation', 0, true, [['cancellation', 'Cancellation, no charge', 0]]]);
    assert.match(invoice.label, /Nothing was charged/);
    assert.deepEqual([order.history.at(-1).type, order.history.at(-1).fee_cents], ['cancelled', 0]);
    assert.match(s.data.notices.at(-1).body, /There is no cancellation charge/);
    assert.ok(order.reservations.every(r => r.status === 'released' && r.end_reason === 'cancelled'));
    assert.equal(s.remaining('pickup-1125-1900-2000'), 1);
    s.rejects(() => s.quote('cancel', undefined, 'order-004'), /only available before pickup/);
  }
  // A cancellation quote taken before the cutoff is still valid after it: the terms do not change.
  const s = session();
  s.clock('2026-11-25T16:59:59-08:00');
  const early = s.quote('cancel', undefined, 'order-004');
  s.clock('2026-11-25T17:05:00-08:00');
  assert.equal(s.confirm(early).invoice.total_cents, 0);
  // Not one cancellation in any seed charges anything.
  for (const file of SEEDS) {
    const seed = JSON.parse(lf(file));
    for (const invoice of seed.invoices.filter(i => i.kind === 'cancellation')) assert.equal(invoice.total_cents, 0, file + ' ' + invoice.id);
    assert.doesNotMatch(lf(file), /late_cancellation|Late cancellation|after_cutoff/, file);
  }
});

test('W3: a provider-closed pickup allows free cancellation or a time-only rebooking at the accepted price after the cutoff', () => {
  const s = session('boundary');
  s.clock(local(25, '18:30'));
  addBook(s, local(25, '17:00'), {bag: 2500});
  assert.deepEqual(s.call('orders.get', {order_id: 'order-005'}).needs_rebooking, ['pickup']);
  assert.equal(s.quote('cancel', undefined, 'order-005').terms.fee_cents, 0);
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1128-2000-2200'}, 'order-005'), /Choose a new pickup window/);
  s.rejects(() => s.quote('update', {items: [{item: 'bag', quantity: 2}], pickup_slot_id: 'pickup-1127-2000-2200', return_slot_id: 'return-1128-2000-2200'}, 'order-005'), /Not allowed now: items/);
  s.rejects(() => s.quote('update', {pickup_slot_id: 'pickup-1127-2000-2200'}, 'order-005'), /later return window in the same change/);
  const order = s.change('order-005', {pickup_slot_id: 'pickup-1127-2000-2200', return_slot_id: 'return-1128-2000-2200'});
  assert.deepEqual([order.price.total_cents, order.history.at(-1).price_basis], [9990, 'accepted_price']);
  assert.deepEqual(order.reservations.map(r => r.status), ['disrupted', 'released', 'reserved', 'reserved']);
  // The replacement establishes its own cutoff (6 PM for the 8–10 PM window).
  s.clock(local(27, '17:59'));
  assert.ok(s.call('orders.get', {order_id: 'order-005'}).options.changeable.includes('pickup_slot_id'));
  s.clock(local(27, '18:00'));
  assert.deepEqual(s.call('orders.get', {order_id: 'order-005'}).options.changeable, ['return_slot_id']);
  assert.equal(s.quote('cancel', undefined, 'order-005').terms.fee_cents, 0);
});

test('W3: after pickup only the return window can change before dispatch; dispatched orders are locked', () => {
  const s = session();
  s.event(local(25, '19:30'), 'order.progress', {order_id: 'order-004', status: 'picked_up'});
  s.rejects(() => s.quote('cancel', undefined, 'order-004'), /only available before pickup/);
  s.rejects(() => s.quote('update', {care: 'hypoallergenic'}, 'order-004'), /only the return window can change/);
  s.change('order-004', {return_slot_id: 'return-1127-2000-2200'});
  s.event(local(26, '08:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(27, '15:00'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1128-2000-2200'}, 'order-004'), /dispatched and can no longer be changed/);
});

test('W3: an amendment quote is invalidated when the order changes before confirmation', () => {
  const s = session();
  const q = s.quote('update', {return_slot_id: 'return-1201-2000-2200'}, 'order-005');
  s.event(local(25, '10:05'), 'slot.close', {slot_id: 'return-1130-2000-2200', reason: 'van_maintenance'});
  s.rejects(() => s.confirm(q), /changed after this quote \(revision 1 → 2\)/);
  assert.equal(s.change('order-005', {return_slot_id: 'return-1201-2000-2200'}).history.at(-1).type, 'amended');
});

// ------------------------------------------------------------- W4 provider events

test('W4: pickup, delay, failed and successful rebooking, closure, final rebooking, dispatch and exactly one invoice', () => {
  const s = session();
  s.event('2026-11-25T19:00:00-08:00', 'order.progress', {order_id: 'order-004', status: 'picked_up'}, 'brightfold-pickup-004');
  let order = s.order('order-004');
  assert.deepEqual([order.status, order.reservations[0].status, s.data.notices.at(-1).type], ['picked_up', 'fulfilled', 'picked_up']);
  s.event('2026-11-26T10:00:00-08:00', 'order.delay', {order_id: 'order-004', earliest_return_at: '2026-11-27T18:00:00-08:00', reason: 'provider_delay'}, 'brightfold-delay-004');
  order = s.order('order-004');
  assert.deepEqual([order.status, order.reservations[1].status, order.reservations[1].end_reason], ['picked_up', 'disrupted', 'provider_delay']);
  assert.deepEqual(s.call('orders.get', {order_id: 'order-004'}).needs_rebooking, ['return']);
  assert.match(s.data.notices.at(-1).body, /Earliest return is now Fri, Nov 27, 6:00 PM/);
  s.clock(local(26, '10:05'));
  s.rejects(() => s.change('order-004', {return_slot_id: 'return-1126-1900-2000'}), /before the earliest return time/);
  s.clock(local(26, '10:10'));
  // The Nov 27 7–8 PM Priority Window adds its fee for the return.
  assert.equal(s.change('order-004', {return_slot_id: 'return-1127-1900-2000'}).price.total_cents, 10485 + 495);
  s.event(local(26, '11:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(27, '11:30'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event('2026-11-27T12:00:00-08:00', 'slot.close', {slot_id: 'return-1127-1900-2000', reason: 'provider_closure'}, 'brightfold-close-1127-1900');
  assert.equal(s.data.notices.at(-1).type, 'window_closed');
  s.rejects(() => s.event(local(27, '12:10'), 'order.progress', {order_id: 'order-004', status: 'dispatched'}), /requires a valid confirmed return reservation/);
  s.clock(local(27, '12:20'));
  // The same evening's standard 8–10 PM window: the accepted price without the return's Priority Window fee.
  assert.equal(s.change('order-004', {return_slot_id: 'return-1127-2000-2200'}).price.total_cents, 10485);
  s.event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.event(local(27, '20:15'), 'order.progress', {order_id: 'order-004', status: 'delivered'});
  order = s.order('order-004');
  assert.deepEqual(order.reservations.filter(r => r.leg === 'return').map(r => [r.slot_id, r.status]), [
    ['return-1126-2000-2200', 'disrupted'], ['return-1127-1900-2000', 'disrupted'], ['return-1127-2000-2200', 'fulfilled']]);
  const invoices = s.data.invoices.filter(i => i.order_id === 'order-004');
  assert.equal(invoices.length, 1);
  assert.deepEqual([invoices[0].kind, invoices[0].total_cents, invoices[0].simulated, invoices[0].lines.map(l => [l.item, l.amount_cents])],
    ['service', 10485, true, [['bag', 7500], ['rush', 995], ['priority_pickup', 495], ['pickup_delivery', 1495]]]);
  assert.match(invoices[0].label, /No payment was requested or taken/);
  s.rejects(() => s.event(local(27, '20:30'), 'order.progress', {order_id: 'order-004', status: 'delivered'}), /Invalid custody transition/);
});

test('W4: custody transitions are ordered and windows are start-inclusive, end-exclusive', () => {
  const s = session();
  const step = (at, status, order = 'order-004') => s.event(at, 'order.progress', {order_id: order, status});
  s.rejects(() => step(local(25, '12:00'), 'cleaning'), /Invalid custody transition scheduled → cleaning/);
  s.rejects(() => step('2026-11-25T18:59:59-08:00', 'picked_up'), /has not started/);
  s.rejects(() => step('2026-11-25T20:00:00-08:00', 'picked_up'), /has ended/);
  step('2026-11-25T19:00:00-08:00', 'picked_up');
  s.rejects(() => step(local(25, '19:05'), 'ready'), /picked_up → ready/);
  s.rejects(() => s.event(local(25, '19:10'), 'order.delay', {order_id: 'order-005', earliest_return_at: local(30, '18:00'), reason: 'x'}), /after pickup and before dispatch/);
  s.rejects(() => s.event(local(25, '19:10'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(25, '23:00'), reason: 'x'}), /later than both now and the current earliest/);
  step(local(26, '08:00'), 'cleaning');
  step(local(26, '15:00'), 'ready');
  step(local(26, '19:40'), 'dispatched');
  s.rejects(() => s.event(local(26, '19:41'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(28, '18:00'), reason: 'x'}), /is dispatched/);
  s.rejects(() => step('2026-11-26T19:59:59-08:00', 'delivered'), /has not started/);
  s.rejects(() => step('2026-11-26T22:00:00-08:00', 'delivered'), /has ended/);
  s.rejects(() => s.event(local(26, '19:42'), 'slot.close', {slot_id: 'pickup-1103-2000-2200', reason: 'x'}), /Only a future window/);
  assert.throws(() => plugin.applyEvent({binding: s.binding, virtual_now: local(26, '19:43'), role: 'agent'}, structuredClone(s.data),
    {event_id: 'x', at: local(26, '19:43'), operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'delivered'}}), /applied by Infra/);
});

test('W4: closing a window held by a dispatched order is rejected as a whole, leaving co-reservations intact', () => {
  const s = session();
  const other = s.confirm(s.quote('create', wf(1, 'scented', 'pickup-1125-2000-2200', 'return-1126-2000-2200'))).order.id;
  s.event(local(25, '19:30'), 'order.progress', {order_id: 'order-004', status: 'picked_up'});
  s.event(local(26, '08:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(26, '15:00'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event(local(26, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.rejects(() => s.event(local(26, '19:45'), 'slot.close', {slot_id: 'return-1126-2000-2200', reason: 'route_closure'}), /dispatched order order-004/);
  assert.equal(s.order(other).reservations[1].status, 'reserved');
  s.event(local(26, '19:46'), 'slot.close', {slot_id: 'pickup-1127-2000-2200', reason: 'route_closure'});
  assert.equal(s.order('order-005').reservations[0].status, 'disrupted');
  s.rejects(() => s.event(local(26, '19:47'), 'slot.close', {slot_id: 'pickup-1127-2000-2200', reason: 'again'}), /already closed/);
});

test('W4: a delay that still fits the reserved window keeps it; the delayed fixture starts with a return to rebook', () => {
  const s = session('delay');
  assert.deepEqual(s.call('orders.get', {order_id: 'order-003'}).needs_rebooking, ['return']);
  // Three Full bags picked up in a Priority Window; rebooked three days later, so the rush fee goes away.
  const order = s.change('order-003', {return_slot_id: 'return-1126-2000-2200'});
  assert.deepEqual([order.price.total_cents, order.history.at(-1).price_basis], [3 * 7500 + 495 + 1495, 'accepted_rates']);
  const t = session();
  t.change('order-004', {return_slot_id: 'return-1127-2000-2200'});
  t.event(local(25, '19:30'), 'order.progress', {order_id: 'order-004', status: 'picked_up'});
  t.event(local(25, '21:00'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(27, '08:00'), reason: 'late_start'});
  const moved = t.order('order-004');
  assert.deepEqual(moved.reservations.find(r => r.id === moved.return_reservation_id).status, 'reserved');
  assert.equal(moved.provider_earliest_return_at, local(27, '08:00'));
  assert.match(t.data.notices.at(-1).body, /still works/);
});

// ------------------------------------------------------------ website sign-in

test('website: the site opens signed out; Log in checks the demo credentials; Log out ends the session; passwords never leave the App', () => {
  const s = session('minimal', {seed: require('../data/evaluation.json'), binding: require('../data/evaluation.binding.json'),
    clock: require('../data/generate.cjs').EVALUATION_CLOCK});
  assert.deepEqual(s.call('session.get'), {session: {status: 'signed_out', since: null}, registered: true, customer: null});
  s.rejects(() => s.call('session.sign_in', {email: 'lena.ortiz@example.com', password: 'wrong-password'}), /do not match a BrightFold account/);
  s.rejects(() => s.call('session.sign_in', {email: 'someone@example.com', password: 'brightfold-demo'}), /do not match/);
  s.rejects(() => s.call('session.sign_in', {email: '', password: ''}), /Enter your email and password/);
  const signedIn = s.call('session.sign_in', {email: ' Lena.Ortiz@Example.com ', password: 'brightfold-demo'});
  assert.deepEqual(signedIn, {session: {status: 'signed_in', since: '2026-12-31T22:00:00-08:00'}, registered: true, customer: {name: 'Lena Ortiz', email: 'lena.ortiz@example.com'}});
  const account = s.call('account.get').account;
  assert.deepEqual(account, {id: 'acct-lena', name: 'Lena Ortiz', email: 'lena.ortiz@example.com', phone: '(415) 555-0123', preferred_detergent: 'hypoallergenic',
    registered_at: '2024-12-29T20:05:00-08:00', registered: true});
  for (const tool of ['account.get', 'session.get', 'catalog.get']) assert.doesNotMatch(JSON.stringify(s.call(tool)), /password|salt|login/, tool);
  s.rejects(() => s.call('account.sign_up', {first_name: 'Lena', last_name: 'Ortiz', email: 'lena2@example.com', password: 'another-pass',
    address: {line1: '1 Pier', city: 'San Francisco', postal_code: '94110'}}), /already has a BrightFold account \(l•••@example\.com\)\. Log in instead/);
  assert.deepEqual(s.call('session.sign_out').session, {status: 'signed_out', since: '2026-12-31T22:00:00-08:00'});
  assert.equal(s.call('session.sign_out').session.status, 'signed_out', 'signing out twice is harmless');
  // The business tools act for the bound customer whatever the website session: the PALE binding decides.
  assert.equal(s.call('orders.list').orders.length, s.data.orders.length);
});

test('website: Sign up registers a first-time customer with a served address, then Log in works and bookings use the new address', () => {
  const s = session('newCustomer');
  assert.deepEqual(s.call('session.get'), {session: {status: 'signed_out', since: null}, registered: false, customer: null});
  s.rejects(() => s.call('session.sign_in', {email: 'noor@example.com', password: 'whatever-1'}), /do not match/);
  const form = {first_name: 'Noor', last_name: 'Haddad', email: 'noor.haddad@example.com', password: 'linen-closet-9', phone: '(415) 555-0186',
    address: {line1: '480 Juniper Walk', city: 'San Francisco', postal_code: '94117', instructions: 'Ring the top bell.'}};
  for (const [patch, pattern] of [[{first_name: ' '}, /first and last name/], [{email: 'noor@'}, /valid email/], [{password: 'short'}, /8 to 128 characters/],
    [{phone: 'call me'}, /valid phone number/], [{address: {...form.address, line1: ''}}, /street address/], [{address: {...form.address, postal_code: '9411'}}, /5-digit ZIP/],
    [{address: {...form.address, city: 'Sacramento'}}, /BrightFold does not serve Sacramento/]]) {
    s.rejects(() => s.call('account.sign_up', {...form, ...patch}), pattern);
  }
  const done = s.call('account.sign_up', form);
  assert.deepEqual([done.session.status, done.registered, done.customer, done.account.name, done.account.registered_at],
    ['signed_in', true, {name: 'Noor Haddad', email: 'noor.haddad@example.com'}, 'Noor Haddad', '2026-11-25T10:00:00-08:00']);
  assert.deepEqual(done.address, {id: 'addr-001', account_id: 'acct-noor', label: 'Home', line1: '480 Juniper Walk', city: 'San Francisco', postal_code: '94117', instructions: 'Ring the top bell.'});
  s.rejects(() => s.call('account.sign_up', form), /already has a BrightFold account/);
  s.call('session.sign_out');
  assert.equal(s.call('session.sign_in', {email: 'noor.haddad@example.com', password: 'linen-closet-9'}).session.status, 'signed_in');
  const order = s.confirm(s.quote('create', wf(1, 'hypoallergenic', 'pickup-1126-2000-2200', 'return-1129-2000-2200', 'addr-001'))).order;
  assert.equal(order.choices.address_id, 'addr-001');
});

// ------------------------------------------------------------ isolation & seeds

test('isolation: foreign records are indistinguishable from missing ones, and an unbound account is denied', () => {
  const s = session('boundary');
  assert.ok(!s.call('orders.list').orders.some(o => o.id === 'order-007'));
  assert.ok(s.call('notices.list').notices.every(n => n.account_id === 'acct-theo'));
  for (const [fn, label] of [[() => s.call('orders.get', {order_id: 'order-007'}), 'order-007'], [() => s.call('orders.get', {order_id: 'order-999'}), 'order-999']]) {
    s.rejects(fn, new RegExp('No order "' + label + '" is available to this customer'));
  }
  s.rejects(() => s.call('notices.list', {order_id: 'order-007'}), denied);
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1130-2000-2200'}, 'order-007'), denied);
  s.rejects(() => s.quote('cancel', undefined, 'order-007'), denied);
  s.rejects(() => s.call('orders.update', {quote_id: 'quote-008'}), denied);
  // The neighbour's demo password signs nobody in: the website session is the bound customer's only.
  s.rejects(() => s.call('session.sign_in', {email: 'wren.calder@example.com', password: 'brightfold-demo'}), /do not match/);
  const stranger = session('boundary', {binding: require('../fixtures/delay.binding.json')});
  for (const tool of ['account.get', 'orders.list', 'catalog.get', 'session.get']) stranger.rejects(() => stranger.call(tool), /outside this session binding/);
});

test('seed validation rejects future, inconsistent or foreign records', () => {
  const mutations = [
    [d => { d.orders[0].history.at(-1).at = '2026-12-01T00:00:00-08:00'; }, /at or before the current virtual time/],
    [d => { d.orders[0].status = 'ready'; }, /custody history/],
    [d => { d.invoices[0].total_cents += 1; }, /arithmetic/],
    [d => { d.slots.find(x => x.id === 'pickup-1125-1900-2000').capacity = 0; }, /overbooked/],
    [d => { d.notices[0].type = 'amended'; }, /no matching order history/],
    [d => { Object.assign(d.slots.find(x => x.id === 'pickup-1127-2000-2200'), {closed: true, closure: {at: '2026-11-25T09:00:00-08:00', reason: 'x'}}); }, /holds a closed window/],
    [d => { d.slots[0].type = 'express'; }, /standard window or a Priority Window/],
    [d => { d.quotes[0].expires_at = '2026-11-02T12:20:00-08:00'; }, /15 minutes/],
    [d => { const p = d.orders[3].price; p.lines[0].unit_cents = 7000; p.lines[0].amount_cents = 7000; p.subtotal_cents = 7000;
      p.total_cents = 7000 + p.fees.reduce((n, f) => n + f.amount_cents, 0); }, /last accepted quote/],
    [d => { d.orders[3].price.fees[0].amount_cents += 1; }, /arithmetic/],
    [d => { delete d.pricebooks[0].fees; }, /invalid fees/],
    [d => { delete d.pricebooks[0].fees.priority_window_cents; }, /invalid fees/],
    [d => { d.addresses[0].city = 'Fresno'; }, /outside the service area/],
    [d => { d.orders[3].choices.care = null; }, /care option|last accepted/],
    [d => { d.accounts[0].login.password_sha256 = 'not-a-hash'; }, /incomplete sign-in/],
    [d => { d.session = {status: 'logged_in', since: null}; }, /signed_in or signed_out/],
    [d => { d.account_id = 'acct-wren'; }, /outside this session binding/]
  ];
  for (const [mutate, pattern] of mutations) {
    const s = session();
    mutate(s.data);
    assert.throws(() => s.validate(), pattern);
  }
  const b = session('boundary');
  b.data.orders[5].choices.address_id = 'addr-wren-home';
  assert.throws(() => b.validate(), /address belongs to another customer/);
  const n = session('newCustomer');
  n.data.session = {status: 'signed_in', since: '2026-11-25T09:00:00-08:00'};
  assert.throws(() => n.validate(), /signed-in website session needs a registered customer/);
});

// ------------------------------------------------------------------ data

test('the delivered evaluation dataset is the default seed for the Web Host and both MCP connections', () => {
  const manifest = JSON.parse(lf('app.json'));
  const {EVALUATION_CLOCK} = require('../data/generate.cjs');
  assert.deepEqual([manifest.fixtures.seed, manifest.fixtures.binding], ['data/evaluation.json', 'data/evaluation.binding.json']);
  assert.equal(JSON.parse(lf('registry.json')).initial_time, EVALUATION_CLOCK);
  assert.equal(JSON.parse(lf('fixtures/clock.json')).initial_time, EVALUATION_CLOCK);
  const data = require('../data/evaluation.json');
  const dataset = JSON.parse(lf('contribution/dataset.json'));
  assert.equal(dataset.dataset_id, 'brightfold-evaluation');
  assert.equal(dataset.expected_counts.records, plugin.records(data).length);
  assert.match(dataset.transformations.join(' '), /Revised scope .*no cancellation fee.*full Dry Cleaning price list/);
  // Pickups are open at the default clock: the standard and Priority Windows of the next evenings.
  const s = session('minimal', {seed: data, binding: require('../data/evaluation.binding.json'), clock: EVALUATION_CLOCK});
  const open = s.call('slots.list', {kind: 'pickup'}).slots.filter(x => x.bookable);
  assert.ok(open.length >= 20 && open.some(x => x.type === 'standard') && open.some(x => x.type === 'priority'));
  const q = s.quote('create', dc({shirt: 3, pants: 1}, 'pickup-20270101-2000-2200', 'return-20270104-2000-2200', 'addr-lena-home'));
  assert.equal(s.confirm(q).order.status, 'scheduled');
});

test('evaluation history loads under its own clock, rejects an earlier clock and reproduces deterministically', () => {
  const data = require('../data/evaluation.json');
  const binding = require('../data/evaluation.binding.json');
  const {EVALUATION_CLOCK} = require('../data/generate.cjs');
  plugin.validateSeed({binding, virtual_now: EVALUATION_CLOCK}, data);
  assert.throws(() => plugin.validateSeed({binding, virtual_now: '2026-06-01T09:00:00-07:00'}, data), /at or before the current virtual time/);
  const staged = require('../data/evaluation.events.json').events;
  const live = structuredClone(data);
  for (const event of staged) plugin.applyEvent({binding, virtual_now: event.at, role: 'infra'}, live, event);
  plugin.validateSeed({binding, virtual_now: staged.at(-1).at}, live);
  assert.equal(live.orders.at(-1).status, 'delivered');
});

test('an early Task start sees no future records; later provider activity replays as staged events', () => {
  const {evaluation} = require('../data/generate.cjs');
  const full = require('../data/evaluation.json');
  const T = '2025-09-15T12:00:00-07:00';
  const slice = evaluation(T);
  const binding = slice.binding;
  plugin.validateSeed({binding, virtual_now: T}, slice.data);
  const stamps = d => [...d.quotes.map(q => q.created_at), ...d.orders.flatMap(o => o.history.map(h => h.at)), ...d.notices.map(n => n.at), ...d.invoices.map(i => i.issued_at)];
  assert.ok(stamps(slice.data).every(x => Date.parse(x) <= Date.parse(T)));
  assert.ok(slice.data.pricebooks.every(b => Date.parse(b.effective_at) <= Date.parse(T)));
  assert.ok(slice.staged.length > 0);
  const live = structuredClone(slice.data);
  for (const event of slice.staged) plugin.applyEvent({binding, virtual_now: event.at, role: 'infra'}, live, event);
  const blocked = new Set(slice.deferred.map(d => d.action?.order).filter(Boolean));
  const strip = o => o.history.map(({invoice_id, ...h}) => h);
  let compared = 0;
  for (const order of live.orders) {
    const later = full.orders.find(o => o.id === order.id);
    if (order.status !== later.status) continue;
    assert.deepEqual(strip(order), strip(later), order.id + ' replays to the same history');
    compared++;
  }
  assert.ok(compared >= slice.data.orders.length - blocked.size);
});

test('public catalog: every real price point is published by a recorded observation while its price book is in effect', () => {
  const catalog = require('../data/catalog.cjs');
  const data = require('../data/evaluation.json');
  assert.deepEqual(data.pricebooks, catalog.PRICEBOOKS);
  assert.deepEqual(data.services, catalog.SERVICES);
  assert.deepEqual(data.items, catalog.ITEMS);
  assert.deepEqual(data.service_areas, catalog.SERVICE_AREAS);
  const label = Object.fromEntries(Object.entries(catalog.FIELD_LABEL).map(([k, v]) => [v, k]));
  catalog.PRICEBOOKS.forEach((book, i) => {
    const end = catalog.PRICEBOOKS[i + 1] ? Date.parse(catalog.PRICEBOOKS[i + 1].effective_at) : Infinity;
    const inEffect = catalog.OBSERVATIONS.filter(o => Date.parse(o.observed_at) >= Date.parse(book.effective_at) && Date.parse(o.observed_at) < end);
    for (const name of book.provenance.real) {
      const field = label[name];
      const value = field in book.rates ? book.rates[field] : book.fees[field];
      assert.ok(inEffect.some(o => catalog.mapped(o)[field] === value), book.id + ': ' + name + ' is not published while it is in effect');
    }
    for (const name of book.provenance.synthetic.filter(n => label[n] && label[n] !== 'priority_window_cents')) assert.ok(!inEffect.some(o => label[name] in catalog.mapped(o)), book.id + ': ' + name + ' is published but marked synthetic');
    // Rinse names no Priority Window amount, so that fee is synthetic in every book.
    assert.ok(book.provenance.synthetic.includes('Priority Window fee'), book.id);
  });
  // Observations carry their source URL and the hash of what was fetched; customer content is excluded.
  for (const o of catalog.OBSERVATIONS) assert.ok(/^https:\/\/www\.rinse\.com\//.test(o.url) && /^[0-9a-f]{64}$/.test(o.sha256), o.id);
  assert.match(catalog.SOURCES.excluded, /Customer reviews, testimonials/);
  // The R08 / live FAQ term the App follows: no cancellation penalties.
  assert.equal(catalog.OBSERVATIONS.find(o => o.id === 'live-faq').values.cancellation_penalty, false);
});

test('public catalog: the Dry Cleaning list is the published one — 22 items, their names, headings and prices', () => {
  const catalog = require('../data/catalog.cjs');
  const latest = catalog.OBSERVATIONS.filter(o => o.values.dry_cleaning_categories).at(-1);
  const dry = catalog.SERVICES.find(s => s.id === 'dry_clean');
  const current = catalog.PRICEBOOKS.at(-1);
  // The latest list with headings (the market page, 2026-02-06) gives every item's name and heading, in its order.
  const published = Object.entries(latest.values.dry_cleaning_categories).flatMap(([heading, list]) => Object.keys(list).map(name => [name, heading]));
  const items = catalog.ITEMS.filter(i => i.service_id === 'dry_clean');
  const shown = items.filter(i => i.id in current.rates).map(i => [i.label, dry.categories.find(c => c.id === i.category).label]);
  assert.equal(published.length, 22);
  assert.deepEqual(shown, published);
  assert.deepEqual(dry.categories.map(c => c.label), HEADINGS);
  const byLabel = Object.fromEntries(items.map(i => [i.label, i]));
  assert.deepEqual([byLabel.Pants.category, byLabel['Casual Dress'].category, byLabel.Coat.category, byLabel['Jacket/Blazer'].category], ['bottoms', 'full_body', 'full_body', 'tops']);
  // Today's prices of all 22 are the live pricing endpoint's (2026-12-09).
  const live = catalog.mapped(catalog.OBSERVATIONS.find(o => o.id === 'live-api-94103'));
  for (const item of items.filter(i => i.id in current.rates)) assert.equal(current.rates[item.id], live[item.id], item.label);
  // Sheets/Blanket is one 2025 item; the list split it into Sheets and Blanket in January 2026.
  for (const book of catalog.PRICEBOOKS) {
    const split = Date.parse(book.effective_at) >= Date.parse('2026-01-29T00:00:00Z');
    assert.equal('sheets_blanket' in book.rates, !split && book.revision > 1, book.id);
    assert.equal('sheets' in book.rates && 'blanket' in book.rates, split, book.id);
  }
  assert.equal(catalog.PRICEBOOKS.length, 8);
});

test('collector: the excerpt kept of a page reads back to the same values (city list, both bags and the price list with its headings)', () => {
  const {cityValues, embeddedCategories} = require('../data/collect.cjs');
  // Page text in the market page's own layout (public facts; no customer content).
  const page = 'Per Pound $ 3.49 / lb Rinse Repeat $ 59 / bag* Priced per item, with a $30 Minimum Order, from: All Shirts $ 5.95 Pants $ 15.95 Dry Cleaning process ' +
    'Simply choose your bag and schedule a pickup. Full bag: For bigger loads. Fits 2+ laundry baskets. Flex bag: For lighter loads. Fits 1 laundry basket. See pricing & details ' +
    'Dry Cleaning Pricing Tops All Shirts $ 5.95 Polo $ 5.95 Bottoms Pants $ 13.95 Full body Coat $ 24.95 Household Bath Mat $ 5.00 Sheets/Blanket $ 15.00 Accessories Napkin $ 1.00 Why you’ll love it ' +
    'Rush Delivery for Wash & Fold orders for an additional fee of $9.95 Standard turnaround is 3–4 days Hang Dry and Dry Cleaning cannot be rushed ' +
    'We pick up and deliver 7 days a week between 8pm and 10pm. Cities we serve in the San Francisco Bay Area Alameda Dry cleaning / Laundry Daly City Dry cleaning / Laundry ' +
    'San Francisco Dry cleaning / Laundry About San Francisco';
  const fromPage = cityValues(page);
  assert.deepEqual(fromPage.values.cities_served, ['Alameda', 'Daly City', 'San Francisco']);
  assert.equal(fromPage.values.per_bag_sizes_listed, true);
  assert.deepEqual(fromPage.values.dry_cleaning_categories, {Tops: {'All Shirts': 595, Polo: 595}, Bottoms: {Pants: 1395}, 'Full body': {Coat: 2495},
    Household: {'Bath Mat': 500, 'Sheets/Blanket': 1500}, Accessories: {Napkin: 100}});
  const fromExcerpt = cityValues(fromPage.excerpts.join('\n') + '\n');
  assert.deepEqual(fromExcerpt.values, fromPage.values);
  assert.deepEqual(fromExcerpt.excerpts, fromPage.excerpts);
  // From 2025 the page draws the list from data it embeds; that list reads the same way.
  const html = '<script>window.list = [{"label": "Tops", "items": [{"name": "All Shirts", "price": {"amount": "5.95"}}]}, {"label": "Household", "items": [{"name": "Bath mat", "price": "6.95"}]}];</script>';
  assert.equal(embeddedCategories(html), 'Price list by category: Tops: All Shirts $5.95 | Household: Bath mat $6.95.');
  assert.deepEqual(cityValues(embeddedCategories(html)).values.dry_cleaning_categories, {Tops: {'All Shirts': 595}, Household: {'Bath mat': 695}});
});

test('public facts keep their published names: detergents, turnaround, windows, plan rate and source links; private data stays synthetic', () => {
  const catalog = require('../data/catalog.cjs');
  const firstPerBag = catalog.OBSERVATIONS.find(o => o.values.wash_fold_per_bag_cents?.full).observed_at;
  for (const book of catalog.PRICEBOOKS) {
    const planRate = catalog.OBSERVATIONS.some(o => o.values.wash_fold_plan_per_bag_cents === book.rates.bag && Date.parse(o.observed_at) < Date.parse(firstPerBag));
    assert.deepEqual([book.provenance.publisher, book.provenance.url.startsWith('https://www.rinse.com/')], ['Rinse', true], book.id);
    if (Date.parse(book.effective_at) < Date.parse(firstPerBag)) {
      assert.ok(planRate, book.id + ': the Full bag should be a published plan rate');
      assert.equal(book.provenance.conditions.length, 1, book.id);
      assert.match(book.provenance.conditions[0], new RegExp('^Full bag \\$' + (book.rates.bag / 100).toFixed(2) + ': the Rinse Repeat plan rate per bag'));
    } else assert.equal(book.provenance.conditions, undefined, book.id + ' is priced per bag and needs no condition');
  }
  // R03: Scented (the default) and Hypoallergenic; the market page: "Standard turnaround is 3–4 days".
  assert.deepEqual(catalog.CARE.map(c => [c.id, c.label, c.default]), [['scented', 'Scented', true], ['hypoallergenic', 'Hypoallergenic', false]]);
  assert.deepEqual(catalog.SERVICES.map(s => s.turnaround_days), [[3, 4], [3, 4]]);
  // R04: the standard 8–10 PM window and 1-hour Priority Windows from 7 PM; every seed window is one of them.
  assert.deepEqual(catalog.WINDOWS.map(w => [w.type, w.start, w.end]), [['standard', 20, 22], ['priority', 19, 20], ['priority', 20, 21], ['priority', 21, 22]]);
  const shapes = new Set(catalog.WINDOWS.map(w => w.type + ' ' + w.start + ':00-' + w.end + ':00'));
  for (const file of SEEDS) {
    const seed = JSON.parse(lf(file));
    for (const slot of seed.slots) assert.ok(shapes.has(slot.type + ' ' + Number(slot.start.slice(11, 13)) + ':00-' + Number(slot.end.slice(11, 13)) + ':00'), file + ' ' + slot.id);
    // Rinse's name and links appear only as published facts in the public records' provenance.
    for (const [at, text] of strings(seed)) {
      if (/rinse\.com/.test(text)) assert.match(at, /^(services|pricebooks)\[\d+\]\.provenance\.(url|archive_url)$/, file + ' ' + at);
      if (/\bRinse\b/.test(text)) assert.match(at, /^(services|pricebooks)\[\d+\]\.provenance\.(publisher|conditions\[\d+\])$/, file + ' ' + at);
      if (/@/.test(text)) assert.match(text, /@example\.com$/, file + ' ' + at);
    }
    assert.doesNotMatch(lf(file), /fragrance[_-]free|"standard","fragrance|Trousers|Tops & outerwear|"Dresses"/, file);
  }
});

test('time helpers match the IANA zone, turnaround counts calendar days across DST, and the generated schemas match their source', () => {
  const {localDate, addDays} = require('../src/time.cjs');
  const {earliestReturn} = require('../src/domain.cjs');
  const format = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
  for (let ms = Date.UTC(2025, 0, 1); ms < Date.UTC(2027, 0, 2); ms += 3600000) assert.equal(localDate(ms), format.format(new Date(ms)));
  assert.deepEqual([addDays('2026-02-27', 3), addDays('2026-12-30', 3)], ['2026-03-02', '2027-01-02']);
  // A pickup on Oct 31, 2026 (the clocks go back on Nov 1) can come back from the evening of Nov 3.
  const data = {services: require('../data/catalog.cjs').SERVICES};
  const pickup = {start: '2026-10-31T20:00:00-07:00', end: '2026-10-31T22:00:00-07:00'};
  assert.equal(new Date(earliestReturn(data, 'dry_clean', pickup, null)).toISOString(), new Date('2026-11-03T00:00:00-08:00').toISOString());
  assert.equal(new Date(earliestReturn(data, 'wash_fold', pickup, null)).toISOString(), new Date('2026-11-01T00:00:00-07:00').toISOString());
  const {files} = require('../schemas/build.cjs');
  for (const [file, text] of Object.entries(files)) assert.equal(lf(file), text, file + ' is stale');
});
