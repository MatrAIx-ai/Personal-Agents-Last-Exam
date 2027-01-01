'use strict';
// Standalone example on the App-only harness: one order from the bag to a return, with one example of each of the
// twelve events. The customer checks her insurance, orders two pairs (her own, with the plan's benefit, and one for
// her mother on a prescription with an ADD), and the events of examples/scenario.json and examples/schedule.json then
// run in time order. Between them the customer answers the store's two questions and asks for a return.
// Both files are written by scripts/generate-fixture.cjs, so the records they name are records of the seed.
const assert = require('node:assert/strict');
const {fixture} = require('../tests/harness.cjs');
const scenario = require('./scenario.json'), schedule = require('./schedule.json');
const T = 'framewright.', f = fixture(), before = f.data;
const {frame_id, color_id} = scenario.payload, other = before.frames.find(x => x.frame_id !== frame_id && x.colors.length >= 2);
const stock = data => data.frames.find(x => x.frame_id === frame_id).colors.find(x => x.color_id === color_id).stock;
const SV = {vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false};
// The customer's session: her plan, two pairs, the preview and the order.
f.call(T + 'insurance.check', {plan_id:'plan-brightwell', first_name:'Tamsin', last_name:'Okoye', date_of_birth:'1988-04-19', zip_code:'98107'});
for (const [fr, col, rx] of [[frame_id, color_id, 'rx-1'], [other.frame_id, other.colors[0].color_id, 'rx-4']]) {
  const line = f.call(T + 'cart.set_frame', {frame_id:fr, color_id:col}).id;
  f.call(T + 'cart.set_lenses', {line_id:line, ...SV});
  f.call(T + 'cart.set_prescription', {line_id:line, prescription_id:rx, add_to_bag:true});
}
const preview = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'}).preview, id = f.call(T + 'checkout.confirm', {id:preview.id}).id;
const order = () => f.call(T + 'orders.get', {id}).order;
assert.deepEqual(order().lines.map(l => l.coverage), ['benefit', 'additional']);
// What the customer does after an event.
const AFTER = {
  [scenario.event_id]:() => {assert.equal(order().hold.reason, 'color_unavailable'); f.call(T + 'orders.hold.respond', {id:order().hold.id, answer:'wait'});},
  'evt-3010':() => {assert.equal(order().hold.reason, 'add_on_prescription_single_vision_selected'); f.call(T + 'orders.hold.respond', {id:order().hold.id, answer:'keep_single_vision'});},
  'evt-3007':() => {f.call(T + 'returns.create', {id:f.call(T + 'returns.preview', {order_id:id, line_id:order().lines[1].line_id, kind:'refund', reason:'The frame is too heavy for her.'}).id});}
};
const seen = [];
for (const event of [scenario, ...schedule]) {
  f.event(event);
  seen.push(event.operation);
  if (AFTER[event.event_id]) AFTER[event.event_id]();
}
const after = f.data, o = order(), skipped = f.logs.filter(l => l.step === T + 'event_skipped').map(l => l.details.operation + ': ' + l.details.reason);
assert.notDeepEqual(after, before);
assert.deepEqual(stock(after), {state:'backordered', available_on:scenario.payload.available_on});
assert.equal(new Set(seen).size, 12, 'one example of each of the twelve events');
assert.deepEqual(skipped, [], 'every event found its record');
assert.equal(after.favorites.length, before.favorites.length + 1);
assert.deepEqual([o.status, o.claim.status, after.returns.at(-1).status, after.promotions.find(p => p.promotion_id === 'promo-pair-40').active], ['delivered', 'paid', 'label_issued', false]);
console.log(JSON.stringify({app:'framewright', applied:1 + schedule.length, event_kinds:new Set(seen).size, skipped,
  before:{[frame_id + '/' + color_id]:stock(before), favorites:before.favorites.length, orders:before.orders.length, returns:before.returns.length},
  order:{id, pairs:o.lines.map(l => l.title + ' (' + l.coverage + ')'), retail:o.retail_label, discounts:o.promotion_label, plan_paid:o.plan_paid_label, customer_paid:o.customer_paid_label,
    status_history:o.status_history.map(h => h.status), questions:o.holds.map(h => h.reason + ' -> ' + h.answer), claim:o.claim.status, notices:o.notices.map(n => n.kind)},
  after:{[frame_id + '/' + color_id]:stock(after), favorites:after.favorites.length, orders:after.orders.length, returns:after.returns.map(r => r.return_id + ' ' + r.kind + ' ' + r.status), outbound_notices:after.notices.length,
    signed_out:after.account.signed_out, verified:after.prescriptions.find(r => r.prescription_id === 'rx-3').status}}, null, 2));
