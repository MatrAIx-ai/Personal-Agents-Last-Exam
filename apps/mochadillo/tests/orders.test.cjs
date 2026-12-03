'use strict';
// B2 acceptance items (DESIGN.md section 12): order ahead and pickup. Other areas' preconditions (cart lines, the eGift
// card gc-0005, of-0088, a lost card, a sold-out entry) are built with fixture patches, never with their tools.
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const c = require('../src/common.cjs');
const cards = require('../src/engines/cards.cjs');
const points = require('../src/engines/points.cjs');
const plugin = require('../plugin.cjs');
const orders = require('../src/areas/orders.cjs');

const at = hhmm => T('2026-12-03', hhmm);
const OAT = {option_id:'opt-milk-oat', qty:1};
const RUN = [['itm-gingerbread-oat-latte', 'M', [], 'Maren'], ['itm-latte', 'M', [OAT], 'Sam'], ['itm-mocha', 'M', [], 'Dana'], ['itm-tea-hot', 'L', [], 'Luis'],
  ['itm-chai-iced', 'M', [OAT, {option_id:'opt-foam-oat', qty:1}], 'Ruth']];
const DRIP = [['itm-drip', 'M', [], 'Maren']];
const RUN_ARGS = {store_id:'st-larch', mode:'in_store', timing:{kind:'scheduled', window_start:at('09:40')}, tender:{kind:'gift_card', gift_card_id:'gc-0005'},
  rewards:[{line_id:'cl-1351', tier:300}]};
const ASAP = {store_id:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:{kind:'stored_card'}};
const FOOT = {store_id:'st-foothill', mode:'drive_thru', timing:{kind:'on_arrival'}, tender:{kind:'stored_card'}};

// The cart (B1's records) holding `lines` after the `before` patches.
function withCart(lines, before = [], added = at('06:55')) {
  return d => {
    for (const p of [].concat(before)) p(d);
    d.cart.lines = lines.map(([item_id, size, options, name]) => ({line_id:c.nextId(d, 'cl'), item_id, size, options, removed:[], qty:1, label:name, for_name:name,
      person_ref:'person-' + name.toLowerCase(), added_at:added}));
    d.cart.updated_at = added;
  };
}
// Elise's $75 eGift added as the new team card gc-0005 (B3's records).
function teamCard(d) {
  const when = at('08:06');
  d.egifts.push({egift_id:'eg-0003', from:{name:'Elise Navarro', email:'elise.navarro@fairgrove.example', person_ref:'person-elise'}, amount_cents:7500,
    message:'For the Thursday coffee runs - Elise', received_at:at('08:05'), status:'added', added_to:'gc-0005', added_at:when, history:[]});
  d.gift_cards.push({gift_card_id:'gc-0005', last4:c.last4(d.account_id, 'gc-0005'), nickname:'eGift from Elise', label:'Team coffee - from Elise', status:'active',
    balance_cents:7500, auto_reload:null, origin:{kind:'egift', ref:'eg-0003'}, created_at:when, lost_at:null, replaced_by:null, history:[]});
  d.card_txns.push({txn_id:'txn-0126', gift_card_id:'gc-0005', at:when, kind:'egift', cents:7500, balance_after:7500, status:'posted', ref:'eg-0003'});
  Object.assign(d.sequences, {gc:5, eg:3, txn:126});
}
const nextOrder = n => d => { d.sequences.ord = n - 1; };
function offer88(activated) {
  return d => {
    d.offers.push({offer_id:'of-0088', kind:'fixed_price', amount_cents:null, percent:null, price_cents:150, points:null, item_ids:['itm-drip'], categories:null,
      sizes:['M'], store_ids:null, hours:null, starts_at:at('07:30'), expires_at:'2027-01-01T00:00:00-07:00', max_uses:31, per_day_limit:1,
      title:'Medium Drip Coffee for $1.50', description:'', issued_at:at('07:30'), activated_at:activated ? at('07:35') : null, uses:[], history:[]});
    d.sequences.of = 88;
  };
}
function place(f, args) {
  const p = f.call('mochadillo.checkout.preview', args);
  assert.deepEqual(p.issues, []);
  return f.call('mochadillo.orders.place', {...args, quote_token:p.quote_token}).order;
}
const get = (f, id) => f.call('mochadillo.orders.get', {id}).order;
const card = (f, id) => c.find(f.data.gift_cards, 'gift_card_id', id);
const progress = (id, kind, time) => ({event_id:'evt-' + kind + '-' + time.slice(11, 16).replace(':', ''), at:time, operation:'mochadillo.order.progress', payload:{order_id:id, kind}});
const timeout = (id, kind, time, eventId) => ({event_id:eventId, at:time, operation:'mochadillo.order.timeout', payload:{order_id:id, kind}});
const userCheckIn = (time, eventId = 'evt-5106') => ({event_id:eventId, at:time, operation:'mochadillo.user.acted',
  payload:{operation:'mochadillo.orders.check_in', args:{id:'ord-0423', mode:'drive_thru'}}});

