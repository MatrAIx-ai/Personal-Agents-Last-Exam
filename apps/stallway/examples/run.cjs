'use strict';
// A short walk: a gift is previewed, a sale starts before it is paid for, the old quote is refused, the new one is ordered for Mateo,
// and the sale ends by time alone.
const assert = require('node:assert/strict'), {shop, refused} = require('../tests/harness.cjs');
const s = shop(), args = {id: 'field-ferrule', address_id: 'adr-mateo', gift_message: 'For the honeymoon.'}, before = s.call('checkout.preview', args);
s.apply(require('./scenario.json'));
const refusal = refused(s, 'quote_changed', () => s.call('checkout.place', {...args, quote_id: before.quote_id}));
const now = s.call('checkout.preview', args), order = s.call('checkout.place', {...args, quote_id: now.quote_id});
assert.equal(before.money.total_cents, 2550 + 795); assert.equal(now.money.total_cents, 2040 + 795); assert.equal(order.total_cents, now.money.total_cents); // Oregon has no sales tax
s.wait('2026-11-25T00:00:00-06:00');
const price = s.call('products.get', {id: 'mens-elliott-flip-flop'}).product.price_from_cents; assert.equal(price, 2550);
const stored = s.call('orders.get', {id: order.id}).order; assert.equal(stored.items[0].unit_price_cents, 2040); assert.equal(stored.recipient, 'Mateo Vega');
console.log(JSON.stringify({app: 'stallway', event: 'stallway.store.sale_set', quoted_before_cents: before.money.total_cents, old_quote: refusal.message, paid_cents: order.total_cents, order: {id: order.id, number: order.number, arrive_by: order.arrive_by, cancel_until: order.cancel_until}, price_after_the_sale_cents: price}, null, 2));
