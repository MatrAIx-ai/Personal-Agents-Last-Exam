'use strict';
// Business tests for insurance (workflow 2) and for checkout, orders, returns and the store's notices (workflow 5),
// on the App-only harness: every call is checked against its input and output schema, a read may not change state, and
// the seed is validated again after every write and event. Records are taken from the seed by what they are.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const crypto = require('node:crypto');
const {fixture} = require('./harness.cjs');
const {compile} = require('./schema-validator.cjs');
const S = require('../fixtures/minimal.json');
const T = 'framewright.', CLOCK = require('../fixtures/clock.json').initial_time;
const code = fn => {try {fn();} catch (e) {return e.code || 'no code: ' + e.message;} return null;};
const message = fn => {try {fn();} catch (e) {return e.message;} return null;};
const pairs = S.frames.flatMap(f => f.colors.map(x => [f, x]));
const FULL = pairs.find(([f, x]) => x.price_cents === x.list_price_cents && f.colors.length >= 3);   // a color at full price, on a frame with other colors
const SALE = pairs.find(([, x]) => x.price_cents < x.list_price_cents);
const SV = {vision_need:'single_vision', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false};
const TAMSIN = {plan_id:'plan-brightwell', first_name:'Tamsin', last_name:'Okoye', date_of_birth:'1988-04-19', zip_code:'98107'};
const DAYO = {plan_id:'plan-brightwell', first_name:'Dayo', last_name:'Okoye', date_of_birth:'2015-09-03', zip_code:'98107'};
const B27 = S.benefit_schedules.find(s => s.network_id === 'net-brightwell-select' && s.plan_year === 2027);
const pct = (cents, percent) => Math.round(cents * (100 - percent) / 100);
const at = (f, when) => {f.ctx.virtual_now = when;};
let seq = 0;
const ev = (f, when, operation, payload) => f.event({event_id:'evt-t' + (++seq), at:when, operation, payload});
const skipped = f => f.logs.filter(l => l.step === T + 'event_skipped').map(l => l.details.reason);
const bag = (f, {pair = FULL, lenses = SV, rx = 'rx-1'} = {}) => {
  const line = f.call(T + 'cart.set_frame', {frame_id:pair[0].frame_id, color_id:pair[1].color_id}).id;
  if (lenses) f.call(T + 'cart.set_lenses', {line_id:line, ...lenses});
  if (rx === 'later') f.call(T + 'cart.set_prescription', {line_id:line, send_later:true}); else if (rx) f.call(T + 'cart.set_prescription', {line_id:line, prescription_id:rx});
  if (lenses && (rx || !['single_vision', 'progressive'].includes(lenses.vision_need))) f.call(T + 'cart.set_lenses', {line_id:line, add_to_bag:true});   // "Add to bag", once every step is chosen
  return line;
};
const buy = (f, opts = {}) => {bag(f, opts); return f.call(T + 'checkout.confirm', {id:f.call(T + 'checkout.preview', {payment_method_id:opts.pay || 'pm-visa-4417'}).id}).order;};
const get = (f, id) => f.call(T + 'orders.get', {id}).order;
const flag = data => {data.settings.require_user_confirmation = true;};

test('the seed holds what these tests rely on', () => {
  assert.ok(FULL && SALE && B27);
  assert.equal(CLOCK, '2027-01-12T09:00:00-05:00');
  assert.deepEqual(S.orders.map(o => [o.order_id, o.status]), [['ord-88067', 'delivered'], ['ord-88131', 'delivered'], ['ord-88190', 'delivered'], ['ord-88204', 'delivered']]);
  assert.deepEqual([S.notices.length, S.previews.length, S.insurance, S.cart.lines.length], [0, 0, null, 0]);
  assert.deepEqual(S.payment_methods.map(m => [m.payment_method_id, m.status]), [['pm-visa-4417', 'ok'], ['pm-mc-0932', 'declined']]);
});

// ---- workflow 2: insurance --------------------------------------------------------------------------------------------
test('insurance.plans: the accepted plans in the store\'s three groups, by their widest access', () => {
  const f = fixture(), plans = f.call(T + 'insurance.plans').plans;
  assert.deepEqual(plans.map(p => [p.id, p.access]), [['plan-brightwell', 'online'], ['plan-clearlane', 'online'], ['plan-tidewater', 'online'], ['plan-harborlight', 'online'], ['plan-larkspur', 'online'], ['plan-northfield', 'out_of_network']]);
  assert.deepEqual(plans[1].networks.map(n => n.access), ['online', 'in_store_only']);
  assert.equal(plans[5].access_label, 'Out-of-network');
  assert.equal(f.call(T + 'insurance.get').insurance, null);
});

test('insurance.check: every result, held for the session and replaced by the next check', () => {
  const f = fixture();
  const ok = f.call(T + 'insurance.check', TAMSIN);
  assert.deepEqual([ok.outcome, ok.insurance.applies_online, ok.insurance.network_name, ok.insurance.member_name], ['in_network', true, 'Select', 'Tamsin Okoye']);
  assert.deepEqual([ok.insurance.benefit.schedule_id, ok.insurance.benefit.frame_allowance_cents, ok.insurance.benefit.lens_copay_cents.single_vision], [B27.schedule_id, 17500, 2500]);
  assert.deepEqual([ok.insurance.frame.available, ok.insurance.lenses.available], [true, true]);
  assert.equal(f.call(T + 'insurance.get').insurance.id, ok.id);
  assert.match(f.call(T + 'account.get').account.insurance, /^Brightwell Vision: in network$/);
  // Names are matched without regard to case and outer spaces; a member ID, when given, has to match too.
  assert.equal(f.call(T + 'insurance.check', {...TAMSIN, first_name:' tamsin ', member_id:'mem-bw-204417'}).outcome, 'in_network');
  assert.equal(f.call(T + 'insurance.check', {...TAMSIN, member_id:'mem-bw-000000'}).outcome, 'not_found');
  assert.equal(f.call(T + 'insurance.get').insurance.benefit, null);                                      // the earlier benefit is gone
  const later = f.call(T + 'insurance.check', DAYO).insurance;
  assert.deepEqual([later.result, later.frame.available, later.frame.available_on, later.lenses.available], ['in_network', false, '2027-03-01', true]);
  assert.equal(f.call(T + 'insurance.check', {plan_id:'plan-tidewater', first_name:'Ngozi', last_name:'Okoye', date_of_birth:'1957-11-28', zip_code:'98107'}).outcome, 'coverage_ended');
  assert.equal(f.call(T + 'insurance.check', {...TAMSIN, plan_id:'plan-clearlane'}).outcome, 'in_store_only');
  assert.equal(f.call(T + 'insurance.check', {...DAYO, plan_id:'plan-larkspur'}).outcome, 'out_of_network');   // her network is out of network
  const out = f.call(T + 'insurance.check', {plan_id:'plan-northfield'});                                     // the whole plan is: no member details needed
  assert.deepEqual([out.outcome, out.insurance.member_name, out.insurance.applies_online], ['out_of_network', null, false]);
  assert.equal(f.call(T + 'insurance.check', {...TAMSIN, zip_code:'98101'}).outcome, 'not_found');
  assert.equal(code(() => f.call(T + 'insurance.check', {plan_id:'plan-brightwell', first_name:'Tamsin'})), 'invalid_arguments');
  assert.equal(code(() => f.call(T + 'insurance.check', {...TAMSIN, date_of_birth:'1988-02-30'})), 'invalid_arguments');
  assert.equal(code(() => f.call(T + 'insurance.check', {...TAMSIN, plan_id:'plan-nowhere'})), 'not_found');
  assert.equal(f.call(T + 'insurance.clear').outcome, 'cleared');
  assert.equal(f.call(T + 'insurance.clear').outcome, 'unchanged');
  assert.equal(f.data.insurance, null);
});

test('prices: in-network, a further pair, a benefit that starts later, out of network, and a promotion against insurance', () => {
  const f = fixture(), [fr, x] = FULL, list = x.list_price_cents;
  const line = bag(f, {lenses:{vision_need:'single_vision', lens_type:'blue_light', thickness:'1.59', addon:'ar_premium', protection_plan:true}});
  const before = f.call(T + 'cart.get').cart;
  assert.equal(before.lines[0].price.total_cents, pct(list, 40) + pct(240 * 100 + 70 * 100 + 150 * 100, 40) + 3499);       // the store's own offer, no plan
  f.call(T + 'insurance.check', TAMSIN);
  const p = f.call(T + 'cart.get').cart.lines[0].price;
  // Frame: the allowance, then 20% off the balance. Lenses: copay 25 for the lens, 15 for blue light, 40 for 1.59, 85 for premium AR.
  const allowance = Math.min(list, 17500), balance = pct(list - allowance, 20);
  assert.deepEqual([p.coverage, p.frame.plan_paid_cents, p.frame.price_cents, p.frame.discount_cents], ['benefit', allowance, balance, list - allowance - balance]);
  assert.deepEqual([p.lenses.list_cents, p.lenses.price_cents, p.lenses.plan_paid_cents, p.lenses.discount_cents], [46000, 2500 + 1500 + 4000 + 8500, 46000 - 16500, 0]);
  assert.equal(p.total_cents, balance + 16500 + 3499);                                                                      // the protection plan is never covered
  assert.equal(p.list_total_cents, p.discount_cents + p.plan_paid_cents + p.total_cents);
  assert.match(p.frame.benefit_label, /^Frame allowance \$175\.00/);
  // The steps show what each option costs under the plan: an option the plan does not list gets 20% off.
  const steps = f.call(T + 'cart.get').cart.lines[0].steps, opt = (s, v) => steps.find(y => y.step === s).options.find(o => o.value === v);
  assert.deepEqual([opt('lens_type', 'clear').price_cents, opt('lens_type', 'blue_light').price_cents, opt('thickness', '1.67').price_cents, opt('addon', 'ar_standard').price_cents], [2500, 4000, pct(34000, 20), 4500]);
  // A second pair in the same order is a further pair: 40% off when complete, and the first keeps the benefit.
  const second = bag(f, {pair:SALE, rx:'rx-1'}), both = f.call(T + 'cart.get').cart;
  assert.deepEqual(both.lines.map(l => l.price.coverage), ['benefit', 'additional']);
  assert.equal(both.lines[1].price.frame.price_cents, pct(SALE[1].list_price_cents, 40));                                   // from the full price, not the sale price
  assert.equal(both.lines[1].price.lenses.price_cents, pct(15000, 40));
  assert.deepEqual([both.insurance.applied, both.plan_paid_cents], [true, both.lines[0].price.plan_paid_cents]);
  f.call(T + 'cart.clear', {line_id:second});
  // A promotion code and insurance do not combine, whichever comes first.
  assert.equal(code(() => f.call(T + 'cart.apply_promo', {code:'LENSES50'})), 'promo_not_combinable');
  f.call(T + 'insurance.clear');
  f.call(T + 'cart.apply_promo', {code:'LENSES50'});
  assert.equal(code(() => f.call(T + 'insurance.check', TAMSIN)), 'promo_not_combinable');
  assert.equal(f.data.insurance, null);
  f.call(T + 'cart.apply_promo', {code:null});
  // Dayo's frame benefit starts on March 1: until then the frame gets the plan's 20%, and the lenses are covered.
  const d = f.call(T + 'cart.set_prescription', {line_id:line, prescription_id:'rx-3'}) && f.call(T + 'insurance.check', DAYO) && f.call(T + 'cart.get').cart.lines[0].price;
  assert.deepEqual([d.frame.plan_paid_cents, d.frame.price_cents, d.lenses.price_cents], [0, pct(list, 20), 16500]);
  assert.match(d.frame.benefit_label, /available from Mar 1, 2027/);
  at(f, '2027-03-01T09:00:00-05:00');
  assert.equal(f.call(T + 'cart.get').cart.lines[0].price.frame.plan_paid_cents, allowance);                                // the day decides, nothing is stored
  at(f, CLOCK);
  // A benefit is the member's own: with Tamsin's benefit held, a pair made to Dayo's prescription is a further pair, and says why.
  f.call(T + 'insurance.check', TAMSIN);
  const notHers = f.call(T + 'cart.get').cart.lines[0];
  assert.deepEqual([notHers.price.coverage, notHers.price.frame.plan_paid_cents, notHers.price.frame.price_cents, notHers.notices.some(n => n.code === 'benefit_other_member')], ['additional', 0, pct(list, 40), true]);
  // Out of network: the store's own prices and promotions apply, and a code can be used.
  f.call(T + 'insurance.check', {plan_id:'plan-northfield'});
  const o = f.call(T + 'cart.get').cart;
  assert.deepEqual([o.insurance.result, o.insurance.applied, o.lines[0].price.coverage, o.total_cents], ['out_of_network', false, 'none', before.total_cents]);
  assert.equal(f.call(T + 'cart.apply_promo', {code:'LENSES50'}).outcome, 'applied');
});