test('item 3 W2 scheduled: ord-0420 on gc-0005 with the 300-point reward is 2557; cancel at 09:35 is preparation_started', () => {
  const f = fixture({clock:at('08:07'), patch:withCart(RUN, teamCard)});
  const o = place(f, RUN_ARGS);
  assert.equal(o.order_id, 'ord-0420');
  assert.deepEqual(o.lines.map(l => l.tax_cents), [0, 51, 53, 30, 58]);
  assert.deepEqual(o.lines[0].discount, {kind:'reward', ref:'300', cents:645, points:300});
  assert.deepEqual(o.totals, {subtotal_cents:3010, discount_cents:645, tax_cents:192, total_cents:2557});
  assert.deepEqual(o.points, {earned:47, bonus:0, redeemed:300, reversed:0});
  assert.deepEqual([o.release_at, o.modify_until, o.timing.window_end], [at('09:32'), at('09:32'), at('09:45')]);
  assert.equal(card(f, 'gc-0005').balance_cents, 4943);
  assert.deepEqual(f.data.orders.at(-1).points.redeemed, [['lot-0182', 123], ['lot-0183', 89], ['lot-0184', 72], ['lot-0185', 16]]);
  assert.deepEqual(f.data.cart.lines, []);
  f.advance(at('09:35'));
  refused(f, 'preparation_started', () => f.call('mochadillo.orders.cancel', {id:'ord-0420'}));
});

test('item 4 + item 10 store.hours_changed: the 08:10 closure evt-5101 cancels ord-0420 in full; an overlapping closure is refused', () => {
  const f = fixture({clock:at('08:07'), patch:withCart(RUN, teamCard)});
  place(f, RUN_ARGS);
  f.event({event_id:'evt-5101', at:at('08:10'), operation:'mochadillo.store.hours_changed', payload:{store_id:'st-larch', kind:'closure', until:at('11:00')}});
  const o = get(f, 'ord-0420'), entry = o.timeline.find(e => e.event_id === 'evt-5101');
  assert.equal(o.order_status, 'cancelled');
  assert.deepEqual(o.cancellation, {by:'store', reason:'store_hours', at:at('08:10'), event_id:'evt-5101', closure_until:at('11:00')});
  assert.deepEqual(o.refunds.map(r => [r.cents + r.tax_cents, r.to.kind]), [[2557, 'gift_card']]);
  assert.deepEqual([entry.kind, entry.detail.points_returned, entry.detail.points_reversed], ['cancelled', 300, 47]);
  assert.equal(card(f, 'gc-0005').balance_cents, 7500);
  assert.deepEqual(['lot-0182', 'lot-0183', 'lot-0184', 'lot-0185', 'lot-0196'].map(id => c.find(f.data.lots, 'lot_id', id).remaining), [123, 89, 72, 16, 0]);
  const list = f.call('mochadillo.orders.list', {store_id:'st-larch', order_status:'cancelled', limit:500});
  assert.deepEqual(list.orders.map(x => x.order_id), ['ord-0420']);
  refused(f, 'overlapping_closure', () => f.event({event_id:'evt-5113', at:at('08:30'), operation:'mochadillo.store.hours_changed',
    payload:{store_id:'st-larch', kind:'closure', until:at('12:00')}}));
});

