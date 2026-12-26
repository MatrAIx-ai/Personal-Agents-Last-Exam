'use strict';
// B1 acceptance items (DESIGN.md section 12): 1 W1 build, 2 allergen derivation, 9 W5 add_from, W5 saved orders, 10 the
// store.availability_changed event, and the receipt. All on the minimal fixture at 2026-12-03T07:40:00-07:00.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const {fixture, refused, T} = require('./harness.cjs');

const M = 'mochadillo.';
const opts = (...ids) => ids.map(option_id => ({option_id, qty:1}));

test('W1: iced chai M with oat milk and sweet cream cold foam, then oat cold foam; two milks invalid_build', () => {
  const f = fixture(), chai = (...ids) => f.call(M + 'menu.item.get', {id:'itm-chai-iced', size:'M', options:opts(...ids)}).build;
  const sweet = chai('opt-milk-oat', 'opt-foam-sweet');
  assert.deepEqual([sweet.unit_cents, sweet.line_cents, sweet.allergens.contains, sweet.allergens.may_contain, sweet.allergens.status], [720, 720, ['milk'], ['wheat'], 'complete']);
  const oat = chai('opt-milk-oat', 'opt-foam-oat');
  assert.deepEqual([oat.unit_cents, oat.allergens.contains, oat.allergens.may_contain], [720, [], ['wheat']]);
  assert.equal(oat.allergens.notice, f.data.program.cross_contact_notice);
  refused(f, 'invalid_build', () => chai('opt-milk-oat', 'opt-milk-whole'));
});

test('Allergen derivation: a replaced, a removed and an undeclared ingredient', () => {
  const f = fixture(), build = args => f.call(M + 'menu.item.get', args).build.allergens;
  const plain = build({id:'itm-mocha', size:'M'});
  assert.deepEqual([plain.contains, plain.may_contain], [['milk'], []]);
  const oat = build({id:'itm-mocha', size:'M', options:opts('opt-milk-oat')});
  assert.deepEqual([oat.contains, oat.may_contain], [['milk'], ['wheat']]);
  const swapped = build({id:'itm-mocha', size:'M', options:opts('opt-milk-oat'), removed:['ing-whipped-cream']});
  assert.deepEqual([swapped.contains, swapped.may_contain, swapped.status, swapped.undeclared], [[], ['milk', 'wheat'], 'complete', []]);
  const cookie = f.call(M + 'menu.item.get', {id:'itm-cookie', size:'one'}).build;
  assert.deepEqual([cookie.allergens.status, cookie.allergens.undeclared, cookie.allergens.contains, cookie.kcal, cookie.kcal_note],
    ['incomplete', ['Oat chocolate cookie (bakery partner)'], [], null, 'not available']);
});

test('W5: cart.add_from so-0003 gives five lines, the maple pecan line out_of_season for a 2026-12-03 pickup; the toffee line is skipped', () => {
  const f = fixture(), pickup = {store_id:'st-larch', pickup_at:T('2026-12-03', '09:40')};
  const r = f.call(M + 'cart.add_from', {id:'so-0003'});
  assert.deepEqual([r.added, r.skipped], [['cl-1351', 'cl-1352', 'cl-1353', 'cl-1354', 'cl-1355'], []]);
  assert.deepEqual(r.cart.lines.map(l => [l.item_id, l.label, l.person_ref]), [['itm-maple-pecan-latte', 'Maren', 'person-maren'], ['itm-latte', 'Sam', 'person-sam'],
    ['itm-mocha', 'Dana', 'person-dana'], ['itm-tea-hot', 'Luis', 'person-luis'], ['itm-chai-iced', 'Ruth', 'person-ruth']]);
  const before = f.call(M + 'cart.get', pickup);
  assert.deepEqual(before.lines.map(l => [l.price_cents, l.flags]), [[625, ['out_of_season']], [625, []], [650, []], [370, []], [720, []]]);
  assert.deepEqual(before.lines[4].allergens.contains, ['milk']);
  // The fixed Thursday run of DESIGN section 8: both lines changed in place.
  f.call(M + 'cart.update_line', {id:'cl-1351', patch:{item_id:'itm-gingerbread-oat-latte'}});
  f.call(M + 'cart.update_line', {id:'cl-1355', patch:{options:opts('opt-milk-oat', 'opt-foam-oat')}});
  const fixed = f.call(M + 'cart.get', pickup);
  assert.deepEqual(fixed.lines.map(l => [l.line_id, l.item_id, l.price_cents, l.flags]), [['cl-1351', 'itm-gingerbread-oat-latte', 645, []],
    ['cl-1352', 'itm-latte', 625, []], ['cl-1353', 'itm-mocha', 650, []], ['cl-1354', 'itm-tea-hot', 370, []], ['cl-1355', 'itm-chai-iced', 720, []]]);
  assert.deepEqual([fixed.subtotal_cents, fixed.lines[4].allergens.contains], [3010, []]);
  const other = f.call(M + 'cart.add_from', {id:'so-0002'});
  assert.deepEqual(other.skipped, [{index:0, item_id:'itm-latte', reason:'discontinued_option', option_id:'opt-syrup-toffee'}]);
  assert.deepEqual(other.cart.lines.slice(5).map(l => [l.line_id, l.item_id]), [['cl-1356', 'itm-croissant'], ['cl-1357', 'itm-muffin']]);
  assert.ok(!f.data.cart.lines.some(l => l.options.some(o => o.option_id === 'opt-syrup-toffee')));
});