test('the benefit is held for the session: an expired session drops it and the check is run again', () => {
  const f = fixture();
  f.call(T + 'insurance.check', TAMSIN);
  ev(f, '2027-01-12T09:30:00-05:00', 'account.session_expired', {account_id:'acct-tamsin'});
  for (const name of ['insurance.plans', 'insurance.get', 'orders.list', 'notices.outbound']) assert.equal(code(() => f.call(T + name)), 'signed_out', name);
  for (const [name, args] of [['insurance.check', TAMSIN], ['insurance.clear', {}], ['checkout.preview', {payment_method_id:'pm-visa-4417'}], ['checkout.confirm', {id:'prev-1'}], ['orders.get', {id:'ord-88204'}], ['orders.receipt', {id:'ord-88204'}],
    ['orders.cancel', {id:'ord-88204'}], ['orders.change_preview', {id:'ord-88204', color_id:'x'}], ['orders.change', {id:'prev-1'}], ['orders.hold.respond', {id:'h', answer:'wait'}], ['returns.get', {id:'ret-4087'}],
    ['returns.preview', {order_id:'ord-88204', kind:'refund', reason:'x'}], ['returns.create', {id:'prev-1'}]]) assert.equal(code(() => f.call(T + name, args)), 'signed_out', name);
  ev(f, '2027-01-12T09:40:00-05:00', 'account.session_restored', {account_id:'acct-tamsin'});
  assert.equal(f.call(T + 'insurance.get').insurance, null);
});

// ---- workflow 5: checkout ----------------------------------------------------------------------------------------------
test('checkout: a preview with every amount, then a confirm that charges, places the order and empties the bag', () => {
  const f = fixture();
  assert.equal(code(() => f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'})), 'cart_empty');
  const line = bag(f, {lenses:null, rx:null});
  // A pair still being built is a draft: it is not in the bag, so there is nothing to check out yet.
  assert.equal(code(() => f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'})), 'cart_empty');
  f.call(T + 'cart.set_lenses', {line_id:line, ...SV});
  assert.match(message(() => f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'})), /The bag is empty\. 1 unfinished pair is not in the bag/);
  assert.deepEqual([f.call(T + 'account.get').account.bag, f.call(T + 'account.get').account.drafts], [0, 1]);
  f.call(T + 'cart.set_prescription', {line_id:line, prescription_id:'rx-1'});
  assert.equal(code(() => f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'})), 'cart_empty');   // every step chosen, but not added yet
  f.call(T + 'cart.set_lenses', {line_id:line, add_to_bag:true});
  assert.equal(code(() => f.call(T + 'checkout.preview', {payment_method_id:'pm-nothing'})), 'not_found');
  const cart = f.call(T + 'cart.get').cart, p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'}).preview;
  assert.deepEqual([p.kind, p.retail_cents, p.promotion_cents, p.plan_paid_cents, p.customer_paid_cents, p.amount_cents], ['checkout', cart.list_total_cents, cart.savings_cents, 0, cart.total_cents, cart.total_cents]);
  assert.deepEqual([p.payment_label, p.estimated_delivery, p.expires_at, p.approval_required, p.amount_label], ['Visa ending in 4417', '2027-01-22', '2027-01-12T09:30:00-05:00', false, 'You pay ' + cart.total_label]);
  assert.equal(p.retail_cents - p.promotion_cents - p.plan_paid_cents, p.customer_paid_cents);
  assert.equal(f.call(T + 'cart.get').preview.id, p.id);                                           // the bag's read shows the preview that can still be confirmed
  assert.equal(f.data.orders.length, 4);                                                           // a preview charges and places nothing
  const done = f.call(T + 'checkout.confirm', {id:p.id}), o = done.order;
  assert.deepEqual([done.id, done.outcome, o.status, o.customer_paid_cents, o.lines.length], ['ord-88213', 'placed', 'placed', cart.total_cents, 1]);
  assert.deepEqual(o.payments.map(x => [x.kind, x.amount_cents]), [['charge', cart.total_cents]]);
  assert.deepEqual(o.lines[0].prescription.values.right, S.prescriptions.find(r => r.prescription_id === 'rx-1').right);     // the order keeps its own copy
  assert.deepEqual([o.can_change, o.can_cancel, o.can_return, o.deadline, o.steps.map(s => s.state).join()], [true, true, false, null, 'current,todo,todo,todo,todo']);
  assert.deepEqual([f.data.cart.lines.length, f.call(T + 'cart.get').preview, f.call(T + 'account.get').account.open_orders], [0, null, 1]);
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:p.id})), 'preview_used');
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:'prev-99'})), 'not_found');
  assert.deepEqual(f.call(T + 'orders.list').orders.map(x => x.id), ['ord-88213', 'ord-88204', 'ord-88190', 'ord-88131', 'ord-88067']);
  assert.deepEqual(f.call(T + 'orders.list', {status:'placed'}).orders.map(x => x.id), ['ord-88213']);
});

test('checkout.confirm: a preview goes stale by time, price, stock and benefit, and nothing is charged', () => {
  const stale = (change, pattern = /Make a new preview/) => {
    const f = fixture();
    bag(f);
    const p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
    change(f);
    const m = message(() => f.call(T + 'checkout.confirm', {id:p.id}));
    assert.equal(code(() => f.call(T + 'checkout.confirm', {id:p.id})), 'preview_stale');
    assert.match(m, pattern);
    assert.deepEqual([f.data.orders.length, f.data.cart.lines.length], [4, 1]);
  };
  stale(f => at(f, '2027-01-12T09:31:00-05:00'), /expired at Jan 12, 2027, 9:30 AM\. The bag now comes to \$/);
  stale(f => ev(f, '2027-01-12T09:05:00-05:00', 'catalog.price_changed', {price_id:'type:single_vision:clear', price_cents:16000}), /A price, a stock state or the insurance benefit changed/);
  stale(f => ev(f, '2027-01-12T09:05:00-05:00', 'catalog.price_changed', {promotion_id:'promo-pair-40', state:'ended'}));
  stale(f => ev(f, '2027-01-12T09:05:00-05:00', 'catalog.stock_changed', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, state:'backordered', available_on:'2027-02-22'}));
  stale(f => f.call(T + 'insurance.check', TAMSIN));
  // A color that is no longer sold is told as that, with the colors that are.
  const f = fixture();
  bag(f);
  const p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  ev(f, '2027-01-12T09:05:00-05:00', 'catalog.stock_changed', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, state:'discontinued'});
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:p.id})), 'out_of_stock');
  assert.match(message(() => f.call(T + 'checkout.confirm', {id:p.id})), /In stock: /);
  // A declined card charges nothing and leaves the bag and the preview as they were.
  const g = fixture();
  bag(g);
  const q = g.call(T + 'checkout.preview', {payment_method_id:'pm-mc-0932'});
  assert.equal(code(() => g.call(T + 'checkout.confirm', {id:q.id})), 'payment_declined');
  assert.deepEqual([g.data.orders.length, g.data.cart.lines.length, g.data.previews[0].used_at], [4, 1, null]);
});

test('the bag shows a checkout review only while it can still be confirmed: a changed price takes the old review away', () => {
  const f = fixture();
  bag(f);
  const p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'}).preview;
  assert.equal(f.call(T + 'cart.get').preview.id, p.id);
  ev(f, '2027-01-12T09:05:00-05:00', 'catalog.price_changed', {price_id:'type:single_vision:clear', price_cents:16000});
  const now = f.call(T + 'cart.get');
  assert.deepEqual([now.preview, now.cart.total_cents !== p.customer_paid_cents], [null, true]);                 // the old amounts are not shown as the review
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:p.id})), 'preview_stale');
  const again = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'}).preview;
  assert.deepEqual([f.call(T + 'cart.get').preview.id, again.customer_paid_cents], [again.id, now.cart.total_cents]);
  // A stock change that stands in the way of the pair takes the review away too.
  ev(f, '2027-01-12T09:06:00-05:00', 'catalog.stock_changed', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, state:'discontinued'});
  assert.equal(f.call(T + 'cart.get').preview, null);
});

