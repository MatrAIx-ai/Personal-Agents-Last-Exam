'use strict';
// Seed validation and record hooks. Core runs validateSeed on every load,
// write and event, so the checks stay linear in the size of the data.
const T = require('./time.cjs');
const {build, boxId, ALLERGENS} = require('./ledger.cjs');
const {fail, references} = require('./domain-utils.cjs');

const bad = message => fail('invalid_seed', message);
function unique(list, key, what) {
  const seen = new Set();
  for (const x of list) {
    if (seen.has(x[key])) bad(`Duplicate ${what} ${x[key]}.`);
    seen.add(x[key]);
  }
  return seen;
}
// Every stored timestamp that records something that already happened.
function historyTimes(data) {
  const a = data.account, out = [a.started_at];
  for (const x of [...a.plan_revisions, ...a.preference_revisions, ...a.subscription_events, ...data.issues, ...data.credits,
    ...data.discounts, ...data.notices]) out.push(x.at);
  for (const p of a.promos) { out.push(p.issued_at); if (p.redeemed_at) out.push(p.redeemed_at); }
  for (const b of data.boxes) {
    for (const r of b.revisions) out.push(r.at);
    for (const s of b.substitutions) out.push(s.at);
    for (const d of b.shipment.delays) out.push(d.at);
    if (b.shipment.lost) out.push(b.shipment.lost.at);
  }
  for (const m of data.catalog.menus) for (const u of m.unavailable || []) out.push(u.at);
  for (const t of data.catalog.price_tables) if (t.announced_at) out.push(t.announced_at);
  return out;
}

