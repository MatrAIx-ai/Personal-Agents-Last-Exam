'use strict';
// Business fixes from the implementation review of 2026-12-29 (PR #535): cart items,
// catch card corrections and dates, and alert subscriptions.
// Run: node --test tests/review.test.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refuses} = require('./harness.cjs');
const ev = (event_id, at, operation, payload) => ({event_id, at, operation, payload});

test('item 10: after a removal a new cart item gets a free item ID', () => {
  const f = fixture({now: '2026-05-04T09:00:00-07:00'});
  const a = f.call('creelpass.cart.set', {items: [{product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'},
    {product_id: 'freshwater', member_id: 'm-anders', card_format: 'electronic'}]}).cart.items;
  assert.deepEqual(a.map(i => i.item_id), ['i1', 'i2']);
  const kept = a.slice(1).map(({member_name, product_name, ...x}) => x);
  const b = f.call('creelpass.cart.set', {items: [...kept, {product_id: 'saltwater', member_id: 'm-greta', card_format: 'electronic'}]}).cart.items;
  assert.deepEqual(b.map(i => i.item_id), ['i2', 'i1']);
  refuses(f, () => f.call('creelpass.cart.set', {items: [{item_id: 'x', product_id: 'combination', member_id: 'm-greta', card_format: 'electronic'},
    {item_id: 'x', product_id: 'freshwater', member_id: 'm-anders', card_format: 'electronic'}]}), 'invalid_arguments');
});

// A paper combination card for Greta, bought 2026-05-04 and delivered 2026-05-11.
function paperCard() {
  const f = fixture({now: '2026-05-04T09:00:00-07:00'});
  const p = f.buy([{product_id: 'combination', member_id: 'm-greta', card_format: 'paper'}]);
  const card = f.data.cards.find(c => c.purchase_id === p.purchase.purchase_id);
  f.advance('2026-05-12T09:00:00-07:00');
  f.event(ev('evt-mail', '2026-05-12T09:00:00-07:00', 'creelpass.card.delivered', {member_id: 'm-greta', card_kind: 'fish', license_year: '2026-27', delivered_at: '2026-05-11T14:00:00-07:00'}));
  f.advance('2026-05-20T09:00:00-07:00');
  return {f, id: card.card_id};
}

test('item 16: catch dated before a paper card arrived is refused', () => {
  const {f, id} = paperCard();
  refuses(f, () => f.call('creelpass.cards.add_entry', {card_id: id, date: '2026-05-10', crc_area: '9', species: 'coho', mark: 'marked'}), 'card_not_usable');
  assert.ok(f.call('creelpass.cards.add_entry', {card_id: id, date: '2026-05-11', crc_area: '9', species: 'coho', mark: 'marked'}).entry);
});

test('item 15: a correction may change only the area, and corrections follow the chain', () => {
  const {f, id} = paperCard();
  const e1 = f.call('creelpass.cards.add_entry', {card_id: id, date: '2026-05-18', crc_area: '9', species: 'coho', mark: 'marked'}).entry;
  const e2 = f.call('creelpass.cards.add_correction', {card_id: id, entry_id: e1.entry_id, crc_area: '10', reason: 'Wrong area'}).entry;
  assert.deepEqual([e2.crc_area, e2.water_id, e2.corrects], ['10', 'ma-10', e1.entry_id]);
  const e3 = f.call('creelpass.cards.add_correction', {card_id: id, entry_id: e1.entry_id, mark: 'unmarked', reason: 'It was wild'}).entry;
  assert.deepEqual([e3.corrects, e3.crc_area, e3.mark], [e2.entry_id, '10', 'unmarked']);
  const v = f.call('creelpass.cards.add_correction', {card_id: id, entry_id: e1.entry_id, void: true, reason: 'Released'}).entry;
  assert.equal(v.action, 'void');
  refuses(f, () => f.call('creelpass.cards.add_correction', {card_id: id, entry_id: e1.entry_id, mark: 'marked', reason: 'again'}), 'invalid_state');
});

test('item 19: the same alert cannot be subscribed twice', () => {
  const f = fixture({now: '2026-05-04T09:00:00-07:00'});
  f.call('creelpass.alerts.subscribe', {waters: ['ma-9', 'ma-10'], species: ['salmon']});
  refuses(f, () => f.call('creelpass.alerts.subscribe', {waters: ['ma-10', 'ma-9'], species: ['salmon']}), 'already_subscribed');
  assert.ok(f.call('creelpass.alerts.subscribe', {waters: ['ma-9'], species: ['salmon']}).subscription, 'a different alert is fine');
});