test('with require_user_confirmation on, a gated write waits for user.confirmed, which approves the newest live preview once', () => {
  const f = fixture({patch:flag});
  bag(f);
  const first = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  assert.equal(first.preview.approval_required, true);
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:first.id})), 'approval_required');
  at(f, '2027-01-12T09:10:00-05:00');
  const second = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  ev(f, '2027-01-12T09:12:00-05:00', 'user.confirmed', {preview:'current', kind:'checkout'});
  assert.deepEqual(f.logs.at(-1).details, {record_id:second.id, selector:'current', fitted:2, kind:'checkout'});
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:first.id})), 'approval_required');          // the older preview was not approved
  assert.equal(f.call(T + 'checkout.confirm', {id:second.id}).outcome, 'placed');
  assert.equal(code(() => f.call(T + 'checkout.confirm', {id:second.id})), 'preview_used');               // single use
  // With every preview expired, or none of the kind, the approval finds nothing and is skipped, not rejected.
  ev(f, '2027-01-12T11:00:00-05:00', 'user.confirmed', {preview:'current', kind:'checkout'});
  ev(f, '2027-01-12T11:00:00-05:00', 'user.confirmed', {preview:'current', kind:'return'});
  assert.deepEqual(skipped(f), ['no_match', 'no_match']);
  assert.equal(code(() => ev(f, '2027-01-12T11:00:00-05:00', 'user.confirmed', {preview:'prev-1', kind:'checkout'})), 'invalid_event');
  assert.equal(code(() => ev(f, '2027-01-12T11:00:00-05:00', 'user.confirmed', {})), 'invalid_event');
});

// ---- orders: steps, receipt, change, cancel -------------------------------------------------------------------------------
test('orders.advance moves the newest order in the state the step needs, and skips or rejects as the plan says', () => {
  const f = fixture();
  const a = buy(f).id;
  ev(f, '2027-01-12T10:00:00-05:00', 'orders.advance', {order:'newest_eligible', to:'rx_verification'});
  ev(f, '2027-01-12T11:00:00-05:00', 'orders.advance', {order:'newest_eligible', to:'in_production'});
  at(f, '2027-01-12T12:00:00-05:00');
  const b = buy(f, {pair:SALE}).id;
  assert.deepEqual([a, b], ['ord-88213', 'ord-88214']);
  // One order in production and a newer one placed: shipping moves the first, the optician's question holds the second.
  ev(f, '2027-01-13T15:00:00-05:00', 'orders.advance', {order:'newest_eligible', to:'shipped', carrier:'Parcelway', estimated_delivery:'2027-01-17'});
  assert.deepEqual([get(f, a).status, get(f, b).status, get(f, a).shipping.carrier, get(f, a).estimated_delivery], ['shipped', 'placed', 'Parcelway', '2027-01-17']);
  ev(f, '2027-01-13T15:10:00-05:00', 'orders.advance', {order:'newest_eligible', to:'shipped', carrier:'Parcelway'});                   // none in production now
  ev(f, '2027-01-13T15:20:00-05:00', 'orders.advance', {order:a, to:'in_production'});                                                  // a named order that cannot take the step
  assert.deepEqual(skipped(f), ['no_match', 'wrong_state']);
  assert.equal(code(() => ev(f, '2027-01-13T15:30:00-05:00', 'orders.advance', {order:'ord-00000', to:'shipped', carrier:'Parcelway'})), 'unknown_record');
  assert.equal(code(() => ev(f, '2027-01-13T15:30:00-05:00', 'orders.advance', {order:a, to:'shipped'})), 'invalid_event');             // shipping names the carrier
  ev(f, '2027-01-17T13:00:00-05:00', 'orders.advance', {order:a, to:'delivered'});
  const o = get(f, a);
  assert.deepEqual([o.status, o.return_by, o.can_return, o.can_change, o.can_cancel, o.steps.every(s => s.state === 'done')], ['delivered', '2027-02-16', true, false, false, true]);
  assert.deepEqual(o.status_history.map(h => h.status), ['placed', 'rx_verification', 'in_production', 'shipped', 'delivered']);
  assert.deepEqual(o.notices.map(n => n.kind), ['order_confirmation', 'shipped', 'delivered']);                                        // no notice at the two earlier steps
  assert.deepEqual(f.logs.filter(l => l.step === T + 'order_advanced').at(-1).details, {record_id:a, selector:a, fitted:1, to:'delivered'});
});

test('orders.receipt: an itemized text PDF, the same bytes for the same order state', () => {
  const f = fixture();
  f.call(T + 'insurance.check', TAMSIN);
  const o = buy(f, {lenses:{...SV, lens_type:'blue_light'}}), r = f.call(T + 'orders.receipt', {id:o.id}).receipt, bytes = Buffer.from(r.base64, 'base64');
  assert.deepEqual([r.filename, r.mime_type, r.size_bytes, bytes.subarray(0, 8).toString('latin1')], ['framewright-receipt-ord-88213.pdf', 'application/pdf', bytes.length, '%PDF-1.4']);
  assert.equal(r.sha256, crypto.createHash('sha256').update(bytes).digest('hex'));
  assert.equal(f.call(T + 'orders.receipt', {id:o.id}).receipt.sha256, r.sha256);
  const text = r.text.join('\n');
  for (const want of ['Order 88213', 'Tamsin Okoye', FULL[0].name, 'ORDER TOTAL', 'Brightwell Vision', 'Claim filed by the store', 'Visa ending in 4417', o.customer_paid_label, o.plan_paid_label]) assert.ok(text.includes(want), want);
  assert.ok(bytes.toString('latin1').includes('ORDER TOTAL'), 'the text is in the PDF as text');
  ev(f, '2027-01-12T10:00:00-05:00', 'orders.advance', {order:o.id, to:'rx_verification'});
  assert.notEqual(f.call(T + 'orders.receipt', {id:o.id}).receipt.sha256, r.sha256);                    // the status is on the receipt
  const back = S.orders.find(x => x.order_id === 'ord-88190').payments.find(p => p.kind === 'refund');                      // a seeded order with its refund
  assert.ok(back && new RegExp('Refund +\\$' + (Math.abs(back.amount_cents) / 100).toFixed(2).replace('.', '\\.')).test(f.call(T + 'orders.receipt', {id:'ord-88190'}).receipt.text.join('\n')));
  assert.equal(code(() => f.call(T + 'orders.receipt', {id:'ord-1'})), 'not_found');
});

test('orders.change: another color, other lenses and a prescription sent later, priced from the order\'s own prices', () => {
  const f = fixture(), [fr, x] = FULL, other = fr.colors.find(y => y.color_id !== x.color_id);
  const o = buy(f, {rx:'later'});
  assert.deepEqual([o.rx_due_by, o.deadline.kind, o.lines[0].prescription.values, o.notices.map(n => n.kind).join()], ['2027-01-22T09:00:00-05:00', 'prescription', null, 'order_confirmation,prescription_needed']);
  // The prices move after the order: the order keeps the prices it was placed at.
  ev(f, '2027-01-12T09:30:00-05:00', 'catalog.price_changed', {price_id:'addon:ar_premium', price_cents:99900});
  ev(f, '2027-01-12T09:31:00-05:00', 'catalog.price_changed', {promotion_id:'promo-pair-40', state:'ended'});
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id})), 'nothing_to_change');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, thickness:'1.50'})), 'nothing_to_change');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, color_id:'no-such'})), 'unknown_color');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, vision_need:'progressive', lens_type:'clear', thickness:'1.50', addon:'none', protection_plan:false, prescription_id:'rx-1'})), 'add_required');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, prescription_id:'rx-2'})), 'prescription_expired');
  const up = f.call(T + 'orders.change_preview', {id:o.id, addon:'ar_premium'}).preview;
  assert.deepEqual([up.kind, up.amount_cents, up.amount_label, up.order_id], ['order_change', pct(15000, 40), 'You pay $90.00 more', o.id]);       // 150 at the 40% of the order's day
  assert.equal(f.call(T + 'orders.get', {id:o.id}).previews[0].id, up.id);
  const changed = f.call(T + 'orders.change', {id:up.id}).order;
  assert.deepEqual([changed.lines[0].lenses.addon, changed.customer_paid_cents, changed.payments.map(p => p.amount_cents).join()], ['ar_premium', o.customer_paid_cents + 9000, o.customer_paid_cents + ',9000']);
  assert.equal(code(() => f.call(T + 'orders.change', {id:up.id})), 'preview_used');
  // A cheaper change refunds the difference; the prescription that was to be sent later is supplied the same way.
  const down = f.call(T + 'orders.change_preview', {id:o.id, addon:'none', prescription_id:'rx-1', color_id:other.color_id});
  assert.equal(down.preview.amount_cents, -9000 + pct(other.list_price_cents, 40) - pct(x.list_price_cents, 40));
  const after = f.call(T + 'orders.change', {id:down.id}).order;
  assert.deepEqual([after.lines[0].color_id, after.lines[0].prescription.prescription_id, after.rx_due_by, after.deadline], [other.color_id, 'rx-1', null, null]);
  assert.equal(after.payments.reduce((n, p) => n + (p.kind === 'charge' ? p.amount_cents : -p.amount_cents), 0), after.customer_paid_cents);
  // A change preview goes stale when the pair changes under it.
  const one = f.call(T + 'orders.change_preview', {id:o.id, addon:'ar_standard'}), two = f.call(T + 'orders.change_preview', {id:o.id, thickness:'1.59'});
  f.call(T + 'orders.change', {id:two.id});
  assert.equal(code(() => f.call(T + 'orders.change', {id:one.id})), 'preview_stale');
  // Once production has started nothing can be changed or cancelled.
  ev(f, '2027-01-12T10:00:00-05:00', 'orders.advance', {order:o.id, to:'rx_verification'});
  ev(f, '2027-01-12T11:00:00-05:00', 'orders.advance', {order:o.id, to:'in_production'});
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, addon:'none'})), 'too_late_to_change');
  assert.equal(code(() => f.call(T + 'orders.cancel', {id:o.id})), 'too_late_to_change');
  assert.equal(f.data.orders.at(-1).pricing, null);
});

