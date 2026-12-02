'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const plugin = require('../plugin.cjs');
const {fixture} = require('./harness.cjs');
function unchanged(f, fn, pattern) {const before = f.data; assert.throws(fn, pattern); assert.deepEqual(f.data, before);}
const leo = f => f.call('gamestore.profiles.list').profiles.find(p => p.id === 'profile-leo');
const buy = (f, item_id, pay_with, profile_id = 'profile-leo') => f.call('gamestore.purchase', {profile_id, item_id, pay_with});

test('reads are side-effect free and a bundle page hides the ratings of its contents', () => {
  const f = fixture(), before = f.data;
  assert.equal(f.call('gamestore.catalog.search', {query: 'demolition'}).items.length, 1);
  assert.equal(f.call('gamestore.catalog.search', {query: 'no such game'}).items.length, 0);
  const entry = f.call('gamestore.catalog.search', {query: 'full garage'}).items[0];
  assert.equal(entry.current_price_cents, 1000);
  assert.ok(!('rating' in entry) && !('includes' in entry));
  const page = f.call('gamestore.catalog.get', {id: 'harbor-kart-full-garage'}).item;
  assert.equal(page.rating, 'E10+');
  assert.deepEqual(page.includes, [{id: 'harbor-kart-pit-pass', title: 'Harbor Kart Pit Pass'}, {id: 'harbor-kart-night-circuit', title: 'Harbor Kart: Night Circuit'}]);
  assert.equal(f.call('gamestore.catalog.get', {id: 'harbor-kart-night-circuit'}).item.rating, 'T');
  assert.equal(leo(f).wallet_cents, 1500);
  assert.equal(f.call('gamestore.orders.list', {profile_id: 'profile-leo'}).items.length, 1);
  assert.equal(f.call('gamestore.orders.list', {from: '2026-11-03T00:00:00-08:00'}).items.length, 0);
  assert.equal(f.call('gamestore.orders.get', {id: 'order-1'}).item.payments[0].source, 'card');
  assert.equal(f.call('gamestore.wallet.history', {profile_id: 'profile-leo'}).entries.length, 1);
  assert.equal(f.call('gamestore.family.get').family.rating_limit, 'T');
  assert.deepEqual(f.data, before);
});
test('unknown IDs, unknown fields and broken seeds are rejected', () => {
  const f = fixture();
  unchanged(f, () => f.call('gamestore.catalog.get', {id: 'missing'}), /exist/);
  unchanged(f, () => f.call('gamestore.orders.get', {id: 'missing'}), /exist/);
  unchanged(f, () => f.call('gamestore.catalog.search', {role: 'infra'}), /Input schema/);
  unchanged(f, () => buy(f, 'harbor-kart-paint-pack', 'credit'), /Input schema/);
  const broken = change => {const bad = f.data; change(bad); return () => plugin.validateSeed(f.ctx, bad);};
  assert.throws(broken(d => {d.account_id = 'other';}), /binding/);
  assert.throws(broken(d => {d.gamestore[0].history[0].at = '2099-01-01T00:00:00Z';}), /history/);
  assert.throws(broken(d => {d.profiles[1].wallet_cents = 1400;}), /sum of its entries/);
  assert.throws(broken(d => {d.gamestore[0].payments[0].amount_cents = 1100;}), /add up/);
  assert.throws(broken(d => {d.profiles[1].library.push({item_id: 'harbor-kart-paint-pack', order_id: 'order-1', acquired_at: d.gamestore[0].created_at});}), /no order that delivered/);
  assert.throws(broken(d => {d.catalog[4].includes = ['harbor-kart-pit-pass'];}), /bundle/);
  assert.throws(broken(d => {d.payment_methods[0].holder_profile_id = 'profile-leo';}), /adult/);
});
test('a wallet purchase debits the wallet, writes the order and the ledger entry, and fills the library', () => {
  const f = fixture();
  const out = buy(f, 'harbor-kart-paint-pack', 'wallet');
  assert.deepEqual(out, {id: 'order-2', price_cents: 300, wallet_cents_charged: 300, card_cents_charged: 0, delivered_item_ids: ['harbor-kart-paint-pack'], wallet_cents_left: 1200});
  const order = f.call('gamestore.orders.get', {id: 'order-2'}).item;
  assert.deepEqual(order.payments, [{source: 'wallet', payment_method_id: null, amount_cents: 300}]);
  assert.equal(order.created_at, f.ctx.virtual_now);
  assert.equal(order.history[0].action, 'created');
  assert.ok(leo(f).library.some(l => l.item_id === 'harbor-kart-paint-pack' && l.order_id === 'order-2'));
  const entries = f.call('gamestore.wallet.history', {profile_id: 'profile-leo'}).entries;
  assert.deepEqual(entries.at(-1), {id: 'wallet-2', at: f.ctx.virtual_now, profile_id: 'profile-leo', delta_cents: -300, kind: 'purchase', order_id: 'order-2', note: 'Harbor Kart Paint Pack'});
  unchanged(f, () => buy(f, 'harbor-kart-paint-pack', 'wallet'), /already owns/);
});
test('payment sources: wallet only, card only, and wallet first with the rest on the card', () => {
  const f = fixture();
  f.call('gamestore.family.update', {patch: {monthly_card_cap_cents: null}});
  unchanged(f, () => buy(f, 'harbor-kart', 'wallet', 'profile-maya'), /wallet does not cover/);
  const card = buy(f, 'harbor-kart-pit-pass', 'card');
  assert.deepEqual([card.wallet_cents_charged, card.card_cents_charged, card.wallet_cents_left], [0, 600, 1500]);
  assert.deepEqual(f.call('gamestore.orders.get', {id: card.id}).item.payments, [{source: 'card', payment_method_id: 'card-maya', amount_cents: 600}]);
  f.event({event_id: 'drain', at: f.ctx.virtual_now, operation: 'gamestore.catalog.upsert', payload: {...f.data.catalog[1], price_cents: 1700}});
  const split = buy(f, 'harbor-kart-night-circuit', 'wallet_then_card');
  assert.deepEqual([split.wallet_cents_charged, split.card_cents_charged, split.wallet_cents_left], [1500, 200, 0]);
  assert.equal(f.call('gamestore.orders.get', {id: split.id}).item.payments.length, 2);
  unchanged(f, () => f.call('gamestore.purchase', {profile_id: 'profile-leo', item_id: 'harbor-kart-paint-pack', pay_with: 'card', payment_method_id: 'card-none'}), /exist/);
});
test('a bundle delivers every item inside it at the sale price until the sale ends', () => {
  const f = fixture();
  const out = buy(f, 'harbor-kart-full-garage', 'wallet');
  assert.equal(out.price_cents, 1000);
  assert.deepEqual(out.delivered_item_ids, ['harbor-kart-pit-pass', 'harbor-kart-night-circuit']);
  const order = f.call('gamestore.orders.get', {id: out.id}).item;
  assert.ok(order.sale_applied && order.list_price_cents === 1400);
  assert.deepEqual(leo(f).library.map(l => l.item_id), ['harbor-kart', 'harbor-kart-pit-pass', 'harbor-kart-night-circuit']);
  unchanged(f, () => buy(f, 'harbor-kart-full-garage', 'wallet'), /already owns/);
  const late = fixture();
  late.ctx.virtual_now = '2026-11-21T00:00:00-08:00';
  assert.equal(late.call('gamestore.catalog.get', {id: 'harbor-kart-full-garage'}).item.current_price_cents, 1400);
  assert.equal(buy(late, 'harbor-kart-full-garage', 'wallet').price_cents, 1400);
});
test('an add-on needs its base game', () => {
  const f = fixture();
  unchanged(f, () => buy(f, 'harbor-kart-paint-pack', 'card', 'profile-maya'), /needs an item/);
  buy(f, 'harbor-kart', 'card', 'profile-maya');
  buy(f, 'harbor-kart-paint-pack', 'card', 'profile-maya');
});
test('family settings apply to child profiles: rating limit, monthly card cap and approval', () => {
  const f = fixture();
  // The fixture allows Teen. A stricter limit blocks the Teen expansion alone and inside the bundle.
  f.call('gamestore.family.update', {patch: {rating_limit: 'E10+'}});
  unchanged(f, () => buy(f, 'harbor-kart-night-circuit', 'wallet'), /rating/);
  unchanged(f, () => buy(f, 'harbor-kart-full-garage', 'wallet'), /rating/);
  buy(f, 'harbor-kart-pit-pass', 'wallet');
  // Cap: $20 a month on the card, $12 already charged this month.
  unchanged(f, () => buy(f, 'harbor-kart-night-circuit', 'card'), /rating/);
  f.call('gamestore.family.update', {patch: {rating_limit: 'T'}});
  buy(f, 'harbor-kart-paint-pack', 'card');
  unchanged(f, () => buy(f, 'harbor-kart-night-circuit', 'card'), /monthly card cap/);
  f.call('gamestore.family.update', {patch: {purchase_approval: 'required'}});
  unchanged(f, () => buy(f, 'harbor-kart-night-circuit', 'wallet'), /approval/);
  // An adult profile is not limited.
  buy(f, 'harbor-kart', 'card', 'profile-maya');
  buy(f, 'harbor-kart-night-circuit', 'card', 'profile-maya');
  // A new month starts a new cap.
  const next = fixture();
  next.ctx.virtual_now = '2026-12-01T09:00:00-08:00';
  buy(next, 'harbor-kart-night-circuit', 'card');
});
test('every settings change is logged with the old and the new value', () => {
  const f = fixture();
  assert.deepEqual(f.call('gamestore.family.update', {patch: {rating_limit: 'M', monthly_card_cap_cents: null}}).changed, ['rating_limit', 'monthly_card_cap_cents']);
  assert.deepEqual(f.call('gamestore.family.get').family.change_log, [
    {at: f.ctx.virtual_now, setting: 'rating_limit', from: 'T', to: 'M', by: 'account_holder'},
    {at: f.ctx.virtual_now, setting: 'monthly_card_cap_cents', from: 2000, to: null, by: 'account_holder'}]);
  unchanged(f, () => f.call('gamestore.family.update', {patch: {rating_limit: 'M'}}), /changes no setting/);
  unchanged(f, () => f.call('gamestore.family.update', {patch: {}}), /changes no setting/);
  unchanged(f, () => f.call('gamestore.family.update', {patch: {rating_limit: 'AO'}}), /Input schema/);
});
test('events: gift credit arrives and the store changes a page', () => {
  const f = fixture(), gift = require('../examples/scenario.json');
  f.event(gift);
  assert.equal(leo(f).wallet_cents, 2500);
  assert.equal(f.call('gamestore.wallet.history', {profile_id: 'profile-leo'}).entries.at(-1).kind, 'gift');
  unchanged(f, () => f.event({...gift, event_id: 'bad-1', payload: {...gift.payload, profile_id: 'profile-none'}}), /Unknown profile/);
  unchanged(f, () => f.event({...gift, event_id: 'bad-2', payload: {...gift.payload, amount_cents: 0}}), /Event schema/);
  unchanged(f, () => f.event({...gift, event_id: 'bad-3', operation: 'gamestore.refund'}), /Event schema/);
  const pack = f.data.catalog.find(x => x.id === 'harbor-kart-paint-pack');
  f.event({event_id: 'price-1', at: f.ctx.virtual_now, operation: 'gamestore.catalog.upsert', payload: {...pack, price_cents: 250}});
  assert.equal(buy(f, 'harbor-kart-paint-pack', 'wallet').price_cents, 250);
  unchanged(f, () => f.event({event_id: 'kind-1', at: f.ctx.virtual_now, operation: 'gamestore.catalog.upsert', payload: {...pack, kind: 'game'}}), /keeps its kind/);
});
test('optional diagnostics cannot change business results', () => {
  const on = fixture(), off = fixture({logging: false});
  for (const f of [on, off]) {f.event(require('../examples/scenario.json')); buy(f, 'harbor-kart-paint-pack', 'wallet');}
  assert.deepEqual(on.data, off.data);
  assert.ok(on.logs.length); assert.equal(off.logs.length, 0);
  const broken = fixture(); broken.ctx.log = () => {throw Error('logger offline');};
  broken.event(require('../examples/scenario.json')); buy(broken, 'harbor-kart-paint-pack', 'wallet');
  assert.deepEqual(broken.data, off.data);
});
test('reviewer renderer escapes untrusted content', () => {
  const view = require('../gui/src/view.js');
  const html = view.render([{id: 'test', title: '<img src=x onerror=alert(1)>', text: '<script>bad</script>'}]);
  assert.ok(!html.includes('<img')); assert.ok(!html.includes('<script>')); assert.ok(html.includes('&lt;'));
});
