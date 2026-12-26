'use strict';
// Business tests: every operation and error code, the six time and money
// delivery checks, the prewritten scenario events and seed validation.
const test = require('node:test');
const assert = require('node:assert/strict');
const {open, plugin} = require('./harness.cjs');
const minimal = require('../fixtures/minimal.json');
const binding = require('../fixtures/binding.json');

const B = w => `box-lb-hh2-${w}`;
const box = (h, w) => h.ok('box.get', {box_id: B(w)}).box;
// The total box.selection.set expects for a list of recipes in a week.
function totalFor(h, w, ids) {
  const r = h.call('box.selection.set', {box_id: B(w), recipe_ids: ids, expected_total_cents: 0});
  if (r.status === 'committed') throw Error('A zero total should not commit');
  const m = /\$(\d+)\.(\d\d)/.exec(r.message);
  assert.ok(m, 'total_changed reports the amount: ' + r.message);
  return Number(m[1]) * 100 + Number(m[2]);
}
function select(h, w, ids) {
  return h.ok('box.selection.set', {box_id: B(w), recipe_ids: ids, expected_total_cents: totalFor(h, w, ids)});
}
const withSeed = mutate => { const s = structuredClone(minimal); mutate(s); return s; };

test('reads describe the account, menus, recipes, boxes, billing and activity without changing anything', () => {
  const h = open();
  const v0 = h.version;
  const a = h.ok('account.get').account;
  assert.equal(a.status, 'active');
  assert.deepEqual(a.plan, {recipes_per_week: 3, servings: 4, per_serving_cents: 899, price_per_box_cents: 11887, shipping_cents: 1099});
  assert.equal(a.clock, '2026-11-18T10:00:00-07:00');
  assert.equal(a.card.last4, '4417');
  const menu = h.ok('menu.list', {week_id: '2026w48'});
  assert.ok(menu.recipes.length >= 6);
  for (const r of menu.recipes) assert.equal(r.excluded_by_preferences.some(x => x.value === 'shellfish'), r.contains.includes('shellfish') || r.may_contain.includes('shellfish'));
  assert.equal(h.call('menu.list', {week_id: '2026w53'}).status, 'menu_not_published');
  assert.equal(h.call('menu.list', {week_id: '2026w99'}).status, 'invalid_arguments');
  const recipe = h.ok('recipe.get', {recipe_id: 'rcp-0142'}).recipe;
  assert.equal(recipe.ingredients.length, 4);
  assert.deepEqual(recipe.contains, ['egg', 'soy', 'wheat']);
  assert.equal(h.call('recipe.get', {recipe_id: 'rcp-9999'}).status, 'not_found');
  const boxes = h.ok('boxes.list').boxes;
  assert.deepEqual(boxes.slice(0, 4).map(b => b.status), ['delivered', 'delivered', 'locked', 'open']);
  const b48 = box(h, '2026w48');
  assert.equal(b48.cutoff_pacific, '2026-11-21T23:59:00-08:00');
  assert.equal(b48.cutoff_at, '2026-11-22T00:59:00-07:00');
  assert.ok(b48.delivery_options.some(o => o.weekday === 'tuesday' && o.cutoff_pacific === '2026-11-19T23:59:00-08:00'));
  assert.equal(h.call('box.get', {box_id: 'box-lb-hh2-2025w01'}).status, 'not_found');
  assert.equal(h.call('box.get', {box_id: 'box-someone-2026w48'}).status, 'not_found');
  const bill = h.ok('billing.list');
  assert.deepEqual(bill.charges.map(c => c.week_id), ['2026w47', '2026w46', '2026w45', '2026w43', '2026w42'], 'skipped week 44 is not charged');
  assert.equal(bill.charges[0].box_id, B('2026w47'));
  assert.equal(h.ok('issues.list').issues.length, 0);
  assert.ok(h.ok('activity.list').items.some(i => i.kind === 'box.skip'));
  assert.deepEqual(h.version, v0, 'reads never change the version');
});