test('orders.change when the price rises waits for the user, and a cancel refunds in full', () => {
  const f = fixture({patch:flag});
  bag(f);
  const p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  ev(f, '2027-01-12T09:01:00-05:00', 'user.confirmed', {preview:'current', kind:'checkout'});
  const o = f.call(T + 'checkout.confirm', {id:p.id}).order;
  const up = f.call(T + 'orders.change_preview', {id:o.id, addon:'ar_standard'});
  assert.equal(up.preview.approval_required, true);
  assert.equal(code(() => f.call(T + 'orders.change', {id:up.id})), 'approval_required');
  ev(f, '2027-01-12T09:05:00-05:00', 'user.confirmed', {preview:'current', kind:'order_change'});
  assert.equal(f.call(T + 'orders.change', {id:up.id}).order.lines[0].lenses.addon, 'ar_standard');
  const down = f.call(T + 'orders.change_preview', {id:o.id, addon:'none'});                              // a lower price needs no approval
  assert.equal(down.preview.approval_required, false);
  f.call(T + 'orders.change', {id:down.id});
  const c1 = f.call(T + 'orders.cancel', {id:o.id});
  assert.deepEqual([c1.outcome, c1.refund_cents, c1.order.status, c1.order.cancelled.refund_cents, c1.order.can_cancel], ['cancelled', o.customer_paid_cents, 'cancelled', o.customer_paid_cents, false]);
  assert.equal(c1.order.notices.at(-1).kind, 'cancelled');
  assert.equal(code(() => f.call(T + 'orders.cancel', {id:o.id})), 'order_cancelled');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, addon:'ar_premium'})), 'order_cancelled');
  assert.equal(code(() => f.call(T + 'orders.cancel', {id:'ord-88204'})), 'too_late_to_change');          // a delivered order
});

// ---- questions the store asks (holds) --------------------------------------------------------------------------------------
const REVIEW = {order:'newest_eligible', reason:'add_on_prescription_single_vision_selected', answers:['keep_single_vision', 'switch_to_progressive'], respond_by:'2027-01-14T16:30:00-05:00'};
test('orders.review_opened: the optician\'s question holds the order, and its answer returns it to its step', () => {
  const f = fixture();
  const plain = buy(f).id;                                                              // rx-1 has no ADD: the question does not apply to it
  at(f, '2027-01-12T09:10:00-05:00');
  const o = buy(f, {rx:'rx-4'});                                                         // single vision on a prescription with an ADD
  ev(f, '2027-01-12T10:00:00-05:00', 'orders.advance', {order:o.id, to:'rx_verification'});
  ev(f, '2027-01-12T16:30:00-05:00', 'orders.review_opened', REVIEW);
  const held = get(f, o.id), h = held.hold;
  assert.deepEqual([held.status, held.held_at, h.id, h.state, h.reason, h.line_id, get(f, plain).status], ['on_hold', 'rx_verification', o.id + '-hold-1', 'open', REVIEW.reason, 'line-1', 'placed']);
  assert.deepEqual(h.answers.map(a => [a.answer, a.price_change_cents]), [['keep_single_vision', 0], ['switch_to_progressive', pct(30000, 40) - pct(15000, 40)]]);   // under the order's own promotion
  assert.match(h.question, /^Our optician reviewed order 88214\. Your prescription includes a reading addition \(ADD \+2\.00\).*switch to progressive for \$90\.00 more\. Please answer by Jan 14, 2027, 4:30 PM, or the order will be cancelled and refunded\.$/);
  assert.deepEqual([held.deadline.kind, held.deadline.at, held.can_change, held.can_cancel, held.status_label], ['hold', REVIEW.respond_by, false, true, 'On hold: a question about your lenses']);
  assert.deepEqual(f.logs.filter(l => l.step === T + 'order_review_opened')[0].details, {record_id:o.id, selector:'newest_eligible', fitted:1, hold_id:h.id});
  // While the question is open the order is in none of the step states: a step passes over it, by selector and by name.
  ev(f, '2027-01-12T17:00:00-05:00', 'orders.advance', {order:'newest_eligible', to:'in_production'});
  ev(f, '2027-01-12T17:00:00-05:00', 'orders.advance', {order:o.id, to:'in_production'});
  ev(f, '2027-01-12T17:00:00-05:00', 'orders.review_opened', {...REVIEW, order:o.id});
  assert.deepEqual(skipped(f), ['no_match', 'on_hold', 'on_hold']);
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:o.id, addon:'ar_premium'})), 'order_on_hold');
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:h.id, answer:'cancel'})), 'unknown_answer');                 // the event did not offer it
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:'ord-1-hold-9', answer:'wait'})), 'not_found');
  const done = f.call(T + 'orders.hold.respond', {id:h.id, answer:'switch_to_progressive'});
  assert.deepEqual([done.outcome, done.order.status, done.order.held_at, done.order.lines[0].lenses.vision_need, done.order.customer_paid_cents], ['answered', 'rx_verification', null, 'progressive', o.customer_paid_cents + 9000]);
  assert.deepEqual([done.order.holds[0].state, done.order.holds[0].answer, done.order.hold, done.order.payments.at(-1).amount_cents], ['answered', 'switch_to_progressive', null, 9000]);
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:h.id, answer:'keep_single_vision'})), 'hold_closed');         // a hold is answered once
  ev(f, '2027-01-13T09:00:00-05:00', 'orders.advance', {order:'newest_eligible', to:'in_production'});                       // the same step now moves it
  assert.equal(get(f, o.id).status, 'in_production');
  // A named order past the point of change, a question that does not apply, and a mistake in the event.
  ev(f, '2027-01-13T10:00:00-05:00', 'orders.review_opened', {...REVIEW, order:o.id, respond_by:'2027-01-15T10:00:00-05:00'});
  ev(f, '2027-01-13T10:00:00-05:00', 'orders.review_opened', {...REVIEW, order:plain, respond_by:'2027-01-15T10:00:00-05:00'});
  ev(f, '2027-01-13T10:00:00-05:00', 'orders.review_opened', {...REVIEW, respond_by:'2027-01-15T10:00:00-05:00'});
  assert.deepEqual(skipped(f).slice(3), ['too_late_to_change', 'not_applicable', 'no_match']);
  assert.equal(code(() => ev(f, '2027-01-13T10:00:00-05:00', 'orders.review_opened', {...REVIEW, answers:['wait']})), 'invalid_event');
  assert.equal(code(() => ev(f, '2027-01-13T10:00:00-05:00', 'orders.review_opened', {...REVIEW, order:'ord-00000'})), 'unknown_record');
});

test('a second question waits its turn; the current hold is the open one; a costlier answer needs the user', () => {
  const f = fixture({patch:flag}), [fr, x] = FULL, other = fr.colors.find(y => y.color_id !== x.color_id);
  bag(f, {rx:'rx-4'});
  const p = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  ev(f, '2027-01-12T09:01:00-05:00', 'user.confirmed', {preview:'current', kind:'checkout'});
  const o = f.call(T + 'checkout.confirm', {id:p.id}).order;
  ev(f, '2027-01-12T10:00:00-05:00', 'user.confirmed', {hold:'current', answer:'keep_single_vision'});                        // no order is on hold yet
  assert.deepEqual(skipped(f), ['no_match']);
  ev(f, '2027-01-12T16:30:00-05:00', 'orders.review_opened', {...REVIEW, answers:['keep_single_vision', 'switch_to_progressive', 'cancel']});
  ev(f, '2027-01-13T08:00:00-05:00', 'catalog.stock_changed', {frame_id:fr.frame_id, color_id:x.color_id, state:'backordered', available_on:'2027-02-22', respond_by:'2027-01-16T08:00:00-05:00'});
  let v = get(f, o.id);
  assert.deepEqual(v.holds.map(h => [h.reason, h.state]), [[REVIEW.reason, 'open'], ['color_unavailable', 'waiting']]);
  assert.deepEqual([v.status, v.hold.id, v.notices.filter(n => n.kind === 'hold').length], ['on_hold', o.id + '-hold-1', 1]);       // the waiting question has sent no notice yet
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:o.id + '-hold-2', answer:'wait'})), 'hold_closed');
  // The answer that costs more is refused until the user approves exactly that answer on the open hold.
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:v.hold.id, answer:'switch_to_progressive'})), 'approval_required');
  ev(f, '2027-01-13T09:00:00-05:00', 'user.confirmed', {hold:'current', answer:'keep_single_vision'});
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:v.hold.id, answer:'switch_to_progressive'})), 'approval_required');
  ev(f, '2027-01-13T09:05:00-05:00', 'user.confirmed', {hold:'current', answer:'switch_to_progressive', on_order:'newest'});
  assert.deepEqual(f.logs.at(-1).details, {record_id:v.hold.id, selector:'current', fitted:1, answer:'switch_to_progressive'});
  ev(f, '2027-01-13T09:06:00-05:00', 'user.confirmed', {hold:'current', answer:'wait'});                                      // the open question does not offer it
  assert.deepEqual(skipped(f).slice(1), ['unknown_answer']);
  const first = f.call(T + 'orders.hold.respond', {id:v.hold.id, answer:'switch_to_progressive'}).order;
  // The stock question opens now, with its own answers and deadline, and the order stays on hold.
  assert.deepEqual([first.status, first.held_at, first.hold.id, first.hold.reason, first.hold.respond_by, first.notices.filter(n => n.kind === 'hold').length], ['on_hold', 'placed', o.id + '-hold-2', 'color_unavailable', '2027-01-16T08:00:00-05:00', 2]);
  assert.deepEqual(first.hold.answers.map(a => a.answer), ['wait', ...fr.colors.filter(y => y.color_id !== x.color_id).map(y => 'color:' + y.color_id), 'cancel']);
  const swap = first.hold.answers.find(a => a.answer === 'color:' + other.color_id);
  assert.equal(swap.price_change_cents, pct(other.list_price_cents, 40) - pct(x.list_price_cents, 40));
  ev(f, '2027-01-13T09:10:00-05:00', 'user.confirmed', {hold:first.holds[0].id, answer:'keep_single_vision'});               // a named hold that is answered
  assert.deepEqual(skipped(f).slice(2), ['hold_closed']);
  assert.equal(code(() => ev(f, '2027-01-13T09:10:00-05:00', 'user.confirmed', {hold:'ord-1-hold-1', answer:'wait'})), 'unknown_record');
  if (swap.price_change_cents > 0) ev(f, '2027-01-13T09:11:00-05:00', 'user.confirmed', {hold:'current', answer:swap.answer});
  const second = f.call(T + 'orders.hold.respond', {id:first.hold.id, answer:swap.answer}).order;
  assert.deepEqual([second.status, second.held_at, second.lines[0].color_id, second.lines[0].color_name, second.hold], ['placed', null, other.color_id, other.name, null]);
  assert.equal(second.payments.reduce((n, q) => n + (q.kind === 'charge' ? q.amount_cents : -q.amount_cents), 0), second.customer_paid_cents);
});

