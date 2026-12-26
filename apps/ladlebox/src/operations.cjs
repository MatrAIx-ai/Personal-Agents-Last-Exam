'use strict';
// Agent business operations. Each handler works on Core's working copy of the
// data and returns {data, result}. Reads and previews never change data.
const crypto = require('node:crypto');
const T = require('./time.cjs');
const {build, ALLERGENS} = require('./ledger.cjs');
const V = require('./views.cjs');
const {fail, copy} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');

const APP = 'ladlebox';
const PREVIEW_OPS = new Set(['plan.change', 'subscription.cancel', 'issue']);

// ---------- shared helpers ----------
function humanDate(ms, zone) {
  return new Intl.DateTimeFormat('en-US', {timeZone: zone, weekday: 'long', month: 'long', day: 'numeric'}).format(new Date(ms));
}
function digest(value) { return crypto.createHash('sha256').update(JSON.stringify(value)).digest('hex'); }
// A preview token binds the operation, its inputs, the computed outcome, the
// clock and the business data. Any commit or clock advance changes it.
function token(L, op, inputs, outcome) {
  return 'pv-' + digest({op, inputs, outcome, now: L.now, data: digest(L.data)}).slice(0, 40);
}
function boxWeek(L, id) {
  const week = L.weekOf(id);
  if (!week || !L.inRange(week) || T.weeksBetween(L.currentWeek, week) > 26) fail('not_found', 'No box with that ID on this account.');
  return week;
}
function record(data, L, week) {
  let rec = data.boxes.find(b => b.week_id === week);
  if (!rec) {
    rec = {box_id: L.boxId(week), week_id: week, revisions: [], substitutions: [], shipment: {delays: [], lost: null}};
    data.boxes.push(rec);
    data.boxes.sort((a, b) => T.weeksBetween(b.week_id, a.week_id));
  }
  return rec;
}
function revise(rec, ctx, change, fields, actor = 'account') {
  const rev = {rev: rec.revisions.length + 1, at: ctx.virtual_now, actor, change, ...fields};
  rec.revisions.push(rev);
  return rev;
}
function notice(data, ctx, {kind, object_type, object_id, title, text}) {
  const n = data.notices.filter(x => x.object_id === object_id).length + 1;
  const item = {notice_id: `ntc-${object_id}-r${n}`, at: ctx.virtual_now, kind, object_type, object_id,
    recipient_person_id: data.owner_person_id, title, text};
  data.notices.push(item);
  return item;
}
function requireOpen(L, week) {
  if (L.now >= L.lockOf(week).locked) fail('cutoff_passed', 'This box is past its cutoff and can no longer be changed.');
}
function nextId(list, prefix, key) {
  const ids = new Set(list.map(x => x[key]));
  let n = list.length + 1;
  while (ids.has(`${prefix}-${n}`)) n++;
  return `${prefix}-${n}`;
}
function firstOpenWeek(L) {
  for (let w = L.currentWeek, k = 0; k < 60; w = T.addWeeks(w, 1), k++) {
    if (T.weeksBetween(L.firstWeek, w) >= 0 && L.lockOf(w).locked > L.now) return w;
  }
  fail('invalid_state', 'No upcoming box week.');
}
function currentPause(L) {
  const sub = L.subscriptionAt(L.now);
  return sub.pauses.find(p => T.weeksBetween(firstOpenWeek(L), T.addWeeks(p.from_week, p.weeks - 1)) >= 0) || null;
}
function subscriptionStatus(L) {
  const sub = L.subscriptionAt(L.now);
  if (sub.status === 'cancelled') return 'cancelled';
  return currentPause(L) ? 'paused' : 'active';
}
const planView = p => ({recipes_per_week: p.recipes_per_week, servings: p.servings});
const prefView = p => ({diet_tags: p.diet_tags, excluded_allergens: p.excluded_allergens, excluded_ingredients: p.excluded_ingredients,
  updated_at: p.at});