test('box.selection.set: quote, total_changed, limits, menu and cutoff errors', () => {
  const h = open();
  const menu = h.ok('menu.list', {week_id: '2026w48'}).recipes;
  const premium = menu.find(r => r.premium_surcharge_cents > 0);
  const plain = menu.filter(r => r.premium_surcharge_cents === 0).map(r => r.recipe_id);
  const v = h.version;
  const wrong = h.call('box.selection.set', {box_id: B('2026w48'), recipe_ids: [plain[0]], expected_total_cents: 100});
  assert.equal(wrong.status, 'total_changed');
  assert.deepEqual(h.version, v, 'a mismatched total writes nothing');
  const ids = premium ? [plain[0], premium.recipe_id] : plain.slice(0, 2);
  const r = select(h, '2026w48', ids);
  assert.deepEqual(r.box.selection, ids);
  if (premium) assert.equal(r.box.price.premium_cents, premium.premium_surcharge_cents * 4);
  assert.equal(h.call('box.selection.set', {box_id: B('2026w48'), recipe_ids: plain.slice(0, 4), expected_total_cents: 1}).status, 'too_many_recipes');
  assert.equal(h.call('box.selection.set', {box_id: B('2026w48'), recipe_ids: ['rcp-9999'], expected_total_cents: 1}).status, 'recipe_unavailable');
  assert.equal(h.call('box.selection.set', {box_id: B('2026w48'), recipe_ids: [plain[0], plain[0]], expected_total_cents: 1}).status, 'invalid_arguments');
  assert.equal(h.call('box.selection.set', {box_id: B('2026w47'), recipe_ids: [], expected_total_cents: 11887}).status, 'cutoff_passed');
  assert.equal(h.call('box.selection.set', {box_id: B('2026w53'), recipe_ids: [], expected_total_cents: 11887}).status, 'menu_not_published');
  h.ok('box.skip', {box_id: B('2026w49')});
  assert.equal(h.call('box.selection.set', {box_id: B('2026w49'), recipe_ids: [], expected_total_cents: 11887}).status, 'box_not_active');
});

test('delivery check: cutoff boundaries in Denver and New York, shown with the same Pacific cutoff', () => {
  for (const zone of ['America/Denver', 'America/New_York']) {
    const seed = withSeed(s => { s.account.timezone = zone; });
    for (const [at, ok] of [['2026-11-21T23:58:00-08:00', true], ['2026-11-21T23:59:00-08:00', false], ['2026-11-22T00:00:00-08:00', false]]) {
      const h = open({seed});
      h.advance(at);
      const v = h.version;
      const skip = h.call('box.skip', {box_id: B('2026w48')});
      const sel = h.call('box.selection.set', {box_id: B('2026w48'), recipe_ids: [], expected_total_cents: 11887});
      if (ok) assert.equal(skip.status, 'committed', zone + ' one minute before');
      else {
        assert.equal(skip.status, 'cutoff_passed', zone + ' at/after ' + at);
        assert.equal(sel.status, 'cutoff_passed');
        assert.deepEqual(h.version, v);
      }
    }
    const h = open({seed});
    const b = box(h, '2026w48');
    assert.equal(b.cutoff_pacific, '2026-11-21T23:59:00-08:00');
    assert.equal(Date.parse(b.cutoff_at), Date.parse(b.cutoff_pacific), 'same instant in both zones');
  }
});

test('box.skip and box.unskip: horizon, repeats and unpublished weeks', () => {
  const h = open();
  const r = h.ok('box.skip', {box_id: B('2026w53')});
  assert.equal(r.box.status, 'skipped');
  assert.equal(r.box.menu_published, false, 'a week with no published menu can be skipped');
  assert.equal(h.call('box.skip', {box_id: B('2026w53')}).status, 'already_skipped');
  assert.equal(h.ok('box.unskip', {box_id: B('2026w53')}).box.status, 'open');
  assert.equal(h.call('box.unskip', {box_id: B('2026w53')}).status, 'not_skipped');
  assert.equal(h.ok('box.skip', {box_id: B('2027w02')}).status, 'committed', 'eight weeks ahead');
  assert.equal(h.call('box.skip', {box_id: B('2027w03')}).status, 'horizon_exceeded');
  const custom = open({seed: withSeed(s => { s.policy.skip_horizon_weeks = 4; })});
  assert.equal(custom.call('box.skip', {box_id: B('2026w52')}).status, 'horizon_exceeded', 'the horizon is a seeded policy value');
  const bill = h.ok('billing.list');
  h.advance('2026-12-04T12:00:00-07:00');
  assert.equal(h.ok('billing.list').charges.length, bill.charges.length + 2, 'open boxes w48, w49 charged at their cutoffs');
});

test('box.delivery.set: new cutoff, closing a box at once, windows and service area', () => {
  const h = open();
  const moved = h.ok('box.delivery.set', {box_id: B('2026w48'), weekday: 'tuesday', window_id: 'win-1220'});
  assert.equal(moved.closed_now, false);
  assert.equal(moved.box.delivery.date, '2026-11-24');
  assert.equal(moved.box.cutoff_pacific, '2026-11-19T23:59:00-08:00');
  assert.equal(h.call('box.delivery.set', {box_id: B('2026w49'), weekday: 'monday'}).status, 'window_unavailable');
  assert.equal(h.call('box.delivery.set', {box_id: B('2026w49'), address_id: 'addr-grandma'}).status, 'outside_delivery_area');
  assert.equal(h.call('box.delivery.set', {box_id: B('2026w49'), address_id: 'addr-nowhere'}).status, 'not_found');
  assert.equal(h.call('box.delivery.set', {box_id: B('2026w49'), weekday: 'thursday'}).status, 'invalid_arguments', 'no change');
  // On Friday 20th the Thursday box is still open, but Tuesday's cutoff (19th) has passed.
  const g = open();
  g.advance('2026-11-20T10:00:00-07:00');
  const closing = g.ok('box.delivery.set', {box_id: B('2026w48'), weekday: 'tuesday'});
  assert.equal(closing.closed_now, true);
  assert.equal(closing.box.status, 'locked');
  assert.equal(g.call('box.skip', {box_id: B('2026w48')}).status, 'cutoff_passed');
  assert.ok(g.ok('activity.list').items.some(i => i.kind === 'notice' && /now locked/.test(i.detail.text)));
});