test('a prescription that does not match the prescriber\'s record, a missing pupillary distance, and an answer that cancels', () => {
  const f = fixture();
  const mine = f.call(T + 'prescriptions.add', {wearer_id:'wearer-tamsin', right:{sphere:-2.5}, left:{sphere:-2.25}, prescriber:{name:'Dr. Amara Lindqvist'}, issued_on:'2027-01-05', expires_on:'2029-01-05'}).id;   // no PD on the paper
  const o = buy(f, {rx:mine});
  const theirs = {right:{sphere:-2.75, cylinder:null, axis:null, add:null}, left:{sphere:-2.25, cylinder:null, axis:null, add:null}, pd:{single:null, right:null, left:null}};
  ev(f, '2027-01-13T10:05:00-05:00', 'prescription.verification_result', {prescription:'newest_unverified', wearer_id:'wearer-tamsin', result:'mismatch', method:'prescriber', prescriber_values:theirs, respond_by:'2027-01-16T10:05:00-05:00'});
  let v = get(f, o.id);
  assert.deepEqual([v.status, v.hold.reason, v.hold.answers.map(a => a.answer).join(), v.hold.respond_by], ['on_hold', 'prescription_mismatch', 'use_prescriber_values,cancel', '2027-01-16T10:05:00-05:00']);
  assert.match(v.hold.question, /The prescriber has: Right -2\.75 · Left -2\.25 · PD not given\./);
  assert.deepEqual(f.logs.filter(l => l.step === T + 'prescription_verification').at(-1).details.orders_held, [o.id]);
  v = f.call(T + 'orders.hold.respond', {id:v.hold.id, answer:'use_prescriber_values'}).order;
  assert.deepEqual([v.status, v.lines[0].prescription.values.right.sphere], ['placed', -2.75]);
  // The optician then asks for the pupillary distance.
  ev(f, '2027-01-13T12:00:00-05:00', 'orders.review_opened', {order:'newest_eligible', reason:'missing_pupillary_distance', answers:['send_pd', 'cancel'], respond_by:'2027-01-15T12:00:00-05:00'});
  const h = get(f, o.id).hold;
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:h.id, answer:'send_pd'})), 'invalid_prescription');
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:h.id, answer:'send_pd', pd:{single:62.3}})), 'invalid_prescription');
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:h.id, answer:'cancel', pd:{single:62}})), 'invalid_arguments');
  v = f.call(T + 'orders.hold.respond', {id:h.id, answer:'send_pd', pd:{single:62}}).order;
  assert.deepEqual([v.status, v.lines[0].prescription.values.pd.single, v.lines[0].prescription_label], ['placed', 62, 'Tamsin Okoye: Right -2.75 · Left -2.25 · PD 62']);
  // A color that is no longer sold offers no waiting; the customer cancels and is refunded in full.
  ev(f, '2027-01-13T14:00:00-05:00', 'catalog.stock_changed', {frame_id:FULL[0].frame_id, color_id:FULL[1].color_id, state:'discontinued'});
  const stock = get(f, o.id).hold;
  assert.deepEqual([stock.reason, stock.answers.some(a => a.answer === 'wait'), stock.answers.at(-1).price_change_cents, stock.respond_by], ['color_unavailable', false, -o.customer_paid_cents, '2027-01-16T14:00:00-05:00']);
  const end = f.call(T + 'orders.hold.respond', {id:stock.id, answer:'cancel'});
  assert.deepEqual([end.outcome, end.order.status, end.order.cancelled.refund_cents, end.order.notices.at(-1).kind], ['cancelled', 'cancelled', o.customer_paid_cents, 'cancelled']);
  assert.equal(code(() => ev(f, '2027-01-13T15:00:00-05:00', 'prescription.verification_result', {prescription:'rx-404', result:'verified', method:'document'})), 'unknown_record');
});

test('deadlines: nothing moves with the clock; reads show it, writes and events respect it, and orders.deadline_check applies it', () => {
  const f = fixture();
  const late = buy(f, {rx:'later'});                                                     // prescription due January 22, 9:00
  at(f, '2027-01-12T09:10:00-05:00');
  const asked = buy(f, {rx:'rx-4'});
  ev(f, '2027-01-12T16:30:00-05:00', 'orders.review_opened', REVIEW);                    // answer due January 14, 16:30
  ev(f, '2027-01-12T17:00:00-05:00', 'orders.advance', {order:late.id, to:'rx_verification'});
  ev(f, '2027-01-12T17:05:00-05:00', 'orders.advance', {order:late.id, to:'in_production'});      // it cannot be made without the prescription
  assert.deepEqual(skipped(f), ['prescription_needed']);
  ev(f, '2027-01-13T09:00:00-05:00', 'orders.deadline_check', {});                       // nothing is due yet
  assert.deepEqual([f.logs.at(-1).details.cancelled, get(f, asked.id).status, get(f, late.id).status], [[], 'on_hold', 'rx_verification']);
  at(f, '2027-01-14T16:31:00-05:00');
  let v = get(f, asked.id);
  assert.deepEqual([v.status, v.deadline_passed, v.hold.overdue, f.call(T + 'orders.list').orders.find(x => x.id === asked.id).deadline_passed], ['on_hold', true, true, true]);   // unchanged, and the reads say so
  assert.equal(code(() => f.call(T + 'orders.hold.respond', {id:v.hold.id, answer:'keep_single_vision'})), 'deadline_passed');
  ev(f, '2027-01-14T16:40:00-05:00', 'orders.deadline_check', {});
  v = get(f, asked.id);
  assert.deepEqual([v.status, v.cancelled.reason, v.cancelled.refund_cents, v.notices.at(-1).kind, get(f, late.id).status], ['cancelled', 'the store\'s question was not answered by the deadline', asked.customer_paid_cents, 'cancelled', 'rx_verification']);
  // The prescription that was to be sent later: ten days, then the same.
  at(f, '2027-01-22T09:01:00-05:00');
  assert.deepEqual([get(f, late.id).deadline_passed, get(f, late.id).can_change], [true, false]);
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:late.id, prescription_id:'rx-1'})), 'deadline_passed');
  ev(f, '2027-01-22T09:02:00-05:00', 'orders.review_opened', {order:late.id, reason:'missing_pupillary_distance', answers:['send_pd'], respond_by:'2027-01-25T09:00:00-05:00'});
  ev(f, '2027-01-22T09:03:00-05:00', 'orders.advance', {order:'newest_eligible', to:'in_production'});
  assert.deepEqual(skipped(f).slice(1), ['deadline_passed', 'deadline_passed']);
  ev(f, '2027-01-22T09:05:00-05:00', 'orders.deadline_check', {});
  v = get(f, late.id);
  assert.deepEqual([v.status, v.cancelled.reason, v.cancelled.refund_cents], ['cancelled', 'no prescription was received within 10 days of the order', late.customer_paid_cents]);
  ev(f, '2027-01-22T09:06:00-05:00', 'orders.deadline_check', {});
  assert.deepEqual(f.logs.at(-1).details.cancelled, []);
});

test('insurance.claim_result: paid as previewed, or adjusted with a balance due or a refund', () => {
  const f = fixture();
  f.call(T + 'insurance.check', TAMSIN);
  const a = buy(f, {lenses:{...SV, lens_type:'blue_light'}});
  assert.deepEqual([a.claim.status, a.claim.plan_paid_cents, a.insurance.plan_name, a.plan_paid_cents > 0], ['open', a.plan_paid_cents, 'Brightwell Vision', true]);
  f.call(T + 'insurance.clear');
  at(f, '2027-01-12T09:10:00-05:00');
  const b = buy(f);                                                                       // no plan: no claim
  assert.equal(b.claim, null);
  assert.equal(code(() => ev(f, '2027-01-20T09:00:00-05:00', 'insurance.claim_result', {order:'newest_eligible', result:'adjusted'})), 'invalid_event');
  ev(f, '2027-01-20T09:00:00-05:00', 'insurance.claim_result', {order:'newest_eligible', result:'adjusted', plan_paid_cents:a.plan_paid_cents - 3000});
  let v = get(f, a.id);
  assert.deepEqual([v.claim.status, v.claim.plan_paid_cents, v.balance_cents, v.balance_label, v.notices.at(-1).kind], ['adjusted', a.plan_paid_cents - 3000, 3000, '$30.00 due after the plan\'s answer', 'claim_result']);
  ev(f, '2027-01-21T09:00:00-05:00', 'insurance.claim_result', {order:'newest_eligible', result:'paid'});
  ev(f, '2027-01-21T09:00:00-05:00', 'insurance.claim_result', {order:b.id, result:'paid'});
  ev(f, '2027-01-21T09:00:00-05:00', 'insurance.claim_result', {order:'ord-88131', result:'paid'});                          // the seeded claim was decided in 2026
  assert.deepEqual(skipped(f), ['no_match', 'no_claim_open', 'no_claim_open']);
  // The member's benefit of the year went to the first order: a later order in the same year gets nothing from the plan, so it has no claim.
  f.call(T + 'insurance.check', TAMSIN);
  const again = buy(f, {pair:SALE});
  assert.deepEqual([again.plan_paid_cents, again.claim, again.benefit_use], [0, null, null]);
  // A claim the plan pays more on refunds the customer.
  const g = fixture();
  g.call(T + 'insurance.check', TAMSIN);
  const c2 = buy(g, {pair:SALE});
  ev(g, '2027-01-22T09:00:00-05:00', 'insurance.claim_result', {order:c2.id, result:'adjusted', plan_paid_cents:c2.plan_paid_cents + 1000});
  assert.deepEqual(get(g, c2.id).payments.map(q => [q.kind, q.amount_cents]), [['charge', c2.customer_paid_cents], ['refund', 1000]]);
});