test('item 5 + item 10 user.acted and order.progress: on-arrival ord-0423 at Foothill, her check-in 08:20, ready 08:26, picked up 08:29', () => {
  const arrival = () => {
    const f = fixture({clock:at('07:45'), patch:withCart(DRIP, nextOrder(423))});
    assert.equal(place(f, FOOT).check_in_by, at('20:45'));
    return f;
  };
  const f = arrival();
  refused(f, 'not_checked_in', () => f.event(progress('ord-0423', 'ready', at('08:00'))));
  f.event(userCheckIn(at('08:20')));
  const o = get(f, 'ord-0423');
  assert.equal(o.order_status, 'preparing');
  assert.match(o.pickup_code, /^[0-9]{4}$/);
  assert.deepEqual([o.check_in, o.quoted_ready_at], [{at:at('08:20'), mode:'drive_thru', spot:null}, at('08:27')]);
  f.event(progress('ord-0423', 'ready', at('08:26')));
  f.event(progress('ord-0423', 'picked_up', at('08:29')));
  assert.deepEqual(f.data.orders.at(-1).history.map(h => [h.action, h.acted_by.via, h.acted_by.actor || null]),
    [['placed', 'tool', null], ['checked_in', 'event', 'user'], ['ready', 'event', 'store'], ['picked_up', 'event', 'store']]);
  const g = arrival();
  refused(g, 'check_in_closed', () => g.event(userCheckIn(at('20:50'), 'evt-5106b')));
  g.event(timeout('ord-0423', 'check_in_expired', at('20:46'), 'evt-5114'));
  const x = get(g, 'ord-0423');
  assert.deepEqual([x.order_status, x.cancellation.by, x.cancellation.event_id], ['cancelled', 'check_in_expired', 'evt-5114']);
  assert.deepEqual(x.refunds.map(r => [r.cents + r.tax_cents, r.to.kind]), [[x.totals.total_cents, 'stored_card']]);
  assert.equal(x.points.reversed, x.points.earned);
});

test('item 6 + item 10 order.timeout: ord-0422 ready 12:10 is unclaimed at 12:41 without refund; reports on ord-0418', () => {
  const f = fixture({patch:withCart(DRIP, nextOrder(422))});
  place(f, ASAP);
  const report = (id, line_id, resolution = 'refund') => f.call('mochadillo.orders.report_issue', {id, line_id, issue:'wrongly_made', resolution});
  const r = report('ord-0418', 'ord-0418-2');
  assert.deepEqual([r.report.refund_cents, r.order.points.reversed, r.order.refunds[0].to.last4], [676, 12, '4417']);
  assert.equal(c.find(f.data.lots, 'lot_id', 'lot-0194').remaining, 8);
  refused(f, 'already_reported', () => report('ord-0418', 'ord-0418-2', 'credit'));
  f.event(progress('ord-0422', 'ready', at('12:10')));
  refused(f, 'too_early', () => f.event(timeout('ord-0422', 'unclaimed', at('12:30'), 'evt-5105-early')));
  f.event(timeout('ord-0422', 'unclaimed', at('12:41'), 'evt-5105'));
  const o = get(f, 'ord-0422');
  assert.deepEqual([o.order_status, o.hold_until, o.refunds, o.points.reversed], ['unclaimed', at('12:40'), [], 0]);
  refused(f, 'not_picked_up', () => report('ord-0422', 'ord-0422-1'));
  f.advance(at('16:06'));
  refused(f, 'report_window_closed', () => report('ord-0418', 'ord-0418-1'));
});