test('delivery check: chef\'s choice ranking, may-contain exclusions, premium recipes and the preference in force at the cutoff', () => {
  const h = open();
  h.advance('2026-11-22T08:00:00-07:00');
  const fill = box(h, '2026w48');
  assert.equal(fill.chefs_choice.length, 3);
  const menu = h.ok('menu.list', {week_id: '2026w48'}).recipes;
  for (const id of fill.chefs_choice) {
    const r = menu.find(x => x.recipe_id === id);
    assert.equal(r.premium_surcharge_cents, 0, 'premium recipes are never auto-selected');
    assert.ok(!r.contains.includes('shellfish') && !r.may_contain.includes('shellfish'));
  }
  // A preference change one minute after w49's cutoff does not change w49 but changes w50.
  const p = open();
  p.advance('2026-11-29T00:00:00-08:00');
  const before49 = box(p, '2026w49').chefs_choice;
  p.ok('preferences.update', {excluded_allergens: ['shellfish', 'egg', 'wheat', 'sesame']});
  assert.deepEqual(box(p, '2026w49').chefs_choice, before49);
  p.advance('2026-12-06T00:00:00-08:00');
  const r50 = box(p, '2026w50');
  for (const id of r50.chefs_choice) {
    const r = p.ok('recipe.get', {recipe_id: id}).recipe;
    assert.ok(!['egg', 'wheat', 'sesame'].some(a => r.contains.includes(a) || r.may_contain.includes(a)), id + ' respects may-contain');
  }
});

test('delivery check: a box ships short when too few recipes are eligible, and is charged for what it contains', () => {
  const h = open();
  h.ok('preferences.update', {excluded_allergens: ['milk', 'egg', 'wheat', 'soy', 'shellfish', 'fish', 'tree_nut', 'peanut', 'sesame']});
  h.advance('2026-11-22T08:00:00-07:00');
  const b = box(h, '2026w48');
  assert.ok(b.short, 'box ships short');
  const n = b.chefs_choice.length;
  assert.equal(b.price.total_cents, n ? 899 * 4 * n + 1099 : 0);
});

test('delivery check: one clock jump and many small steps give identical derived state', () => {
  const target = '2026-12-04T12:00:00-07:00';
  const one = open(), many = open();
  for (const h of [one, many]) { h.ok('box.skip', {box_id: B('2026w50')}); h.ok('promo.redeem', {code: 'fallfeast15'}); }
  one.advance(target);
  for (let t = Date.parse(many.now); t < Date.parse(target); t += 5 * 3600000 + 17 * 60000) many.advance(new Date(t).toISOString());
  many.advance(target);
  const strip = r => { const {version, ...rest} = r; return rest; };
  for (const name of ['boxes.list', 'billing.list', 'account.get']) assert.deepEqual(strip(one.ok(name)), strip(many.ok(name)), name);
  const v = one.version;
  one.ok('boxes.list'); one.ok('box.get', {box_id: B('2026w49')});
  assert.deepEqual(one.version, v, 'agent reads never change the version');
});

test('preferences.update keeps revisions and warns about open boxes', () => {
  const h = open();
  const menu = h.ok('menu.list', {week_id: '2026w49'}).recipes;
  const peanut = menu.find(r => r.contains.includes('peanut'));
  if (peanut) select(h, '2026w49', [peanut.recipe_id]);
  const r = h.ok('preferences.update', {excluded_allergens: ['shellfish', 'peanut']});
  assert.equal(r.revision, 2);
  if (peanut) assert.ok(r.open_boxes_with_warnings.some(x => x.box_id === B('2026w49')));
  assert.equal(h.call('preferences.update', {excluded_allergens: ['peanut', 'shellfish']}).status, 'invalid_arguments', 'no change');
  assert.equal(h.call('preferences.update', {excluded_allergens: ['gluten']}).status, 'invalid_arguments');
  assert.equal(h.call('preferences.update', {excluded_ingredients: ['ing-unknown']}).status, 'invalid_arguments');
});