function validateSeed(ctx, data) {
  references(ctx, data);
  const now = Date.parse(ctx.virtual_now);
  const a = data.account;
  if (!T.validZone(a.timezone) || !T.validZone(data.policy.cutoff_zone || 'America/Los_Angeles')) bad('Unknown time zone.');
  if (!T.validWeek(a.first_week)) bad('Invalid first week.');
  // History may start on 2025-01-01 and never runs ahead of the clock.
  let latest = -Infinity;
  for (const at of historyTimes(data)) {
    const ms = Date.parse(at);
    if (ms < Date.parse('2025-01-01T00:00:00+14:00')) bad('History starts on 2025-01-01.');
    if (ms > latest) latest = ms;
  }
  if (latest > now) bad('The clock is earlier than the latest history record.');

  const ingredients = unique(data.catalog.ingredients, 'ingredient_id', 'ingredient');
  const ingredientById = new Map(data.catalog.ingredients.map(i => [i.ingredient_id, i]));
  const recipes = unique(data.catalog.recipes, 'recipe_id', 'recipe');
  for (const r of data.catalog.recipes) {
    const from = new Set();
    for (const x of r.ingredients) {
      if (!ingredients.has(x.ingredient_id)) bad(`Recipe ${r.recipe_id} uses an unknown ingredient.`);
      ingredientById.get(x.ingredient_id).contains.forEach(c => from.add(c));
    }
    for (const c of from) if (!r.contains.includes(c)) bad(`Recipe ${r.recipe_id} omits allergen ${c} carried by its ingredients.`);
    if ([...r.contains, ...r.may_contain].some(c => !ALLERGENS.includes(c))) bad('Unknown allergen.');
  }
  unique(data.catalog.menus, 'week_id', 'menu');
  for (const m of data.catalog.menus) {
    if (!T.validWeek(m.week_id) || new Set(m.recipe_ids).size !== m.recipe_ids.length || m.recipe_ids.some(id => !recipes.has(id))) bad(`Invalid menu ${m.week_id}.`);
    for (const u of m.unavailable || []) if (!m.recipe_ids.includes(u.recipe_id)) bad(`Menu ${m.week_id} marks an unlisted recipe unavailable.`);
  }
  unique(data.catalog.price_tables, 'price_table_id', 'price table');
  unique(data.catalog.offers, 'offer_id', 'offer');
  unique(a.addresses, 'address_id', 'address');
  unique(a.promos.map(p => ({code: p.code.toUpperCase()})), 'code', 'promo code');
  if (!a.plan_revisions.length || !a.preference_revisions.length) bad('The account needs a plan and preferences.');
  for (const list of [a.plan_revisions, a.preference_revisions, a.subscription_events]) {
    for (let i = 1; i < list.length; i++) if (Date.parse(list[i].at) < Date.parse(list[i - 1].at)) bad('Account history is out of order.');
  }
  if (Date.parse(a.plan_revisions[0].at) > Date.parse(a.started_at) || Date.parse(a.preference_revisions[0].at) > Date.parse(a.started_at)) {
    bad('The first plan and preferences must exist when the subscription starts.');
  }

  const L = build(data, ctx.virtual_now);
  if (L.lockOf(a.first_week).locked <= Date.parse(a.started_at)) bad('The first box\'s cutoff precedes the subscription start.');
  for (const e of a.subscription_events) {
    if (e.kind === 'pause' && (!T.validWeek(e.from_week) || L.lockOf(e.from_week).locked <= Date.parse(e.at))) bad('A pause must start at a box still before its cutoff.');
  }
  unique(data.boxes, 'box_id', 'box');
  for (const b of data.boxes) {
    if (b.box_id !== boxId(data.account_id, b.week_id) || !L.inRange(b.week_id)) bad(`Box ${b.box_id} does not belong to this account.`);
    let delivery = {...a.delivery_default}, closed = null;
    b.revisions.forEach((r, i) => {
      if (r.rev !== i + 1 || (i && Date.parse(r.at) < Date.parse(b.revisions[i - 1].at))) bad(`Box ${b.box_id} revisions are out of order.`);
      const lock = closed ?? L.timesFor(b.week_id, delivery).cutoff;
      // A change by the account or the service after the box closed is a causal contradiction.
      if (Date.parse(r.at) >= lock) bad(`Box ${b.box_id} changed after its cutoff.`);
      if (r.delivery) {
        delivery = {...r.delivery};
        if (!L.addresses.has(delivery.address_id) || !L.windows.has(delivery.window_id)) bad(`Box ${b.box_id} has an unknown address or window.`);
        if (Date.parse(r.at) >= L.timesFor(b.week_id, delivery).cutoff) closed = Date.parse(r.at);
      }
      if (r.selection) {
        const menu = L.menus.get(b.week_id);
        if (!menu || r.selection.some(id => !menu.recipe_ids.includes(id))) bad(`Box ${b.box_id} selects a recipe outside its menu.`);
        if (r.actor === 'account' && r.change === 'selection' && Date.parse(menu.published_at) > Date.parse(r.at)) bad(`Box ${b.box_id} was filled before its menu was published.`);
      }
    });
  }
  // Every box charged by now needs its menu, so chef's choice can be reproduced.
  for (const w of L.allWeeks()) {
    const s = L.settle(w);
    if (s.lock.locked <= now && s.schedule === 'scheduled' && !L.menus.has(w)) bad(`Week ${w} was charged but has no menu.`);
  }
  for (const b of data.boxes) {
    for (const s of b.substitutions) if (!['locked', 'in_transit', 'delayed'].includes(build(data, s.at).statusOf(b.week_id))) bad(`Box ${b.box_id} has a substitution outside shipping.`);
    if (b.shipment.lost && !['in_transit', 'delayed'].includes(build(data, new Date(Date.parse(b.shipment.lost.at) - 1).toISOString()).statusOf(b.week_id))) bad(`Box ${b.box_id} was lost while not in transit.`);
  }
  const issues = unique(data.issues, 'issue_id', 'issue');
  const credits = unique(data.credits, 'credit_id', 'credit');
  for (const i of data.issues) {
    const week = L.weekOf(i.box_id);
    if (!week || !credits.has(i.credit_id)) bad(`Issue ${i.issue_id} has no box or credit.`);
    const st = build(data, i.at).statusOf(week);
    if (!['delivered', 'lost'].includes(st)) bad(`Issue ${i.issue_id} was reported before delivery.`);
  }
  const promos = new Set(a.promos.filter(p => p.redeemed_at).map(p => p.code));
  const offersTaken = new Set(a.subscription_events.filter(e => e.kind === 'offer_accepted').map(e => e.offer_id));
  for (const c of data.credits) {
    const ok = c.source.kind === 'issue' ? issues.has(c.source.ref) : c.source.kind === 'promo' ? promos.has(c.source.ref) : c.source.kind === 'goodwill';
    if (!ok) bad(`Credit ${c.credit_id} has no source.`);
  }
  unique(data.discounts, 'discount_id', 'discount');
  for (const d of data.discounts) {
    const ok = d.source.kind === 'promo' ? promos.has(d.source.ref) : offersTaken.has(d.source.ref);
    if (!ok) bad(`Discount ${d.discount_id} has no source.`);
  }
  unique(data.notices, 'notice_id', 'notice');
}

// One record per addressable object, so record and object counts agree for Core's bundle checks.
function records(data) {
  return [data.account, ...data.boxes, ...data.catalog.recipes, ...data.catalog.menus, ...data.issues, ...data.credits, ...data.discounts, ...data.notices];
}
function objects(data) {
  return [data.account_id, ...data.boxes.map(b => b.box_id), ...data.catalog.recipes.map(r => r.recipe_id), ...data.catalog.menus.map(m => 'menu-' + m.week_id),
    ...data.issues.map(i => i.issue_id), ...data.credits.map(c => c.credit_id), ...data.discounts.map(d => d.discount_id), ...data.notices.map(n => n.notice_id)];
}
module.exports = {validateSeed, records, objects, references: () => [], assetReferences: () => [], historyTimes};
