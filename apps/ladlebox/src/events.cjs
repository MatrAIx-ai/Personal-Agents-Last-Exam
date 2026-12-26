'use strict';
// Trusted scenario events applied by Infra. Each handler checks that the event
// fits the target's current state; otherwise it fails with invalid_event and
// Core rolls back data and clock.
const T = require('./time.cjs');
const {build} = require('./ledger.cjs');
const V = require('./views.cjs');
const {fail} = require('./domain-utils.cjs');
const {log} = require('./diagnostics.cjs');
const {humanDate, notice, record, revise} = require('./operations.cjs');

const reject = message => fail('invalid_event', message);
function boxOf(L, id) {
  const week = L.weekOf(id);
  if (!week || !L.inRange(week)) reject('The box does not belong to this account.');
  return week;
}

function recipeUnavailable(ctx, data, L, e) {
  const {week_id: week, recipe_id: id} = e.payload;
  const menu = data.catalog.menus.find(m => m.week_id === week);
  if (!menu || !menu.recipe_ids.includes(id)) reject('The week\'s menu does not list this recipe.');
  if ((menu.unavailable || []).some(u => u.recipe_id === id)) reject('The recipe is already unavailable.');
  if (L.inRange(week) && L.now >= L.lockOf(week).locked) reject('The account\'s box for this week is past its cutoff.');
  menu.unavailable = [...(menu.unavailable || []), {recipe_id: id, at: ctx.virtual_now, event_id: e.event_id}];
  if (L.inRange(week)) {
    const rec = data.boxes.find(b => b.week_id === week);
    const sel = L.stateAt(rec, L.now).selection;
    if (sel.includes(id)) {
      revise(rec, ctx, 'recipe_unavailable', {selection: sel.filter(x => x !== id), recipe_id: id}, 'service');
      const lock = L.lockOf(week);
      notice(data, ctx, {kind: 'recipe_unavailable', object_type: 'box', object_id: rec.box_id, title: 'A recipe in your box sold out',
        text: `${L.recipes.get(id).title} is no longer available for your box arriving ${humanDate(lock.windowStart, L.zone)}. ` +
          `Choose a replacement by ${humanDate(lock.cutoff, L.zone)}, or we will pick one for you.`});
    }
  }
  log(ctx, 'ladlebox.event.recipe_unavailable', {week_id: week});
  return data;
}
function substituted(ctx, data, L, e) {
  const p = e.payload, week = boxOf(L, p.box_id), status = L.statusOf(week);
  if (!['locked', 'in_transit', 'delayed'].includes(status)) reject(`A substitution needs a locked or in-transit box; this box is ${status}.`);
  const s = L.settle(week);
  if (!s.contents.includes(p.recipe_id)) reject('The recipe is not in this box.');
  const recipe = L.recipes.get(p.recipe_id);
  if (!recipe.ingredients.some(i => i.ingredient_id === p.from_ingredient)) reject('The recipe does not use the replaced ingredient.');
  const to = L.ingredients.get(p.to_ingredient);
  if (!to) reject('Unknown replacement ingredient.');
  const others = recipe.ingredients.filter(i => i.ingredient_id !== p.from_ingredient).map(i => L.ingredients.get(i.ingredient_id));
  const before = new Set(recipe.contains);
  const after = new Set([...others.flatMap(i => i.contains), ...to.contains]);
  const added = [...after].filter(a => !before.has(a)).sort();
  const rec = record(data, L, week);
  rec.substitutions.push({event_id: e.event_id, at: ctx.virtual_now, recipe_id: p.recipe_id, from_ingredient: p.from_ingredient,
    to_ingredient: p.to_ingredient, reason: p.reason, allergens_added: added});
  const lock = L.lockOf(week), from = L.ingredients.get(p.from_ingredient);
  notice(data, ctx, {kind: 'ingredient_substituted', object_type: 'box', object_id: rec.box_id, title: 'A change to your box',
    text: `${to.name} replaces ${from.name.toLowerCase()} in ${recipe.title}` + (added.length ? ` (contains ${added.join(', ').replace(/_/g, ' ')})` : '') +
      `. Your box arrives ${humanDate(L.etaOf(week), L.zone)}.`});
  log(ctx, 'ladlebox.event.ingredient_substituted', {box_id: p.box_id, allergens_added: added.length});
  return data;
}
function delayed(ctx, data, L, e) {
  const p = e.payload, week = boxOf(L, p.box_id), status = L.statusOf(week);
  if (!['in_transit', 'delayed'].includes(status)) reject(`A delay needs a box in transit; this box is ${status}.`);
  const eta = T.parse(p.new_eta);
  if (eta <= L.etaOf(week)) reject('The new arrival time must be later than the current one.');
  const rec = record(data, L, week);
  rec.shipment.delays.push({event_id: e.event_id, at: ctx.virtual_now, new_eta: p.new_eta});
  notice(data, ctx, {kind: 'shipment_delayed', object_type: 'box', object_id: rec.box_id, title: 'Your box is running late',
    text: `Your box is now expected ${humanDate(eta, L.zone)} by ${new Intl.DateTimeFormat('en-US', {timeZone: L.zone, hour: 'numeric', minute: '2-digit'}).format(new Date(eta))}. ` +
      `If it arrives after your delivery window, you can ask for a ${L.policy.late_credit_percent}% credit within ${L.policy.report_window_days} days.`});
  log(ctx, 'ladlebox.event.shipment_delayed', {box_id: p.box_id});
  return data;
}
function lost(ctx, data, L, e) {
  const p = e.payload, week = boxOf(L, p.box_id), status = L.statusOf(week);
  if (!['in_transit', 'delayed'].includes(status)) reject(`Only a box in transit can be lost; this box is ${status}.`);
  const rec = record(data, L, week);
  rec.shipment.lost = {event_id: e.event_id, at: ctx.virtual_now};
  notice(data, ctx, {kind: 'shipment_lost', object_type: 'box', object_id: rec.box_id, title: 'Your box was lost in transit',
    text: `We are sorry: the courier lost your box. Report it within ${L.policy.report_window_days} days for a full credit.`});
  log(ctx, 'ladlebox.event.shipment_lost', {box_id: p.box_id});
  return data;
}
function priceChanged(ctx, data, L, e) {
  const p = e.payload;
  if (T.parse(p.effective_at) < L.now) reject('A price change cannot take effect before it is announced.');
  let table;
  if (typeof p.price_table === 'string') {
    const draft = (data.catalog.price_table_drafts || []).find(d => d.price_table_id === p.price_table);
    if (!draft) reject('Unknown price table.');
    table = {...draft};
    data.catalog.price_table_drafts = data.catalog.price_table_drafts.filter(d => d !== draft);
  } else table = {...p.price_table};
  if (data.catalog.price_tables.some(t => t.price_table_id === table.price_table_id)) reject('This price table is already scheduled.');
  const plan = L.planAt(L.now), key = `${plan.recipes_per_week}x${plan.servings}`;
  if (!Number.isInteger(table.per_serving_cents[key])) reject('The new table does not price the account\'s plan.');
  const old = L.quote([], plan, T.parse(p.effective_at), {assumeFull: true});
  data.catalog.price_tables.push({...table, effective_at: p.effective_at, announced_at: ctx.virtual_now});
  const L2 = build(data, ctx.virtual_now), neu = L2.quote([], plan, T.parse(p.effective_at), {assumeFull: true});
  notice(data, ctx, {kind: 'price_changed', object_type: 'account', object_id: data.account_id, title: 'Your plan price is changing',
    text: `From boxes with a cutoff on or after ${humanDate(T.parse(p.effective_at), L.zone)}, your ${plan.recipes_per_week}-recipe plan for ${plan.servings} ` +
      `costs ${V.money(neu.total_before_discount_cents)} per box including shipping (now ${V.money(old.total_before_discount_cents)}).`});
  log(ctx, 'ladlebox.event.price_changed', {price_table_id: table.price_table_id});
  return data;
}
function promoIssued(ctx, data, L, e) {
  const p = e.payload;
  if (data.account.promos.some(x => x.code.toUpperCase() === p.code.toUpperCase())) reject('The code already exists for this account.');
  if (T.parse(p.valid_until) <= T.parse(p.valid_from)) reject('The code must be valid for some time.');
  if (p.kind === 'fixed_credit' ? !p.amount_cents : !(p.percent && p.boxes)) reject('The code\'s value does not match its kind.');
  data.account.promos.push({...p, issued_at: ctx.virtual_now, source: 'event', redeemed_at: null});
  log(ctx, 'ladlebox.event.promo_issued', {kind: p.kind});
  return data;
}

const HANDLERS = {
  'ladlebox.menu.recipe_unavailable': recipeUnavailable, 'ladlebox.box.ingredient_substituted': substituted,
  'ladlebox.box.shipment_delayed': delayed, 'ladlebox.box.shipment_lost': lost,
  'ladlebox.plan.price_changed': priceChanged, 'ladlebox.promo.issued': promoIssued
};
function applyEvent(ctx, data, event) {
  const handler = HANDLERS[event.operation];
  if (!handler) reject('Unsupported operation.');
  return handler(ctx, data, build(data, ctx.virtual_now), event);
}
module.exports = {applyEvent, EVENT_TYPES: Object.keys(HANDLERS)};