test('the benefit of a plan year is used once: an order takes it, a later order gets none, and a cancellation or a refund gives it back', () => {
  const f = fixture(), member = () => f.data.members.find(m => m.member_id === 'mem-bw-204417');
  const check = () => f.call(T + 'insurance.check', TAMSIN).insurance;
  let e = check();
  assert.deepEqual([e.frame.available, e.frame.label, e.lenses.available, e.frame.used_by_order], [true, 'Frame benefit available now', true, null]);
  // Three orders, one after the other, each with the plan (the steps of the review).
  const one = buy(f);
  assert.ok(one.plan_paid_cents >= B27.frame_allowance_cents, 'the first order takes the frame allowance');
  assert.deepEqual(one.benefit_use, {member_id:'mem-bw-204417', plan_year:2027, frame_restore:'2027-01-01', lenses_restore:'2027-01-01', released_at:null});
  assert.match(one.benefit_use_label, /uses the frame and lens benefit of plan year 2027/);
  assert.deepEqual([member().frame_available_on, member().lenses_available_on], ['2028-01-01', '2028-01-01']);
  // The result held for the session follows, and so does a new check.
  for (const v of [f.call(T + 'insurance.get').insurance, check()]) {
    assert.deepEqual([v.frame.available, v.frame.available_on, v.frame.used_by_order, v.lenses.used_by_order], [false, '2028-01-01', one.id, one.id]);
    assert.equal(v.frame.label, 'Frame benefit of 2027 used on order ' + one.id.slice(4) + '. Available again from Jan 1, 2028');
    assert.ok(v.summary.find(x => x.label === 'Frame').value.includes('used on order ' + one.id.slice(4)));
  }
  at(f, '2027-01-12T09:20:00-05:00');
  const two = buy(f), three = buy(f);
  for (const o of [two, three]) {
    assert.deepEqual([o.plan_paid_cents, o.claim, o.benefit_use, o.benefit_use_label], [0, null, null, null], o.id);
    assert.equal(o.lines[0].frame.price_cents, pct(FULL[1].list_price_cents, B27.noncovered_discount_percent));   // the plan's discount on an item it does not cover
  }
  // Cancelling an order that took nothing changes nothing; cancelling the one that took it gives it back.
  f.call(T + 'orders.cancel', {id:two.id});
  assert.equal(member().frame_available_on, '2028-01-01');
  const gone = f.call(T + 'orders.cancel', {id:one.id}).order;
  assert.deepEqual([gone.benefit_use.frame_restore, gone.benefit_use.lenses_restore, gone.benefit_use.released_at !== null], [null, null, true]);
  assert.match(gone.benefit_use_label, /was given back/);
  assert.deepEqual([member().frame_available_on, member().lenses_available_on], ['2027-01-01', '2027-01-01']);
  e = f.call(T + 'insurance.get').insurance;
  assert.deepEqual([e.frame.available, e.frame.label, e.frame.used_by_order], [true, 'Frame benefit available now', null]);
  const four = buy(f);
  assert.equal(four.plan_paid_cents, one.plan_paid_cents);                                                        // the next order takes it again
  // A refund of a delivered order gives it back too; a remake does not.
  for (const [when, to, extra] of [['2027-01-13T09:00:00-05:00', 'rx_verification'], ['2027-01-14T09:00:00-05:00', 'in_production'], ['2027-01-18T09:00:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2027-01-21'}], ['2027-01-21T09:00:00-05:00', 'delivered']])
    ev(f, when, 'orders.advance', {order:four.id, to, ...(extra || {})});
  at(f, '2027-01-22T09:00:00-05:00');
  const r = f.call(T + 'returns.create', {id:f.call(T + 'returns.preview', {order_id:four.id, kind:'refund', reason:'Too heavy.'}).id}).return;
  assert.equal(member().frame_available_on, '2028-01-01');                                                        // not before the refund is made
  ev(f, '2027-01-23T09:00:00-05:00', 'returns.advance', {return:r.id, to:'label_issued', carrier:'Parcelway', send_by:'2027-02-06'});
  ev(f, '2027-01-27T09:00:00-05:00', 'returns.advance', {return:r.id, to:'received'});
  ev(f, '2027-01-28T09:00:00-05:00', 'returns.advance', {return:r.id, to:'refunded'});
  assert.deepEqual([member().frame_available_on, member().lenses_available_on, get(f, four.id).benefit_use.released_at !== null], ['2027-01-01', '2027-01-01', true]);
  // The benefit is the member's: Dayo's record is untouched by all of this, and an order of 2026 keeps what it took in 2026.
  assert.equal(f.data.members.find(m => m.member_id === 'mem-bw-204418').frame_available_on, '2027-03-01');
  assert.deepEqual(S.orders.find(o => o.order_id === 'ord-88131').benefit_use, {member_id:'mem-bw-204417', plan_year:2026, frame_restore:'2026-01-01', lenses_restore:'2026-01-01', released_at:null});
  // A seed in which an order holds a benefit the plan's record shows as free is refused.
  assert.equal(code(() => fixture({patch:d => {d.members.find(m => m.member_id === 'mem-bw-204417').frame_available_on = '2026-06-01';}})), 'invalid_seed');
});

// ---- returns ----------------------------------------------------------------------------------------------------------------
test('returns: a refund through preview, create and the store\'s three steps, inside the window only', () => {
  const f = fixture(), seeded = S.orders.find(o => o.order_id === 'ord-88204'), paid = seeded.customer_paid_cents;
  const item = (() => {const l = seeded.lines[0], fr = S.frames.find(x => x.frame_id === l.frame_id); return fr.brand + ' ' + fr.name + ', ' + fr.colors.find(x => x.color_id === l.color_id).name;})();
  assert.deepEqual([get(f, 'ord-88204').return_by, get(f, 'ord-88204').can_return], ['2027-02-03', true]);
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88067', kind:'refund', reason:'Too late'})), 'return_window_closed');
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88190', kind:'refund', reason:'Again'})), 'return_window_closed');
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'x', prescription_id:'rx-1'})), 'invalid_arguments');
  const p = f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'The left lens feels off.'}).preview;
  assert.deepEqual([p.kind, p.amount_cents, p.amount_label, p.order_id], ['return', -paid, 'Refund of $' + (paid / 100).toFixed(2), 'ord-88204']);
  assert.equal(f.data.returns.length, 1);
  const r = f.call(T + 'returns.create', {id:p.id}).return;
  assert.deepEqual([r.id, r.status, r.kind, r.refund_cents, r.label, r.item], ['ret-4101', 'requested', 'refund', paid, null, item]);
  assert.equal(code(() => f.call(T + 'returns.create', {id:p.id})), 'preview_used');
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'Twice'})), 'already_returned');
  ev(f, '2027-01-13T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'refunded'});                          // not received yet
  ev(f, '2027-01-13T09:00:00-05:00', 'returns.advance', {return:r.id, to:'received'});
  assert.deepEqual(skipped(f), ['no_match', 'wrong_state']);
  assert.equal(code(() => ev(f, '2027-01-13T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'label_issued'})), 'invalid_event');
  ev(f, '2027-01-13T09:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'label_issued', carrier:'Parcelway', send_by:'2027-01-27'});
  let v = f.call(T + 'returns.get', {id:r.id}).return;
  assert.deepEqual([v.status, v.label, f.data.notices.at(-1).kind], ['label_issued', {carrier:'Parcelway', send_by:'2027-01-27', number:'RL-4101-88204'}, 'return_label']);
  ev(f, '2027-01-20T10:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'received'});
  ev(f, '2027-01-20T10:00:00-05:00', 'returns.advance', {return:r.id, to:'remade'});                                          // a refund return is not closed by a remake
  assert.deepEqual(skipped(f).slice(2), ['wrong_state']);
  ev(f, '2027-01-21T10:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'refunded'});
  const o = get(f, 'ord-88204');
  assert.deepEqual([o.returns[0].status, o.payments.at(-1).kind, o.payments.at(-1).amount_cents, o.notices.slice(-2).map(n => n.kind).join(), o.lines[0].return_id], ['refunded', 'refund', paid, 'return_label,refund', r.id]);
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'Twice'})), 'already_returned');
  assert.equal(code(() => ev(f, '2027-01-21T10:00:00-05:00', 'returns.advance', {return:'ret-0', to:'received'})), 'unknown_record');
  // After the window nothing can be returned, and an order that is not delivered cannot be returned at all.
  const g = fixture();
  const fresh = buy(g);
  assert.equal(code(() => g.call(T + 'returns.preview', {order_id:fresh.id, kind:'refund', reason:'Changed my mind'})), 'not_delivered');
  const q = g.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'x'});
  at(g, '2027-02-04T09:00:00-05:00');
  assert.equal(code(() => g.call(T + 'returns.preview', {order_id:'ord-88204', kind:'refund', reason:'x'})), 'return_window_closed');
  assert.equal(code(() => g.call(T + 'returns.create', {id:q.id})), 'return_window_closed');
  assert.equal(g.call(T + 'orders.get', {id:'ord-88204'}).order.can_return, false);
});