// ---------- reads ----------
function accountGet(L) {
  const a = L.data.account, pause = currentPause(L), status = subscriptionStatus(L);
  const next = L.allWeeks().filter(w => T.weeksBetween(L.currentWeek, w) >= 0).find(w => ['open', 'locked', 'in_transit', 'delayed'].includes(L.statusOf(w)));
  const plan = L.planAt(L.now), open = firstOpenWeek(L);
  const priceOfPlan = L.quote([], plan, L.lockOf(open).locked, {assumeFull: true});
  return {account: {
    account_id: L.data.account_id, household_name: a.household_name, timezone: a.timezone, status,
    member_since: a.started_at, pause: pause ? {from_week: pause.from_week, weeks: pause.weeks, until_week: T.addWeeks(pause.from_week, pause.weeks - 1)} : null,
    plan: {...planView(plan), per_serving_cents: priceOfPlan.per_serving_cents, price_per_box_cents: priceOfPlan.total_before_discount_cents,
      shipping_cents: priceOfPlan.shipping_cents},
    preferences: prefView(L.prefsAt(L.now)),
    delivery_default: {...a.delivery_default, weekday: V.WEEKDAYS[a.delivery_default.weekday],
      window_label: L.windows.get(a.delivery_default.window_id).label},
    addresses: a.addresses, card: a.card, credit_balance_cents: L.allocate().balance,
    next_box_id: next ? L.boxId(next) : null, next_open_week: open, current_week: L.currentWeek, clock: T.iso(L.now, L.zone),
    policies: {skip_horizon_weeks: L.policy.skip_horizon_weeks, pause_max_weeks: L.policy.pause_max_weeks,
      report_window_days: L.policy.report_window_days, menu_publish_weeks_ahead: L.policy.menu_publish_weeks_ahead,
      cutoff_rule: `23:59 Pacific Time, ${L.policy.cutoff_days_before_delivery} days before delivery`}
  }};
}
function menuList(L, args) {
  const week = args.week_id;
  if (!T.validWeek(week)) fail('invalid_arguments', 'Week IDs look like 2026w49.');
  const menu = L.menus.get(week);
  if (!menu || !L.menuPublished(week)) fail('menu_not_published', 'This week\'s menu is not published yet.');
  const pref = L.prefsAt(L.now);
  const gone = L.unavailableAt(menu, L.now);
  const box = L.inRange(week) ? L.boxId(week) : null;
  return {week_id: week, published_at: T.iso(Date.parse(menu.published_at), L.zone), box_id: box,
    recipes: menu.recipe_ids.filter(id => !gone.has(id) || args.include_unavailable).map(id => ({
      ...V.recipeSummary(L, id, week), excluded_by_preferences: L.excludedBy(L.recipes.get(id), pref)}))};
}
function recipeGet(L, args) {
  if (!L.recipes.has(args.recipe_id)) fail('not_found', 'No recipe with that ID.');
  return {recipe: V.recipeDetail(L, args.recipe_id)};
}
function boxesList(L, args) {
  const from = args.from_week || T.addWeeks(L.currentWeek, -2), to = args.to_week || T.addWeeks(L.currentWeek, L.policy.skip_horizon_weeks);
  if (!T.validWeek(from) || !T.validWeek(to) || T.weeksBetween(from, to) < 0 || T.weeksBetween(from, to) > 60) fail('invalid_arguments', 'Choose a week range of at most 60 weeks.');
  const weeks = L.allWeeks().filter(w => T.weeksBetween(from, w) >= 0 && T.weeksBetween(w, to) >= 0);
  return {boxes: weeks.map(w => V.boxView(L, w))};
}
function boxGet(L, args) { return {box: V.boxView(L, boxWeek(L, args.box_id), {detail: true})}; }
function billingList(L, args) {
  const m = L.allocate();
  const charges = [...m.byWeek.entries()].filter(([, x]) => x.charged && !x.empty).map(([w, x]) => ({
    box_id: L.boxId(w), week_id: w, charged_at: x.charged_at, subtotal_cents: x.subtotal_cents, premium_cents: x.premium_cents,
    shipping_cents: x.shipping_cents, discount_cents: x.discount_cents, total_cents: x.total_cents, credits_cents: x.credits_cents,
    card_cents: x.card_cents, card_last4: L.data.account.card.last4})).reverse();
  const limit = args.limit || 26;
  return {credit_balance_cents: m.balance, charges: charges.slice(0, limit), charges_total: charges.length,
    credits: m.credits.map(c => ({credit_id: c.credit_id, created_at: T.iso(Date.parse(c.at), L.zone), source: c.source, reason: c.reason,
      amount_cents: c.amount_cents, applied: c.applied, remaining_cents: c.remaining})).reverse(),
    discounts: m.grants.map(g => ({discount_id: g.discount_id, created_at: T.iso(Date.parse(g.at), L.zone), source: g.source,
      percent: g.percent, boxes: g.boxes, label: g.label})).reverse()};
}
function issuesList(L) { return {issues: L.data.issues.map(i => V.issueView(L, i)).reverse()}; }
function activityList(L, args) {
  const d = L.data, a = d.account, items = [];
  for (const b of d.boxes) for (const r of b.revisions) if (r.actor === 'account' || r.actor === 'service') {
    items.push({at: r.at, kind: 'box.' + r.change, object_id: b.box_id, actor: r.actor,
      detail: r.selection ? {selection: r.selection} : r.delivery ? {delivery: {...r.delivery, weekday: V.WEEKDAYS[r.delivery.weekday]}} : {}});
  }
  for (const p of a.plan_revisions.slice(1)) items.push({at: p.at, kind: 'plan.changed', object_id: d.account_id, actor: 'account', detail: planView(p)});
  for (const p of a.preference_revisions.slice(1)) items.push({at: p.at, kind: 'preferences.updated', object_id: d.account_id, actor: 'account',
    detail: {diet_tags: p.diet_tags, excluded_allergens: p.excluded_allergens, excluded_ingredients: p.excluded_ingredients}});
  for (const e of a.subscription_events) items.push({at: e.at, kind: 'subscription.' + e.kind, object_id: d.account_id, actor: 'account',
    detail: Object.fromEntries(Object.entries(e).filter(([k]) => !['at', 'kind'].includes(k)))});
  for (const i of d.issues) items.push({at: i.at, kind: 'issue.reported', object_id: i.box_id, actor: 'account', detail: {issue_id: i.issue_id, kind: i.kind, credit_cents: i.credit_cents}});
  for (const p of a.promos.filter(p => p.redeemed_at)) items.push({at: p.redeemed_at, kind: 'promo.redeemed', object_id: d.account_id, actor: 'account', detail: {code: p.code}});
  for (const n of d.notices) items.push({at: n.at, kind: 'notice', object_id: n.object_id, actor: 'service', detail: {notice_id: n.notice_id, title: n.title, text: n.text}});
  const visible = items.filter(x => Date.parse(x.at) <= L.now && (!args.before || Date.parse(x.at) < Date.parse(args.before)) &&
    (!args.kinds || args.kinds.some(k => x.kind.startsWith(k))));
  // Newest first. The clock can stand still across several writes, so equal times fall
  // back to stored order, latest first: a box's last revision always precedes its earlier ones.
  const order = new Map(items.map((x, i) => [x, i]));
  visible.sort((x, y) => Date.parse(y.at) - Date.parse(x.at) || order.get(y) - order.get(x));
  const limit = args.limit || 50;
  return {items: visible.slice(0, limit).map(x => ({...x, at: T.iso(Date.parse(x.at), L.zone)})), more: visible.length > limit};
}