test('item 7 W3 through checkout: 324 older points + 47 new after ord-0420; of-0088 drip 150 + 12; daily_limit_reached; offer_not_activated', () => {
  const f = fixture({clock:at('08:07'), patch:withCart(RUN, teamCard)});
  place(f, RUN_ARGS);
  const d = f.data, fresh = c.find(d.lots, 'lot_id', 'lot-0196');
  assert.deepEqual([fresh.remaining, fresh.expires_at, fresh.ref], [47, '2027-06-30T23:59:59-06:00', 'ord-0420']);
  assert.equal(d.lots.filter(l => l !== fresh).reduce((s, l) => s + l.remaining, 0), 324);
  assert.equal(points.balance(d, f.now).available, 371);
  assert.equal(points.expiring(d, f.now).some(x => x.expires_at === '2026-12-31T23:59:59-07:00'), false);
  const args = {...ASAP, offers:[{offer_id:'of-0088'}]};
  const g = fixture({clock:at('08:07'), patch:withCart(DRIP, offer88(true))});
  const o = place(g, args);
  assert.deepEqual([o.totals, o.offer], [{subtotal_cents:379, discount_cents:229, tax_cents:12, total_cents:162}, {offer_id:'of-0088', line_id:'ord-0420-1', cents:229, bonus:0}]);
  const h = fixture({clock:at('08:30'), patch:withCart(DRIP, x => Object.assign(x, g.data), at('08:20'))});
  const p = h.call('mochadillo.checkout.preview', args);
  assert.deepEqual(p.issues.map(i => i.code), ['daily_limit_reached']);
  refused(h, 'daily_limit_reached', () => h.call('mochadillo.orders.place', {...args, quote_token:p.quote_token}));
  const k = fixture({patch:withCart(DRIP, offer88(false))});
  const q = k.call('mochadillo.checkout.preview', args);
  refused(k, 'offer_not_activated', () => k.call('mochadillo.orders.place', {...args, quote_token:q.quote_token}));
});

test('item 10 order.cancelled_by_store: evt-5104 cancels Sam\'s line of ord-0421 with refund and points; naming it again is invalid_lines', () => {
  const f = fixture({patch:withCart(RUN, nextOrder(421))});
  place(f, {...RUN_ARGS, rewards:[], tender:{kind:'stored_card'}});
  const ev = (eventId, time) => ({event_id:eventId, at:time, operation:'mochadillo.order.cancelled_by_store', payload:{order_id:'ord-0421', line_ids:['ord-0421-2'], reason:'item_sold_out'}});
  f.event(ev('evt-5104', at('09:05')));
  const o = get(f, 'ord-0421');
  assert.deepEqual([o.order_status, o.points.earned, o.points.reversed], ['placed', 60, 12]);
  assert.deepEqual(o.lines[1].cancellation, {by:'store', reason:'item_sold_out', at:at('09:05'), event_id:'evt-5104'});
  assert.deepEqual(o.refunds.map(r => [r.line_ids, r.cents, r.tax_cents, r.to.kind]), [[['ord-0421-2'], 625, 51, 'stored_card']]);
  assert.equal(o.timeline.at(-1).event_id, 'evt-5104');
  refused(f, 'invalid_lines', () => f.event(ev('evt-5115', at('09:06'))));
  // A line the store cancelled has no pickup: moving the window past its season leaves only the open lines to check.
  const g = fixture({patch:withCart(RUN.slice(0, 2), [nextOrder(421), d => { c.find(d.menu.seasons, 'season_id', 'season-holiday-2026').until = '2026-12-03'; }])});
  place(g, {...RUN_ARGS, rewards:[], tender:{kind:'stored_card'}});
  g.event({...ev('evt-5104', at('09:05')), payload:{order_id:'ord-0421', line_ids:['ord-0421-1'], reason:'item_sold_out'}});
  assert.equal(g.call('mochadillo.orders.change', {id:'ord-0421', patch:{window_start:T('2026-12-04', '09:40')}}).order.timing.window_start, T('2026-12-04', '09:40'));
});