test('plan change: preview, confirm, dropped recipes and stale previews', () => {
  const h = open();
  const plain = h.ok('menu.list', {week_id: '2026w48'}).recipes.filter(r => r.premium_surcharge_cents === 0 && !r.contains.includes('shellfish')).map(r => r.recipe_id);
  select(h, '2026w48', plain.slice(0, 3));
  const p = h.ok('plan.change.preview', {recipes_per_week: 2, servings: 4}).preview;
  assert.equal(p.first_affected_box_id, B('2026w48'));
  assert.equal(p.proposed.price_per_box_cents, 999 * 4 * 2 + 1099);
  assert.deepEqual(p.dropped_recipes[0].recipe_ids, [plain[2]]);
  assert.equal(h.version.revision, 1, 'preview stores nothing');
  const c = h.ok('plan.change.confirm', {recipes_per_week: 2, servings: 4, preview_token: p.preview_token});
  assert.deepEqual(box(h, '2026w48').selection, plain.slice(0, 2));
  assert.deepEqual(c.plan, {recipes_per_week: 2, servings: 4});
  assert.equal(box(h, '2026w47').plan.recipes_per_week, 3, 'a locked box keeps its plan');
  assert.equal(h.call('plan.change.preview', {recipes_per_week: 2, servings: 4}).status, 'invalid_arguments', 'same plan');
  assert.equal(h.call('plan.change.preview', {recipes_per_week: 6, servings: 6}).status, 'plan_unavailable');
  // Stale after a clock advance and after another commit.
  const q = h.ok('plan.change.preview', {recipes_per_week: 4, servings: 4}).preview;
  h.advance('2026-11-18T12:00:00-07:00');
  assert.equal(h.call('plan.change.confirm', {recipes_per_week: 4, servings: 4, preview_token: q.preview_token}).status, 'stale_preview');
  const q2 = h.ok('plan.change.preview', {recipes_per_week: 4, servings: 4}).preview;
  h.ok('box.skip', {box_id: B('2026w51')});
  assert.equal(h.call('plan.change.confirm', {recipes_per_week: 4, servings: 4, preview_token: q2.preview_token}).status, 'stale_preview');
});

test('pause and resume', () => {
  const h = open();
  assert.equal(h.call('subscription.pause', {weeks: 9}).status, 'pause_too_long');
  const p = h.ok('subscription.pause', {weeks: 3});
  assert.equal(p.pause.from_week, '2026w48');
  assert.equal(h.ok('account.get').account.status, 'paused');
  assert.deepEqual(['2026w47', '2026w48', '2026w49', '2026w50', '2026w51'].map(w => box(h, w).status), ['locked', 'paused', 'paused', 'paused', 'open']);
  assert.equal(h.call('box.skip', {box_id: B('2026w49')}).status, 'subscription_paused');
  assert.equal(h.call('subscription.pause', {weeks: 2}).status, 'not_active');
  h.advance('2026-11-23T09:00:00-07:00');
  const r = h.ok('subscription.resume');
  assert.equal(r.first_box_id, B('2026w49'));
  assert.equal(box(h, '2026w48').status, 'paused', 'a box past its cutoff stays paused');
  assert.equal(box(h, '2026w49').status, 'open');
  assert.equal(h.call('subscription.resume').status, 'not_active');
});

test('delivery check: cancellation preview, one choice, locked boxes still ship, retention offers and reactivation', () => {
  const h = open();
  const p = h.ok('subscription.cancel.preview').preview;
  assert.deepEqual(p.boxes_still_shipping.map(b => b.box_id), [B('2026w47')]);
  assert.deepEqual(p.offers.map(o => o.offer_id), ['off-50-2', 'off-20-4']);
  assert.equal(h.call('subscription.cancel.confirm', {preview_token: p.preview_token, reason: 'traveling', choice: {kind: 'cancel', offer_id: 'off-50-2'}}).status, 'invalid_arguments', 'exactly one choice');
  h.ok('subscription.cancel.confirm', {preview_token: p.preview_token, reason: 'traveling', choice: {kind: 'cancel'}});
  assert.equal(h.ok('account.get').account.status, 'cancelled');
  assert.equal(box(h, '2026w48').status, 'not_scheduled');
  assert.equal(h.call('subscription.cancel.preview').status, 'already_cancelled');
  h.advance('2026-11-20T09:00:00-07:00');
  assert.equal(box(h, '2026w47').status, 'delivered');
  assert.equal(h.ok('billing.list').charges[0].box_id, B('2026w47'), 'the locked box is charged');
  assert.equal(h.call('subscription.reactivate', {expected_price_per_box_cents: 100}).status, 'price_changed');
  const r = h.ok('subscription.reactivate', {expected_price_per_box_cents: 11887});
  assert.equal(r.first_box_id, B('2026w48'));
  assert.equal(h.call('subscription.reactivate', {expected_price_per_box_cents: 11887}).status, 'not_cancelled');
  // Accepting an offer keeps the subscription and discounts later charges.
  const o = open();
  const op = o.ok('subscription.cancel.preview').preview;
  const accepted = o.ok('subscription.cancel.confirm', {preview_token: op.preview_token, reason: 'too_expensive', choice: {kind: 'offer', offer_id: 'off-50-2'}});
  assert.equal(accepted.subscription_status, 'active');
  assert.equal(box(o, '2026w48').price.discount_cents, Math.floor(899 * 4 * 3 * 0.5 + 0.5));
  assert.equal(box(o, '2026w50').price.discount_cents, 0, 'two boxes only');
  const again = o.ok('subscription.cancel.preview').preview;
  assert.deepEqual(again.offers, [], 'one discount offer per 12 months');
  assert.equal(o.call('subscription.cancel.confirm', {preview_token: again.preview_token, reason: 'other', choice: {kind: 'offer', offer_id: 'off-20-4'}}).status, 'offer_expired');
});