// ---------- writes: box ----------
// Box total for a proposed selection: the full plan price, premium surcharges and
// shipping, less the discount this box would receive.
function selectionTotal(L, week, ids) {
  const q = L.quote(ids, L.planAt(L.now), L.lockOf(week).locked, {assumeFull: true});
  const percent = L.allocate().byWeek.get(week)?.discount_percent || 0;
  return q.total_before_discount_cents - Math.floor((q.subtotal_cents + q.premium_cents) * percent / 100 + 0.5);
}
function selectionSet(ctx, data, L, args) {
  const week = boxWeek(L, args.box_id);
  requireOpen(L, week);
  if (L.statusOf(week) !== 'open') fail('box_not_active', 'Unskip this box (or resume the subscription) before choosing recipes.');
  if (!L.menuPublished(week)) fail('menu_not_published', 'This week\'s menu is not published yet.');
  const ids = args.recipe_ids, menu = L.menus.get(week), gone = L.unavailableAt(menu, L.now);
  if (new Set(ids).size !== ids.length) fail('invalid_arguments', 'Each recipe can be chosen once.');
  for (const id of ids) if (!menu.recipe_ids.includes(id) || gone.has(id)) fail('recipe_unavailable', `${L.recipes.get(id)?.title || id} is not available this week.`);
  const plan = L.planAt(L.now);
  if (ids.length > plan.recipes_per_week) fail('too_many_recipes', `Your plan has ${plan.recipes_per_week} recipes a week.`);
  const total = selectionTotal(L, week, ids);
  if (args.expected_total_cents !== total) fail('total_changed', `The box total would be ${V.money(total)}; confirm that amount to save.`);
  revise(record(data, L, week), ctx, 'selection', {selection: [...ids]});
  log(ctx, 'ladlebox.box.selection_set', {box_id: args.box_id, count: ids.length});
  const after = build(data, ctx.virtual_now);
  return {box: V.boxView(after, week)};
}
function skip(ctx, data, L, args, skipped) {
  const week = boxWeek(L, args.box_id);
  requireOpen(L, week);
  const status = L.statusOf(week);
  if (status === 'not_scheduled') fail('not_active', 'The subscription is cancelled.');
  if (status === 'paused') fail('subscription_paused', 'This week is inside a pause; resume the subscription instead.');
  if (skipped) {
    if (status === 'skipped') fail('already_skipped', 'This box is already skipped.');
    if (T.weeksBetween(L.currentWeek, week) > L.policy.skip_horizon_weeks) fail('horizon_exceeded', `Boxes can be skipped up to ${L.policy.skip_horizon_weeks} weeks ahead.`);
  } else if (status !== 'skipped') fail('not_skipped', 'This box is not skipped.');
  const rec = record(data, L, week);
  revise(rec, ctx, skipped ? 'skip' : 'unskip', {skipped});
  log(ctx, 'ladlebox.box.' + (skipped ? 'skipped' : 'unskipped'), {box_id: args.box_id});
  return {box: V.boxView(build(data, ctx.virtual_now), week)};
}
function deliverySet(ctx, data, L, args) {
  const week = boxWeek(L, args.box_id);
  requireOpen(L, week);
  const status = L.statusOf(week);
  if (!['open', 'skipped'].includes(status)) fail('box_not_active', 'This box is not scheduled.');
  const current = L.stateAt(L.records.get(week), L.now).delivery;
  const weekday = args.weekday ? V.WEEKDAYS.indexOf(args.weekday) : current.weekday;
  const next = {weekday, window_id: args.window_id || current.window_id, address_id: args.address_id || current.address_id};
  if (JSON.stringify(next) === JSON.stringify(current)) fail('invalid_arguments', 'Choose a different day, window or address.');
  if (!L.policy.delivery_weekdays.includes(weekday) || !L.windows.has(next.window_id)) fail('window_unavailable', 'That delivery day or window is not offered.');
  const address = L.addresses.get(next.address_id);
  if (!address) fail('not_found', 'No saved address with that ID.');
  if (!L.policy.service_zips.includes(address.zip)) fail('outside_delivery_area', 'That address is outside the delivery area.');
  const t = L.timesFor(week, next);
  if (t.ship <= L.now) fail('window_unavailable', 'That day is too soon to pack and ship this box.');
  revise(record(data, L, week), ctx, 'delivery', {delivery: next});
  const closes = t.cutoff <= L.now;
  notice(data, ctx, {kind: 'delivery_changed', object_type: 'box', object_id: L.boxId(week), title: 'Your delivery has moved',
    text: `Your box for the week of ${humanDate(Date.parse(T.mondayOf(week) + 'T12:00:00Z'), 'UTC')} now arrives ${humanDate(t.windowStart, L.zone)}, ${L.windows.get(next.window_id).label}.` +
      (closes ? ' Its cutoff has already passed, so the box is now locked.' : ` Changes are possible until ${humanDate(t.cutoff, L.zone)}.`)});
  log(ctx, 'ladlebox.box.delivery_set', {box_id: args.box_id, closes});
  return {box: V.boxView(build(data, ctx.virtual_now), week), closed_now: closes};
}