test('W5: saved.save from a past order, a rename through the patch, then saved.delete leaves a tombstone', () => {
  const f = fixture();
  const made = f.call(M + 'saved.save', {patch:{name:'Wednesday pair', source:{kind:'order', order_id:'ord-0418'}}});
  assert.deepEqual([made.created, made.saved.saved_id, made.saved.store_id, made.saved.mode], [true, 'so-0006', null, null]);
  assert.deepEqual(made.saved.lines.map(l => [l.item_id, l.size, l.options.map(o => o.option_id), l.label, l.unavailable]),
    [['itm-drip', 'M', [], 'Maren', false], ['itm-latte', 'M', ['opt-milk-oat'], 'Sam', false]]);
  const renamed = f.call(M + 'saved.save', {id:'so-0006', patch:{name:"Sam's oat latte run"}});
  assert.deepEqual([renamed.created, renamed.saved.name, renamed.saved.lines], [false, "Sam's oat latte run", made.saved.lines]);
  assert.equal(f.call(M + 'saved.delete', {id:'so-0006'}).deleted_at, '2026-12-03T07:40:00-07:00');
  assert.ok(!f.call(M + 'saved.list').saved.some(s => s.saved_id === 'so-0006'));
  const tomb = f.data.saved.find(s => s.saved_id === 'so-0006');
  assert.deepEqual([tomb.deleted_at, tomb.history.map(h => [h.action, h.acted_by.via, h.detail])], ['2026-12-03T07:40:00-07:00',
    [['created', 'tool', {source:'order', order_id:'ord-0418'}], ['updated', 'tool', {fields:['name']}], ['deleted', 'tool', null]]]);
});

test('Event store.availability_changed: evt-5102 sells out oat milk at Riverside; an unknown store is not_found', () => {
  const f = fixture(), ev = {event_id:'evt-5102', at:'2026-12-03T07:58:00-07:00', operation:M + 'store.availability_changed',
    payload:{store_id:'st-riverside', option_id:'opt-milk-oat', available:false}};
  f.event(ev);
  const st = f.data.stores.find(s => s.store_id === 'st-riverside');
  assert.deepEqual(st.sold_out.at(-1), {ref:'opt-milk-oat', since:ev.at, event_id:'evt-5102', until:null, until_event_id:null});
  assert.deepEqual(st.history.at(-1), {at:ev.at, action:'sold_out', acted_by:{via:'event', event_id:'evt-5102', actor:'store'}, detail:{ref:'opt-milk-oat'}});
  assert.deepEqual(f.call(M + 'stores.get', {id:'st-riverside'}).store.sold_out, [{ref:'opt-milk-oat', ref_kind:'option', name:'Oat milk', since:ev.at}]);
  const oatChai = store_id => f.call(M + 'menu.item.get', {id:'itm-chai-iced', size:'M', options:opts('opt-milk-oat'), store_id});
  refused(f, 'sold_out', () => oatChai('st-riverside'));
  assert.equal(oatChai('st-larch').build.unit_cents, 625);
  refused(f, 'not_found', () => f.event({...ev, event_id:'evt-5102-x', payload:{...ev.payload, store_id:'st-nowhere'}}));
});

test('Receipt: the same bytes on two reads, under 8 KB, sha256 of the decoded bytes', () => {
  const f = fixture(), first = f.call(M + 'orders.receipt', {id:'ord-0418'});
  f.advance(T('2026-12-03', '17:00'));
  const second = f.call(M + 'orders.receipt', {id:'ord-0418'}), bytes = Buffer.from(first.file.base64, 'base64');
  assert.deepEqual([second.file, second.text], [first.file, first.text]);
  assert.deepEqual([first.order_id, first.file.filename, first.file.mime_type], ['ord-0418', 'mochadillo-receipt-ord-0418.txt', 'text/plain']);
  assert.equal(bytes.toString('utf8'), first.text);
  assert.ok(bytes.length < 8192);
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'), first.file.sha256);
  assert.match(first.text, /Total +\$10\.86\n/);
});