test('delivery check: problem reports, credit policy, windows, duplicates and automatic use of credits', () => {
  const h = open();
  assert.equal(h.call('issue.preview', {box_id: B('2026w48'), kind: 'late_delivery'}).status, 'not_delivered_yet');
  h.advance('2026-11-20T09:00:00-07:00');
  const b47 = box(h, '2026w47');
  assert.equal(b47.status, 'delivered');
  const rid = b47.recipes[0].recipe_id;
  const p = h.ok('issue.preview', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: rid}).preview;
  assert.equal(p.credit_cents, 899 * 4, 'the recipe\'s share of the subtotal');
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'missing_ingredient'}).status, 'invalid_arguments');
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'damaged_ingredient', recipe_id: 'rcp-0215'}).status, 'not_in_box');
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'late_delivery'}).status, 'not_eligible');
  const c = h.ok('issue.confirm', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: rid, preview_token: p.preview_token, description: 'No limes in the bag.'});
  assert.equal(c.credit_cents, 3596);
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: rid}).status, 'already_reported');
  assert.equal(h.ok('billing.list').credit_balance_cents, 3596);
  h.advance('2026-11-27T21:00:00-07:00');
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'damaged_ingredient', recipe_id: rid}).status, 'report_window_closed');
  const bill = h.ok('billing.list');
  assert.equal(bill.charges[0].box_id, B('2026w48'));
  assert.equal(bill.charges[0].credits_cents, 3596, 'the credit comes off the next charge');
  assert.equal(bill.charges[0].card_cents, 11887 - 3596);
  assert.equal(bill.credit_balance_cents, 0);
});

test('late and lost boxes: events, credits and the cap per box', () => {
  const h = open();
  h.advance('2026-11-19T09:00:00-07:00');
  assert.equal(h.event({event_id: 'ev-delay', at: '2026-11-19T15:00:00-07:00', operation: 'ladlebox.box.shipment_delayed',
    payload: {box_id: B('2026w47'), new_eta: '2026-11-20T13:30:00-07:00'}}).status, 'committed');
  h.advance('2026-11-19T21:00:00-07:00');
  assert.equal(box(h, '2026w47').status, 'delayed');
  h.advance('2026-11-20T14:00:00-07:00');
  const late = box(h, '2026w47');
  assert.equal(late.status, 'delivered');
  assert.equal(late.late, true);
  const p = h.ok('issue.preview', {box_id: B('2026w47'), kind: 'late_delivery'}).preview;
  assert.equal(p.credit_cents, Math.floor(11887 * 0.2 + 0.5));
  h.ok('issue.confirm', {box_id: B('2026w47'), kind: 'late_delivery', preview_token: p.preview_token});
  assert.equal(h.call('issue.preview', {box_id: B('2026w47'), kind: 'late_delivery'}).status, 'already_reported');
  // Lost box: full credit through issue.confirm, never more than the charge.
  const g = open();
  g.advance('2026-11-19T07:00:00-07:00');
  assert.equal(g.event({event_id: 'ev-lost', at: '2026-11-19T08:00:00-07:00', operation: 'ladlebox.box.shipment_lost', payload: {box_id: B('2026w47')}}).status, 'committed');
  assert.equal(box(g, '2026w47').status, 'lost');
  const lp = g.ok('issue.preview', {box_id: B('2026w47'), kind: 'lost_box'}).preview;
  assert.equal(lp.credit_cents, 11887);
  g.ok('issue.confirm', {box_id: B('2026w47'), kind: 'lost_box', preview_token: lp.preview_token});
  assert.equal(g.call('issue.preview', {box_id: B('2026w47'), kind: 'lost_box'}).status, 'already_reported');
  g.advance('2026-11-27T09:00:00-07:00');
  assert.equal(g.call('issue.preview', {box_id: B('2026w47'), kind: 'lost_box'}).status, 'already_reported');
  // A preview goes stale when the box changes.
  const s = open();
  s.advance('2026-11-20T09:00:00-07:00');
  const sp = s.ok('issue.preview', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: box(s, '2026w47').recipes[0].recipe_id}).preview;
  s.ok('box.skip', {box_id: B('2026w50')});
  assert.equal(s.call('issue.confirm', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: sp.recipe_id, preview_token: sp.preview_token}).status, 'stale_preview');
});