// ---------- writes: account ----------
const DIET_TAGS = ['vegetarian', 'vegan', 'pescatarian', 'calorie_smart', 'carb_smart', 'family_friendly', 'quick', 'spicy', 'high_protein'];
function preferencesUpdate(ctx, data, L, args) {
  const cur = L.prefsAt(L.now);
  const next = {at: ctx.virtual_now, diet_tags: args.diet_tags ?? cur.diet_tags, excluded_allergens: args.excluded_allergens ?? cur.excluded_allergens,
    excluded_ingredients: args.excluded_ingredients ?? cur.excluded_ingredients};
  if (next.diet_tags.some(t => !DIET_TAGS.includes(t))) fail('invalid_arguments', 'Unknown diet preference.');
  if (next.excluded_allergens.some(a => !ALLERGENS.includes(a))) fail('invalid_arguments', 'Unknown allergen.');
  if (next.excluded_ingredients.some(i => !L.ingredients.has(i))) fail('invalid_arguments', 'Unknown ingredient.');
  if (['diet_tags', 'excluded_allergens', 'excluded_ingredients'].every(k => JSON.stringify([...next[k]].sort()) === JSON.stringify([...cur[k]].sort()))) {
    fail('invalid_arguments', 'These preferences are already saved.');
  }
  data.account.preference_revisions.push(next);
  log(ctx, 'ladlebox.preferences.updated', {revision: data.account.preference_revisions.length});
  const after = build(data, ctx.virtual_now);
  const affected = after.allWeeks().filter(w => after.statusOf(w) === 'open').map(w => V.boxView(after, w)).filter(b => b.warnings.length)
    .map(b => ({box_id: b.box_id, warnings: b.warnings}));
  return {preferences: prefView(next), revision: data.account.preference_revisions.length, open_boxes_with_warnings: affected};
}
function planPreview(L, args) {
  const cur = L.planAt(L.now);
  const plan = {recipes_per_week: args.recipes_per_week, servings: args.servings};
  if (plan.recipes_per_week === cur.recipes_per_week && plan.servings === cur.servings) fail('invalid_arguments', 'This is already your plan.');
  if (subscriptionStatus(L) === 'cancelled') fail('not_active', 'Reactivate the subscription to change its plan.');
  const first = firstOpenWeek(L), at = L.lockOf(first).locked;
  const before = L.quote([], cur, at, {assumeFull: true}), after = L.quote([], plan, at, {assumeFull: true});
  const dropped = [];
  for (const w of L.allWeeks()) {
    if (L.statusOf(w) !== 'open') continue;
    const sel = L.stateAt(L.records.get(w), L.now).selection;
    if (sel.length > plan.recipes_per_week) dropped.push({box_id: L.boxId(w), recipe_ids: sel.slice(plan.recipes_per_week),
      titles: sel.slice(plan.recipes_per_week).map(id => L.recipes.get(id).title)});
  }
  const outcome = {first_affected_week: first, first_affected_date: L.lockOf(first).date, first_affected_box_id: L.boxId(first), current: {...planView(cur), price_per_box_cents: before.total_before_discount_cents,
    per_serving_cents: before.per_serving_cents}, proposed: {...plan, price_per_box_cents: after.total_before_discount_cents, per_serving_cents: after.per_serving_cents},
    dropped_recipes: dropped};
  return {preview: {...outcome, preview_token: token(L, 'plan.change', plan, outcome)}};
}
function planConfirm(ctx, data, L, args) {
  const p = planPreview(L, args).preview;
  if (p.preview_token !== args.preview_token) fail('stale_preview', 'The plan, prices or boxes changed since the preview. Preview again.');
  data.account.plan_revisions.push({at: ctx.virtual_now, recipes_per_week: args.recipes_per_week, servings: args.servings});
  for (const d of p.dropped_recipes) {
    const week = L.weekOf(d.box_id), rec = record(data, L, week);
    revise(rec, ctx, 'plan_trim', {selection: L.stateAt(rec, L.now).selection.slice(0, args.recipes_per_week)});
  }
  notice(data, ctx, {kind: 'plan_changed', object_type: 'account', object_id: data.account_id, title: 'Your plan has changed',
    text: `From the box arriving ${humanDate(L.lockOf(p.first_affected_week).windowStart, L.zone)}, you get ${args.recipes_per_week} recipes for ${args.servings} people each week at ${V.money(p.proposed.price_per_box_cents)} per box including shipping.`});
  log(ctx, 'ladlebox.plan.changed', {recipes_per_week: args.recipes_per_week, servings: args.servings});
  return {plan: planView(args), first_affected_box_id: p.first_affected_box_id, dropped_recipes: p.dropped_recipes};
}
function pause(ctx, data, L, args) {
  const status = subscriptionStatus(L);
  if (status !== 'active') fail('not_active', status === 'paused' ? 'The subscription is already paused.' : 'The subscription is cancelled.');
  if (args.weeks > L.policy.pause_max_weeks) fail('pause_too_long', `A pause can last up to ${L.policy.pause_max_weeks} weeks.`);
  const from = firstOpenWeek(L);
  const id = nextId(data.account.subscription_events.filter(e => e.kind === 'pause'), 'pause-' + data.account_id, 'pause_id');
  data.account.subscription_events.push({at: ctx.virtual_now, kind: 'pause', pause_id: id, from_week: from, weeks: args.weeks});
  const last = T.addWeeks(from, args.weeks - 1), resumeWeek = T.addWeeks(from, args.weeks);
  notice(data, ctx, {kind: 'paused', object_type: 'account', object_id: data.account_id, title: 'Your deliveries are paused',
    text: `No boxes will be sent from the week of ${humanDate(Date.parse(T.mondayOf(from) + 'T12:00:00Z'), 'UTC')} through the week of ${humanDate(Date.parse(T.mondayOf(last) + 'T12:00:00Z'), 'UTC')}. Deliveries restart the week of ${humanDate(Date.parse(T.mondayOf(resumeWeek) + 'T12:00:00Z'), 'UTC')}.`});
  log(ctx, 'ladlebox.subscription.paused', {weeks: args.weeks});
  return {pause: {pause_id: id, from_week: from, weeks: args.weeks, until_week: last}, subscription_status: 'paused'};
}
function resume(ctx, data, L) {
  const p = currentPause(L);
  if (!p || subscriptionStatus(L) !== 'paused') fail('not_active', 'The subscription is not paused.');
  data.account.subscription_events.push({at: ctx.virtual_now, kind: 'resume', pause_id: p.pause_id});
  const first = firstOpenWeek(L);
  notice(data, ctx, {kind: 'resumed', object_type: 'account', object_id: data.account_id, title: 'Your deliveries are back on',
    text: `Your next box arrives ${humanDate(L.lockOf(first).windowStart, L.zone)}.`});
  log(ctx, 'ladlebox.subscription.resumed', {});
  return {subscription_status: 'active', first_box_id: L.boxId(first)};
}
function eligibleOffers(L) {
  const accepted = L.data.account.subscription_events.filter(e => e.kind === 'offer_accepted');
  return L.data.catalog.offers.filter(o => Date.parse(o.valid_from) <= L.now && L.now < Date.parse(o.valid_until) &&
    !accepted.some(e => {
      const prior = L.data.catalog.offers.find(x => x.offer_id === e.offer_id);
      return prior && prior.group === o.group && L.now - Date.parse(e.at) < o.once_per_months * 30.44 * T.DAY;
    }));
}
function cancelPreview(L) {
  if (subscriptionStatus(L) === 'cancelled') fail('already_cancelled', 'The subscription is already cancelled.');
  const still = L.allWeeks().filter(w => ['locked', 'in_transit', 'delayed'].includes(L.statusOf(w))).map(w => {
    const b = V.boxView(L, w);
    return {box_id: b.box_id, status: b.status, delivery_date: b.delivery.date, total_cents: b.price?.total_cents ?? 0};
  });
  const offers = eligibleOffers(L).map(o => ({offer_id: o.offer_id, title: o.title, percent: o.percent, boxes: o.boxes,
    valid_until: T.iso(Date.parse(o.valid_until), L.zone)}));
  const outcome = {boxes_still_shipping: still, offers, first_cancelled_box_id: L.boxId(firstOpenWeek(L)),
    reasons: ['too_expensive', 'traveling', 'diet_changed', 'too_much_food', 'quality', 'other']};
  return {preview: {...outcome, preview_token: token(L, 'subscription.cancel', {}, outcome)}};
}
function cancelConfirm(ctx, data, L, args) {
  const p = cancelPreview(L).preview;
  if (p.preview_token !== args.preview_token) fail('stale_preview', 'Your boxes or offers changed since the preview. Preview again.');
  if (args.choice.kind === 'offer') {
    const offer = p.offers.find(o => o.offer_id === args.choice.offer_id);
    if (!offer) fail('offer_expired', 'That offer is no longer available.');
    const o = data.catalog.offers.find(x => x.offer_id === offer.offer_id);
    data.account.subscription_events.push({at: ctx.virtual_now, kind: 'offer_accepted', offer_id: o.offer_id, reason: args.reason});
    const id = nextId(data.discounts, 'disc-' + data.account_id, 'discount_id');
    data.discounts.push({discount_id: id, at: ctx.virtual_now, percent: o.percent, boxes: o.boxes, label: o.title, source: {kind: 'offer', ref: o.offer_id}});
    notice(data, ctx, {kind: 'offer_accepted', object_type: 'account', object_id: data.account_id, title: 'Your offer is applied',
      text: `${o.title}: ${o.percent}% off your next ${o.boxes} boxes. Your subscription stays active.`});
    log(ctx, 'ladlebox.subscription.offer_accepted', {offer_id: o.offer_id});
    return {outcome: 'offer_accepted', offer_id: o.offer_id, discount_id: id, subscription_status: subscriptionStatus(build(data, ctx.virtual_now))};
  }
  data.account.subscription_events.push({at: ctx.virtual_now, kind: 'cancel', reason: args.reason});
  const last = p.boxes_still_shipping.at(-1);
  notice(data, ctx, {kind: 'cancelled', object_type: 'account', object_id: data.account_id, title: 'Your subscription is cancelled',
    text: last ? `Your last box arrives ${humanDate(Date.parse(last.delivery_date + 'T12:00:00Z'), 'UTC')} and is charged as usual. You can reactivate at any time.`
      : 'No further boxes will be sent or charged. You can reactivate at any time.'});
  log(ctx, 'ladlebox.subscription.cancelled', {still_shipping: p.boxes_still_shipping.length});
  return {outcome: 'cancelled', subscription_status: 'cancelled', boxes_still_shipping: p.boxes_still_shipping};
}
function reactivate(ctx, data, L, args) {
  if (subscriptionStatus(L) !== 'cancelled') fail('not_cancelled', 'The subscription is not cancelled.');
  const first = firstOpenWeek(L), plan = L.planAt(L.now);
  const price = L.quote([], plan, L.lockOf(first).locked, {assumeFull: true}).total_before_discount_cents;
  if (args.expected_price_per_box_cents !== price) fail('price_changed', `The price is now ${V.money(price)} per box including shipping.`);
  data.account.subscription_events.push({at: ctx.virtual_now, kind: 'reactivate', from_week: first, price_per_box_cents: price});
  notice(data, ctx, {kind: 'reactivated', object_type: 'account', object_id: data.account_id, title: 'Welcome back',
    text: `Your subscription is active again. Your first box arrives ${humanDate(L.lockOf(first).windowStart, L.zone)} at ${V.money(price)} including shipping.`});
  log(ctx, 'ladlebox.subscription.reactivated', {});
  return {subscription_status: 'active', first_box_id: L.boxId(first), price_per_box_cents: price};
}

