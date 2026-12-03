'use strict';
// The reference Thursday run (proposal section 4, Validation and reset), end to end through the tools of every area.
// Without the W4 loss report first, Elise's eGift becomes gc-0004 here (gc-0005 in the proposal's W4-then-W2 sequence).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, T} = require('./harness.cjs');

const at = hhmm => T('2026-12-03', hhmm);
const ELISE = {name:'Elise Navarro', email:'elise.navarro@fairgrove.example', person_ref:'person-elise'};

test('Reference Thursday run: Ruth without milk, the gingerbread latte for the ended drink, 09:40 on the team card, expiring points used', () => {
  const f = fixture();
  f.event({event_id:'evt-5110', at:at('08:05'), operation:'mochadillo.gift_card.received',
    payload:{egift_id:'eg-0003', from:ELISE, amount_cents:7500, message:'For the Thursday coffee runs - Elise'}});
  const team = f.call('mochadillo.gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}}).card;
  assert.deepEqual([team.gift_card_id, team.balance_cents, team.auto_reload], ['gc-0004', 7500, null]);
  f.call('mochadillo.gift_cards.update', {id:team.gift_card_id, patch:{label:'Team coffee - from Elise'}});

  const added = f.call('mochadillo.cart.add_from', {id:'so-0003'});
  assert.equal(added.added.length, 5);
  const [maren, , , , ruth] = added.added;
  f.call('mochadillo.cart.update_line', {id:maren, patch:{item_id:'itm-gingerbread-oat-latte', size:'M', options:[]}});
  f.call('mochadillo.cart.update_line', {id:ruth, patch:{options:[{option_id:'opt-milk-oat', qty:1}, {option_id:'opt-foam-oat', qty:1}]}});
  const cart = f.call('mochadillo.cart.get', {store_id:'st-larch', pickup_at:at('09:40')});
  assert.deepEqual(cart.lines.map(l => l.line_id), added.added);
  assert.deepEqual(cart.lines[4].allergens.contains, []);
  assert.deepEqual(cart.lines.map(l => l.flags), [[], [], [], [], []]);
  assert.equal(cart.subtotal_cents, 3010);

  const args = {store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40')},
    tender:{kind:'gift_card', gift_card_id:team.gift_card_id}, rewards:[{line_id:maren, tier:300}]};
  const preview = f.call('mochadillo.checkout.preview', args);
  assert.equal(preview.ok, true, JSON.stringify(preview.issues));
  const placed = f.call('mochadillo.orders.place', {...args, quote_token:preview.quote_token}).order;
  assert.equal(placed.order_id, 'ord-0420');
  assert.deepEqual(placed.totals, {subtotal_cents:3010, discount_cents:645, tax_cents:192, total_cents:2557});
  assert.deepEqual(placed.lines.map(l => l.tax_cents), [0, 51, 53, 30, 58]);
  assert.deepEqual(placed.lines[0].discount && [placed.lines[0].discount.kind, placed.lines[0].paid_cents], ['reward', 0]);
  assert.deepEqual([placed.release_at, placed.points.earned, placed.points.redeemed], ['2026-12-03T09:32:00-07:00', 47, 300]);
  assert.equal(f.call('mochadillo.gift_cards.get', {id:team.gift_card_id}).card.balance_cents, 4943);

  const rewards = f.call('mochadillo.rewards.get', {});
  assert.equal(rewards.balance, 371);
  assert.ok(!rewards.expiring.some(e => e.expires_at === '2026-12-31T23:59:59-07:00'));
});