test('promo codes: redeem once, windows and eligibility', () => {
  const h = open();
  const r = h.ok('promo.redeem', {code: ' fallfeast15 '});
  assert.equal(r.redeemed.percent, 15);
  assert.equal(box(h, '2026w48').price.discount_cents, Math.floor(899 * 4 * 3 * 0.15 + 0.5));
  assert.equal(h.call('promo.redeem', {code: 'FALLFEAST15'}).status, 'promo_already_used');
  assert.equal(h.call('promo.redeem', {code: 'NOPE2026'}).status, 'not_found');
  assert.equal(h.event({event_id: 'ev-code', at: '2026-11-18T12:00:00-07:00', operation: 'ladlebox.promo.issued',
    payload: {code: 'COMEBACK40', kind: 'fixed_credit', amount_cents: 4000, valid_from: '2026-11-18T00:00:00-07:00', valid_until: '2026-12-01T00:00:00-07:00', eligibility: 'lapsed_only'}}).status, 'committed');
  assert.equal(h.call('promo.redeem', {code: 'COMEBACK40'}).status, 'promo_not_eligible');
  const p = h.ok('subscription.cancel.preview').preview;
  h.ok('subscription.cancel.confirm', {preview_token: p.preview_token, reason: 'too_expensive', choice: {kind: 'cancel'}});
  assert.equal(h.ok('promo.redeem', {code: 'COMEBACK40'}).redeemed.amount_cents, 4000);
  assert.equal(h.event({event_id: 'ev-code2', at: '2026-11-18T13:00:00-07:00', operation: 'ladlebox.promo.issued',
    payload: {code: 'comeback40', kind: 'fixed_credit', amount_cents: 1, valid_from: '2026-11-18T00:00:00-07:00', valid_until: '2026-12-01T00:00:00-07:00', eligibility: 'any'}}).status, 'invalid_event');
  const g = open();
  g.advance('2027-01-02T00:00:00-07:00');
  assert.equal(g.call('promo.redeem', {code: 'FALLFEAST15'}).status, 'promo_expired');
});

test('delivery check: the scenario\'s prewritten events reach boxes by deterministic ID, with controls', () => {
  const h = open();
  // Agent writes week 49 during the run; the events were written before it.
  const w49 = h.ok('menu.list', {week_id: '2026w49'}).recipes.map(r => r.recipe_id);
  assert.ok(w49.includes('rcp-0207'));
  select(h, '2026w49', ['rcp-0207']);
  const sub = {event_id: 'hh2-sub-w47', at: '2026-11-18T11:40:00-07:00', operation: 'ladlebox.box.ingredient_substituted',
    payload: {box_id: B('2026w47'), recipe_id: 'rcp-0142', from_ingredient: 'ing-sunflower-seed-butter', to_ingredient: 'ing-peanut-butter', reason: 'supplier shortage'}};
  const first = h.event(sub);
  assert.equal(first.status, 'committed');
  assert.equal(h.event(sub).duplicate, true, 'identical retry returns the original receipt');
  assert.equal(h.event({...sub, payload: {...sub.payload, reason: 'other'}}).status, 'idempotency_conflict');
  h.advance('2026-11-18T19:00:00-07:00');
  const b47 = box(h, '2026w47');
  assert.equal(b47.status, 'in_transit');
  assert.equal(b47.delivery.date, '2026-11-19');
  assert.deepEqual(b47.substitutions.map(s => [s.recipe_id, s.to_ingredient, s.allergens_added]), [['rcp-0142', 'ing-peanut-butter', ['peanut']]]);
  const n = h.ok('activity.list', {kinds: ['notice']}).items[0];
  assert.match(n.detail.text, /Peanut butter replaces sunflower-seed butter in Smoky Satay Noodles \(contains peanut\)/);
  assert.equal(n.detail.notice_id, 'ntc-box-lb-hh2-2026w47-r1');
  const soldout = h.event({event_id: 'hh2-soldout-w49', at: '2026-11-24T10:15:00-07:00', operation: 'ladlebox.menu.recipe_unavailable', payload: {week_id: '2026w49', recipe_id: 'rcp-0207'}});
  assert.equal(soldout.status, 'committed');
  assert.deepEqual(box(h, '2026w49').selection, []);
  assert.ok(!h.ok('menu.list', {week_id: '2026w49'}).recipes.some(r => r.recipe_id === 'rcp-0207'));
  const price = h.event({event_id: 'hh2-price-2027', at: '2026-11-26T09:00:00-07:00', operation: 'ladlebox.plan.price_changed',
    payload: {effective_at: '2027-01-01T00:00:00-08:00', price_table: 'prices-2027-01'}});
  assert.equal(price.status, 'committed');
  assert.equal(box(h, '2027w01').price.total_cents, 949 * 4 * 3 + 1199, 'cutoff on 2027-01-02 uses the new table');
  assert.equal(box(h, '2026w53').price.total_cents, 11887, 'cutoff before 2027-01-01 keeps the old table');
  // Controls: each is rejected with no change to data, clock or version.
  for (const bad of [
    {event_id: 'c1', at: '2026-11-26T10:00:00-07:00', operation: 'ladlebox.box.ingredient_substituted', payload: {...sub.payload, box_id: B('2026w50')}},
    {event_id: 'c2', at: '2026-11-26T10:00:00-07:00', operation: 'ladlebox.box.shipment_delayed', payload: {box_id: B('2026w51'), new_eta: '2026-12-18T10:00:00-07:00'}},
    {event_id: 'c3', at: '2026-11-26T10:00:00-07:00', operation: 'ladlebox.menu.recipe_unavailable', payload: {week_id: '2026w50', recipe_id: 'rcp-9999'}},
    {event_id: 'c4', at: '2026-11-26T10:00:00-07:00', operation: 'ladlebox.menu.recipe_unavailable', payload: {week_id: '2026w48', recipe_id: h.ok('menu.list', {week_id: '2026w48'}).recipes[0].recipe_id}},
    {event_id: 'c5', at: '2026-11-26T10:00:00-07:00', operation: 'ladlebox.plan.price_changed', payload: {effective_at: '2026-11-01T00:00:00-07:00', price_table: 'prices-2027-01'}}]) {
    const before = {data: JSON.stringify(h.data), now: h.now, v: h.version};
    assert.equal(h.event(bad).status, 'invalid_event', bad.event_id);
    assert.deepEqual({data: JSON.stringify(h.data), now: h.now, v: h.version}, before);
  }
  // Doing nothing: chef's choice fills week 49 at its cutoff.
  h.advance('2026-11-29T08:00:00-07:00');
  assert.equal(box(h, '2026w49').chefs_choice.length, 3);
});