// ---------- writes: issues and promos ----------
const ISSUE_KINDS = ['missing_ingredient', 'damaged_ingredient', 'late_delivery', 'lost_box'];
function issuePreview(L, args) {
  const week = boxWeek(L, args.box_id), status = L.statusOf(week), box = L.allocate().byWeek.get(week);
  const s = L.settle(week), lock = s.lock, windowMs = L.policy.report_window_days * T.DAY;
  const recipeKinds = ['missing_ingredient', 'damaged_ingredient'];
  if (recipeKinds.includes(args.kind) !== !!args.recipe_id) fail('invalid_arguments', 'Name a recipe for missing or damaged ingredients, and only then.');
  let since, credit;
  if (args.kind === 'lost_box') {
    if (status !== 'lost') fail('not_delivered_yet', 'Only a box marked lost can be reported lost.');
    since = Date.parse(L.records.get(week).shipment.lost.at);
    credit = box.total_cents;
  } else {
    if (status !== 'delivered') fail('not_delivered_yet', 'This box has not been delivered yet.');
    since = L.etaOf(week);
    if (args.kind === 'late_delivery') {
      if (L.etaOf(week) <= lock.windowEnd) fail('not_eligible', 'This box arrived inside its delivery window.');
      credit = Math.floor(box.total_cents * L.policy.late_credit_percent / 100 + 0.5);
    } else {
      if (!s.contents.includes(args.recipe_id)) fail('not_in_box', 'That recipe was not in this box.');
      const line = box.lines.find(l => l.recipe_id === args.recipe_id);
      credit = line.base_cents + line.surcharge_cents;
    }
  }
  const prior = L.data.issues.filter(i => i.box_id === args.box_id);
  if (prior.some(i => i.kind === args.kind && (i.recipe_id || null) === (args.recipe_id || null)) ||
      (['late_delivery', 'lost_box'].includes(args.kind) && prior.some(i => i.kind === args.kind))) fail('already_reported', 'This problem was already reported.');
  if (L.now - since > windowMs) fail('report_window_closed', `Problems can be reported within ${L.policy.report_window_days} days.`);
  const already = prior.reduce((sum, i) => sum + i.credit_cents, 0);
  credit = Math.max(0, Math.min(credit, box.total_cents - already));
  const outcome = {box_id: args.box_id, kind: args.kind, recipe_id: args.recipe_id || null,
    recipe_title: args.recipe_id ? L.recipes.get(args.recipe_id).title : null, credit_cents: credit, box_total_cents: box.total_cents,
    report_by: T.iso(since + windowMs, L.zone)};
  return {preview: {...outcome, preview_token: token(L, 'issue', {box_id: args.box_id, kind: args.kind, recipe_id: args.recipe_id || null}, outcome)}};
}
function issueConfirm(ctx, data, L, args) {
  const p = issuePreview(L, args).preview;
  if (p.preview_token !== args.preview_token) fail('stale_preview', 'This box changed since the preview. Preview again.');
  const issueId = nextId(data.issues, 'iss-' + data.account_id, 'issue_id');
  const creditId = nextId(data.credits, 'cr-' + data.account_id, 'credit_id');
  data.issues.push({issue_id: issueId, box_id: args.box_id, kind: args.kind, ...(args.recipe_id ? {recipe_id: args.recipe_id} : {}),
    description: args.description || '', at: ctx.virtual_now, credit_id: creditId, credit_cents: p.credit_cents});
  data.credits.push({credit_id: creditId, at: ctx.virtual_now, amount_cents: p.credit_cents, reason: args.kind, source: {kind: 'issue', ref: issueId}});
  notice(data, ctx, {kind: 'credit_issued', object_type: 'box', object_id: args.box_id, title: 'We added a credit to your account',
    text: `${V.money(p.credit_cents)} for your report (${args.kind.replace(/_/g, ' ')}${p.recipe_title ? ', ' + p.recipe_title : ''}). It comes off your next charge automatically.`});
  log(ctx, 'ladlebox.issue.reported', {box_id: args.box_id, kind: args.kind});
  return {issue_id: issueId, credit_id: creditId, credit_cents: p.credit_cents};
}
function promoRedeem(ctx, data, L, args) {
  const code = args.code.trim().toUpperCase();
  const promo = data.account.promos.find(p => p.code.toUpperCase() === code && Date.parse(p.issued_at) <= L.now);
  if (!promo) fail('not_found', 'That code is not on this account.');
  if (promo.redeemed_at) fail('promo_already_used', 'This code has already been used.');
  if (L.now < Date.parse(promo.valid_from)) fail('promo_not_eligible', 'This code is not valid yet.');
  if (L.now >= Date.parse(promo.valid_until)) fail('promo_expired', 'This code has expired.');
  const everCancelled = data.account.subscription_events.some(e => e.kind === 'cancel' && Date.parse(e.at) <= L.now);
  const anyCharge = [...L.allocate().byWeek.values()].some(x => x.charged && !x.empty);
  if (promo.eligibility === 'lapsed_only' && !everCancelled) fail('promo_not_eligible', 'This code is for returning customers.');
  if (promo.eligibility === 'new_only' && anyCharge) fail('promo_not_eligible', 'This code is for new customers.');
  promo.redeemed_at = ctx.virtual_now;
  let result;
  if (promo.kind === 'fixed_credit') {
    const id = nextId(data.credits, 'cr-' + data.account_id, 'credit_id');
    data.credits.push({credit_id: id, at: ctx.virtual_now, amount_cents: promo.amount_cents, reason: 'promo', source: {kind: 'promo', ref: promo.code}});
    result = {code: promo.code, kind: promo.kind, credit_id: id, amount_cents: promo.amount_cents};
  } else {
    const id = nextId(data.discounts, 'disc-' + data.account_id, 'discount_id');
    data.discounts.push({discount_id: id, at: ctx.virtual_now, percent: promo.percent, boxes: promo.boxes, label: promo.label || `${promo.percent}% off`,
      source: {kind: 'promo', ref: promo.code}});
    result = {code: promo.code, kind: promo.kind, discount_id: id, percent: promo.percent, boxes: promo.boxes};
  }
  log(ctx, 'ladlebox.promo.redeemed', {kind: promo.kind});
  return {redeemed: result};
}