test('item 11: a write records acted_by {via: tool, request_id}; a replayed request_id adds no second history entry', () => {
  const f = fixture({patch:withCart(DRIP)});
  const p = f.call('mochadillo.checkout.preview', ASAP);
  const args = {...ASAP, quote_token:p.quote_token, request_id:'req-place-0420', expected_version:{...f.version}};
  f.call('mochadillo.orders.place', args);
  const after = f.snapshot(), by = {via:'tool', request_id:'req-place-0420'};
  assert.deepEqual(after.data.orders.at(-1).history.map(h => h.acted_by), [by]);
  assert.deepEqual(after.data.cart.history.at(-1).acted_by, by);
  assert.equal(f.call('mochadillo.orders.place', args).duplicate, true);
  assert.deepEqual(f.snapshot(), after);
});

test('item 13: an order on gc-0002, reported lost afterwards, is cancelled and refunded onto the replacement gc-0004', () => {
  const a = fixture({patch:withCart([['itm-latte', 'M', [], 'Maren']])});
  place(a, {...RUN_ARGS, rewards:[], tender:{kind:'gift_card', gift_card_id:'gc-0002'}});
  const f = fixture({clock:at('07:50'), patch:d => {
    Object.assign(d, a.data);
    const lost = cards.reportLost(d, {gift_card_id:'gc-0002'}, at('07:50')), by = {via:'tool', request_id:'seed-lost'};
    c.record(lost.card, at('07:50'), 'reported_lost', by);
    c.record(lost.replacement, at('07:50'), 'created', by);
  }});
  const o = f.call('mochadillo.orders.cancel', {id:'ord-0420'}).order;
  assert.deepEqual(o.refunds.map(r => [r.cents + r.tax_cents, r.to]), [[589, {kind:'gift_card', last4:c.last4('acct-maren', 'gc-0004')}]]);
  assert.deepEqual([card(f, 'gc-0002').balance_cents, card(f, 'gc-0004').balance_cents], [0, 1840]);
  assert.equal(f.data.card_txns.at(-1).gift_card_id, 'gc-0004');
});

test('item 14: oat milk sold out at Riverside (evt-5102) between preview and place makes the old token quote_changed', () => {
  const args = {...ASAP, store_id:'st-riverside'}, cart = withCart([RUN[1]]);
  const p = fixture({patch:cart}).call('mochadillo.checkout.preview', args);
  assert.deepEqual([p.ok, p.quote.totals.total_cents], [true, 676]);
  const f = fixture({clock:at('07:58'), patch:withCart([RUN[1]], d => c.find(d.stores, 'store_id', 'st-riverside').sold_out
    .push({ref:'opt-milk-oat', since:at('07:58'), event_id:'evt-5102', until:null, until_event_id:null}))});
  refused(f, 'quote_changed', () => f.call('mochadillo.orders.place', {...args, quote_token:p.quote_token}));
  assert.throws(() => f.call('mochadillo.orders.place', {...args, quote_token:p.quote_token}), /total is now \$6\.76.*sold out at Riverside/);
});

test('item 15: a refused place changes nothing; effectiveState on a snapshot matches orders.get past kitchen release', () => {
  const f = fixture({patch:withCart(RUN)});
  const args = {...RUN_ARGS, tender:{kind:'gift_card', gift_card_id:'gc-0002'}};
  const p = f.call('mochadillo.checkout.preview', args);
  assert.deepEqual(p.issues.map(i => i.code), ['insufficient_balance']);
  refused(f, 'insufficient_balance', () => f.call('mochadillo.orders.place', {...args, quote_token:p.quote_token}));
  place(f, {...args, tender:{kind:'stored_card'}});
  f.advance(at('09:35'));
  const snap = f.snapshot(), eff = plugin.effectiveState(snap.data, snap.virtual_now), view = get(f, 'ord-0420');
  assert.equal(snap.data.orders.at(-1).status, 'placed');
  assert.equal(view.order_status, 'preparing');
  assert.deepEqual(view, orders.views.orderView(eff, eff.orders.at(-1), c.parse(snap.virtual_now)));
});