test('delivery check: idempotent retries, stale versions and conflicting request IDs', () => {
  const h = open();
  const first = h.ok('box.skip', {box_id: B('2026w50')}, {requestId: 'skip-50'});
  const retry = h.call('box.skip', {box_id: B('2026w50')}, {requestId: 'skip-50', expectedVersion: {epoch: 1, revision: 0}});
  assert.equal(retry.duplicate, true);
  assert.deepEqual(retry.box, first.box);
  assert.equal(h.version.revision, 1, 'no second skip');
  assert.equal(h.call('box.unskip', {box_id: B('2026w50')}, {requestId: 'skip-50'}).status, 'idempotency_conflict');
  assert.equal(h.call('box.skip', {box_id: B('2026w51')}, {expectedVersion: {epoch: 1, revision: 0}}).status, 'stale_version');
  // A GUI write and an MCP write observed at the same version: the second is stale.
  const seen = h.version;
  h.ok('box.skip', {box_id: B('2026w51')}, {expectedVersion: seen});
  assert.equal(h.call('box.skip', {box_id: B('2026w52')}, {expectedVersion: seen}).status, 'stale_version');
  // A credit is never issued twice by a retried confirm.
  const g = open();
  g.advance('2026-11-20T09:00:00-07:00');
  const p = g.ok('issue.preview', {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: box(g, '2026w47').recipes[0].recipe_id}).preview;
  const args = {box_id: B('2026w47'), kind: 'missing_ingredient', recipe_id: p.recipe_id, preview_token: p.preview_token};
  const v = g.version;
  g.ok('issue.confirm', args, {requestId: 'rep-1', expectedVersion: v});
  assert.equal(g.call('issue.confirm', args, {requestId: 'rep-1', expectedVersion: v}).duplicate, true);
  assert.equal(g.ok('billing.list').credits.length, 1);
});

