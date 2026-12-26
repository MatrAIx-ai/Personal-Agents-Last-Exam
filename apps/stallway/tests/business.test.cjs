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
  // 2 x 41.00 = 82.00, over the 60.00 threshold; 6.25% of 82.00 is 5.125
  assert.deepEqual(by('dovecote').money, {items_cents: 8200, discount_cents: 0, shipping_cents: 0, oversize_fee_cents: 0, tax_rate_percent: 6.25, tax_cents: 513, total_cents: 8713, store_credit_cents: 0, stallway_credit_cents: 0, card_cents: 8713}); assert.equal(by('dovecote').free_shipping_away_cents, null);
  assert.equal(by('lumenwright').money.total_cents, 11500 + 995 + 719); assert.equal(by('lumenwright').free_shipping_away_cents, 3500);
  assert.equal(by('field-ferrule').money.total_cents, 6800 + 795 + 425); assert.equal(by('field-ferrule').free_shipping_away_cents, 2200);
  assert.equal(bag.total_cents, 8713 + 13214 + 8020);
});
test('tax follows the state the parcel goes to; shipping is never taxed', () => {
  const s = shop(), total = address_id => s.call('checkout.preview', {id: 'field-ferrule', address_id}).money;
  assert.deepEqual([total('adr-home').tax_cents, total('adr-mateo').tax_cents, total('adr-hana').tax_cents, total('adr-mom').tax_cents], [425, 0, 272, 340]);
  assert.equal(total('adr-mateo').total_cents, 6800 + 795);
});
test('only the cheapest shipping method becomes free', () => {
  const s = shop(); s.call('bag.add', {id: LAMP, quantity: 1}); const p = s.call('checkout.preview', {id: 'lumenwright'});
  assert.deepEqual(p.methods.map(m => [m.method_id, m.price_cents, m.free]), [['standard', 0, true], ['express', 2400, false]]); assert.equal(s.call('checkout.preview', {id: 'lumenwright', method_id: 'express'}).money.shipping_cents, 2400);
});
test('a discount can push the bag back under the free-shipping threshold', () => {
  const s = shop({edit: d => { d.bag = {lines: [{variant_id: CLOCK, quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 5000}, {variant_id: 'farmhouse-decor-wall-clock-and-mail-storage', quantity: 2, added_at: d.bag.lines[0].added_at, seen_price_cents: 6000}], codes: []}; }});
  assert.equal(s.call('checkout.preview', {id: 'mirrorworks'}).money.shipping_cents, 0); // 170.00, free from 150.00
  s.event('store.code_issued', {store_id: 'mirrorworks', code: {code: 'TICK15', description: '15% off', kind: 'percent', value: 15, min_subtotal_cents: 0, starts_at: null, ends_at: null, first_order_only: false, once: true, excludes_sale: false}});
  assert.equal(s.call('bag.apply_code', {id: 'mirrorworks', code: 'tick15 '}).discount_cents, 2550);
  const m = s.call('checkout.preview', {id: 'mirrorworks'}).money; assert.deepEqual([m.discount_cents, m.shipping_cents, m.tax_cents, m.total_cents], [2550, 1600, 903, 14450 + 1600 + 903]);
});
test('codes: amount, minimum, first order, one use, expiry, wrong store, removal', () => {
  const s = shop(); assert.equal(s.call('bag.apply_code', {id: 'dovecote', code: 'pairup'}).discount_cents, 800);
  assert.equal(s.call('bag.get').stores[0].money.total_cents, 7400 + 463);
  refused(s, 'no_change', () => s.call('bag.apply_code', {id: 'dovecote', code: 'PAIRUP'})); refused(s, 'code_unknown', () => s.call('bag.apply_code', {id: 'field-ferrule', code: 'PAIRUP'}), /one store only/);
  refused(s, 'code_first_order_only', () => s.call('bag.apply_code', {id: 'lumenwright', code: 'GLOW10'})); refused(s, 'code_expired', () => s.call('bag.apply_code', {id: 'field-ferrule', code: 'TENMORE'}), /Aug 31/);
  // Two pillows are 82.00. One is 41.00, under the 50.00 minimum: the code stays in the bag but does nothing.
  s.call('bag.update', {id: PILLOW, quantity: 1}); const row = s.call('bag.get').stores[0]; assert.equal(row.code.applied, false); assert.match(row.code.message, /\$9\.00 more/); assert.equal(row.money.total_cents, 4100 + 750 + 256);
  assert.equal(s.call('bag.apply_code', {id: 'dovecote', code: null}).code, null); refused(s, 'no_change', () => s.call('bag.apply_code', {id: 'dovecote', code: null})); refused(s, 'bag_empty', () => s.call('bag.apply_code', {id: 'nightjar', code: 'COZY'}));
});
test('a one-use code is gone after an order, and back after the buyer cancels it', () => {
  const s = shop(); s.call('bag.add', {id: LAMP, quantity: 1}); assert.equal(s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}).discount_cents, 2000);
  const {order: o} = buy(s, 'lumenwright'); assert.equal(o.total_cents, 21000 + 1313); s.call('bag.add', {id: LAMP, quantity: 2}); refused(s, 'code_used', () => s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}));
  s.call('orders.cancel', {id: o.id}); assert.equal(s.call('bag.apply_code', {id: 'lumenwright', code: 'BRIGHTER'}).applied, true);
});
test('a code that leaves out sale items discounts only the others; a sale ends at its midnight', () => {
  const PARIS = 'pop-art-print-of-paris-map', s = shop(), row = () => s.call('bag.get').stores.find(x => x.store_id === 'gallery-nine'); s.event('store.sale_set', {sale_id: 'sale-test', store_id: 'gallery-nine', product_ids: [PARIS], percent: 10, label: 'Test', starts_at: at('2026-11-24', '00:00:00'), ends_at: at('2026-11-26', '00:00:00')});
  s.call('bag.add', {id: PARIS, quantity: 1}); assert.deepEqual([row().items[0].unit_price_cents, row().items[0].regular_price_cents], [14400, 16000]); const alone = s.call('bag.apply_code', {id: 'gallery-nine', code: 'NINE'}); assert.equal(alone.applied, false); assert.match(alone.message, /on sale/);
  const other = catalog.products.find(p => p.store_id === 'gallery-nine' && p.product_id !== PARIS && p.variants[0].stock > 5).variants[0]; s.event('variant.changed', {variant_id: other.variant_id, price_cents: 7000}); s.call('bag.add', {id: other.variant_id, quantity: 1}); assert.deepEqual(row().items.map(i => i.discount_cents), [0, 630]);
  s.wait(at('2026-11-25', '23:59:59')); assert.equal(s.call('products.get', {id: PARIS}).product.sale.percent, 10); s.wait(at('2026-11-26', '00:00:00')); assert.equal(s.call('products.get', {id: PARIS}).product.sale, null); assert.deepEqual(row().items.map(i => i.discount_cents), [1440, 630]);
});
test('large items add their fee, and it does not go away with free shipping', () => {
  const s = shop(); s.call('bag.add', {id: DRESSER, quantity: 2}); const m = s.call('checkout.preview', {id: 'pell-ostler'}).money;
  assert.deepEqual([m.items_cents, m.shipping_cents, m.oversize_fee_cents, m.tax_cents, m.total_cents], [47800, 0, 7000, 2988, 57788]);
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
  refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id, address_id: 'adr-mateo'}), /\$80\.20 and is now \$75\.95/); refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id, payment_id: 'pay-joint'}));
  s.event('variant.changed', {variant_id: SANDAL, price_cents: 6300}); refused(s, 'quote_changed', () => s.call('checkout.place', {id: 'field-ferrule', quote_id: p.quote_id}), /total was \$80\.20/);
  assert.equal(s.call('bag.get').stores[2].items[0].price_when_added_cents, 6800); assert.equal(buy(s, 'field-ferrule').order.total_cents, 6300 + 795 + 394);
  const later = shop(), old = later.call('checkout.preview', {id: 'field-ferrule'}); later.wait(at('2026-11-27')); refused(later, 'quote_changed', () => later.call('checkout.place', {id: 'field-ferrule', quote_id: old.quote_id}), /arrival by/);
});
test('sold out, too few left and an expired card stop the order', () => {
  const s = shop(); s.event('variant.changed', {variant_id: PILLOW, stock: 1}); let p = s.call('checkout.preview', {id: 'dovecote'}); assert.equal(p.can_place, false); assert.match(p.problems[0].message, /Only 1 left/); refused(s, 'out_of_stock', () => s.call('checkout.place', {id: 'dovecote', quote_id: p.quote_id}));
  p = s.call('checkout.preview', {id: 'field-ferrule', payment_id: 'pay-old'}); refused(s, 'card_expired', () => s.call('checkout.place', {id: 'field-ferrule', payment_id: 'pay-old', quote_id: p.quote_id}));
  s.event('variant.changed', {variant_id: SANDAL, stock: 0}); refused(s, 'out_of_stock', () => s.call('bag.add', {id: SANDAL, quantity: 1}), /sold out/); refused(s, 'too_many', () => s.call('bag.add', {id: LAMP, quantity: 10}));
});
test('credit pays first and a refund goes to the card before it goes back to credit', () => {
  const s = shop(), had = wallet(s, 'stallway'); assert.equal(had, 17224); const {preview: a} = buy(s, 'field-ferrule', {use_credit: true}); assert.deepEqual([a.money.stallway_credit_cents, a.money.card_cents], [8020, 0]); assert.equal(wallet(s, 'stallway'), 17224 - 8020);
  const b = buy(s, 'lumenwright', {use_credit: true}); assert.deepEqual([b.preview.money.stallway_credit_cents, b.preview.money.card_cents], [9204, 4010]); assert.equal(wallet(s, 'stallway'), 0);
  const c = s.call('orders.cancel', {id: b.order.id, reason: 'Changed my mind'}); assert.deepEqual([c.refund_cents, c.to_card_cents, c.to_stallway_credit_cents], [13214, 4010, 9204]); assert.equal(wallet(s, 'stallway'), 9204);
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
  land(s, 'pcl-r2', at('2026-12-02')); assert.equal(order(s, o.id).status, 'delivered'); assert.equal(wallet(s, 'stallway'), had + 82); refused(s, 'invalid_event', () => ship(s, o.id, at('2026-12-03')), /already shipped/); refused(s, 'invalid_event', () => land(s, 'pcl-r1', at('2026-12-03')), /already delivered/);
});
test('a store can cancel part of an order: that part is refunded with its tax, shipping is not', () => {
  const s = shop(), o = buy(s, 'dovecote').order; s.event('order.items_cancelled', {order: {store_id: 'dovecote'}, lines: [{line: 1, quantity: 1}], reason: 'One was torn'}, at('2026-11-25')); let x = order(s, o.id); assert.equal(x.refunded_cents, 4100 + 257); assert.equal(x.status, 'preparing');
  s.event('order.items_cancelled', {order: {order_id: o.id}, reason: 'None left'}, at('2026-11-26')); x = order(s, o.id); assert.equal(x.refunded_cents, 8713); assert.equal(x.status, 'cancelled'); assert.equal(x.cancelled.by, 'store');
});
test('return windows are counted from delivery in calendar days, extended by the holiday rule of the order', () => {
  const s = shop(), dove = buy(s, 'dovecote').order.id, field = buy(s, 'field-ferrule').order.id; ship(s, dove, at('2026-11-25')); ship(s, field, at('2026-11-25', '11:00:00')); refused(s, 'not_returnable', () => s.call('returns.request', {id: dove, items: [{item_id: dove + '-1', quantity: 1, reason: 'changed_mind'}]}), /not been delivered/);
  land(s, 'pcl-r1', at('2026-11-30', '23:30:00')); land(s, 'pcl-r2', at('2026-12-01')); assert.equal(order(s, dove).items[0].return_by, '2026-12-30'); assert.equal(order(s, field).items[0].return_by, '2027-01-31'); // 60 days would be January 30
  s.wait(at('2026-12-30', '23:59:00')); assert.equal(order(s, dove).items[0].returnable_quantity, 2); s.wait(at('2026-12-31', '00:01:00')); refused(s, 'not_returnable', () => s.call('returns.request', {id: dove, items: [{item_id: dove + '-1', quantity: 1, reason: 'changed_mind'}]}), /Dec 30, 2026/);
});
test('a return: refund to store credit, sent by a date, received, refunded, and part of the 1% taken back', () => {
  const s = shop(), id = buy(s, 'dovecote').order.id; ship(s, id, at('2026-11-25')); land(s, 'pcl-r1', at('2026-11-30')); const earned = wallet(s, 'stallway');
  const preview = s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}); assert.deepEqual([preview.refund.refund_cents, preview.refund.refund_to, preview.send_by], [4357, 'store_credit', '2026-12-14']);
  const r = s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'not_as_described'}], note: 'Too grey'}); assert.equal(r.id, 'ret-r1'); assert.equal(s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}).refund.refund_cents, 4356); // the two halves add up to 87.13
  refused(s, 'too_many', () => s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 2, reason: 'other'}]})); refused(s, 'invalid_event', () => s.event('return.refunded', {return: {return_id: 'ret-r1'}}, at('2026-12-05')), /not been received/);
  s.event('return.received', {return: {store_id: 'dovecote'}}, at('2026-12-06')); refused(s, 'return_closed', () => s.call('returns.cancel', {id: 'ret-r1'})); s.event('return.refunded', {return: {return_id: 'ret-r1'}}, at('2026-12-07'));
  assert.equal(wallet(s, 'dovecote'), 4357); assert.equal(wallet(s, 'stallway'), earned - 41); assert.equal(order(s, id).items[0].refunded_quantity, 1);
});
test('restocking fee, label fee and a store deduction come off the refund', () => {
  const s = shop({edit: d => { d.bag = {lines: [{variant_id: 'andrews-contemporary-top-grain-leather-chair.dark-brown', quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 48000}, {variant_id: 'conner-slipcover-ottoman.' + catalog.products.find(p => p.product_id === 'conner-slipcover-ottoman').variants[0].variant_id.split('.').slice(1).join('.'), quantity: 1, added_at: d.bag.lines[0].added_at, seen_price_cents: 1}], codes: []}; for (const o of d.offers) if (o.variant_id.startsWith('andrews-') || o.variant_id.startsWith('conner-')) o.stock = 9; }});
  const unit = s.call('bag.get').stores[0].items[0].unit_price_cents, id = buy(s, 'halden-fir').order.id; ship(s, id, at('2026-11-30')); land(s, 'pcl-r1', at('2026-12-08')); const f = s.call('returns.preview', {id, items: [{item_id: id + '-1', quantity: 1}]}).refund;
  const tax = Math.round(unit * 0.0625), fee = Math.round(unit / 10); assert.deepEqual([f.items_cents, f.tax_cents, f.restocking_cents, f.label_fee_cents, f.refund_cents, f.label], [unit, tax, fee, 0, unit + tax - fee, 'customer_paid']);
  s.call('returns.request', {id, items: [{item_id: id + '-1', quantity: 1, reason: 'changed_mind'}]}); s.event('return.received', {return: {return_id: 'ret-r1'}}, at('2026-12-12')); refused(s, 'invalid_event', () => s.event('return.refunded', {return: {return_id: 'ret-r1'}, deduction_cents: 500}, at('2026-12-13')), /needs a note/);
  s.event('return.refunded', {return: {return_id: 'ret-r1'}, deduction_cents: 500, note: 'A scuffed leg.'}, at('2026-12-13')); assert.equal(order(s, id).refunded_cents, unit + tax - fee - 500);
  const o2 = s.call('bag.get').stores[0], lab = o2.items[0].unit_price_cents, two = buy(s, 'tuffet').order.id; ship(s, two, at('2026-12-14')); land(s, 'pcl-r2', at('2026-12-20')); assert.equal(s.call('returns.preview', {id: two, items: [{item_id: two + '-1', quantity: 1}]}).refund.refund_cents, lab + Math.round(lab * 0.0625) - 6900);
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
  s.event('claim.resolved', {claim: {claim_id: 'clm-r1'}, outcome: 'refund'}, at('2026-11-25')); const x = order(s, 'ord-0117'); assert.equal(x.refunded_cents, 4698); assert.equal(x.status, 'refunded'); // 37.00 + 8.50 shipping + 1.48 tax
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
  const s = shop(), count = kind => s.call('notices.list', {kind}).total, drop = count('price_drop'); s.event('variant.changed', {variant_id: SANDAL, price_cents: 5900}); assert.equal(count('price_drop'), drop + 1); s.event('variant.changed', {variant_id: DESK, price_cents: 100}); assert.equal(count('price_drop'), drop + 1);
  s.event('variant.changed', {variant_id: SANDAL, stock: 0}); s.event('variant.changed', {variant_id: SANDAL, stock: 4}); assert.equal(count('back_in_stock'), 1); refused(s, 'invalid_event', () => s.event('variant.changed', {variant_id: DESK})); refused(s, 'invalid_event', () => s.event('store.sale_set', {sale_id: 'x', store_id: 'tilde', product_ids: [DESK], percent: 5, label: 'x', starts_at: at('2026-11-24'), ends_at: null}));
  refused(s, 'invalid_event', () => ship(s, 'ord-0117', at('2026-11-25'))); refused(s, 'invalid_event', () => s.event('store.code_issued', {store_id: 'tilde', code: {code: 'BIG', description: 'x', kind: 'percent', value: 101, min_subtotal_cents: 0, starts_at: null, ends_at: null, first_order_only: false, once: true, excludes_sale: false}}));
  s.event('credit.granted', {wallet: 'stallway', amount_cents: 500, note: 'Sorry for the wait'}); assert.equal(wallet(s, 'stallway'), 17724);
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
test('taxes, holidays and delivery times agree with the public facts of 2026', () => {
  const facts = require('../data/sources/public-facts-2026.json'), {TAX} = require('../src/pricing.cjs'), {isBusinessDay, addDays} = require('../src/util.cjs');
  assert.equal(Object.keys(TAX).length, 51); for (const [state, rate] of Object.entries(facts.sales_tax_thousandths_percent)) assert.ok(Math.abs(TAX[state] - rate) <= 5, state); // the source rounds to 0.01%
  const free = []; for (let d = '2026-01-01'; d <= '2026-12-31'; d = addDays(d, 1)) { const day = new Date(d + 'T00:00:00Z').getUTCDay(); if (day % 6 && !isBusinessDay(d)) free.push(d); } assert.deepEqual(free, facts.federal_holidays);
  for (const s of catalog.stores) for (const m of s.terms.shipping.methods) { const [a, b] = m.days; if (m.name === 'Express') assert.ok(a >= 1 && b <= facts.usps_working_days['Priority Mail Express'][1], s.name); if (m.name === 'Standard') assert.ok(a >= facts.usps_working_days['Ground Advantage'][0], s.name); }
});
