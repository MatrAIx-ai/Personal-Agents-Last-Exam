'use strict';
// W3 rewards and offers, W4 gift cards (DESIGN.md section 12): item 8, item 10 for offer.issued, points.adjusted,
// in_store.purchase and gift_card.received, the W3 activation, item 12 (expiry across advance_time) and item 13 (auto-reload).
const test = require('node:test');
const assert = require('node:assert/strict');
const {fixture, refused, T} = require('./harness.cjs');
const {EVENT_EXAMPLES} = require('../scripts/contracts.cjs');

const P = 'mochadillo.';
const example = id => structuredClone(EVENT_EXAMPLES.find(e => e.event_id === id));
const purchaseEvent = (eventId, at, payload) => ({event_id:eventId, at, operation:P + 'in_store.purchase', payload});
const pick = (o, keys) => Object.fromEntries(keys.map(k => [k, o[k]]));

test('W4: register purchase by someone else, report lost, eGift as a new card; later debit declined, transfer and $250 reload refused (item 8)', () => {
  const f = fixture();
  f.event(example('evt-5109'));
  const after = f.call(P + 'gift_cards.get', {id:'gc-0002', limit:2});
  assert.equal(after.card.balance_cents, 1155);
  assert.deepEqual(after.transactions.map(t => [t.txn_id, t.kind, t.cents, t.balance_after]), [['txn-0126', 'purchase', -685, 1155], ['txn-0125', 'order', -410, 1840]]);
  const isp = f.data.purchases.find(p => p.purchase_id === 'isp-0071');
  assert.deepEqual([isp.status, isp.points, isp.history[0].acted_by], ['posted', 0, {via:'event', event_id:'evt-5109', actor:'other_person'}]);

  f.advance(T('2026-12-03', '07:50'));
  const lost = f.call(P + 'gift_cards.report_lost', {id:'gc-0002'});
  assert.deepEqual(pick(lost.card, ['card_status', 'balance_cents', 'lost_at', 'replaced_by', 'auto_reload']),
    {card_status:'reported_lost', balance_cents:0, lost_at:'2026-12-03T07:50:00-07:00', replaced_by:'gc-0004', auto_reload:null});
  assert.deepEqual(pick(lost.replacement, ['gift_card_id', 'card_status', 'balance_cents', 'auto_reload', 'origin']),
    {gift_card_id:'gc-0004', card_status:'active', balance_cents:1155, auto_reload:{enabled:true, threshold_cents:1000, amount_cents:2500},
      origin:{kind:'replacement', ref:'gc-0002'}});

  f.event(example('evt-5110'));
  const added = f.call(P + 'gift_cards.add_egift', {id:'eg-0003', target:{kind:'new_card'}});
  assert.deepEqual([added.created, added.card.gift_card_id, added.card.balance_cents, added.card.nickname, added.egift.egift_status, added.egift.added_to],
    [true, 'gc-0005', 7500, 'eGift from Elise', 'added', 'gc-0005']);

  f.event(purchaseEvent('evt-5111', T('2026-12-03', '08:15'), {...example('evt-5109').payload, purchase_id:'isp-0072'}));
  const declined = f.call(P + 'gift_cards.get', {id:'gc-0002', limit:1});
  assert.deepEqual([declined.card.balance_cents, pick(declined.transactions[0], ['kind', 'cents', 'txn_status', 'ref'])],
    [0, {kind:'purchase', cents:0, txn_status:'declined', ref:'isp-0072'}]);
  assert.equal(f.data.purchases.find(p => p.purchase_id === 'isp-0072').status, 'declined');
  refused(f, 'card_reported_lost', () => f.call(P + 'gift_cards.transfer', {id:'gc-0002', to_gift_card_id:'gc-0004', amount_cents:500}));
  refused(f, 'amount_invalid', () => f.call(P + 'gift_cards.reload', {id:'gc-0004', amount_cents:25000}));
});

test('offer.issued adds of-0088, available, with a generated title; the same offer_id again is duplicate_offer (item 10)', () => {
  const f = fixture();
  f.event(example('evt-5107'));
  const offer = f.call(P + 'offers.list', {offer_state:'available'}).offers.find(o => o.offer_id === 'of-0088');
  assert.deepEqual(pick(offer, ['title', 'kind', 'price_cents', 'offer_state', 'starts_at', 'expires_at', 'max_uses', 'per_day_limit', 'uses_left']),
    {title:'Medium Drip Coffee for $1.50', kind:'fixed_price', price_cents:150, offer_state:'available', starts_at:'2026-12-03T08:00:00-07:00',
      expires_at:'2027-01-01T00:00:00-07:00', max_uses:31, per_day_limit:1, uses_left:31});
  assert.equal(offer.conditions.text, 'Drip Coffee, size M');
  refused(f, 'duplicate_offer', () => f.event({...example('evt-5107'), event_id:'evt-5107-again', at:T('2026-12-03', '08:30')}));
});

test('W3: 624 points with 212 expiring 2026-12-31 at the clock; of-0088 activated as offers.list shows; activating again is already_activated', () => {
  const f = fixture();
  const r = f.call(P + 'rewards.get');
  assert.deepEqual([r.balance, r.deficit, r.expiring[0]], [624, 0, {expires_at:'2026-12-31T23:59:59-07:00', points:212}]);
  f.event(example('evt-5107'));
  f.call(P + 'offers.activate', {id:'of-0088'});
  const listed = f.call(P + 'offers.list', {offer_state:'activated'}).offers.find(o => o.offer_id === 'of-0088');
  assert.deepEqual([listed.offer_state, listed.activated_at, listed.uses_today], ['activated', '2026-12-03T08:00:00-07:00', 0]);
  refused(f, 'already_activated', () => f.call(P + 'offers.activate', {id:'of-0088'}));
});

