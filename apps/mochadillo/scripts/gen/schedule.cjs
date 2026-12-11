'use strict';
// examples/schedule.json: sixteen events of all ten types after the clock, in `at` order, valid on the default seed. The
// proposal's examples are kept verbatim where they fit one sequence (evt-5109, evt-5102, evt-5107, evt-5110, evt-5108);
// Maren's own orders come as user.acted (her drive-thru order at Foothill, ord-0420, and a lunch pickup at Larch & 3rd,
// ord-0421), so the order events have open orders to act on. Quote tokens are computed on the seed the same way
// orders.place recomputes them.
const assert = require('node:assert/strict');
const c = require('../../src/common.cjs');
const {session} = require('./session.cjs');
const {EV, CLOCK} = require('./examples.cjs');

const at = hhmm => c.iso(c.atLocal('2026-12-03', hhmm));
const ev = (event_id, hhmm, op, payload) => ({event_id, at:at(hhmm), operation:'mochadillo.' + op, payload});
const acted = (event_id, hhmm, op, args) => ev(event_id, hhmm, 'user.acted', {operation:'mochadillo.' + op, args});

function build(seed) {
  const s = session(seed, CLOCK), events = [];
  const add = e => {s.event(e); events.push(e);};
  const token = (args, hhmm) => {
    const q = s.read('checkout.preview', args, at(hhmm));
    assert.equal(q.ok, true, 'schedule preview at ' + hhmm + ': ' + JSON.stringify(q.issues));
    return q.quote_token;
  };
  const lunch = s.data.saved.find(x => x.deleted_at === null && x.name === 'Dana and Luis');
  assert.ok(lunch, 'saved order "Dana and Luis"');
  add(EV[5109]);
  add(acted('evt-6101', '07:46', 'cart.add_line', {item_id:'itm-drip', size:'L', options:[], removed:[], qty:1, label:null}));
  const drive = {store_id:'st-foothill', mode:'drive_thru', timing:{kind:'on_arrival'}, tender:{kind:'stored_card'}};
  add(acted('evt-6102', '07:47', 'orders.place', {...drive, quote_token:token(drive, '07:47')}));
  add(ev('evt-5102', '07:58', 'store.availability_changed', {store_id:'st-riverside', option_id:'opt-milk-oat', available:false}));
  add(EV[5107]);
  add(EV[5110]);
  add(acted('evt-6103', '08:20', 'orders.check_in', {id:'ord-0420', mode:'drive_thru'}));
  add(ev('evt-6104', '08:26', 'order.progress', {order_id:'ord-0420', kind:'ready'}));
  add(ev('evt-6105', '08:29', 'order.progress', {order_id:'ord-0420', kind:'picked_up'}));
  add(ev('evt-5108', '09:15', 'points.adjusted', {adjustment_id:'adj-0006', points:40, reason:'goodwill'}));
  add(acted('evt-6106', '11:50', 'cart.add_from', {id:lunch.saved_id}));
  const pickup = {store_id:'st-larch', mode:'in_store', timing:{kind:'asap'}, tender:{kind:'gift_card', gift_card_id:'gc-0002'}};
  add(acted('evt-6107', '11:51', 'orders.place', {...pickup, quote_token:token(pickup, '11:51')}));
  add(ev('evt-6108', '11:55', 'order.cancelled_by_store', {order_id:'ord-0421', line_ids:['ord-0421-2'], reason:'item_sold_out'}));
  add(ev('evt-6109', '12:01', 'order.progress', {order_id:'ord-0421', kind:'ready'}));
  add(ev('evt-6110', '12:45', 'order.timeout', {order_id:'ord-0421', kind:'unclaimed'}));
  add(ev('evt-6111', '14:00', 'store.hours_changed', {store_id:'st-larch', kind:'override', date:'2026-12-24', open:'06:00', close:'13:00'}));
  s.validate('2026-12-03T14:00:00-07:00');
  const d = s.data, o420 = d.orders.find(x => x.order_id === 'ord-0420'), o421 = d.orders.find(x => x.order_id === 'ord-0421');
  assert.deepEqual([o420.status, o420.check_in && o420.check_in.mode, o421.status, o421.lines[1].cancelled_qty], ['picked_up', 'drive_thru', 'unclaimed', 1], 'schedule outcome');
  return {events, outcome:{gc_0002:d.gift_cards.find(g => g.gift_card_id === 'gc-0002').balance_cents, ord_0420:o420.status, ord_0421:o421.status,
    offers:d.offers.length, egifts:d.egifts.length, adjustments:d.ledger.filter(e => e.kind === 'adjusted').length}};
}

module.exports = {build};