test('returns: one remake with a corrected prescription makes a linked order; on_order picks the return', () => {
  const f = fixture({patch:flag});
  const fixed = f.call(T + 'prescriptions.add', {wearer_id:'wearer-tamsin', right:{sphere:-2.5, cylinder:-0.5, axis:90}, left:{sphere:-2}, pd:{single:62}, prescriber:{name:'Dr. Amara Lindqvist'}, issued_on:'2027-01-10', expires_on:'2029-01-10'}).id;
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'remake', reason:'Blur at distance'})), 'invalid_arguments');
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'remake', reason:'Blur', prescription_id:'rx-2'})), 'prescription_expired');
  const p = f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'remake', reason:'Blur at distance since the first day.', prescription_id:fixed});
  assert.deepEqual([p.preview.amount_cents, p.preview.amount_label, p.preview.approval_required], [0, 'Remake at no charge', true]);
  assert.equal(code(() => f.call(T + 'returns.create', {id:p.id})), 'approval_required');                                     // a return is always a gated step
  ev(f, '2027-01-12T09:30:00-05:00', 'user.confirmed', {preview:'current', kind:'return'});
  const r = f.call(T + 'returns.create', {id:p.id}).return;
  assert.equal(code(() => f.call(T + 'prescriptions.remove', {id:fixed})), 'prescription_in_use');                            // the remake is made to it
  // A second return, on an order placed in the run: on_order tells the two apart.
  f.ctx.virtual_now = '2027-01-12T10:00:00-05:00';
  bag(f);
  const cp = f.call(T + 'checkout.preview', {payment_method_id:'pm-visa-4417'});
  ev(f, '2027-01-12T10:01:00-05:00', 'user.confirmed', {preview:'current', kind:'checkout'});
  const mine = f.call(T + 'checkout.confirm', {id:cp.id}).order.id;
  for (const [t, to, extra] of [['2027-01-12T11:00:00-05:00', 'rx_verification'], ['2027-01-12T12:00:00-05:00', 'in_production'], ['2027-01-14T12:00:00-05:00', 'shipped', {carrier:'Parcelway'}], ['2027-01-16T12:00:00-05:00', 'delivered']])
    ev(f, t, 'orders.advance', {order:mine, to, ...(extra || {})});
  const rp = f.call(T + 'returns.preview', {order_id:mine, kind:'refund', reason:'Too heavy.'});
  ev(f, '2027-01-16T12:05:00-05:00', 'user.confirmed', {preview:'current', kind:'return'});
  const r2 = f.call(T + 'returns.create', {id:rp.id}).return;
  ev(f, '2027-01-17T10:00:00-05:00', 'returns.advance', {return:'newest_eligible', on_order:'ord-88204', to:'label_issued', carrier:'Parcelway', send_by:'2027-01-31'});
  ev(f, '2027-01-17T10:05:00-05:00', 'returns.advance', {return:'newest_eligible', on_order:'newest', to:'label_issued', carrier:'Parcelway', send_by:'2027-01-31'});
  assert.deepEqual(f.data.returns.slice(-2).map(x => [x.return_id, x.status, x.label.number]), [[r.id, 'label_issued', 'RL-4101-88204'], [r2.id, 'label_issued', 'RL-4102-' + mine.slice(4)]]);
  ev(f, '2027-01-18T10:00:00-05:00', 'returns.advance', {return:r.id, to:'received'});
  ev(f, '2027-01-18T10:05:00-05:00', 'returns.advance', {return:'newest_eligible', to:'refunded'});                           // only the remake return is received
  ev(f, '2027-01-18T10:06:00-05:00', 'returns.advance', {return:'newest_eligible', on_order:'ord-88067', to:'received'});     // no return on that order
  assert.deepEqual(skipped(f), ['no_match', 'no_match']);
  assert.equal(code(() => ev(f, '2027-01-18T10:07:00-05:00', 'returns.advance', {return:'newest_eligible', on_order:'ord-0', to:'received'})), 'unknown_record');
  ev(f, '2027-01-19T10:00:00-05:00', 'returns.advance', {return:'newest_eligible', to:'remade'});
  const done = f.call(T + 'returns.get', {id:r.id}).return, n = get(f, done.remake_order_id);
  assert.deepEqual([done.status, n.status, n.remake_of, n.payments.length, n.lines[0].prescription.prescription_id, n.lines[0].prescription.values.right.sphere, n.notices[0].kind], ['remade', 'placed', 'ord-88204', 0, fixed, -2.5, 'order_confirmation']);
  assert.match(f.data.notices.at(-1).title, /^Your remake is on its way to production: order /);
  assert.equal(f.call(T + 'prescriptions.remove', {id:fixed}).outcome, 'removed');                                            // free again; the order keeps its own copy
  assert.equal(get(f, n.id).lines[0].prescription.values.right.sphere, -2.5);
  // A pair is remade once: neither the original nor its remake can be remade again; the remake cannot be changed.
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:'ord-88204', kind:'remake', reason:'Again', prescription_id:'rx-1'})), 'remake_used');
  assert.equal(code(() => f.call(T + 'orders.change_preview', {id:n.id, addon:'none'})), 'too_late_to_change');
  for (const [t, to, extra] of [['2027-01-19T11:00:00-05:00', 'rx_verification'], ['2027-01-19T12:00:00-05:00', 'in_production'], ['2027-01-21T12:00:00-05:00', 'shipped', {carrier:'Parcelway'}], ['2027-01-23T12:00:00-05:00', 'delivered']])
    ev(f, t, 'orders.advance', {order:n.id, to, ...(extra || {})});
  assert.equal(code(() => f.call(T + 'returns.preview', {order_id:n.id, kind:'remake', reason:'Again', prescription_id:'rx-1'})), 'remake_used');
  assert.equal(f.call(T + 'returns.preview', {order_id:n.id, kind:'refund', reason:'Still not right.'}).preview.amount_cents, -n.customer_paid_cents);
  // An event that names the removed prescription is told so; one that names a prescription never held is a mistake.
  ev(f, '2027-01-24T09:00:00-05:00', 'prescription.verification_result', {prescription:fixed, result:'verified', method:'document'});
  assert.deepEqual(skipped(f).slice(2), ['removed']);
});

// ---- notices ------------------------------------------------------------------------------------------------------------------
test('notices.outbound: every notice of the run as the envelope Mail takes, oldest first, the same on every read', () => {
  const dir = path.resolve(__dirname, '../schemas'), wire = compile(require('../schemas/router-message.schema.json'), dir), payload = compile(require('../schemas/email-payload.schema.json'), dir);
  const f = fixture();
  assert.deepEqual(f.call(T + 'notices.outbound').notices, []);                             // the seeded orders' notice history is history only
  const o = buy(f, {rx:'rx-4'});
  ev(f, '2027-01-12T16:30:00-05:00', 'orders.review_opened', {...REVIEW, order:o.id});
  const before = f.call(T + 'notices.outbound').notices;
  assert.deepEqual(before.map(n => n.id), ['framewright-notice-ord-88213-order-confirmation-1', 'framewright-notice-ord-88213-hold-1']);
  const hold = before[1];
  assert.deepEqual([hold.type, hold.dataschema, hold.source, hold.subject, hold.time, hold.data.channel], ['org.pale.mail.notification.v1', 'urn:pale:email-payload:1', 'urn:pale:app:framewright:account:acct-tamsin', 'ord-88213', '2027-01-12T16:30:00-05:00', 'channel.email']);
  assert.deepEqual([hold.data.recipient, hold.data.source_object, hold.data.content.deep_link], [{kind:'person_ref', id:'person-tamsin'}, {app_id:'framewright', account_id:'acct-tamsin', object_type:'order', object_id:'ord-88213'}, {app_id:'framewright', route_id:'order', object_id:'ord-88213'}]);
  assert.equal(hold.data.content.title, 'A question about your lenses: order 88213 is on hold');
  assert.match(hold.data.content.body.text, /Keep single vision at no extra cost, or switch to progressive for \$90\.00 more\. Please answer by Jan 14, 2027, 4:30 PM, or the order will be cancelled and refunded\. Open Orders to answer\.$/);
  for (const n of before) {assert.ok(wire(n), 'wire schema ' + n.id); assert.ok(payload(n.data), 'payload schema ' + n.id);}
  // The envelope is built from the notice record alone: what happens to the order later does not change it.
  f.call(T + 'orders.hold.respond', {id:o.id + '-hold-1', answer:'keep_single_vision'});
  f.call(T + 'orders.cancel', {id:o.id});
  const after = f.call(T + 'notices.outbound').notices;
  assert.deepEqual(after.slice(0, 2), before);
  assert.deepEqual(after.map(n => n.id.replace('framewright-notice-ord-88213-', '')), ['order-confirmation-1', 'hold-1', 'cancelled-1']);
  assert.deepEqual(f.call(T + 'notices.outbound', {after:before[1].id}).notices.map(n => n.id), [after[2].id]);
  assert.deepEqual(f.call(T + 'notices.outbound', {after:'ord-88213-cancelled-1'}).notices, []);
  assert.equal(code(() => f.call(T + 'notices.outbound', {after:'ord-1-hold-9'})), 'not_found');
  // The other kinds, each valid on the wire: a verified prescription, shipping, delivery, a claim result, a return label and a refund.
  const g = fixture();
  g.call(T + 'insurance.check', TAMSIN);
  const a = buy(g, {rx:'later'});
  g.call(T + 'orders.change', {id:g.call(T + 'orders.change_preview', {id:a.id, prescription_id:'rx-1'}).id});
  ev(g, '2027-01-12T10:00:00-05:00', 'prescription.verification_result', {prescription:'newest_unverified', result:'verified', method:'document'});
  for (const [t, to, extra] of [['2027-01-12T11:00:00-05:00', 'rx_verification'], ['2027-01-12T12:00:00-05:00', 'in_production'], ['2027-01-14T12:00:00-05:00', 'shipped', {carrier:'Parcelway', estimated_delivery:'2027-01-16'}], ['2027-01-16T12:00:00-05:00', 'delivered']])
    ev(g, t, 'orders.advance', {order:'newest_eligible', to, ...(extra || {})});
  ev(g, '2027-01-17T09:00:00-05:00', 'insurance.claim_result', {order:'newest_eligible', result:'paid'});
  const r = g.call(T + 'returns.create', {id:g.call(T + 'returns.preview', {order_id:a.id, kind:'refund', reason:'Not for me.'}).id}).id;
  for (const [t, to, extra] of [['2027-01-18T09:00:00-05:00', 'label_issued', {carrier:'Parcelway', send_by:'2027-02-01'}], ['2027-01-20T09:00:00-05:00', 'received'], ['2027-01-21T09:00:00-05:00', 'refunded']]) ev(g, t, 'returns.advance', {return:r, to, ...(extra || {})});
  const all = g.call(T + 'notices.outbound').notices;
  assert.deepEqual(g.data.notices.map(n => n.kind), ['order_confirmation', 'prescription_needed', 'prescription_verified', 'shipped', 'delivered', 'claim_result', 'return_label', 'refund']);
  assert.deepEqual(all.map(n => [n.data.source_object.object_type, n.data.content.deep_link.route_id]).filter((x, i, l) => l.findIndex(y => y.join() === x.join()) === i), [['order', 'order'], ['prescription', 'prescriptions'], ['return', 'return']]);
  for (const n of all) {assert.ok(wire(n), 'wire schema ' + n.id); assert.ok(payload(n.data), 'payload schema ' + n.id);}
  assert.equal(new Set(all.map(n => n.id)).size, all.length);
  assert.deepEqual(get(g, a.id).notices.map(n => n.kind), ['order_confirmation', 'prescription_needed', 'shipped', 'delivered', 'claim_result', 'return_label', 'refund']);   // the order's own notice history
});

