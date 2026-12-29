'use strict';
// Stallway's rules, with every amount written out. Prices are the fixture's; the sums were worked out from the stores' terms.
const test = require('node:test'), assert = require('node:assert/strict');
const {shop, refused, tools} = require('./harness.cjs');
const catalog = {products: require('../data/catalog/products.json'), stores: require('../data/catalog/stores.json'), reviews: require('../data/catalog/reviews.json')};
const PILLOW = 'whipstitch-edge-decorative-throw-pillow.grey-with-red-whipstitch', LAMP = 'mid-century-modern-glass-globe-ceiling-pendant.gold', SANDAL = 'mens-elliott-flip-flop.black-leather.9';
const RUNNER = 'polypropylene-rug.grey.3ft11inx5ft11in', NECKLACE = '10k-white-gold-diamond-twist-pendant-necklace', EARRINGS = 'womens-diamond-cut-hardwire-threader-drop-earrings.rose-gold-over-sterling-silver', CLOCK = 'round-battery-operated-vintage-decorative-wall-clock', DESK = 'mid-century-desk', DRESSER = 'eastport-industrial-wood-dresser';
const at = (day, time = '10:00:00') => day + 'T' + time + '-06:00';
const buy = (s, store, extra = {}) => { const p = s.call('checkout.preview', {id: store, ...extra}); return {preview: p, order: s.call('checkout.place', {id: store, quote_id: p.quote_id, ...extra})}; };
let track = 0; const ship = (s, order, when, extra = {}) => s.event('order.shipped', {order: {order_id: order}, carrier: 'Quill Express', tracking_number: 'QX TEST ' + (++track), ...extra}, when);
const land = (s, parcel, when) => s.event('parcel.scanned', {parcel: {parcel_id: parcel}, status: 'delivered', place: 'Chicago, IL'}, when);
const order = (s, id) => s.call('orders.get', {id}).order, wallet = (s, name) => s.call('account.get').credit.find(w => w.wallet === name)?.balance_cents ?? 0;