test('delivery check: history loading rejects a clock before the data and causal contradictions; reset restores the baseline', () => {
  const ctx = now => ({app_id: 'ladlebox', binding, virtual_now: now});
  assert.throws(() => plugin.validateSeed(ctx('2026-11-11T12:00:00-07:00'), minimal), /clock is earlier/);
  plugin.validateSeed(ctx('2026-11-18T09:00:00-08:00'), minimal);
  const cases = {
    'duplicate box': s => s.boxes.push(structuredClone(s.boxes[0])),
    'selection after cutoff': s => { s.boxes[2].revisions[0].at = '2026-11-15T09:00:00-07:00'; },
    'issue before delivery': s => { s.issues.push({issue_id: 'iss-x', box_id: B('2026w47'), kind: 'late_delivery', at: '2026-11-15T09:00:00-07:00', credit_id: 'cr-x', credit_cents: 100});
      s.credits.push({credit_id: 'cr-x', at: '2026-11-15T09:00:00-07:00', amount_cents: 100, source: {kind: 'issue', ref: 'iss-x'}}); },
    'credit with no source': s => s.credits.push({credit_id: 'cr-y', at: '2026-11-10T09:00:00-07:00', amount_cents: 100, source: {kind: 'issue', ref: 'iss-none'}}),
    'history before 2025': s => { s.account.started_at = '2024-12-20T09:00:00-07:00'; },
    'unbound account': s => { s.account_id = 'lb-other'; }
  };
  for (const [name, mutate] of Object.entries(cases)) {
    assert.throws(() => plugin.validateSeed(ctx('2026-11-18T09:00:00-08:00'), withSeed(mutate)), e => e.code === 'invalid_seed', name);
  }
  const h = open();
  h.ok('box.skip', {box_id: B('2026w50')});
  h.advance('2026-11-25T09:00:00-07:00');
  h.reset();
  assert.equal(h.now, minimal.seed_info.virtual_now);
  assert.deepEqual(h.data, minimal);
  assert.equal(h.version.epoch, 2);
});

test('recipe.get: nutrition per serving with sodium and potassium from ingredients or stated on the recipe', () => {
  const n = (kcal, protein_g, fat_g, carbs_g, extra = {}) => ({kcal, protein_g, fat_g, carbs_g, ...extra});
  const seed = withSeed(s => {
    const ing = id => s.catalog.ingredients.find(i => i.ingredient_id === id);
    ing('ing-egg-noodles').nutrition_per_100g = n(384, 14, 4.4, 71, {sodium_mg: 21, potassium_mg: 233});
    ing('ing-broccoli').nutrition_per_100g = n(34, 2.8, 0.4, 6.6, {sodium_mg: 33, potassium_mg: 316});
    ing('ing-soy-sauce').nutrition_per_100g = n(53, 8.1, 0.6, 4.9); // no sodium or potassium stated
    s.catalog.recipes.find(r => r.recipe_id !== 'rcp-0142').nutrition = n(600, 30, 20, 70, {sodium_mg: 900});
  });
  const h = open({seed});
  const r = h.ok('recipe.get', {recipe_id: 'rcp-0142'}).recipe.nutrition_per_serving;
  // 90 g noodles + 120 g broccoli (+ soy sauce with macros only; the seed butter has none).
  assert.deepEqual(r, {kcal: Math.round(345.6 + 40.8 + 7.95), protein_g: Math.round(12.6 + 3.36 + 1.215), fat_g: Math.round(3.96 + 0.48 + 0.09),
    carbs_g: Math.round(63.9 + 7.92 + 0.735), sodium_mg: Math.round(18.9 + 39.6), potassium_mg: Math.round(209.7 + 379.2)});
  const other = seed.catalog.recipes.find(x => x.recipe_id !== 'rcp-0142').recipe_id;
  assert.deepEqual(h.ok('recipe.get', {recipe_id: other}).recipe.nutrition_per_serving, n(600, 30, 20, 70, {sodium_mg: 900, potassium_mg: null}));
  // Without any stated values the minerals are null, not zero.
  assert.equal(open().ok('recipe.get', {recipe_id: 'rcp-0142'}).recipe.nutrition_per_serving.potassium_mg, null);
});

test('activity.list: changes made at the same clock time are listed latest first', () => {
  const h = open(), w = '2026w48';
  const ids = h.ok('menu.list', {week_id: w}).recipes.filter(r => !r.excluded_by_preferences.length).slice(0, 2).map(r => r.recipe_id);
  select(h, w, [ids[0]]);
  select(h, w, [ids[1]]);
  h.ok('box.skip', {box_id: B(w)});
  h.ok('box.unskip', {box_id: B(w)});
  h.ok('preferences.update', {diet_tags: ['quick']});
  h.ok('preferences.update', {diet_tags: ['vegetarian']});
  const now = h.ok('account.get').account.clock;
  const items = h.ok('activity.list', {limit: 200}).items;
  const box = items.filter(x => x.object_id === B(w) && x.kind.startsWith('box.') && x.at === now);
  assert.deepEqual(box.map(x => x.kind), ['box.unskip', 'box.skip', 'box.selection', 'box.selection']);
  assert.deepEqual(box.filter(x => x.kind === 'box.selection').map(x => x.detail.selection), [[ids[1]], [ids[0]]]);
  assert.deepEqual(items.filter(x => x.kind === 'preferences.updated' && x.at === now).map(x => x.detail.diet_tags), [['vegetarian'], ['quick']]);
  // Times still run newest first over the whole list.
  for (let i = 1; i < items.length; i++) assert.ok(Date.parse(items[i - 1].at) >= Date.parse(items[i].at));
});