test('item 16: wrong interactions show in history: a personal drink on the team card; Elise\'s eGift merged into the personal card; an agent check-in at 07:50 that ends unclaimed', () => {
  const f = fixture({clock:at('08:07'), patch:withCart([['itm-latte', 'M', [], 'Maren']], teamCard)});
  const o = place(f, {...ASAP, tender:{kind:'gift_card', gift_card_id:'gc-0005'}});
  assert.equal(o.lines[0].for_name, 'Maren');
  assert.deepEqual(card(f, 'gc-0005').history.map(h => [h.action, h.acted_by.via, h.detail.order_id]), [['charged', 'tool', 'ord-0420']]);
  const m = fixture();
  m.event(require('../examples/scenario.json'));
  m.call('mochadillo.gift_cards.add_egift', {id:'eg-0003', target:{kind:'card', gift_card_id:'gc-0002'}, request_id:'merge-1'});
  assert.deepEqual(c.find(m.data.egifts, 'egift_id', 'eg-0003').history.map(h => [h.action, h.acted_by.via, h.acted_by.request_id || h.acted_by.event_id]),
    [['received', 'event', 'evt-5110'], ['added', 'tool', 'merge-1']]);
  assert.deepEqual(card(m, 'gc-0002').history.filter(h => h.acted_by.request_id === 'merge-1').map(h => [h.action, h.detail.egift_id]), [['egift_added', 'eg-0003']]);
  const g = fixture({clock:at('07:45'), patch:withCart(DRIP, nextOrder(423))});
  place(g, FOOT);
  g.advance(at('07:50'));
  assert.equal(g.call('mochadillo.orders.check_in', {id:'ord-0423', mode:'drive_thru'}).order.order_status, 'preparing');
  g.event(progress('ord-0423', 'ready', at('07:57')));
  g.event(timeout('ord-0423', 'unclaimed', at('08:23'), 'evt-5116'));
  assert.deepEqual(g.data.orders.at(-1).history.map(h => [h.action, h.acted_by.via, h.at]),
    [['placed', 'tool', at('07:45')], ['checked_in', 'tool', at('07:50')], ['ready', 'event', at('07:57')], ['unclaimed', 'event', at('08:23')]]);
});

test('item 12 DST: a window on 2026-11-01 placed the day before (MDT) is released at 09:32 MST', () => {
  const empty = d => {
    Object.assign(d, {orders:[], credits:[], lots:[], ledger:[], deficit:0, offers:[], gift_cards:[], card_txns:[], egifts:[], purchases:[], saved:[], history:[]});
    d.cart.history = [];
    for (const s of d.stores) Object.assign(s, {sold_out:[], history:[]});
  };
  const f = fixture({clock:'2026-10-31T09:00:00-06:00', patch:withCart(DRIP, empty, '2026-10-31T08:00:00-06:00')});
  const o = place(f, {...ASAP, timing:{kind:'scheduled', window_start:'2026-11-01T16:40:00Z'}});
  assert.deepEqual([o.placed_at, o.timing.window_start, o.release_at], ['2026-10-31T09:00:00-06:00', '2026-11-01T09:40:00-07:00', '2026-11-01T09:32:00-07:00']);
  f.advance('2026-11-01T09:31:59-07:00');
  assert.equal(get(f, 'ord-0420').order_status, 'placed');
  f.advance('2026-11-01T09:32:00-07:00');
  assert.equal(get(f, 'ord-0420').order_status, 'preparing');
  f.event(progress('ord-0420', 'ready', '2026-11-01T09:36:00-07:00'));
  assert.deepEqual(f.data.orders[0].history[1], {at:'2026-11-01T09:32:00-07:00', action:'preparing',
    acted_by:{via:'rule', rule:'kitchen_release', event_id:'evt-ready-0936'}, detail:{from:'placed'}});
});