test('the bag is priced per store: shipping, free threshold, tax and total to the cent', () => {
  const s = shop(), bag = s.call('bag.get'), by = id => bag.stores.find(x => x.store_id === id);
  assert.deepEqual(bag.stores.map(x => x.store_id), ['dovecote', 'lumenwright', 'field-ferrule']); assert.equal(bag.item_count, 4);
  // 2 x 24.99 = 49.98, over the 40.00 threshold; 6.25% of 49.98 is 3.12375. The lamp, 175.99, is over 100.00; the sandals, 25.50, are 49.50 short of 75.00.
  assert.deepEqual(by('dovecote').money, {items_cents: 4998, discount_cents: 0, shipping_cents: 0, oversize_fee_cents: 0, tax_rate_percent: 6.25, tax_cents: 312, total_cents: 5310, store_credit_cents: 0, stallway_credit_cents: 0, card_cents: 5310}); assert.equal(by('dovecote').free_shipping_away_cents, null);
  assert.equal(by('lumenwright').money.total_cents, 17599 + 0 + 1100); assert.equal(by('lumenwright').free_shipping_away_cents, null);
  assert.equal(by('field-ferrule').money.total_cents, 2550 + 795 + 159); assert.equal(by('field-ferrule').free_shipping_away_cents, 4950);
  assert.equal(bag.total_cents, 5310 + 18699 + 3504);
});
test('tax follows the state the parcel goes to; shipping is never taxed', () => {
  const s = shop(), total = address_id => s.call('checkout.preview', {id: 'field-ferrule', address_id}).money;
  assert.deepEqual([total('adr-home').tax_cents, total('adr-mateo').tax_cents, total('adr-hana').tax_cents, total('adr-mom').tax_cents], [159, 0, 102, 128]);
  assert.equal(total('adr-mateo').total_cents, 2550 + 795);
});
test('only the cheapest shipping method becomes free', () => {
  const s = shop(); s.call('bag.add', {id: LAMP, quantity: 1}); const p = s.call('checkout.preview', {id: 'lumenwright'});
  assert.deepEqual(p.methods.map(m => [m.method_id, m.price_cents, m.free]), [['standard', 0, true], ['express', 2400, false]]); assert.equal(s.call('checkout.preview', {id: 'lumenwright', method_id: 'express'}).money.shipping_cents, 2400);
});
test('a discount can push the bag back under the free-shipping threshold', () => {
  const s = shop({edit: d => { d.bag = {lines: [{variant_id: CLOCK, quantity: 3, added_at: d.bag.lines[0].added_at, seen_price_cents: 2099}, {variant_id: 'farmhouse-decor-wall-clock-and-mail-storage', quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 9697}], codes: []}; }});
  assert.equal(s.call('checkout.preview', {id: 'mirrorworks'}).money.shipping_cents, 0); // 3 x 20.99 + 96.97 = 159.94, free from 150.00; 15% less is 135.95
  s.event('store.code_issued', {store_id: 'mirrorworks', code: {code: 'TICK15', description: '15% off', kind: 'percent', value: 15, min_subtotal_cents: 0, starts_at: null, ends_at: null, first_order_only: false, once: true, excludes_sale: false}});
  assert.equal(s.call('bag.apply_code', {id: 'mirrorworks', code: 'tick15 '}).discount_cents, 2399);
  const m = s.call('checkout.preview', {id: 'mirrorworks'}).money; assert.deepEqual([m.discount_cents, m.shipping_cents, m.tax_cents, m.total_cents], [2399, 1600, 850, 13595 + 1600 + 850]);
});
test('codes: amount, minimum, first order, one use, expiry, wrong store, removal', () => {
  const s = shop(); assert.equal(s.call('bag.apply_code', {id: 'dovecote', code: 'pairup'}).discount_cents, 800);
  assert.equal(s.call('bag.get').stores[0].money.total_cents, 4198 + 262);
  refused(s, 'no_change', () => s.call('bag.apply_code', {id: 'dovecote', code: 'PAIRUP'})); refused(s, 'code_unknown', () => s.call('bag.apply_code', {id: 'field-ferrule', code: 'PAIRUP'}), /one store only/);
  refused(s, 'code_first_order_only', () => s.call('bag.apply_code', {id: 'lumenwright', code: 'GLOW10'})); refused(s, 'code_expired', () => s.call('bag.apply_code', {id: 'field-ferrule', code: 'TENMORE'}), /Aug 31/);
  // Two pillows are 49.98. One is 24.99, under the 40.00 minimum: the code stays in the bag but does nothing.
  s.call('bag.update', {id: PILLOW, quantity: 1}); const row = s.call('bag.get').stores[0]; assert.equal(row.code.applied, false); assert.match(row.code.message, /\$15\.01 more/); assert.equal(row.money.total_cents, 2499 + 750 + 156);
  assert.equal(s.call('bag.apply_code', {id: 'dovecote', code: null}).code, null); refused(s, 'no_change', () => s.call('bag.apply_code', {id: 'dovecote', code: null})); refused(s, 'bag_empty', () => s.call('bag.apply_code', {id: 'nightjar', code: 'COZY'}));
});
test('a one-use code is gone after an order, and back after the buyer cancels it', () => {
  const s = shop(); s.call('bag.add', {id: LAMP, quantity: 1}); assert.equal(s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}).discount_cents, 2000);
  const {order: o} = buy(s, 'lumenwright'); assert.equal(o.total_cents, 2 * 17599 - 2000 + 2075); s.call('bag.add', {id: LAMP, quantity: 2}); refused(s, 'code_used', () => s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}));
  s.call('orders.cancel', {id: o.id}); assert.equal(s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}).applied, true);
});
test('a code that leaves out sale items discounts only the others; a sale ends at its midnight', () => {
  const PARIS = 'pop-art-print-of-paris-map', s = shop(), row = () => s.call('bag.get').stores.find(x => x.store_id === 'gallery-nine'); s.event('store.sale_set', {sale_id: 'sale-test', store_id: 'gallery-nine', product_ids: [PARIS], percent: 10, label: 'Test', starts_at: at('2026-11-24', '00:00:00'), ends_at: at('2026-11-26', '00:00:00')});
  s.call('bag.add', {id: PARIS, quantity: 1}); assert.deepEqual([row().items[0].unit_price_cents, row().items[0].regular_price_cents], [4401, 4890]); const alone = s.call('bag.apply_code', {id: 'gallery-nine', code: 'NINE'}); assert.equal(alone.applied, false); assert.match(alone.message, /on sale/);
  const other = catalog.products.find(p => p.store_id === 'gallery-nine' && p.product_id !== PARIS && p.variants[0].stock > 5).variants[0]; s.event('variant.changed', {variant_id: other.variant_id, price_cents: 7000}); s.call('bag.add', {id: other.variant_id, quantity: 1}); assert.deepEqual(row().items.map(i => i.discount_cents), [0, 630]);
  s.wait(at('2026-11-25', '23:59:59')); assert.equal(s.call('products.get', {id: PARIS}).product.sale.percent, 10); s.wait(at('2026-11-26', '00:00:00')); assert.equal(s.call('products.get', {id: PARIS}).product.sale, null); assert.deepEqual(row().items.map(i => i.discount_cents), [440, 630]);
});
test('large items add their fee, and it does not go away with free shipping', () => {
  const s = shop(); s.call('bag.add', {id: DRESSER, quantity: 2}); const m = s.call('checkout.preview', {id: 'pell-ostler'}).money;
  assert.deepEqual([m.items_cents, m.shipping_cents, m.oversize_fee_cents, m.tax_cents, m.total_cents], [2 * 17999, 0, 2 * 2500, 2250, 43248]);
});
test('a store that does not ship to a state cannot be ordered from there', () => {
  const s = shop(), id = s.call('addresses.save', {patch: {label: 'Hilo', name: 'June Park', line1: '14 Kilauea Ave', city: 'Hilo', state: 'HI', zip: '96720'}}).id; assert.equal(id, 'adr-r1');
  s.call('bag.add', {id: 'all-weather-wicker-side-chair.pink', quantity: 1}); const p = s.call('checkout.preview', {id: 'porchlight', address_id: id}); assert.equal(p.can_place, false); refused(s, 'no_delivery', () => s.call('checkout.place', {id: 'porchlight', address_id: id, quote_id: p.quote_id}));
});
test('placing an order takes stock, empties that store from the bag, keeps the terms and says until when it can be cancelled', () => {
  const s = shop(), before = s.call('products.get', {id: 'whipstitch-edge-decorative-throw-pillow'}).product.variants.find(v => v.variant_id === PILLOW).stock, {preview, order: o} = buy(s, 'dovecote', {gift_message: ' For the new sofa. '});
  assert.equal(o.id, 'ord-r1'); assert.equal(o.total_cents, preview.money.total_cents); assert.equal(o.cancel_until, '2026-11-24T23:00:00Z'); const x = order(s, o.id);
  assert.equal(x.status, 'preparing'); assert.equal(x.gift_message, 'For the new sofa.'); assert.equal(x.items[0].item_id, 'ord-r1-1'); assert.equal(x.terms.returns.refund_to, 'store_credit');
  assert.equal(s.call('products.get', {id: 'whipstitch-edge-decorative-throw-pillow'}).product.variants.find(v => v.variant_id === PILLOW).stock, before - 2); assert.deepEqual(s.call('bag.get').stores.map(y => y.store_id), ['lumenwright', 'field-ferrule']);
  assert.equal(s.call('notices.list', {limit: 1}).notices[0].kind, 'order_placed'); refused(s, 'bag_empty', () => s.call('checkout.preview', {id: 'dovecote'}));
  s.event('store.terms_changed', {store_id: 'dovecote', returns: {window_days: 0, label: 'customer_paid', label_fee_cents: 0, restocking_percent: 0, refund_to: 'original', final_sale: {on_sale: false, categories: []}, holiday: null}});
  assert.equal(order(s, o.id).terms.returns.window_days, 30); assert.equal(s.call('stores.get', {id: 'dovecote'}).store.terms.returns.window_days, 0);
});
test('an order is only placed as it was previewed', () => {
  const s = shop(), p = s.call('checkout.preview', {id: 'field-ferrule'});
  refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id, address_id: 'adr-mateo'}), /\$35\.04 and is now \$33\.45/); refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id, payment_id: 'pay-joint'}));
  s.event('variant.changed', {variant_id: SANDAL, price_cents: 2300}); refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id}), /total was \$35\.04/);
  assert.equal(s.call('bag.get').stores[2].items[0].price_when_added_cents, 2550); assert.equal(buy(s, 'field-ferrule').order.total_cents, 2300 + 795 + 144);
  const later = shop(), old = later.call('checkout.preview', {id: 'field-ferrule'}); later.wait(at('2026-11-27')); refused(later, 'quote_changed', () => later.call('checkout.place', {id: 'field-ferrule', quote_id: old.quote_id}), /arrival by/);
});
test('sold out, too few left and an expired card stop the order', () => {
  const s = shop(); s.event('variant.changed', {variant_id: PILLOW, stock: 1}); let p = s.call('checkout.preview', {id: 'dovecote'}); assert.equal(p.can_place, false); assert.match(p.problems[0].message, /Only 1 left/); refused(s, 'out_of_stock', () => s.call('checkout.place', {id: 'dovecote', quote_id: p.quote_id}));
  p = s.call('checkout.preview', {id: 'field-ferrule', payment_id: 'pay-old'}); refused(s, 'card_expired', () => s.call('checkout.place', {id: 'field-ferrule', payment_id: 'pay-old', quote_id: p.quote_id}));
  s.event('variant.changed', {variant_id: SANDAL, stock: 0}); refused(s, 'out_of_stock', () => s.call('bag.add', {id: SANDAL, quantity: 1}), /sold out/); refused(s, 'too_many', () => s.call('bag.add', {id: LAMP, quantity: 10}));
});
test('credit pays first and a refund goes to the card before it goes back to credit', () => {
  const s = shop(), had = wallet(s, 'stallway'); assert.equal(had, 6512); const {preview: a} = buy(s, 'field-ferrule', {use_credit: true}); assert.deepEqual([a.money.stallway_credit_cents, a.money.card_cents], [3504, 0]); assert.equal(wallet(s, 'stallway'), 6512 - 3504);
  const b = buy(s, 'lumenwright', {use_credit: true}); assert.deepEqual([b.preview.money.stallway_credit_cents, b.preview.money.card_cents], [3008, 15691]); assert.equal(wallet(s, 'stallway'), 0);
  const c = s.call('orders.cancel', {id: b.order.id, reason: 'Changed my mind'}); assert.deepEqual([c.refund_cents, c.to_card_cents, c.to_stallway_credit_cents], [18699, 15691, 3008]); assert.equal(wallet(s, 'stallway'), 3008);
});
test('cancelling: within the window and before shipping only, and the stock comes back', () => {
  const s = shop(), stock = () => s.call('products.get', {id: 'mens-elliott-flip-flop'}).product.variants.find(v => v.variant_id === SANDAL).stock, was = stock(), o = buy(s, 'field-ferrule').order; assert.equal(stock(), was - 1);
  const early = shop(), e = buy(early, 'field-ferrule').order; early.wait('2026-11-24T19:00:00Z'); assert.equal(order(early, e.id).can_cancel, true); early.wait('2026-11-24T19:00:01Z'); refused(early, 'cancel_window_closed', () => early.call('orders.cancel', {id: e.id}), /1:00 PM/);
  s.call('orders.cancel', {id: o.id}); assert.equal(stock(), was); assert.equal(order(s, o.id).status, 'cancelled'); refused(s, 'already_cancelled', () => s.call('orders.cancel', {id: o.id}));
  const d = buy(s, 'dovecote').order; ship(s, d.id, at('2026-11-24', '12:00:00')); refused(s, 'already_shipped', () => s.call('orders.cancel', {id: d.id}));
});
test('an order in two parcels goes through partly shipped and partly delivered; the 1% is earned at the end', () => {
  const s = shop(), had = wallet(s, 'stallway'), o = buy(s, 'dovecote').order; ship(s, o.id, at('2026-11-25'), {lines: [{line: 1, quantity: 1}]}); assert.equal(order(s, o.id).status, 'partly_shipped');
  ship(s, o.id, at('2026-11-27')); assert.equal(order(s, o.id).status, 'shipped'); land(s, 'pcl-r1', at('2026-11-30')); assert.equal(order(s, o.id).status, 'partly_delivered'); assert.equal(wallet(s, 'stallway'), had);
  land(s, 'pcl-r2', at('2026-12-02')); assert.equal(order(s, o.id).status, 'delivered'); assert.equal(wallet(s, 'stallway'), had + 49); refused(s, 'invalid_event', () => ship(s, o.id, at('2026-12-03')), /already shipped/); refused(s, 'invalid_event', () => land(s, 'pcl-r1', at('2026-12-03')), /already delivered/);
});
test('a store can cancel part of an order: that part is refunded with its tax, shipping is not', () => {
  const s = shop(), o = buy(s, 'dovecote').order; s.event('order.items_cancelled', {order: {store_id: 'dovecote'}, lines: [{line: 1, quantity: 1}], reason: 'One was torn'}, at('2026-11-25')); let x = order(s, o.id); assert.equal(x.refunded_cents, 2499 + 156); assert.equal(x.status, 'preparing');
  s.event('order.items_cancelled', {order: {order_id: o.id}, reason: 'None left'}, at('2026-11-26')); x = order(s, o.id); assert.equal(x.refunded_cents, 5310); assert.equal(x.status, 'cancelled'); assert.equal(x.cancelled.by, 'store');
});
test('return windows are counted from delivery in calendar days, extended by the holiday rule of the order', () => {
  const s = shop(), dove = buy(s, 'dovecote').order.id, field = buy(s, 'field-ferrule').order.id; ship(s, dove, at('2026-11-25')); ship(s, field, at('2026-11-25', '11:00:00')); refused(s, 'not_returnable', () => s.call('returns.request', {id: dove, items: [{item_id: dove + '-1', quantity: 1, reason: 'changed_mind'}]}), /not been delivered/);
  land(s, 'pcl-r1', at('2026-11-30', '23:30:00')); land(s, 'pcl-r2', at('2026-12-01')); assert.equal(order(s, dove).items[0].return_by, '2026-12-30'); assert.equal(order(s, field).items[0].return_by, '2027-01-31'); // 60 days would be January 30
  s.wait(at('2026-12-30', '23:59:00')); assert.equal(order(s, dove).items[0].returnable_quantity, 2); s.wait(at('2026-12-31', '00:01:00')); refused(s, 'not_returnable', () => s.call('returns.request', {id: dove, items: [{item_id: dove + '-1', quantity: 1, reason: 'changed_mind'}]}), /Dec 30, 2026/);
});
test('a return: refund to store credit, sent by a date, received, refunded, and part of the 1% taken back', () => {
  const s = shop(), id = buy(s, 'dovecote').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-30')); const earned = wallet(s, 'stallway');
  const preview = s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}); assert.deepEqual([preview.refund.refund_cents, preview.refund.refund_to, preview.send_by], [2655, 'store_credit', '2026-12-14']);
  const r = s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'not_as_described'}], note: 'Too grey'}); assert.equal(r.id, 'ret-r1'); assert.equal(s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}).refund.refund_cents, 2655); // the two halves add up to 53.10
  refused(s, 'too_many', () => s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 2, reason: 'other'}]})); refused(s, 'invalid_event', () => s.event('return.refunded', {return: {return_id: 'ret-r1'}}, at('2026-12-05')), /not been received/);
  s.event('return.received', {return: {store_id: 'dovecote'}}, at('2026-12-06')); refused(s, 'return_closed', () => s.call('returns.cancel', {id: 'ret-r1'})); s.event('return.refunded', {return: {return_id: 'ret-r1'}}, at('2026-12-07'));
  assert.equal(wallet(s, 'dovecote'), 2655); assert.equal(wallet(s, 'stallway'), earned - 24); assert.equal(order(s, id).items[0].refunded_quantity, 1);
});
test('restocking fee, label fee and a store deduction come off the refund', () => {
  const s = shop({edit: d => { d.bag = {lines: [{variant_id: 'andrews-contemporary-top-grain-leather-chair.dark-brown', quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 48000}, {variant_id: 'conner-slipcover-ottoman.' + catalog.products.find(p => p.product_id === 'conner-slipcover-ottoman').variants[0].variant_id.split('.').slice(1).join('.'), quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 1}], codes: []}; for (const o of d.offers) if (o.variant_id.startsWith('andrews-') || o.variant_id.startsWith('conner-')) o.stock = 9; }});
  const unit = s.call('bag.get').stores[0].items[0].unit_price_cents, id = buy(s, 'halden-fir').order.id; ship(s, id, at('2026-11-30')); land(s, 'pcl-r1', at('2026-12-08')); const f = s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}).refund;
  const tax = Math.round(unit * 0.0625), fee = Math.round(unit / 10); assert.deepEqual([f.items_cents, f.tax_cents, f.restocking_cents, f.label_fee_cents, f.refund_cents, f.label], [unit, tax, fee, 0, unit + tax - fee, 'customer_paid']);
  s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'changed_mind'}]}); s.event('return.received', {return: {return_id: 'ret-r1'}}, at('2026-12-12')); refused(s, 'invalid_event', () => s.event('return.refunded', {return: {return_id: 'ret-r1'}, deduction_cents: 500}, at('2026-12-13')), /needs a note/);
  s.event('return.refunded', {return: {return_id: 'ret-r1'}, deduction_cents: 500, note: 'A scuffed leg.'}, at('2026-12-13')); assert.equal(order(s, id).refunded_cents, unit + tax - fee - 500);
  const o2 = s.call('bag.get').stores[0], lab = o2.items[0].unit_price_cents, two = buy(s, 'tuffet').order.id; ship(s, two, at('2026-12-14')); land(s, 'pcl-r2', at('2026-12-20')); assert.equal(s.call('returns.preview', {id: two, items: [{item_id: two + '-1', quantity: 1}]}).refund.refund_cents, lab + Math.round(lab * 0.0625) - 4900);
});
test('final sale: by kind of item, by sale price, and stores that take nothing back', () => {
  const s = shop(); s.call('bag.add', {id: EARRINGS, quantity: 1}); s.call('bag.add', {id: NECKLACE, quantity: 1}); const p = s.call('checkout.preview', {id: 'small-planet'}); assert.deepEqual(p.items.map(i => i.final_sale), ['category', null]); assert.equal(p.warnings.length, 1);
  assert.equal(s.call('products.get', {id: 'womens-daniella-block-heel-ankle-bootie'}).product.final_sale, true); assert.equal(s.call('products.get', {id: 'pop-art-print-of-paris-map'}).product.final_sale, true); assert.equal(s.call('products.get', {id: DESK}).product.final_sale, false);
  const id = buy(s, 'small-planet').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-28')); assert.deepEqual(s.call('returns.preview', {id}).items.map(i => i.code), ['final_sale', 'ok']); refused(s, 'not_returnable', () => s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'other'}]}));
  // Final sale does not stop a problem report.
  assert.equal(s.call('orders.report_problem', {id, kind: 'damaged', items: [{item_id: id + '-1', quantity: 1}], wants: 'refund', detail: 'A hook is bent.'}).id, 'clm-r1');
});
test('a return that is not sent in time expires; a cancelled one frees the units', () => {
  const s = shop(), open = s.call('returns.list', {status: 'requested'}).returns[0]; assert.equal(open.send_by, '2026-12-03'); s.wait(at('2026-12-03', '23:00:00')); assert.equal(s.call('returns.list', {status: 'requested'}).total, 1); s.wait(at('2026-12-04')); assert.equal(s.call('returns.list', {status: 'expired'}).returns[0].return_id, open.return_id);
  s.call('returns.cancel', {id: open.return_id}); assert.equal(order(s, open.order_id).items[0].returnable_quantity, 1);
});
test('late and lost parcels: when they can be reported, once, and what a store may offer', () => {
  const s = shop(); assert.deepEqual(s.call('parcels.list', {show: 'late'}).parcels.map(p => [p.parcel_id, p.days_late]), [['pcl-0119', 4]]); assert.deepEqual(s.call('parcels.list', {show: 'problem', limit: 100}).parcels.filter(p => p.order_id === 'ord-0117').length, 1);
  refused(s, 'too_early', () => s.call('orders.report_problem', {id: 'ord-0122', kind: 'not_received', parcel_id: 'pcl-0124', wants: 'refund', detail: 'Where is it?'}), /Nov 30/);
  s.call('orders.report_problem', {id: 'ord-0117', kind: 'not_received', parcel_id: 'pcl-0118', wants: 'refund', detail: 'The carrier lost it.'}); refused(s, 'already_reported', () => s.call('orders.report_problem', {id: 'ord-0117', kind: 'not_received', parcel_id: 'pcl-0118', wants: 'replacement', detail: 'Again'}));
  s.event('claim.resolved', {claim: {claim_id: 'clm-r1'}, outcome: 'refund'}, at('2026-11-25')); const x = order(s, 'ord-0117'); assert.equal(x.refunded_cents, 4574); assert.equal(x.status, 'refunded'); // 35.81 + 8.50 shipping + 1.43 tax
  refused(s, 'invalid_event', () => s.event('claim.resolved', {claim: {claim_id: 'clm-r1'}, outcome: 'refund'}, at('2026-11-26')), /already settled/);
});
test('a replacement is a parcel of its own; a refused report leaves the units returnable', () => {
  const s = shop(); s.call('orders.report_problem', {id: 'ord-0116', kind: 'not_received', parcel_id: 'pcl-0119', wants: 'replacement', detail: 'Four days late.'}); s.event('claim.resolved', {claim: {store_id: 'kettle-weft'}, outcome: 'replacement', parcel: {carrier: 'Quill Express', tracking_number: 'QX TEST R1', eta_date: '2026-12-01'}}, at('2026-11-25'));
  const p = order(s, 'ord-0116').parcels; assert.equal(p.length, 2); assert.equal(p[1].replacement_for, 'clm-r1'); land(s, 'pcl-r1', at('2026-11-30')); assert.equal(order(s, 'ord-0116').status, 'delivered');
  s.event('claim.resolved', {claim: {claim_id: 'clm-0009'}, outcome: 'denied', note: 'The photo shows no damage.'}, at('2026-12-01')); assert.equal(order(s, 'ord-0120').items[0].returnable_quantity, 1); refused(s, 'invalid_event', () => s.event('claim.resolved', {claim: {claim_id: 'clm-r1'}, outcome: 'denied', note: 'No'}, at('2026-12-02')));
});
test('problem reports: deadline, remedy, blank words, wrong shape', () => {
  const s = shop(), old = 'ord-0001', bad = {id: old, kind: 'damaged', items: [{item_id: old + '-1', quantity: 1}], wants: 'refund', detail: 'Broken'}; refused(s, 'report_window_closed', () => s.call('orders.report_problem', bad)); refused(s, 'invalid_input', () => s.call('orders.report_problem', {id: old, kind: 'not_received', wants: 'refund', detail: 'x'}));
  refused(s, 'blank_text', () => s.call('orders.report_problem', {id: 'ord-0117', kind: 'not_received', parcel_id: 'pcl-0118', wants: 'refund', detail: '   '})); s.call('bag.add', {id: 'quinn-suede-fringe-wristlet-clutch', quantity: 1}); const id = buy(s, 'copperheel').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-28'));
  refused(s, 'remedy_not_offered', () => s.call('orders.report_problem', {id, kind: 'wrong_item', items: [{item_id: id + '-1', quantity: 1}], wants: 'replacement', detail: 'It is the brown one.'}), /refund only/);
});
test('bag: change the option, merge the same option, ten at most, remove', () => {
  const s = shop(), other = catalog.products.find(p => p.product_id === 'mens-elliott-flip-flop').variants.map(v => v.variant_id), stock = Object.fromEntries(s.call('products.get', {id: 'mens-elliott-flip-flop'}).product.variants.map(v => [v.variant_id, v.stock])), next = other.find(v => v !== SANDAL && stock[v] > 3);
  s.call('bag.add', {id: next, quantity: 1}); assert.equal(s.call('bag.update', {id: SANDAL, new_id: next}).quantity, 2); assert.equal(s.call('bag.get').stores.find(x => x.store_id === 'field-ferrule').items.length, 1);
  refused(s, 'different_product', () => s.call('bag.update', {id: next, new_id: LAMP})); refused(s, 'no_change', () => s.call('bag.update', {id: next, quantity: 2})); refused(s, 'not_in_bag', () => s.call('bag.update', {id: SANDAL, quantity: 1})); refused(s, 'invalid_input', () => s.call('bag.update', {id: next}));
  s.call('bag.remove', {id: next}); refused(s, 'not_in_bag', () => s.call('bag.remove', {id: next})); assert.ok(!s.accepts('bag.add', {id: LAMP, quantity: 0, expected_version: {epoch: 1, revision: 0}, request_id: 'x'})); refused(s, 'not_found', () => s.call('bag.add', {id: 'nothing', quantity: 1}));
});
test('saved items, follows, notes and addresses', () => {
  const s = shop(); s.call('saved.set', {id: DESK, saved: true, list: 'gifts', note: ' Measure first '}); const row = s.call('saved.list', {list: 'Gifts'}).items[0]; assert.deepEqual([row.product_id, row.list, row.note], [DESK, 'Gifts', 'Measure first']); refused(s, 'no_change', () => s.call('saved.set', {id: DESK, saved: true, list: 'Gifts'})); refused(s, 'blank_text', () => s.call('saved.set', {id: DESK, saved: true, list: ' '})); s.call('saved.set', {id: DESK, saved: false}); refused(s, 'not_saved', () => s.call('saved.set', {id: DESK, saved: false}));
  s.call('stores.follow', {id: 'orrery', follow: true}); refused(s, 'no_change', () => s.call('stores.follow', {id: 'orrery', follow: true})); s.call('stores.follow', {id: 'orrery', follow: false});
  s.call('orders.set_note', {id: 'ord-0126', note: 'Birthday'}); assert.equal(s.call('orders.list', {query: 'birthday'}).orders.some(o => o.order_id === 'ord-0126'), true); s.call('orders.set_note', {id: 'ord-0126', note: null}); refused(s, 'no_change', () => s.call('orders.set_note', {id: 'ord-0126', note: null})); refused(s, 'blank_text', () => s.call('orders.set_note', {id: 'ord-0126', note: ' \n '}));
  s.call('addresses.save', {id: 'adr-mom', patch: {line1: '20 Spaight St'}}); assert.equal(order(s, 'ord-0116').address.line1 === '20 Spaight St', false); refused(s, 'invalid_zip', () => s.call('addresses.save', {id: 'adr-mom', patch: {zip: '5370'}})); refused(s, 'unknown_state', () => s.call('addresses.save', {id: 'adr-mom', patch: {state: 'ZZ'}})); refused(s, 'label_taken', () => s.call('addresses.save', {id: 'adr-mom', patch: {label: 'home'}})); refused(s, 'invalid_input', () => s.call('addresses.save', {patch: {label: 'Shop'}}), /name, line1, city, state, zip/); refused(s, 'no_change', () => s.call('addresses.save', {id: 'adr-mom', patch: {city: 'Madison'}}));
});
test('search: words, filters, sorting and paging agree with the catalog', () => {
  const s = shop(), find = a => s.call('products.search', a), all = find({limit: 100}); assert.equal(all.total, 695); assert.equal(new Set([0, 100, 200, 300, 400, 500, 600].flatMap(offset => find({limit: 100, offset}).products.map(p => p.product_id))).size, 695);
  const rugs = find({category: 'rugs', max_price_cents: 20000, in_stock: true, sort: 'price_low', limit: 100}).products; assert.ok(rugs.length > 5); assert.ok(rugs.every((p, i) => p.matching_price_cents <= 20000 && p.in_stock && (!i || rugs[i - 1].matching_price_cents <= p.matching_price_cents)));
  assert.equal(find({query: 'zzzz'}).total, 0); assert.ok(find({query: 'navy oxfords', size: '11'}).products.length); assert.deepEqual(find({query: 'BOOTS'}).total, find({query: 'boot'}).total); refused(s, 'invalid_filter', () => find({min_price_cents: 9, max_price_cents: 8})); refused(s, 'not_found', () => find({store_id: 'nowhere'}));
  assert.ok(find({on_sale: true, limit: 100}).products.every(p => p.sale_percent)); assert.deepEqual(find({store_id: 'porchlight', on_sale: true}).total, find({store_id: 'porchlight'}).total); assert.ok(find({category: 'desks', max_width_in: 48, limit: 100}).products.every(p => catalog.products.find(x => x.product_id === p.product_id).dimensions_in.width <= 48));
});
test('orders and notices can be found by person, store, state, words and day', () => {
  const s = shop(), list = a => s.call('orders.list', {limit: 100, ...a}); assert.equal(list({}).total, 126); assert.ok(list({recipient: 'lucia'}).orders.every(o => o.recipient === 'Lucía Vega')); assert.ok(list({recipient: 'lucia'}).total > 5); assert.deepEqual(list({status: 'preparing'}).orders.map(o => o.order_id), ['ord-0126', 'ord-0125', 'ord-0124', 'ord-0114']);
  assert.deepEqual(list({placed_from: '2026-11-16', placed_to: '2026-11-17'}).orders.map(o => o.order_id), ['ord-0122', 'ord-0121']); assert.ok(s.call('notices.list', {kind: 'message', query: 'christmas'}).total >= 1); refused(s, 'not_found', () => s.call('orders.get', {id: 'ord-9999'}));
});
test('events: price drops and restocks are told for saved items, not for others; contradictions are refused', () => {
  const s = shop(), count = kind => s.call('notices.list', {kind}).total, drop = count('price_drop'); s.event('variant.changed', {variant_id: SANDAL, price_cents: 2200}); assert.equal(count('price_drop'), drop + 1); s.event('variant.changed', {variant_id: DESK, price_cents: 100}); assert.equal(count('price_drop'), drop + 1);
  s.event('variant.changed', {variant_id: SANDAL, stock: 0}); s.event('variant.changed', {variant_id: SANDAL, stock: 4}); assert.equal(count('back_in_stock'), 1); refused(s, 'invalid_event', () => s.event('variant.changed', {variant_id: DESK})); refused(s, 'invalid_event', () => s.event('store.sale_set', {sale_id: 'x', store_id: 'tilde', product_ids: [DESK], percent: 5, label: 'x', starts_at: at('2026-11-24'), ends_at: null}));
  refused(s, 'invalid_event', () => ship(s, 'ord-0117', at('2026-11-25'))); refused(s, 'invalid_event', () => s.event('store.code_issued', {store_id: 'tilde', code: {code: 'BIG', description: 'x', kind: 'percent', value: 101, min_subtotal_cents: 0, starts_at: null, ends_at: null, first_order_only: false, once: true, excludes_sale: false}}));
  s.event('credit.granted', {wallet: 'stallway', amount_cents: 500, note: 'Sorry for the wait'}); assert.equal(wallet(s, 'stallway'), 6512 + 500);
});
test('the scheduled events of late 2026 all apply, in order, and can be read back', () => {
  const s = shop(), rows = require('../fixtures/schedules/late-2026.json'), list = Array.isArray(rows) ? rows : rows.events; for (const e of list) s.apply(e); assert.equal(list.length, 67); assert.ok(s.now >= '2026-12-28'); for (const o of s.data.orders) order(s, o.order_id); assert.equal(s.data.activity.filter(a => a.at > '2026-11-24T09').length, 67);
});
test('money adds up in every order of the history', () => {
  const s = shop(), d = s.data; for (const o of d.orders) { const m = o.money, sum = f => o.items.reduce((n, i) => n + f(i), 0), back = d.refunds.filter(r => r.order_id === o.order_id); assert.equal(m.items_cents, sum(i => i.unit_price_cents * i.quantity)); assert.equal(m.discount_cents, sum(i => i.discount_cents)); assert.equal(m.tax_cents, sum(i => i.tax_cents)); assert.equal(m.total_cents, m.items_cents - m.discount_cents + m.shipping_cents + m.oversize_fee_cents + m.tax_cents); assert.equal(m.card_cents + m.store_credit_cents + m.stallway_credit_cents, m.total_cents);
    assert.ok(back.reduce((n, r) => n + r.total_cents, 0) <= m.total_cents); for (const r of back) assert.equal(r.to_card_cents + r.to_store_credit_cents + r.to_stallway_credit_cents, r.total_cents); assert.ok(o.parcels.every(p => p.scans.every((x, i) => !i || Date.parse(x.at) > Date.parse(p.scans[i - 1].at)))); }
});
test('ordering through the tools agrees with an independent sum for every store', () => {
  const s = shop({edit: d => { d.bag = {lines: [], codes: []}; }}), TAX = 0.0625;
  for (const st of catalog.stores) { const ids = catalog.products.filter(p => p.store_id === st.store_id).map(p => p.product_id); let pick; for (const id of ids) { pick = s.call('products.get', {id}).product; if (pick.variants.some(x => x.stock >= 2)) break; } const v = pick.variants.find(x => x.stock >= 2); s.call('bag.add', {id: v.variant_id, quantity: 2});
    const net = v.price_cents * 2, ship = st.terms.shipping, low = Math.min(...ship.methods.map(m => m.price_cents)), terms = s.call('stores.get', {id: st.store_id}).store.terms.shipping, free = terms.free_over_cents !== null && net >= terms.free_over_cents, want = net + (free ? 0 : low) + (pick.oversize ? 2 * terms.oversize_fee_cents : 0) + Math.round(net * TAX);
    assert.equal(buy(s, st.store_id).order.total_cents, want, st.store_id); }
});
test('the catalog holds together', () => {
  const fs = require('node:fs'), path = require('node:path'), files = new Set(fs.readdirSync(path.join(__dirname, '../gui/public/pics'))), used = new Set(catalog.products.flatMap(p => p.pictures.map(x => x.file))); for (const f of used) assert.ok(files.has(f), f); assert.equal(files.size, used.size);
  assert.equal(new Set(catalog.products.flatMap(p => p.variants.map(v => v.variant_id))).size, 2863); assert.ok(catalog.products.every(p => p.variants.every(v => v.price_cents > 0) && (p.options.length === 0 || p.variants.length === p.options.reduce((n, o) => n * o.values.length, 1)))); assert.equal(tools.length, 30);
});
test('every price, brand and rating in the catalog is the one in its source', () => {
  const abo = require('../data/sources/abo/products.json'), asked = require('../data/sources/amazon-2023/prices.json'), cents = x => Math.round(x.usd * 100); assert.equal(abo.length, catalog.products.length); assert.deepEqual(Object.keys(asked).sort(), abo.map(x => x.key).sort());
  for (const from of abo) { const own = catalog.products.filter(p => p.pictures.some(x => x.file.startsWith(from.key + '-'))); assert.equal(own.length, 1, from.key); const [p] = own, {prices, rating} = asked[from.key]; assert.equal(p.brand, from.rows[0].brand.replace(/ by Amazon(\.com)?$/, ''), from.key);
    assert.deepEqual(p.rated, rating ? {average: rating.average, count: rating.count} : null, from.key); assert.ok(prices.every(x => ['own', 'similar'].includes(x.basis) && x.id && x.title));
    if (prices.length === 1) assert.ok(prices[0].size === null && p.variants.every(v => v.price_cents === cents(prices[0])), from.key); else { assert.deepEqual([...new Set(p.variants.map(v => v.size))], prices.map(x => x.size), from.key); for (const x of prices) assert.ok(p.variants.filter(v => v.size === x.size).every(v => v.price_cents === cents(x)), from.key); } }
  // The App shows the source's average with its count, or the average of the written reviews with no count. The two are never mixed.
  const s = shop(), cards = new Map(); for (let offset = 0; offset < catalog.products.length; offset += 100) for (const x of s.call('products.search', {limit: 100, offset}).products) cards.set(x.product_id, x); const show = id => cards.get(id); for (const p of catalog.products) { const mine = catalog.reviews.filter(r => r.product_id === p.product_id), x = show(p.product_id), written = mine.length ? Math.round(mine.reduce((n, r) => n + r.rating, 0) / mine.length * 10) / 10 : null; assert.deepEqual([x.rating, x.rating_count, x.review_count], p.rated ? [p.rated.average, p.rated.count, mine.length] : [written, 0, mine.length], p.product_id); }
});
test('brands can be searched, filtered and counted', () => {
  const s = shop(), of = b => catalog.products.filter(p => p.brand === b).length; for (const brand of new Set(catalog.products.map(p => p.brand))) { const r = s.call('products.search', {brand, limit: 100}); assert.equal(r.total, of(brand), brand); assert.ok(r.products.every(p => p.brand === brand)); }
  assert.equal(s.call('products.search', {query: 'strathwood'}).total, of('Strathwood')); assert.equal(s.call('products.search', {brand: 'Nobody'}).total, 0);
});
test('taxes, holidays and delivery times agree with the public facts of 2026', () => {
  const facts = require('../data/sources/public-facts-2026.json'), {TAX} = require('../src/pricing.cjs'), {isBusinessDay, addDays} = require('../src/util.cjs');
  assert.equal(Object.keys(TAX).length, 51); for (const [state, rate] of Object.entries(facts.sales_tax_thousandths_percent)) assert.ok(Math.abs(TAX[state] - rate) <= 5, state); // the source rounds to 0.01%
  const free = []; for (let d = '2026-01-01'; d <= '2026-12-31'; d = addDays(d, 1)) { const day = new Date(d + 'T00:00:00Z').getUTCDay(); if (day % 6 && !isBusinessDay(d)) free.push(d); } assert.deepEqual(free, facts.federal_holidays);
  for (const s of catalog.stores) for (const m of s.terms.shipping.methods) { const [a, b] = m.days; if (m.name === 'Express') assert.ok(a >= 1 && b <= facts.usps_working_days['Priority Mail Express'][1], s.name); if (m.name === 'Standard') assert.ok(a >= facts.usps_working_days['Ground Advantage'][0], s.name); }
});