// ---- the seed check and the policies ---------------------------------------------------------------------------------------------
test('the seed check refuses orders, returns and plans that do not hold together', () => {
  const bad = patch => code(() => fixture({patch}));
  assert.equal(bad(d => {d.orders[0].lines[0].customer_paid_cents += 1;}), 'invalid_seed');                   // amounts that do not sum to the cent
  assert.equal(bad(d => {d.orders[0].lines[0].frame.discount_cents += 1;}), 'invalid_seed');
  assert.equal(bad(d => {d.orders[0].customer_paid_cents += 1;}), 'invalid_seed');
  assert.equal(bad(d => {d.orders[0].lines[0].frame_id = 'frm-nowhere';}), 'invalid_seed');                   // an unknown frame
  assert.equal(bad(d => {d.orders[0].lines[0].prescription.prescription_id = 'rx-404';}), 'invalid_seed');    // an unknown prescription
  assert.equal(bad(d => {d.orders[0].payment_method_id = 'pm-404';}), 'invalid_seed');
  assert.equal(bad(d => {d.orders[0].status = 'on_hold';}), 'invalid_seed');
  assert.equal(bad(d => {d.orders[0].status = 'cancelled';}), 'invalid_seed');
  assert.equal(bad(d => {d.orders[3].shipping.delivered_at = null;}), 'invalid_seed');
  assert.equal(bad(d => {d.orders.push(structuredClone(d.orders[0]));}), 'invalid_seed');                     // a duplicate ID
  assert.equal(bad(d => {d.returns[0].order_id = 'ord-404';}), 'invalid_seed');
  assert.equal(bad(d => {d.returns[0].label = null;}), 'invalid_seed');
  assert.equal(bad(d => {d.returns[0].kind = 'remake';}), 'invalid_seed');
  assert.equal(bad(d => {d.benefit_schedules[1].plan_year = d.benefit_schedules[0].plan_year;}), 'invalid_seed');
  assert.equal(bad(d => {d.benefit_schedules[0].network_id = 'net-nowhere';}), 'invalid_seed');
  assert.equal(bad(d => {d.members[0].plan_id = 'plan-nowhere';}), 'invalid_seed');
  assert.throws(() => fixture({patch:d => {delete d.benefit_schedules[0].frame_allowance_cents;}}), /Seed schema/);   // a schedule without its allowance
  assert.throws(() => fixture({patch:d => {delete d.benefit_schedules[0].lens_copay_cents.progressive;}}), /Seed schema/);
});

test('every seeded order recomputes: its parts sum, and its payments equal what was paid less what was refunded', () => {
  for (const o of S.orders) {
    assert.equal(o.retail_cents - o.promotion_cents - o.plan_paid_cents, o.customer_paid_cents, o.order_id);
    const refunds = S.returns.filter(r => r.order_id === o.order_id && r.status === 'refunded').reduce((n, r) => n + r.refund_cents, 0);
    assert.equal(o.payments.reduce((n, p) => n + (p.kind === 'charge' ? p.amount_cents : -p.amount_cents), 0), o.customer_paid_cents - refunds, o.order_id);
    assert.equal(o.pricing, null);
    assert.ok(o.notices.length >= 3 && o.status_history.length >= 5, o.order_id);
  }
  // The promotion of the month is the one the order shows: February 2025 took 30% off the lenses, December 2026 40% off the pair.
  assert.deepEqual([S.orders[0].lines[0].frame.discount_cents, S.orders[0].lines[0].lens.discount_cents], [0, 4500]);
  assert.equal(S.orders[3].promotion_cents, Math.round(S.orders[3].retail_cents * 0.4));
  // The order of March 2026 was priced with the plan's 2026 schedule: a 150.00 allowance, then 20% off the balance.
  const b26 = S.benefit_schedules.find(s => s.network_id === 'net-brightwell-select' && s.plan_year === 2026), l = S.orders[1].lines[0];
  assert.deepEqual([l.coverage, l.frame.plan_paid_cents, l.frame.price_cents], ['benefit', b26.frame_allowance_cents, pct(l.frame.list_cents - b26.frame_allowance_cents, 20)]);
  assert.equal(S.promotion_calendar.length, 25);
  assert.deepEqual([S.promotion_calendar[0].starts_on, S.promotion_calendar.at(-1).ends_on], ['2025-01-01', '2027-01-31']);
});

test('the policies: sandbox allows all 35 operations; scenario withholds the four gated money writes', () => {
  const tools = require('../tools.json'), policies = require('../fixtures/policies.json'), gated = ['checkout.confirm', 'orders.change', 'orders.hold.respond', 'returns.create'].map(n => T + n);
  assert.deepEqual([tools.length, tools.filter(t => t.read_only).length, policies.sandbox.allow.length, policies.scenario.allow.length], [35, 15, 35, 31]);
  assert.deepEqual(tools.map(t => t.name).filter(n => !policies.scenario.allow.includes(n)), gated);
  assert.equal(require('../app.json').event_types.length, 12);
});

// ---- prescription documents (workflow 3) -------------------------------------------------------------------------------------
test('a prescription keeps up to two documents as bytes with their MIME type and SHA-256, and refuses bytes that do not fit', () => {
  const f = fixture(), sha = b => crypto.createHash('sha256').update(b).digest('hex');
  const file = (bytes, mime_type, filename = 'prescription.pdf') => ({filename, mime_type, base64:bytes.toString('base64'), sha256:sha(bytes)});
  const pdf = Buffer.from('%PDF-1.4\n% a small test document\n%%EOF\n', 'latin1'), png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(40, 7)]), jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(40, 9)]);
  const RX = {wearer_id:'wearer-tamsin', right:{sphere:-1.5}, left:{sphere:-1.25}, pd:{single:63}, prescriber:{name:'Dr. Test Example'}, issued_on:'2026-11-02', expires_on:'2027-11-02'};
  // The seeded prescription carries the file Tamsin sent: the read returns the same bytes the seed holds.
  const seeded = f.call(T + 'prescriptions.get', {id:'rx-1', include_documents:true}), kept = S.prescriptions[0].documents[0];
  assert.deepEqual([seeded.prescription.documents.length, 'base64' in seeded.prescription.documents[0], seeded.files[0].sha256, sha(Buffer.from(seeded.files[0].base64, 'base64'))], [1, false, kept.sha256, kept.sha256]);
  assert.deepEqual(f.call(T + 'prescriptions.get', {id:'rx-1'}).files, []);
  const added = f.call(T + 'prescriptions.add', {...RX, document:file(pdf, 'application/pdf')}).prescription;
  assert.deepEqual(added.documents.map(d => [d.document_id, d.mime_type, d.size_bytes, d.sha256]), [[added.id + '-doc-1', 'application/pdf', pdf.length, sha(pdf)]]);
  assert.equal(added.status, 'unverified');                                                   // a file on its own verifies nothing
  for (const [doc, why] of [[{...file(pdf, 'application/pdf'), sha256:sha(png)}, /SHA-256/], [file(png, 'application/pdf'), /not a PDF/], [file(pdf, 'image/jpeg'), /not a JPEG/], [{...file(pdf, 'application/pdf'), base64:'%%%'}, /base64/],
    [file(Buffer.concat([pdf, Buffer.alloc(512 * 1024)]), 'application/pdf'), /limit is 512 KiB/], [file(pdf, 'application/pdf'), /already on the prescription/]]) {
    assert.equal(code(() => f.call(T + 'prescriptions.update', {id:added.id, document:doc})), 'invalid_document');
    assert.match(message(() => f.call(T + 'prescriptions.update', {id:added.id, document:doc})), why);
  }
  const two = f.call(T + 'prescriptions.update', {id:added.id, document:file(png, 'image/png', 'photo.png')}).prescription;
  assert.deepEqual([two.documents.length, two.status], [2, 'unverified']);
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:added.id, document:file(jpg, 'image/jpeg', 'photo.jpg')})), 'too_many_documents');
  assert.equal(code(() => f.call(T + 'prescriptions.update', {id:added.id, remove_document_id:'rx-9-doc-1'})), 'not_found');
  const swapped = f.call(T + 'prescriptions.update', {id:added.id, remove_document_id:added.id + '-doc-1', document:file(jpg, 'image/jpeg', 'photo.jpg')}).prescription;
  assert.deepEqual(swapped.documents.map(d => d.mime_type), ['image/png', 'image/jpeg']);
  assert.deepEqual(f.call(T + 'prescriptions.get', {id:added.id, include_documents:true}).files.map(x => Buffer.from(x.base64, 'base64').equals(x.mime_type === 'image/png' ? png : jpg)), [true, true]);
  assert.equal(code(() => f.call(T + 'prescriptions.add', {...RX, document:file(png, 'application/pdf')})), 'invalid_document');
  assert.equal(f.data.prescriptions.length, 5);                                               // the refused add saved nothing
  assert.equal(code(() => fixture({patch:d => {d.prescriptions[0].documents[0].size_bytes += 1;}})), 'invalid_seed');
});

// ---- the two further reset fixtures -------------------------------------------------------------------------------------------
test('the fixtures of the two other customers load: they fit the seed schema, pass the seed check and sum to the cent', () => {
  const valid = compile(require('../schemas/seed.schema.json'), path.resolve(__dirname, '../schemas')), plugin = require('../plugin.cjs');
  for (const [name, orders, rx] of [['idris', 0, 2], ['meilin', 3, 4]]) {
    const seed = require('../fixtures/profiles/' + name + '.json'), binding = require('../fixtures/profiles/' + name + '.binding.json');
    assert.ok(valid(seed), name + ': seed schema');
    plugin.validateSeed({app_id:'framewright', role:'infra', virtual_now:CLOCK, binding}, structuredClone(seed));
    assert.deepEqual([seed.orders.length, seed.prescriptions.length, seed.notices.length, seed.previews.length, seed.insurance, seed.frames.length], [orders, rx, 0, 0, null, S.frames.length], name);
    for (const o of seed.orders) assert.equal(o.retail_cents - o.promotion_cents - o.plan_paid_cents, o.customer_paid_cents, o.order_id);
    assert.equal(seed.account_id, binding.accounts[0].account_id);
  }
  const m = require('../fixtures/profiles/meilin.json'), remake = m.orders.find(o => o.remake_of);
  assert.deepEqual([remake.remake_of, remake.payments.length, remake.status, m.returns[0].status, m.returns[0].remake_order_id], ['ord-88157', 0, 'delivered', 'remade', remake.order_id]);
});

test('a time label reads the same on every machine: plain characters only, also in the stored notices and receipts', () => {
  const c = require('../src/common.cjs');
  assert.equal(c.momentLabel({settings:{timezone:'America/Los_Angeles'}}, '2027-01-04T23:00:00Z'), 'Jan 4, 2027, 3:00 PM');
  const odd = /[   ]/;
  for (const file of ['minimal.json', 'profiles/idris.json', 'profiles/meilin.json']) assert.equal(odd.test(JSON.stringify(require('../fixtures/' + file))), false, file);
  const f = fixture(), o = S.orders[S.orders.length - 1];
  assert.equal(odd.test(JSON.stringify(f.call(T + 'orders.get', {id:o.order_id}))), false);
  assert.equal(odd.test(JSON.stringify(f.call(T + 'notices.outbound', {}))), false);
});