// ---------- dispatch ----------
const READS = {
  'account.get': accountGet, 'menu.list': menuList, 'recipe.get': recipeGet, 'boxes.list': boxesList, 'box.get': boxGet,
  'billing.list': billingList, 'issues.list': issuesList, 'activity.list': activityList,
  'plan.change.preview': planPreview, 'subscription.cancel.preview': cancelPreview, 'issue.preview': issuePreview
};
const WRITES = {
  'box.selection.set': selectionSet, 'box.skip': (c, d, L, a) => skip(c, d, L, a, true), 'box.unskip': (c, d, L, a) => skip(c, d, L, a, false),
  'box.delivery.set': deliverySet, 'preferences.update': preferencesUpdate, 'plan.change.confirm': planConfirm,
  'subscription.pause': pause, 'subscription.resume': resume, 'subscription.cancel.confirm': cancelConfirm,
  'subscription.reactivate': reactivate, 'issue.confirm': issueConfirm, 'promo.redeem': promoRedeem
};
function handleTool(ctx, data, name, args) {
  if (!name.startsWith(APP + '.')) fail('unknown_tool', 'Unknown business operation.');
  const op = name.slice(APP.length + 1);
  const L = build(data, ctx.virtual_now);
  const {expected_version, request_id, ...input} = args;
  if (READS[op]) return {data, result: READS[op](L, input)};
  if (WRITES[op]) {
    const result = WRITES[op](ctx, data, L, input);
    return {data, result};
  }
  fail('unknown_tool', 'Unknown business operation.');
}

module.exports = {handleTool, selectionTotal, humanDate, notice, record, revise, digest, DIET_TAGS, ISSUE_KINDS, PREVIEW_OPS, subscriptionStatus, firstOpenWeek};