// ---- defects found in review ----
const lost = (s, parcel, when) => s.event('parcel.scanned', {parcel: {parcel_id: parcel}, status: 'lost', place: 'Gary, IN'}, when);
const missing = (s, id, parcel, wants = 'replacement') => s.call('orders.report_problem', {id, kind: 'not_received', parcel_id: parcel, wants, detail: 'It is not here.'}).id;
const settle = (s, claim, outcome, when, eta_date = '2027-01-15') => s.event('claim.resolved', {claim: {claim_id: claim}, outcome, ...(outcome === 'replacement' && {parcel: {carrier: 'Quill Express', tracking_number: 'QX TEST ' + (++track), eta_date}})}, when);
const line1 = (s, id) => order(s, id).items[0];
const sendBack = (s, id, n = 1, extra = {}) => s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: n, reason: 'changed_mind'}], ...extra}).id;
test('a lost replacement can be reported again: replaced twice, refunded once, and what arrives can be returned', () => {
  for (const end of ['refund', 'arrive']) {
    const s = shop(), id = 'ord-0117'; settle(s, missing(s, id, 'pcl-0118'), 'replacement', at('2026-11-25')); lost(s, 'pcl-r1', at('2026-11-27')); assert.equal(order(s, id).has_problem, true);
    const second = missing(s, id, 'pcl-r1'); assert.equal(order(s, id).status, 'problem_reported'); refused(s, 'already_reported', () => missing(s, id, 'pcl-r1')); settle(s, second, 'replacement', at('2026-11-28')); assert.equal(order(s, id).status, 'shipped');
    if (end === 'refund') { lost(s, 'pcl-r2', at('2026-11-30')); settle(s, missing(s, id, 'pcl-r2'), 'refund', at('2026-12-01')); const x = order(s, id); assert.equal(x.refunded_cents, 4574); assert.equal(x.items[0].refunded_quantity, 1); assert.equal(x.status, 'refunded'); for (const p of ['pcl-0118', 'pcl-r1', 'pcl-r2']) refused(s, 'already_reported', () => missing(s, id, p)); }
    else { land(s, 'pcl-r2', at('2026-11-30')); assert.equal(order(s, id).status, 'delivered'); assert.equal(line1(s, id).returnable_quantity, 1); sendBack(s, id); assert.equal(line1(s, id).returnable_quantity, 0); }
  }
});
test('the replacement of a damaged item: lost, damaged on arrival, reported and denied', () => {
  const s = shop(), id = buy(s, 'dovecote').order.id, broken = () => s.call('orders.report_problem', {id, kind: 'damaged', items: [{item_id: id + '-1', quantity: 2}], wants: 'replacement', detail: 'Torn.'}).id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-27'));
  settle(s, broken(), 'replacement', at('2026-11-28')); lost(s, 'pcl-r2', at('2026-11-29')); const denied = missing(s, id, 'pcl-r2'); s.event('claim.resolved', {claim: {claim_id: denied}, outcome: 'denied', note: 'Ask the carrier.'}, at('2026-11-30')); assert.equal(line1(s, id).returnable_quantity, 0);
  settle(s, missing(s, id, 'pcl-r2'), 'replacement', at('2026-12-01')); land(s, 'pcl-r3', at('2026-12-03')); assert.equal(line1(s, id).returnable_quantity, 2);
  settle(s, broken(), 'replacement', at('2026-12-04')); lost(s, 'pcl-r4', at('2026-12-05')); settle(s, missing(s, id, 'pcl-r4', 'refund'), 'refund', at('2026-12-06')); const x = order(s, id); assert.equal(x.refunded_cents, 5310); assert.equal(x.items[0].returnable_quantity, 0); refused(s, 'too_many', broken);
});
test('a late replacement that turns up after its report was refunded or replaced is not counted twice', () => {
  for (const end of ['refund', 'replacement']) { const s = shop(), id = 'ord-0117'; settle(s, missing(s, id, 'pcl-0118'), 'replacement', at('2026-11-25')); s.wait(at('2027-01-18')); settle(s, missing(s, id, 'pcl-r1'), end, at('2027-01-19'), '2027-02-01'); land(s, 'pcl-r1', at('2027-01-20')); if (end === 'replacement') land(s, 'pcl-r2', at('2027-01-21')); const x = line1(s, id); assert.equal(x.delivered_quantity, 1); assert.equal(x.returnable_quantity, end === 'refund' ? 0 : 1); }
});
test('a delivered parcel whose items went back or are already reported is refused as not received', () => {
  const s = shop(), id = buy(s, 'dovecote').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-27')); const back = sendBack(s, id, 2); refused(s, 'too_many', () => missing(s, id, 'pcl-r1'), /already in a return/);
  s.event('return.received', {return: {return_id: back}}, at('2026-11-28')); s.event('return.refunded', {return: {return_id: back}}, at('2026-11-29')); refused(s, 'too_many', () => missing(s, id, 'pcl-r1'));
  const d = shop(), two = buy(d, 'dovecote').order.id; ship(d, two, at('2026-11-25')); land(d, 'pcl-r1', at('2026-11-27')); d.call('orders.report_problem', {id: two, kind: 'damaged', items: [{item_id: two + '-1', quantity: 1}], wants: 'refund', detail: 'Torn.'}); refused(d, 'already_reported', () => missing(d, two, 'pcl-r1'), /already in a problem report/);
  const ok = shop(), three = buy(ok, 'dovecote').order.id; ship(ok, three, at('2026-11-25')); land(ok, 'pcl-r1', at('2026-11-27')); assert.equal(missing(ok, three, 'pcl-r1'), 'clm-r1');
});
test('an event that names the latest of a store means only what was made in this run', () => {
  const s = shop(), gone = {carrier: 'Quill Express', tracking_number: 'QX TEST RUN'}, by = store_id => ({store_id}), none = (operation, payload) => refused(s, 'invalid_event', () => s.event(operation, payload), /made during this run/);
  none('order.shipped', {order: by('field-ferrule'), ...gone}); none('order.items_cancelled', {order: by('field-ferrule'), reason: 'None left'}); none('store.message', {store_id: 'field-ferrule', order: by('field-ferrule'), text: 'Hello'});
  const seeded = order(s, 'ord-0126'); assert.equal(seeded.store_id, 'field-ferrule'); none('parcel.scanned', {parcel: by(order(s, 'ord-0117').store_id), status: 'delivered', place: 'Chicago, IL'}); none('return.received', {return: by(order(s, 'ord-0111').store_id)}); none('claim.resolved', {claim: by(order(s, 'ord-0120').store_id), outcome: 'refund'});
  s.event('order.shipped', {order: {order_id: 'ord-0126'}, ...gone}); assert.equal(order(s, 'ord-0126').parcels[0].parcel_id, 'pcl-r1'); s.event('parcel.scanned', {parcel: by('field-ferrule'), status: 'out_for_delivery', place: 'Chicago, IL'}); // the parcel is new, though its order is not
  const id = buy(s, 'field-ferrule').order.id; s.event('order.shipped', {order: by('field-ferrule'), carrier: 'Quill Express', tracking_number: 'QX TEST RUN 2'}); assert.equal(order(s, id).status, 'shipped'); s.event('parcel.scanned', {parcel: by('field-ferrule'), status: 'delivered', place: 'Chicago, IL'}); assert.equal(order(s, id).status, 'delivered');
});
test('search compares whole words and beginnings: no words, plurals, men and women, gray and grey', () => {
  const s = shop(), find = (query, extra) => s.call('products.search', {query, limit: 100, ...extra}), ids = (...a) => find(...a).products.map(p => p.product_id);
  for (const q of ['沙发', '🙂', '!!!', 'sofa 沙发']) assert.equal(find(q).total, 0, q); assert.equal(find('  ').total, 695); assert.equal(find('sofa 🙂').total, find('sofa').total);
  assert.equal(require('../src/words.cjs').stem('boxes'), 'box');
  for (const [one, many] of [['bench', 'benches'], ['couch', 'couches'], ['vase', 'vases'], ['shelf', 'shelves'], ['boot', 'boots'], ['dress', 'dresses'], ['gray rug', 'grey rugs']]) { assert.ok(find(one).total, one); assert.deepEqual(ids(one), ids(many), one); }
  for (const q of ['mens', "men's", 'MEN’S shoes', 'men']) { const r = find(q); assert.ok(r.total, q); assert.ok(r.products.every(p => p.category !== 'womens-shoes'), q); } assert.ok(ids('mens flip flop').includes('mens-elliott-flip-flop')); assert.ok(find('mens sandals').products.every(p => p.category !== 'womens-shoes')); assert.ok(find("women's sandals").total > 20);
  assert.ok(find('velv').total >= find('velvet').total && find('velvet').total); assert.ok(ids('pill').some(id => id.includes('pillow'))); assert.deepEqual(ids('', {color: 'light gray'}), ids('', {color: 'light grey'}));
  s.call('orders.set_note', {id: 'ord-0126', note: '给妈妈的生日礼物'}); assert.deepEqual(s.call('orders.list', {query: '生日'}).orders.map(x => x.order_id), ['ord-0126']);
  assert.equal(s.call('stores.search', {query: '🙂'}).total, 0); assert.equal(s.call('orders.list', {query: '!!!'}).total, 0); const o = order(s, 'ord-0126'); assert.ok(s.call('orders.list', {query: o.number}).orders.some(x => x.order_id === 'ord-0126'));
});
test('a search finds what a product is, not every word its description mentions', () => {
  const s = shop(), kinds = query => [...new Set(s.call('products.search', {query, limit: 100}).products.map(p => p.category))], first = query => s.call('products.search', {query, limit: 1}).products[0].category;
  assert.ok(catalog.products.some(p => /\bcup\b/i.test([p.description, ...p.details].join(' '))));
  for (const q of ['cup', 'mug', 'phone', 'cat', 'kettle', 'tea']) assert.deepEqual(kinds(q), [], q);
  for (const [q, want] of [['bag', ['bags']], ['purse', ['bags']], ['necklace', ['necklaces']], ['rug', ['rugs']], ['towel', ['towels']], ['shoes', ['mens-shoes', 'womens-shoes']]]) assert.deepEqual(kinds(q).sort(), want, q);
  for (const [q, want] of [['table', 'tables'], ['bed', 'beds'], ['couch', 'sofas'], ['desk', 'desks'], ['chair', 'chairs'], ['ring', 'rings'], ['pillow', 'pillows'], ['blanket', 'throws']]) assert.equal(first(q), want, q);
  assert.ok(s.call('products.search', {query: 'waterproof boots'}).total); assert.deepEqual(kinds('Kettle & Weft'), ['rugs']); assert.deepEqual(kinds('Shoes & bags').sort(), ['bags', 'mens-shoes', 'womens-shoes']);
});
test('an order with a reported lost parcel says so, and a settled one is not late', () => {
  const s = shop(); assert.equal(order(s, 'ord-0117').status, 'shipped'); const id = missing(s, 'ord-0117', 'pcl-0118', 'refund'); assert.deepEqual([order(s, 'ord-0117').status, order(s, 'ord-0117').has_problem], ['problem_reported', false]); assert.deepEqual(s.call('orders.list', {status: 'problem_reported'}).orders.map(x => x.order_id), ['ord-0117']);
  settle(s, id, 'refund', at('2026-11-25')); assert.equal(order(s, 'ord-0117').status, 'refunded'); assert.equal(order(s, 'ord-0116').late, true); settle(s, missing(s, 'ord-0116', 'pcl-0119'), 'replacement', at('2026-11-26')); assert.equal(order(s, 'ord-0116').late, false); assert.equal(order(s, 'ord-0116').arrives_by, '2027-01-15');
});
test('a store that cancels a whole order gives its code back; one that cancels a part does not', () => {
  const s = shop(); s.call('bag.add', {id: LAMP, quantity: 1}); s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}); const id = buy(s, 'lumenwright').order.id, again = () => s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}); assert.equal(order(s, id).code, 'BRIGHTER');
  s.event('order.items_cancelled', {order: {order_id: id}, lines: [{line: 1, quantity: 1}], reason: 'One broke'}); s.call('bag.add', {id: LAMP, quantity: 2}); refused(s, 'code_used', again); s.event('order.items_cancelled', {order: {order_id: id}, reason: 'None left'}); assert.equal(order(s, id).status, 'cancelled'); assert.equal(again().applied, true);
});
test('returns of one line pay what they promised in any order, also after one is cancelled', () => {
  const s = shop({edit: d => { d.offers = d.offers.filter(x => x.variant_id !== PILLOW); d.offers.push({variant_id: PILLOW, price_cents: 8500, stock: 9, updated_at: d.bag.lines[0].added_at}); }}), id = buy(s, 'dovecote').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-27'));
  const get = r => s.call('returns.list', {limit: 100}).returns.find(x => x.return_id === r), pay = (r, when) => { s.event('return.received', {return: {return_id: r}}, when); s.event('return.refunded', {return: {return_id: r}}, when); return s.data.refunds.at(-1).total_cents; };
  const total = order(s, id).money.total_cents, a = sendBack(s, id), b = sendBack(s, id); assert.deepEqual([get(a).refund_cents, get(b).refund_cents], [9032, 9031]); s.call('returns.cancel', {id: a}); const c = sendBack(s, id), want = [get(b).refund_cents, get(c).refund_cents]; assert.equal(want[0] + want[1], total);
  const got = [pay(b, at('2026-12-01')), pay(c, at('2026-12-02'))]; assert.deepEqual(got, want); assert.equal(order(s, id).refunded_cents, total);
  // Both open, settled last first; with and without the amounts that older seeds do not have.
  for (const old of [false, true]) { const x = shop({edit: d => { d.offers = d.offers.filter(y => y.variant_id !== PILLOW); d.offers.push({variant_id: PILLOW, price_cents: 8500, stock: 9, updated_at: d.bag.lines[0].added_at}); }}), n = buy(x, 'dovecote').order.id; ship(x, n, at('2026-11-25')); land(x, 'pcl-r1', at('2026-11-27')); sendBack(x, n); sendBack(x, n);
    const y = old ? shop({at: x.now, edit: d => { Object.assign(d, x.data); for (const r of d.returns) for (const i of r.items) { delete i.items_cents; delete i.tax_cents; } }}) : x; for (const [r, day] of [['ret-r2', '2026-12-01'], ['ret-r1', '2026-12-02']]) { y.event('return.received', {return: {return_id: r}}, at(day)); y.event('return.refunded', {return: {return_id: r}}, at(day)); } assert.deepEqual(y.data.refunds.slice(-2).map(r => r.total_cents), [9031, 9032]); }
});
test('the page shows each picture once and no tool names in refusals', async () => {
  const source = require('node:fs').readFileSync(require('node:path').join(__dirname, '../gui/public/ui/plain.js'), 'utf8'), {plain, gallery} = await import('data:text/javascript,' + encodeURIComponent(source)), s = shop();
  for (const [name, args] of [['orders.get', {id: 'nope'}], ['products.get', {id: 'nope'}], ['stores.get', {id: 'nope'}], ['returns.cancel', {id: 'nope'}], ['bag.add', {id: 'nope', quantity: 1}], ['checkout.preview', {id: 'dovecote', address_id: 'nope'}], ['checkout.preview', {id: 'dovecote', payment_id: 'nope'}]]) { const e = refused(s, 'not_found', () => s.call(name, args), /stallway\./); assert.match(plain(e.message), /^No such [a-z ]+\.$/); }
  assert.equal(plain('It was $80.20. Preview it again.'), 'It was $80.20. Preview it again.');
  for (const p of catalog.products) for (const color of new Set(p.variants.map(v => v.color))) { const files = gallery(p.pictures, color).map(x => x.file); assert.equal(files.length, p.pictures.length); assert.equal(new Set(files).size, files.length); }
});
test('every list the page grows gives the same rows in pages as in one go', () => {
  const s = shop();
  for (const [name, key, id, args = {}] of [['products.search', 'products', 'product_id', {query: 'lamp'}], ['reviews.list', 'reviews', 'review_id', {id: 'womens-chelsea-boots'}], ['stores.search', 'stores', 'store_id'], ['saved.list', 'items', 'product_id'], ['orders.list', 'orders', 'order_id', {store_id: 'tilde'}], ['parcels.list', 'parcels', 'parcel_id', {show: 'active'}], ['returns.list', 'returns', 'return_id'], ['credits.history', 'entries', 'entry_id'], ['notices.list', 'notices', 'notice_id', {kind: 'message'}]]) {
    const whole = s.call(name, {...args, limit: 100}), ids = r => r[key].map(x => x[id]), parts = []; for (let offset = 0; offset < ids(whole).length; offset += 3) parts.push(...ids(s.call(name, {...args, limit: 3, offset})));
    assert.ok(parts.length > 0, name); assert.deepEqual(parts.slice(0, 100), ids(whole), name);
  }
});
test('a return that was not sent in time gives its units back: to a new return, to a report, and at full worth', () => {
  for (const [id, seeded] of [['ord-0113', null], ['ord-0111', 'ret-0008']]) {
    const s = shop(), old = seeded || sendBack(s, id), again = () => s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'changed_mind'}]}); refused(s, 'not_returnable', again, /already in a return/); const promised = s.data.returns.find(r => r.return_id === old).refund_cents;
    s.wait(at('2026-12-10')); assert.equal(s.call('returns.list', {status: 'expired'}).returns[0].return_id, old); assert.equal(line1(s, id).returnable_quantity, 1); assert.equal(line1(s, id).return_by, '2027-01-31'); assert.equal(s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}).refund.refund_cents, promised);
    assert.equal(again().refund_cents, promised); refused(s, 'not_returnable', again); assert.equal(line1(s, id).returnable_quantity, 0);
    refused(s, 'invalid_event', () => s.event('return.received', {return: {return_id: old}}, at('2026-12-11')), /later return/); s.event('return.received', {return: {store_id: order(s, id).store_id}}, at('2026-12-12')); s.event('return.refunded', {return: {return_id: 'ret-r' + (seeded ? 1 : 2)}}, at('2026-12-13')); assert.equal(order(s, id).refunded_cents, promised); assert.equal(line1(s, id).returnable_quantity, 0);
  }
  // Two units: one return expires and still reaches the store after the other unit went back. Nobody gets more than was paid, and the live promise holds.
  const s = shop({edit: d => { d.offers = d.offers.filter(x => x.variant_id !== PILLOW); d.offers.push({variant_id: PILLOW, price_cents: 8500, stock: 9, updated_at: d.bag.lines[0].added_at}); }}), id = buy(s, 'dovecote').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-27')); const total = order(s, id).money.total_cents, late = sendBack(s, id);
  s.wait(at('2026-12-15')); assert.equal(line1(s, id).returnable_quantity, 2); const b = sendBack(s, id), want = s.data.returns.at(-1).refund_cents; s.event('return.received', {return: {return_id: late}}, at('2026-12-16')); assert.equal(line1(s, id).returnable_quantity, 0); s.event('return.refunded', {return: {return_id: late}}, at('2026-12-17'));
  s.event('return.received', {return: {return_id: b}}, at('2026-12-18')); s.event('return.refunded', {return: {return_id: b}}, at('2026-12-19')); assert.equal(s.data.refunds.at(-1).total_cents, want); assert.equal(order(s, id).refunded_cents, total);
  // The units can be reported as well, as long as the store takes reports.
  const d = shop(), two = buy(d, 'dovecote').order.id; ship(d, two, at('2026-11-25')); land(d, 'pcl-r1', at('2026-11-27')); sendBack(d, two, 2); const broken = () => d.call('orders.report_problem', {id: two, kind: 'damaged', items: [{item_id: two + '-1', quantity: 2}], wants: 'refund', detail: 'Torn.'}); refused(d, 'too_many', broken); d.wait(at('2026-12-12')); const days = order(d, two).terms.claims.report_within_days; if (days >= 15) broken(); else refused(d, 'report_window_closed', broken);
});
test('a parcel whose report is settled is no longer waited for, on the order, at home and in the parcels', () => {
  const seen = (s, p) => ({home: s.call('home.get').arriving.some(x => x.parcel_id === p), ...Object.fromEntries(['active', 'late', 'all'].map(show => [show, s.call('parcels.list', {show, order_id: 'ord-0122'}).parcels.filter(x => x.parcel_id === p).length]))});
  for (const end of ['refund', 'replacement', 'denied']) {
    const s = shop(), id = 'ord-0122', p = 'pcl-0124'; s.wait(at('2026-12-01')); const claim = missing(s, id, p, 'refund'); assert.deepEqual(seen(s, p), {home: true, active: 1, late: 1, all: 1}); const total = s.call('home.get').arriving_total;
    if (end === 'denied') s.event('claim.resolved', {claim: {claim_id: claim}, outcome: 'denied', note: 'Please wait.'}, at('2026-12-10')); else settle(s, claim, end, at('2026-12-10'));
    const x = order(s, id).parcels[0], waited = end === 'denied'; assert.deepEqual([x.settled, x.late, x.days_late], waited ? [null, true, 13] : [{refund: 'refunded', replacement: 'replaced'}[end], false, 0]); assert.deepEqual(seen(s, p), {home: waited, active: +waited, late: +waited, all: 1}); assert.equal(s.call('home.get').arriving_total, end === 'refund' ? total - 1 : total);
    assert.equal(order(s, id).late, waited); if (end === 'refund') assert.equal(order(s, id).arrives_by, null);
  }
});
test('a quantity can always be lowered, also when it stays above what is left', () => {
  const s = shop(), set = quantity => s.call('bag.update', {id: PILLOW, quantity}); set(6); s.event('variant.changed', {variant_id: PILLOW, stock: 3}); assert.equal(set(5).quantity, 5); assert.match(s.call('bag.get').stores[0].problems[0].message, /Only 3 left/); refused(s, 'out_of_stock', () => set(6), /Only 3 left/); refused(s, 'out_of_stock', () => s.call('bag.add', {id: PILLOW, quantity: 1}));
  set(2); assert.equal(set(3).quantity, 3); refused(s, 'out_of_stock', () => set(4)); s.event('variant.changed', {variant_id: PILLOW, stock: 0}); assert.equal(set(1).quantity, 1); refused(s, 'out_of_stock', () => set(2), /sold out/);
});
test('what is left of an order is worth its total less what was refunded: the sum the page promises on cancelling', () => {
  const s = shop({edit: d => { const a = d.bag.lines[0].added_at; d.bag = {lines: [{variant_id: CLOCK, quantity: 2, added_at: a, seen_price_cents: 2099}, {variant_id: 'farmhouse-decor-wall-clock-and-mail-storage', quantity: 1, added_at: a, seen_price_cents: 9697}], codes: []}; }}), id = buy(s, 'mirrorworks').order.id;
  s.event('order.items_cancelled', {order: {order_id: id}, lines: [{line: 1, quantity: 1}], reason: 'One broke'}, at('2026-11-24', '10:05:00')); const x = order(s, id); assert.ok(x.can_cancel && x.refunded_cents > 0); assert.equal(s.call('orders.cancel', {id}).refund_cents, x.money.total_cents - x.refunded_cents);
});
test('a price range the wrong way round is refused in plain words', () => {
  const s = shop(); refused(s, 'invalid_filter', () => s.call('products.search', {query: 'lamp', min_price_cents: 10000, max_price_cents: 5000}), /^The lowest price, \$100\.00, is above the highest, \$50\.00\.$/);
});
test('an order number that a seed already uses is not given again', () => {
  const next = buy(shop(), 'dovecote').order.number, s = shop({edit: d => { d.orders.find(x => x.store_id === 'dovecote').number = next; }}); assert.notEqual(buy(s, 'dovecote').order.number, next); assert.equal(new Set(s.data.orders.map(x => x.number)).size, s.data.orders.length);
});
const PAIR = {edit: d => { const a = d.bag.lines[0].added_at; d.bag = {lines: [{variant_id: CLOCK, quantity: 1, added_at: a, seen_price_cents: 2099}, {variant_id: 'farmhouse-decor-wall-clock-and-mail-storage', quantity: 1, added_at: a, seen_price_cents: 9697}], codes: []}; }};
test('shipping goes back when nothing of the order ever came, whichever part ended first', () => {
  const lost = (s, id, p) => { s.event('parcel.scanned', {parcel: {parcel_id: p}, status: 'lost', place: 'Gary, IL'}, at('2026-11-27')); return missing(s, id, p, 'refund'); };
  for (const first of ['claim', 'cancel']) {
    const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id; ship(s, id, at('2026-11-25'), {lines: [{line: 1}]}); const claim = lost(s, id, 'pcl-r1'), total = order(s, id).money.total_cents; assert.ok(order(s, id).money.shipping_cents > 0);
    const steps = [() => settle(s, claim, 'refund', at('2026-11-28')), () => s.event('order.items_cancelled', {order: {order_id: id}, lines: [{line: 2}], reason: 'Broken'}, at('2026-11-28'))]; for (const step of first === 'claim' ? steps : steps.reverse()) step();
    assert.equal(order(s, id).refunded_cents, total, first); assert.equal(order(s, id).status, 'refunded');
  }
});
test('the 1% credit comes once, however the rest of the order ended', () => {
  for (const first of ['delivered', 'cancelled']) {
    const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id, had = wallet(s, 'stallway'); ship(s, id, at('2026-11-25'), {lines: [{line: 2}]});
    const steps = [() => land(s, 'pcl-r1', at('2026-11-27')), () => s.event('order.items_cancelled', {order: {order_id: id}, lines: [{line: 1}], reason: 'Broken'}, at('2026-11-27'))]; for (const step of first === 'delivered' ? steps : steps.reverse()) step();
    assert.equal(order(s, id).status, 'delivered'); assert.equal(wallet(s, 'stallway') - had, 96, first); assert.equal(s.data.credits.filter(e => e.order_id === id && e.reason === 'earned').length, 1); // 1% of 96.97
  }
});
test('a settled parcel cannot be reported again, and says so', () => {
  const s = shop(); s.wait(at('2026-12-01')); settle(s, missing(s, 'ord-0122', 'pcl-0124', 'refund'), 'refund', at('2026-12-10')); refused(s, 'already_reported', () => missing(s, 'ord-0122', 'pcl-0124', 'refund'), /already reported/);
});
test('a day that no calendar has is refused in an event and in a seed', () => {
  const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id; for (const eta_date of ['2026-12-99', '2026-11-31']) refused(s, 'invalid_event', () => ship(s, id, at('2026-11-25'), {eta_date}), /not a day of the calendar/);
  const returns = structuredClone(order(s, id).terms.returns); returns.holiday = {placed_from: '2026-11-01', placed_to: '2026-12-24', return_until: '2027-02-99'}; refused(s, 'invalid_event', () => s.event('store.terms_changed', {store_id: 'mirrorworks', returns}, at('2026-11-25')), /not a day of the calendar/);
  assert.throws(() => shop({edit: d => { d.orders.find(x => x.parcels.length).parcels[0].eta_date = '2026-11-31'; }}), /not a day of the calendar/);
});
test('a parcel that waits to be picked up is not late, and cannot be reported as missing', () => {
  const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id; ship(s, id, at('2026-11-25'), {eta_date: '2026-11-30'}); s.event('parcel.scanned', {parcel: {parcel_id: 'pcl-r1'}, status: 'available_for_pickup', place: 'Chicago, IL'}, at('2026-11-28')); s.wait(at('2026-12-05'));
  const p = order(s, id).parcels[0]; assert.deepEqual([p.late, p.days_late, order(s, id).late], [false, 0, false]); assert.ok(s.call('home.get').arriving_total > 0); assert.equal(s.call('parcels.list', {show: 'active', order_id: id}).total, 1); refused(s, 'too_early', () => missing(s, id, 'pcl-r1'), /ready to be picked up in Chicago/);
});
test('what has not left the store keeps its day and can be late, also after another parcel left', () => {
  const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id; ship(s, id, at('2026-11-25'), {lines: [{line: 1}], eta_date: '2026-11-27'}); const by = order(s, id).shipping; assert.equal(order(s, id).arrives_by, by.arrive_by); land(s, 'pcl-r1', at('2026-11-27')); assert.equal(order(s, id).arrives_by, by.arrive_by);
  s.wait(at('2027-01-05')); assert.equal(order(s, id).status, 'partly_delivered'); assert.equal(order(s, id).late, true); s.event('order.items_cancelled', {order: {order_id: id}, reason: 'Gone'}); assert.equal(order(s, id).late, false); assert.equal(order(s, id).arrives_by, null);
});
test('an order whose lost replacement was reported says so until the store answers', () => {
  const s = shop(PAIR), id = buy(s, 'mirrorworks').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-27')); const k = s.call('orders.report_problem', {id, kind: 'damaged', items: [{item_id: id + '-1', quantity: 1}], wants: 'replacement', detail: 'Broken.'}).id; settle(s, k, 'replacement', at('2026-11-28'));
  assert.equal(order(s, id).status, 'delivered'); s.event('parcel.scanned', {parcel: {parcel_id: 'pcl-r2'}, status: 'lost', place: 'Gary, IN'}, at('2026-11-30')); const again = missing(s, id, 'pcl-r2', 'refund'); assert.equal(order(s, id).status, 'problem_reported'); assert.equal(s.call('orders.list', {status: 'problem_reported'}).orders.some(x => x.order_id === id), true);
  settle(s, again, 'refund', at('2026-12-02')); assert.equal(order(s, id).status, 'delivered'); assert.equal(s.data.credits.filter(e => e.order_id === id && e.reason === 'earned').length, 1);
});