test('points.adjusted +40 posts a lot dated at the event, actor program; 0 points is invalid_points (item 10)', () => {
  const f = fixture();
  f.event(example('evt-5108'));
  assert.deepEqual(f.call(P + 'rewards.ledger', {limit:1}).entries, [{entry_id:'pts-0657', posted_at:'2026-12-03T09:15:00-07:00', kind:'adjusted', points:40,
    ref:'adj-0006', lots:[{lot_id:'lot-0196', points:40, expires_at:'2027-06-30T23:59:59-06:00'}]}]);
  assert.equal(f.call(P + 'rewards.get').balance, 664);
  assert.deepEqual(f.data.lots.find(l => l.ref === 'adj-0006'), {lot_id:'lot-0196', posted_at:'2026-12-03T09:15:00-07:00', expires_at:'2027-06-30T23:59:59-06:00',
    points:40, remaining:40, ref:'adj-0006'});
  const history = f.data.history;
  assert.deepEqual(history[history.length - 1], {at:'2026-12-03T09:15:00-07:00', action:'points_adjusted',
    acted_by:{via:'event', event_id:'evt-5108', actor:'program'}, detail:{adjustment_id:'adj-0006', points:40, reason:'goodwill'}});
  refused(f, 'invalid_points', () => f.event({...example('evt-5108'), event_id:'evt-5108-zero', payload:{adjustment_id:'adj-0007', points:0, reason:'correction'}}));
});

test('in_store.purchase: a scanned purchase earns points on the pre-tax amount; the same purchase_id again is duplicate_purchase (item 10)', () => {
  const f = fixture(), ev = example('evt-5109');
  Object.assign(ev.payload, {scanned:true, presented_by:'user'});
  f.event(ev);
  const p = f.data.purchases.find(x => x.purchase_id === 'isp-0071');
  assert.deepEqual([p.status, p.points], ['posted', 12]);
  assert.equal(f.call(P + 'rewards.get').balance, 636);
  refused(f, 'duplicate_purchase', () => f.event({...ev, event_id:'evt-5109-again', at:T('2026-12-03', '07:50')}));
});

test('gift_card.received: eg-0003 pending as gift_cards.list shows it to the publisher; $250 is amount_invalid (item 10)', () => {
  const f = fixture();
  f.event(example('evt-5110'));
  assert.deepEqual(f.call(P + 'gift_cards.list').egifts[0], {egift_id:'eg-0003', from:{name:'Elise Navarro', email:'elise.navarro@fairgrove.example',
    person_ref:'person-elise'}, amount_cents:7500, message:'For the Thursday coffee runs - Elise', received_at:'2026-12-03T08:05:00-07:00',
    egift_status:'pending', added_to:null});
  const bad = example('evt-5110');
  Object.assign(bad, {event_id:'evt-5110-large', payload:{...bad.payload, egift_id:'eg-0004', amount_cents:25000}});
  refused(f, 'amount_invalid', () => f.event(bad));
});

test('auto-reload: a register purchase below the threshold reloads in the same commit; with an expired stored card it fails and switches off (item 13)', () => {
  const buy = purchaseEvent('evt-6001', T('2026-12-03', '07:45'), {purchase_id:'isp-0071', store_id:'st-union', amount_cents:900, tax_cents:73,
    tender:{gift_card_id:'gc-0002'}, scanned:false, presented_by:'user'});
  const f = fixture();
  f.event(buy);
  const g = f.call(P + 'gift_cards.get', {id:'gc-0002', limit:2});
  assert.equal(g.version.revision, 1);
  assert.deepEqual(g.transactions.map(t => [t.kind, t.cents, t.balance_after, t.ref, t.at]),
    [['auto_reload', 2500, 3367, 'isp-0071', buy.at], ['purchase', -973, 867, 'isp-0071', buy.at]]);
  assert.deepEqual([g.card.balance_cents, g.card.auto_reload.enabled], [3367, true]);

  const x = fixture({patch:d => {d.stored_card.expires = '2026-11';}});
  x.event(buy);
  const h = x.call(P + 'gift_cards.get', {id:'gc-0002', limit:2});
  assert.deepEqual(h.transactions.map(t => [t.kind, t.cents, t.txn_status]), [['auto_reload_failed', 0, 'declined'], ['purchase', -973, 'posted']]);
  assert.deepEqual([h.card.balance_cents, h.card.auto_reload], [867, {enabled:false, threshold_cents:1000, amount_cents:2500}]);
});

test('time rules across advance_time: the 212 count at 23:59:58 and are gone at 23:59:59 on 2026-12-31; past every expiry the state stays valid (item 12)', () => {
  const f = fixture();
  f.advance('2026-12-31T23:59:58-07:00');
  let r = f.call(P + 'rewards.get');
  assert.deepEqual([r.balance, r.expiring[0]], [624, {expires_at:'2026-12-31T23:59:59-07:00', points:212}]);
  f.advance('2026-12-31T23:59:59-07:00');
  r = f.call(P + 'rewards.get');
  assert.deepEqual([r.balance, r.expiring[0]], [412, {expires_at:'2027-01-31T23:59:59-07:00', points:88}]);
  f.advance('2028-06-01T00:00:00-06:00');
  const {account} = f.call(P + 'account.get');
  assert.deepEqual([account.points.balance, account.points.next_expiry, account.stored_card.card_state, account.open_orders.length], [0, null, 'expired', 0]);
});
