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
const addBook = (s, effective, rates) => s.data.pricebooks.push({...structuredClone(s.data.pricebooks[0]), id: 'pb-test', revision: 2,
  effective_at: effective, rates: {...s.data.pricebooks[0].rates, ...rates}});

// ------------------------------------------------------------------ fixtures

test('three replaceable smoke fixtures: one customer, two services, two bags, six garments, two detergents, 30 windows, six orders', () => {
  const prefs = {minimal: [null, 'unset'], delay: ['fragrance_free', 'saved'], boundary: ['standard', 'saved']};
  const windows = {minimal: 30, delay: 30, boundary: 31};
  for (const name of Object.keys(FIXTURES)) {
    const s = session(name);
    const seed = s.data;
    const account = s.call('account.get');
    assert.deepEqual([account.account.preferred_detergent, account.preference.status], prefs[name]);
    assert.equal(seed.services.length, 2);
    assert.equal(seed.services.find(x => x.id === 'dry_clean').items.length, 6);
    assert.deepEqual(seed.services.find(x => x.id === 'wash_fold').items.map(i => i.label), ['Full bag', 'Flex bag']);
    assert.deepEqual(seed.services.find(x => x.id === 'wash_fold').care_options, ['standard', 'fragrance_free']);
    assert.equal(seed.slots.length, windows[name]);
    assert.equal(seed.service_areas.length, 66);
    assert.equal(s.call('orders.list').orders.length, 6, name + ' customer orders');
    assert.equal(account.addresses.length, 2);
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
  assert.deepEqual([catalog.pricebook.rates.bag, catalog.pricebook.rates.flex_bag, catalog.pricebook.rates.shirt, catalog.pricebook.rates.coat], [7500, 4500, 595, 3495]);
  assert.deepEqual(catalog.pricebook.fees, {pickup_delivery_cents: 1495, service_cents: 0, rush_cents: 995, minimum_order_cents: 3000});
  assert.deepEqual(catalog.services.map(x => [x.id, x.turnaround_hours, x.rush?.turnaround_hours ?? null]), [['wash_fold', 72, 24], ['dry_clean', 72, null]]);
  assert.ok(catalog.service_areas.some(a => a.city === 'San Mateo') && catalog.provider.service_area === 'San Francisco Bay Area');
  assert.deepEqual([catalog.policy.quote_valid_minutes, catalog.policy.pickup_cutoff_hours, catalog.policy.late_cancellation_fee_cents], [15, 2, 500]);
  const slots = Object.fromEntries(s.call('slots.list').slots.map(x => [x.id, x]));
  assert.equal(slots['pickup-1125-1800'].availability, 'closed');
  assert.equal(slots['pickup-1126-1800'].availability, 'full');
  assert.equal(slots['pickup-1127-1800'].remaining, 1);
  assert.equal(slots['pickup-1127-1800'].booking_cutoff_at, '2026-11-27T16:00:00-08:00');
  assert.ok(!slots['pickup-1103-1800'], 'ended windows are not listed');
  s.clock(local(27, '16:00'));
  assert.equal(s.call('slots.list', {kind: 'pickup'}).slots.find(x => x.id === 'pickup-1127-1800').availability, 'past_cutoff');
  assert.ok(s.call('slots.list', {kind: 'return'}).slots.every(x => x.kind === 'return'));
});

// ---------------------------------------------------------------- W1 quotes

test('W1: a quote is itemized, bound to owner/action/pricebook, expires in 15 minutes and holds no capacity', () => {
  const s = session();
  const before = s.remaining('pickup-1126-1800');
  const q = s.quote('create', dc({shirt: 2, coat: 1}, 'pickup-1126-1800', 'return-1129-2000'));
  assert.equal(s.remaining('pickup-1126-1800'), before, 'quotes do not reserve');
  assert.deepEqual([q.account_id, q.action, q.order_id, q.created_at, q.expires_at], ['acct-ada', 'create', null, '2026-11-25T10:00:00-08:00', '2026-11-25T10:15:00-08:00']);
  assert.deepEqual(q.terms.price.lines.map(l => [l.item, l.quantity, l.unit_cents, l.amount_cents]), [['shirt', 2, 595, 1190], ['coat', 1, 3495, 3495]]);
  assert.deepEqual(q.terms.price.fees.map(l => [l.item, l.amount_cents]), [['pickup_delivery', 1495]]);
  assert.deepEqual([q.terms.price.subtotal_cents, price(q), q.terms.price.pricebook_id, q.terms.price.pricebook_revision, q.terms.price_basis], [4685, 6180, 'pb-2026-05-05', 5, 'current_rates']);
  assert.deepEqual([q.terms.address.line1, q.terms.address.city, q.terms.pickup.slot_id, q.terms.return.slot_id], ['18 Bobbin Lane', 'Alameda', 'pickup-1126-1800', 'return-1129-2000']);
  assert.deepEqual([q.terms.pickup.cutoff_at, q.terms.earliest_return_at, q.terms.service.turnaround_hours, q.terms.rush], ['2026-11-26T16:00:00-08:00', '2026-11-29T20:00:00-08:00', 72, false]);
  assert.deepEqual(q.terms.cancellation, {free_until: '2026-11-26T16:00:00-08:00', late_fee_cents: 500});
  // Wash & Fold returned the next day is a rush: Full bag $75 + rush $9.95 + pickup & delivery $14.95, either detergent.
  const rush = s.quote('create', wf(1, 'fragrance_free', 'pickup-1126-1800', 'return-1127-2000'));
  assert.deepEqual([price(rush), rush.terms.rush, rush.terms.earliest_return_at, rush.terms.standard_return_at], [9990, true, '2026-11-27T20:00:00-08:00', '2026-11-29T20:00:00-08:00']);
  // Three days later it is the standard turnaround, with no rush fee; a Flex bag is $45.
  assert.equal(price(s.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1129-2000'))), 8995);
  assert.equal(price(s.quote('create', {...wf(1, 'standard', 'pickup-1126-1800', 'return-1129-2000'), items: [{item: 'flex_bag', quantity: 1}]})), 5995);
});

test('W1: fees are itemized from the price book: minimum-order top-up, next-day rush, pickup & delivery; the invoice repeats them', () => {
  const s = session();
  const small = s.quote('create', dc({skirt: 1}, 'pickup-1126-1800', 'return-1129-2000'));
  assert.deepEqual(small.terms.price.fees.map(l => [l.item, l.label, l.amount_cents]), [['minimum_order', 'Minimum order top-up', 1805], ['pickup_delivery', 'Pickup & delivery', 1495]]);
  assert.equal(price(small), 4495);
  const s2 = session('boundary');
  s2.data.pricebooks[0].fees.service_cents = 500;
  const q = s2.quote('create', wf(1, 'standard', 'pickup-1127-1800', 'return-1128-2000', 'addr-theo-home'));
  assert.deepEqual(q.terms.price.fees.map(l => l.item), ['rush', 'pickup_delivery', 'service_fee']);
  const order = s2.confirm(q).order;
  for (const [at, status] of [[local(27, '18:30'), 'picked_up'], [local(28, '08:00'), 'cleaning'], [local(28, '15:00'), 'ready'], [local(28, '19:40'), 'dispatched'], [local(28, '20:10'), 'delivered']]) {
    s2.event(at, 'order.progress', {order_id: order.id, status});
  }
  const invoice = s2.data.invoices.find(i => i.order_id === order.id);
  assert.deepEqual([invoice.lines.map(l => l.item), invoice.total_cents], [['bag', 'rush', 'pickup_delivery', 'service_fee'], 7500 + 995 + 1495 + 500]);
});

test('W1: a booking address outside the cities BrightFold serves is rejected', () => {
  const s = session();
  s.data.addresses.find(a => a.id === 'addr-ada-home').city = 'Sacramento';
  s.rejects(() => s.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1129-2000')), /BrightFold does not serve Sacramento/);
  assert.throws(() => s.validate(), /outside the service area/);
});

test('W1: unsupported care, items, quantities, addresses and windows are rejected without side effects', () => {
  const s = session('boundary');
  const ok = wf(1, 'standard', 'pickup-1127-1800', 'return-1128-2000', 'addr-theo-home');
  const cases = [
    [{...dc({shirt: 1}, 'pickup-1127-1800', 'return-1129-2000', 'addr-theo-home'), care: 'fragrance_free'}, /takes no detergent/],
    [{...ok, care: null}, /Choose standard or fragrance_free/],
    [{...ok, items: [{item: 'shirt', quantity: 1}]}, /not offered by Wash & Fold/],
    [{...ok, items: [{item: 'bag', quantity: 1}, {item: 'bag', quantity: 2}]}, /appears twice/],
    [{...ok, service_id: 'ironing'}, /Unknown service/],
    [{...ok, address_id: 'addr-wren-home'}, denied],
    [{...ok, pickup_slot_id: 'pickup-1125-1800'}, /closed by BrightFold/],
    [{...ok, pickup_slot_id: 'pickup-1126-1800'}, /is full/],
    [{...ok, pickup_slot_id: 'return-1128-2000'}, /valid pickup window/],
    [{...ok, return_slot_id: 'return-1127-2000'}, /before the earliest return time/],
    [(({return_slot_id, ...rest}) => rest)(ok), /Missing choice: return_slot_id/]
  ];
  for (const [choices, pattern] of cases) s.rejects(() => s.quote('create', choices), pattern);
  s.clock(local(27, '16:00'));
  s.rejects(() => s.quote('create', ok), /past its booking cutoff/);
  s.rejects(() => s.quote('create', ok, 'order-005'), /cannot target an existing order/);
});

// ---------------------------------------------------------------- W2 booking

test('W2: confirming a valid quote books one order, two coupled reservations and one notice, then consumes the quote', () => {
  const s = session();
  const q = s.quote('create', wf(2, 'fragrance_free', 'pickup-1126-1800', 'return-1127-2000'));
  const notices = s.data.notices.length;
  const {order, quote} = s.confirm(q);
  assert.deepEqual([order.status, order.price.total_cents, order.accepted_quote_id, quote.consumed_by], ['scheduled', 2 * 7500 + 995 + 1495, q.id, order.id]);
  assert.deepEqual(order.reservations.map(r => [r.leg, r.slot_id, r.status]), [['pickup', 'pickup-1126-1800', 'reserved'], ['return', 'return-1127-2000', 'reserved']]);
  assert.equal(s.data.notices.length, notices + 1);
  assert.equal(s.data.notices.at(-1).type, 'booked');
  assert.deepEqual([s.remaining('pickup-1126-1800'), s.remaining('return-1127-2000')], [1, 1]);
  s.rejects(() => s.confirm(q), /already used/);
});

test('W2: wrong-action, foreign, expired and price-changed quotes are rejected and preserve state', () => {
  const s = session();
  const q = s.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1127-2000'));
  s.rejects(() => s.confirm(q, 'update'), /is for "create", not "update"/);
  s.rejects(() => s.confirm(q, 'cancel'), /is for "create", not "cancel"/);
  const foreign = session('boundary');
  foreign.rejects(() => foreign.call('orders.create', {quote_id: 'quote-008'}), denied);
  for (const [at, accepted] of [['10:14:59', true], ['10:15:00', false], ['10:15:01', false]]) {
    const t = session();
    const quote = t.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1127-2000'));
    t.clock('2026-11-25T' + at + '-08:00');
    if (accepted) assert.equal(t.confirm(quote).order.status, 'scheduled');
    else t.rejects(() => t.confirm(quote), /expired at Wed, Nov 25, 10:15 AM \(2026-11-25T10:15:00-08:00\)/);
  }
  const p = session();
  addBook(p, '2026-11-25T10:05:00-08:00', {bag: 8000});
  const old = p.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1127-2000'));
  p.clock('2026-11-25T10:06:00-08:00');
  p.rejects(() => p.confirm(old), /quoted terms changed \(price\)/);
  assert.equal(price(p.quote('create', wf(1, 'standard', 'pickup-1126-1800', 'return-1127-2000'))), 8000 + 995 + 1495);
});

test('W2: two confirmations for the final place cannot both succeed; the loser leaves no order or reservation', () => {
  const s = session('boundary');
  const choices = wf(1, 'standard', 'pickup-1127-1800', 'return-1128-2000', 'addr-theo-home');
  const first = s.quote('create', choices);
  const second = s.quote('create', choices);
  s.confirm(first);
  const orders = s.data.orders.length;
  s.rejects(() => s.confirm(second), /pickup window pickup-1127-1800 is full/);
  assert.equal(s.data.orders.length, orders);
  assert.equal(s.remaining('pickup-1127-1800'), 0);
});

// ------------------------------------------------------------- W3 amendments

test('W3: time and care changes keep the accepted price after a pricebook update; quantity and service changes use current rates', () => {
  const s = session();
  addBook(s, '2026-11-25T10:05:00-08:00', {bag: 2500, shirt: 1100});
  s.clock('2026-11-25T10:06:00-08:00');
  // order-004: one Full bag, next-day rush (7500 + 995 + 1495).
  let order = s.change('order-004', {return_slot_id: 'return-1127-2000'});
  assert.deepEqual([order.price.total_cents, order.history.at(-1).price_basis], [9990, 'accepted_price']);
  // A return after the standard turnaround keeps the accepted rates but drops the rush fee.
  order = s.change('order-004', {return_slot_id: 'return-1128-2000'});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [8995, 'pb-2026-05-05', 'accepted_rates']);
  assert.match(s.data.notices.at(-1).body, /rush fee no longer applies, so the total is \$89\.95 \(was \$99\.90\)/);
  order = s.change('order-004', {care: 'fragrance_free'});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [8995, 'pb-2026-05-05', 'accepted_price']);
  order = s.change('order-004', {items: [{item: 'bag', quantity: 2}]});
  assert.deepEqual([order.price.total_cents, order.price.pricebook_id, order.history.at(-1).price_basis], [2 * 2500 + 1495, 'pb-test', 'current_rates']);
  order = s.change('order-004', {service_id: 'dry_clean', items: [{item: 'shirt', quantity: 2}], care: null});
  assert.deepEqual([order.price.subtotal_cents, order.price.total_cents], [2200, 3000 + 1495]);
  s.rejects(() => s.quote('update', {address_id: 'addr-ada-studio'}, 'order-004'), /address of an existing order cannot be changed/);
  s.rejects(() => s.quote('update', {care: null}, 'order-004'), /Choose a change/);
});

test('W3: a pickup move must keep an eligible return or replace it in the same amendment; released windows stay in history', () => {
  const s = session();
  s.rejects(() => s.quote('update', {pickup_slot_id: 'pickup-1126-1800'}, 'order-004'), /Choose a later return window in the same change/);
  const order = s.change('order-004', {pickup_slot_id: 'pickup-1126-1800', return_slot_id: 'return-1127-2000'});
  assert.deepEqual(order.reservations.map(r => [r.slot_id, r.status, r.end_reason]), [
    ['pickup-1125-1800', 'released', 'customer_change'], ['return-1126-2000', 'released', 'customer_change'],
    ['pickup-1126-1800', 'reserved', null], ['return-1127-2000', 'reserved', null]]);
  assert.equal(s.remaining('pickup-1125-1800'), 2);
});

test('W3: pickup cutoff immediately before, exactly at and after the boundary', () => {
  for (const [at, pickupAllowed] of [['15:59:59', true], ['16:00:00', false], ['16:00:01', false]]) {
    const s = session();
    s.clock('2026-11-25T' + at + '-08:00');
    const move = {pickup_slot_id: 'pickup-1126-1800', return_slot_id: 'return-1127-2000'};
    if (pickupAllowed) s.change('order-004', move);
    else {
      s.rejects(() => s.quote('update', move, 'order-004'), /pickup cutoff .* has passed/);
      assert.equal(s.change('order-004', {return_slot_id: 'return-1127-2000'}).choices.return_slot_id, 'return-1127-2000');
    }
  }
});

test('W3: cancellation is free before the cutoff and $5 at or after it; the fee record and releases happen once', () => {
  for (const [at, fee, basis] of [['15:59:59', 0, 'before_cutoff'], ['16:00:00', 500, 'after_cutoff'], ['16:00:01', 500, 'after_cutoff']]) {
    const s = session();
    s.clock('2026-11-25T' + at + '-08:00');
    const q = s.quote('cancel', undefined, 'order-004');
    assert.deepEqual([q.terms.fee_cents, q.terms.fee_basis, q.terms.cutoff_at], [fee, basis, '2026-11-25T16:00:00-08:00']);
    const {order, invoice} = s.confirm(q);
    assert.deepEqual([order.status, invoice.kind, invoice.total_cents, invoice.simulated], ['cancelled', 'cancellation', fee, true]);
    assert.ok(order.reservations.every(r => r.status === 'released' && r.end_reason === 'cancelled'));
    assert.equal(s.remaining('pickup-1125-1800'), 2);
    s.rejects(() => s.quote('cancel', undefined, 'order-004'), /only available before pickup/);
  }
  const s = session();
  s.clock('2026-11-25T15:59:59-08:00');
  const early = s.quote('cancel', undefined, 'order-004');
  s.clock('2026-11-25T16:00:00-08:00');
  s.rejects(() => s.confirm(early), /quoted terms changed \(fee_cents, fee_basis\)/);
  assert.equal(s.confirm(s.quote('cancel', undefined, 'order-004')).invoice.total_cents, 500);
});

test('W3: a provider-closed pickup allows free cancellation or a time-only rebooking at the accepted price after the cutoff', () => {
  const s = session('boundary');
  s.clock(local(25, '17:30'));
  addBook(s, local(25, '17:00'), {bag: 2500});
  assert.deepEqual(s.call('orders.get', {order_id: 'order-005'}).needs_rebooking, ['pickup']);
  const free = s.quote('cancel', undefined, 'order-005');
  assert.deepEqual([free.terms.fee_cents, free.terms.fee_basis], [0, 'provider_closed_pickup']);
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1128-2000'}, 'order-005'), /Choose a new pickup window/);
  s.rejects(() => s.quote('update', {items: [{item: 'bag', quantity: 2}], pickup_slot_id: 'pickup-1127-1800', return_slot_id: 'return-1128-2000'}, 'order-005'), /Not allowed now: items/);
  s.rejects(() => s.quote('update', {pickup_slot_id: 'pickup-1127-1800'}, 'order-005'), /later return window in the same change/);
  const order = s.change('order-005', {pickup_slot_id: 'pickup-1127-1800', return_slot_id: 'return-1128-2000'});
  assert.deepEqual([order.price.total_cents, order.history.at(-1).price_basis], [9990, 'accepted_price']);
  assert.deepEqual(order.reservations.map(r => r.status), ['disrupted', 'released', 'reserved', 'reserved']);
  // The replacement establishes its own cutoff.
  s.clock(local(27, '15:59'));
  assert.equal(s.quote('cancel', undefined, 'order-005').terms.fee_cents, 0);
  s.clock(local(27, '16:00'));
  assert.deepEqual([s.quote('cancel', undefined, 'order-005').terms.fee_basis], ['after_cutoff']);
});

test('W3: after pickup only the return window can change before dispatch; dispatched orders are locked', () => {
  const s = session();
  s.event(local(25, '18:30'), 'order.progress', {order_id: 'order-004', status: 'picked_up'});
  s.rejects(() => s.quote('cancel', undefined, 'order-004'), /only available before pickup/);
  s.rejects(() => s.quote('update', {care: 'fragrance_free'}, 'order-004'), /only the return window can change/);
  s.change('order-004', {return_slot_id: 'return-1127-2000'});
  s.event(local(26, '08:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(27, '15:00'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1128-2000'}, 'order-004'), /dispatched and can no longer be changed/);
});

test('W3: an amendment quote is invalidated when the order changes before confirmation', () => {
  const s = session();
  const q = s.quote('update', {return_slot_id: 'return-1201-2000'}, 'order-005');
  s.event(local(25, '10:05'), 'slot.close', {slot_id: 'return-1130-2000', reason: 'van_maintenance'});
  s.rejects(() => s.confirm(q), /changed after this quote \(revision 1 → 2\)/);
  assert.equal(s.change('order-005', {return_slot_id: 'return-1201-2000'}).history.at(-1).type, 'amended');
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
  s.rejects(() => s.change('order-004', {return_slot_id: 'return-1126-1800'}), /before the earliest return time/);
  s.clock(local(26, '10:10'));
  assert.equal(s.change('order-004', {return_slot_id: 'return-1127-1800'}).price.total_cents, 9990);
  s.event(local(26, '11:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(27, '11:30'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event('2026-11-27T12:00:00-08:00', 'slot.close', {slot_id: 'return-1127-1800', reason: 'provider_closure'}, 'brightfold-close-1127-1800');
  assert.equal(s.data.notices.at(-1).type, 'window_closed');
  s.rejects(() => s.event(local(27, '12:10'), 'order.progress', {order_id: 'order-004', status: 'dispatched'}), /requires a valid confirmed return reservation/);
  s.clock(local(27, '12:20'));
  assert.equal(s.change('order-004', {return_slot_id: 'return-1127-2000'}).price.total_cents, 9990);
  s.event(local(27, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.event(local(27, '20:15'), 'order.progress', {order_id: 'order-004', status: 'delivered'});
  order = s.order('order-004');
  assert.deepEqual(order.reservations.filter(r => r.leg === 'return').map(r => [r.slot_id, r.status]), [
    ['return-1126-2000', 'disrupted'], ['return-1127-1800', 'disrupted'], ['return-1127-2000', 'fulfilled']]);
  const invoices = s.data.invoices.filter(i => i.order_id === 'order-004');
  assert.equal(invoices.length, 1);
  assert.deepEqual([invoices[0].kind, invoices[0].total_cents, invoices[0].simulated, invoices[0].lines.map(l => [l.item, l.amount_cents])],
    ['service', 9990, true, [['bag', 7500], ['rush', 995], ['pickup_delivery', 1495]]]);
  assert.match(invoices[0].label, /No payment was requested or taken/);
  s.rejects(() => s.event(local(27, '20:30'), 'order.progress', {order_id: 'order-004', status: 'delivered'}), /Invalid custody transition/);
});

test('W4: custody transitions are ordered and windows are start-inclusive, end-exclusive', () => {
  const s = session();
  const step = (at, status, order = 'order-004') => s.event(at, 'order.progress', {order_id: order, status});
  s.rejects(() => step(local(25, '12:00'), 'cleaning'), /Invalid custody transition scheduled → cleaning/);
  s.rejects(() => step('2026-11-25T17:59:59-08:00', 'picked_up'), /has not started/);
  s.rejects(() => step('2026-11-25T20:00:00-08:00', 'picked_up'), /has ended/);
  step('2026-11-25T18:00:00-08:00', 'picked_up');
  s.rejects(() => step(local(25, '18:05'), 'ready'), /picked_up → ready/);
  s.rejects(() => s.event(local(25, '18:10'), 'order.delay', {order_id: 'order-005', earliest_return_at: local(30, '18:00'), reason: 'x'}), /after pickup and before dispatch/);
  s.rejects(() => s.event(local(25, '18:10'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(26, '19:00'), reason: 'x'}), /later than both now and the current earliest/);
  step(local(26, '08:00'), 'cleaning');
  step(local(26, '15:00'), 'ready');
  step(local(26, '19:40'), 'dispatched');
  s.rejects(() => s.event(local(26, '19:41'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(28, '18:00'), reason: 'x'}), /is dispatched/);
  s.rejects(() => step('2026-11-26T19:59:59-08:00', 'delivered'), /has not started/);
  s.rejects(() => step('2026-11-26T22:00:00-08:00', 'delivered'), /has ended/);
  s.rejects(() => s.event(local(26, '19:42'), 'slot.close', {slot_id: 'pickup-1103-1800', reason: 'x'}), /Only a future window/);
  assert.throws(() => plugin.applyEvent({binding: s.binding, virtual_now: local(26, '19:43'), role: 'agent'}, structuredClone(s.data),
    {event_id: 'x', at: local(26, '19:43'), operation: 'brightfold.order.progress', payload: {order_id: 'order-004', status: 'delivered'}}), /applied by Infra/);
});

test('W4: closing a window held by a dispatched order is rejected as a whole, leaving co-reservations intact', () => {
  const s = session();
  const other = s.confirm(s.quote('create', wf(1, 'standard', 'pickup-1125-1800', 'return-1126-2000'))).order.id;
  for (const [at, status] of [['18:30', 'picked_up']]) s.event(local(25, at), 'order.progress', {order_id: 'order-004', status});
  s.event(local(26, '08:00'), 'order.progress', {order_id: 'order-004', status: 'cleaning'});
  s.event(local(26, '15:00'), 'order.progress', {order_id: 'order-004', status: 'ready'});
  s.event(local(26, '19:30'), 'order.progress', {order_id: 'order-004', status: 'dispatched'});
  s.rejects(() => s.event(local(26, '19:45'), 'slot.close', {slot_id: 'return-1126-2000', reason: 'route_closure'}), /dispatched order order-004/);
  assert.equal(s.order(other).reservations[1].status, 'reserved');
  s.event(local(26, '19:46'), 'slot.close', {slot_id: 'pickup-1127-1800', reason: 'route_closure'});
  assert.equal(s.order('order-005').reservations[0].status, 'disrupted');
  s.rejects(() => s.event(local(26, '19:47'), 'slot.close', {slot_id: 'pickup-1127-1800', reason: 'again'}), /already closed/);
});

test('W4: a delay that still fits the reserved window keeps it; the delayed fixture starts with a return to rebook', () => {
  const s = session('delay');
  assert.deepEqual(s.call('orders.get', {order_id: 'order-003'}).needs_rebooking, ['return']);
  const order = s.change('order-003', {return_slot_id: 'return-1126-1800'});
  assert.equal(order.price.total_cents, 3 * 7500 + 995 + 1495);
  const t = session();
  t.change('order-004', {return_slot_id: 'return-1127-2000'});
  t.event(local(25, '18:30'), 'order.progress', {order_id: 'order-004', status: 'picked_up'});
  t.event(local(25, '21:00'), 'order.delay', {order_id: 'order-004', earliest_return_at: local(27, '08:00'), reason: 'late_start'});
  const moved = t.order('order-004');
  assert.deepEqual(moved.reservations.find(r => r.id === moved.return_reservation_id).status, 'reserved');
  assert.equal(moved.provider_earliest_return_at, local(27, '08:00'));
  assert.match(t.data.notices.at(-1).body, /still works/);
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
  s.rejects(() => s.quote('update', {return_slot_id: 'return-1129-2000'}, 'order-007'), denied);
  s.rejects(() => s.quote('cancel', undefined, 'order-007'), denied);
  s.rejects(() => s.call('orders.update', {quote_id: 'quote-008'}), denied);
  const stranger = session('boundary', {binding: require('../fixtures/delay.binding.json')});
  for (const tool of ['account.get', 'orders.list', 'catalog.get']) stranger.rejects(() => stranger.call(tool), /outside this session binding/);
});

test('seed validation rejects future, inconsistent or foreign records', () => {
  const mutations = [
    [d => { d.orders[0].history.at(-1).at = '2026-12-01T00:00:00-08:00'; }, /at or before the current virtual time/],
    [d => { d.orders[0].status = 'ready'; }, /custody history/],
    [d => { d.invoices[0].total_cents += 1; }, /arithmetic/],
    [d => { d.slots.find(x => x.id === 'pickup-1125-1800').capacity = 0; }, /overbooked/],
    [d => { d.notices[0].type = 'amended'; }, /no matching order history/],
    [d => { Object.assign(d.slots.find(x => x.id === 'pickup-1127-1800'), {closed: true, closure: {at: '2026-11-25T09:00:00-08:00', reason: 'x'}}); }, /holds a closed window/],
    [d => { d.quotes[0].expires_at = '2026-11-02T12:20:00-08:00'; }, /15 minutes/],
    [d => { const p = d.orders[3].price; p.lines[0].unit_cents = 7000; p.lines[0].amount_cents = 7000; p.subtotal_cents = 7000;
      p.total_cents = 7000 + p.fees.reduce((n, f) => n + f.amount_cents, 0); }, /last accepted quote/],
    [d => { d.orders[3].price.fees[0].amount_cents += 1; }, /arithmetic/],
    [d => { delete d.pricebooks[0].fees; }, /invalid fees/],
    [d => { d.addresses[0].city = 'Fresno'; }, /outside the service area/],
    [d => { d.orders[3].choices.care = null; }, /care option|last accepted/],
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
});

// ------------------------------------------------------------------ data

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
    for (const name of book.provenance.synthetic.filter(n => label[n])) assert.ok(!inEffect.some(o => label[name] in catalog.mapped(o)), book.id + ': ' + name + ' is published but marked synthetic');
  });
  // Observations carry their source URL and the hash of what was fetched; customer content is excluded.
  for (const o of catalog.OBSERVATIONS) assert.ok(/^https:\/\/www\.rinse\.com\//.test(o.url) && /^[0-9a-f]{64}$/.test(o.sha256), o.id);
  assert.match(catalog.SOURCES.excluded, /Customer reviews, testimonials/);
});

test('collector: the excerpt kept of a page reads back to the same values (city list and both bags included)', () => {
  const {cityValues} = require('../data/collect.cjs');
  // Page text in the market page's own layout (public facts; no customer content).
  const page = 'Per Pound $ 3.49 / lb Rinse Repeat $ 59 / bag* Priced per item, with a $30 Minimum Order, from: All Shirts $ 5.95 Pants $ 15.95 Dry Cleaning process ' +
    'Simply choose your bag and schedule a pickup. Full bag: For bigger loads. Fits 2+ laundry baskets. Flex bag: For lighter loads. Fits 1 laundry basket. See pricing & details ' +
    'Rush Delivery for Wash & Fold orders for an additional fee of $9.95 Standard turnaround is 3–4 days Hang Dry and Dry Cleaning cannot be rushed ' +
    'We pick up and deliver 7 days a week between 8pm and 10pm. Cities we serve in the San Francisco Bay Area Alameda Dry cleaning / Laundry Daly City Dry cleaning / Laundry ' +
    'San Francisco Dry cleaning / Laundry About San Francisco';
  const fromPage = cityValues(page);
  assert.deepEqual(fromPage.values.cities_served, ['Alameda', 'Daly City', 'San Francisco']);
  assert.equal(fromPage.values.per_bag_sizes_listed, true);
  const fromExcerpt = cityValues(fromPage.excerpts.join('\n') + '\n');
  assert.deepEqual(fromExcerpt.values, fromPage.values);
  assert.deepEqual(fromExcerpt.excerpts, fromPage.excerpts);
});

test('public catalog: a Full bag taken from the subscription-plan rate says so; the window schedule and seed text are as documented', () => {
  const catalog = require('../data/catalog.cjs');
  const firstPerBag = catalog.OBSERVATIONS.find(o => o.values.wash_fold_per_bag_cents?.full).observed_at;
  for (const book of catalog.PRICEBOOKS) {
    const planRate = catalog.OBSERVATIONS.some(o => o.values.wash_fold_plan_per_bag_cents === book.rates.bag && Date.parse(o.observed_at) < Date.parse(firstPerBag));
    if (Date.parse(book.effective_at) < Date.parse(firstPerBag)) {
      assert.ok(planRate, book.id + ': the Full bag should be a published plan rate');
      assert.equal(book.provenance.conditions.length, 1, book.id);
      assert.match(book.provenance.conditions[0], new RegExp('^Full bag \\$' + (book.rates.bag / 100).toFixed(2) + ': the mirrored service\'s subscription-plan rate per bag'));
    } else assert.equal(book.provenance.conditions, undefined, book.id + ' is priced per bag and needs no condition');
  }
  // Two-hour windows at 6–8 PM (approved proposal) and 8–10 PM (the published hours), as data/README.md → Windows says.
  const hours = catalog.OBSERVATIONS.filter(o => o.values.service_hours).map(o => o.values.service_hours.join('-'));
  assert.deepEqual([...new Set(hours)], ['20-22']);
  for (const file of ['data/evaluation.json', 'fixtures/minimal.json', 'fixtures/delay.json', 'fixtures/boundary.json']) {
    const seed = JSON.parse(lf(file));
    for (const slot of seed.slots) assert.ok(['18:00-20:00', '20:00-22:00'].includes(slot.start.slice(11, 16) + '-' + slot.end.slice(11, 16)), file + ' ' + slot.id);
    // The seed names BrightFold only; the mirrored service is "the mirrored service" (a laundry "rinse cycle" is not a name).
    assert.doesNotMatch(lf(file), /Rinse|rinse\.com/, file);
  }
});

test('time helpers match the IANA zone and the generated schemas match their source', () => {
  const {localDate} = require('../src/time.cjs');
  const format = new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit'});
  for (let ms = Date.UTC(2025, 0, 1); ms < Date.UTC(2027, 0, 2); ms += 3600000) assert.equal(localDate(ms), format.format(new Date(ms)));
  const {files} = require('../schemas/build.cjs');
  for (const [file, text] of Object.entries(files)) assert.equal(lf(file), text, file + ' is stale');
});