test('a notice of a sale or a code says when it starts, and a sale that ends is not advertised', () => {
  const s = shop(), told = kind => s.data.notices.filter(n => n.kind === kind).map(n => n.text), store = s.data.follows[0].store_id, name = catalog.stores.find(x => x.store_id === store).name, sale = {sale_id: 'sale-new', store_id: store, product_ids: null, percent: 20, label: 'Winter sale', starts_at: at('2026-11-28', '00:00:00'), ends_at: at('2026-12-01', '00:00:00')};
  const set = (change, when) => { const before = told('sale').length; s.event('store.sale_set', Object.assign(sale, change), when); return told('sale').slice(before); };
  assert.deepEqual(set({}, at('2026-11-25')), [name + ': Winter sale, 20% off everything, from Sat, Nov 28 until Mon, Nov 30.']); assert.deepEqual(set({}, at('2026-11-25', '11:00:00')), []);
  assert.deepEqual(set({percent: 25}, at('2026-11-28')), [name + ' changed its sale: Winter sale, 25% off everything until Mon, Nov 30.']);
  assert.deepEqual(set({ends_at: at('2026-11-29')}, at('2026-11-29')), [name + ' ended its sale: Winter sale, 25% off everything.']); assert.deepEqual(set({percent: 30}, at('2026-11-29', '11:00:00')), []);
  const code = (code, starts_at, when) => { s.event('store.code_issued', {store_id: store, code: {code, description: '15% off', kind: 'percent', value: 15, min_subtotal_cents: 0, starts_at, ends_at: at('2026-12-06', '00:00:00'), first_order_only: false, once: true, excludes_sale: false}}, when); return told('code').at(-1); };
  assert.match(code('LATER15', at('2026-12-02', '00:00:00'), at('2026-11-30')), /: 15% off, one use, from Dec 2, 2026, until Dec 5, 2026\.$/); assert.match(code('NOW15', at('2026-11-01', '00:00:00'), at('2026-11-30', '11:00:00')), /: 15% off, one use, until Dec 5, 2026\.$/);
  const seen = s.data.notices.length; s.event('store.code_issued', {store_id: store, code: {code: 'GONE', description: '10% off', kind: 'percent', value: 10, min_subtotal_cents: 0, starts_at: null, ends_at: at('2026-11-30', '00:00:00'), first_order_only: false, once: false, excludes_sale: false}}, at('2026-12-01')); assert.equal(s.data.notices.length, seen, 'a code that is over is no gift');
  s.event('store.code_issued', {store_id: store, code: {code: 'BIG', description: '10% off!', kind: 'percent', value: 10, min_subtotal_cents: 4000, starts_at: null, ends_at: at('2027-01-16', '00:00:00'), first_order_only: false, once: false, excludes_sale: true}}, at('2026-12-01', '13:00:00')); assert.match(told('code').at(-1), /: 10% off, on \$40\.00 or more, not on sale items, until Jan 15, 2027\.$/);
});

test('the product says the fee for a large item, and it is the one in the bag', () => {
  for (const p of catalog.products.filter(x => x.oversize).slice(0, 4)) { const s = shop(), {product: x, delivery: d} = s.call('products.get', {id: p.product_id}), v = x.variants.find(y => y.stock > 0); if (!v) continue; assert.equal(d.oversize_fee_cents, catalog.stores.find(y => y.store_id === p.store_id).terms.shipping.oversize_fee_cents); const before = s.call('bag.get').stores.find(y => y.store_id === p.store_id)?.money.oversize_fee_cents || 0; s.call('bag.add', {id: v.variant_id, quantity: 1}); assert.equal(s.call('bag.get').stores.find(y => y.store_id === p.store_id).money.oversize_fee_cents - before, d.oversize_fee_cents); }
  assert.equal(shop().call('products.get', {id: 'whipstitch-edge-decorative-throw-pillow'}).delivery.oversize_fee_cents, 0);
});
