#!/usr/bin/env node
'use strict';
// Deterministic household-history generator. It replays a household's life
// through the App's own tools and events (tests/harness.cjs), so every stored
// record is one the App itself would have written, causally ordered.
//   node scripts/generate.cjs --household hh1|hh2|hh3 [--until ISO] [--out FILE] [--catalog FILE]
// The catalog defaults to the one scripts/build-catalog.cjs builds from data/.
const fs = require('node:fs'), path = require('node:path');
const T = require('../src/time.cjs');
const {build} = require('../src/ledger.cjs');
const {selectionTotal} = require('../src/operations.cjs');
const {open} = require('../tests/harness.cjs');
const HOUSEHOLDS = require('./households.cjs');

function rng(seed) {
  let a = 0;
  for (const c of String(seed)) a = (a * 31 + c.charCodeAt(0)) >>> 0;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
// A waking-hours instant in a zone on a local date: mostly evenings, minute resolution.
function wakingTime(r, date, zone, {evening = 0.6} = {}) {
  const hour = r() < evening ? 18 + Math.floor(r() * 5) : 7 + Math.floor(r() * 11);
  const minute = Math.floor(r() * 60);
  return T.iso(T.zonedInstant(date, `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`, zone), zone);
}
const between = (r, a, b) => a + r() * (b - a);
// A waking-hours time on or before a local date that is still at least 30 minutes before a cutoff.
function beforeCutoff(r, date, zone, cutoff) {
  let t = wakingTime(r, date, zone);
  while (Date.parse(t) >= cutoff - 1800e3) { date = T.addDays(date, -1); t = wakingTime(r, date, zone); }
  return t;
}

function generate({catalog, household, until}) {
  const H = HOUSEHOLDS[household];
  if (!H) throw Error('Unknown household ' + household);
  const r = rng('ladlebox-' + household);
  const zone = H.timezone;
  const startDate = H.started_at.slice(0, 10);
  const seed = {
    schema_version: 'ladlebox.seed.v1', account_id: H.account_id, owner_person_id: H.owner_person_id,
    seed_info: {virtual_now: H.started_at, generator: 'scripts/generate.cjs', generated_from: `household ${household}`},
    policy: {...catalog.policy, service_zips: [...new Set([...catalog.policy.service_zips, ...H.addresses.filter(a => a.in_area).map(a => a.zip)])]},
    catalog: {ingredients: catalog.ingredients, recipes: catalog.recipes, menus: catalog.menus.map(m => ({...m, unavailable: []})),
      price_tables: catalog.price_tables, price_table_drafts: catalog.price_table_drafts || [], offers: catalog.offers},
    account: {household_name: H.household_name, timezone: zone, started_at: H.started_at, first_week: null,
      addresses: H.addresses.map(({in_area, ...a}) => a), card: H.card, delivery_default: H.delivery_default,
      plan_revisions: [{at: H.started_at, ...H.plan}], preference_revisions: [{at: H.started_at, ...H.preferences}], subscription_events: [], promos: []},
    boxes: [], issues: [], credits: [], discounts: [], notices: []
  };
  // First box: the first week whose cutoff is after the sign-up.
  let w = T.weekOf(startDate);
  seed.account.first_week = w;
  while (build(seed, H.started_at).lockOf(w).locked <= Date.parse(H.started_at)) { w = T.addWeeks(w, 1); seed.account.first_week = w; }
  const binding = {people: H.people, accounts: [{app_id: 'ladlebox', account_id: H.account_id, owner_person_id: H.owner_person_id}], objects: {}};
  const h = open({seed, clock: H.started_at, binding});
  const end = Date.parse(until);
  const actions = [];
  const add = (at, label, fn) => { if (Date.parse(at) <= end && Date.parse(at) > Date.parse(H.started_at)) actions.push({at, label, fn}); };

  // Account timeline: plan, preferences, pauses, cancellations, codes.
  for (const step of H.timeline) add(step.at, step.kind, () => step.run(h, step));

  // Weekly behaviour.
  const L0 = build(seed, H.started_at);
  const lastWeek = T.weekOf(T.localDate(end + 7 * T.DAY * 9, zone));
  for (let week = seed.account.first_week; T.weeksBetween(week, lastWeek) >= 0; week = T.addWeeks(week, 1)) {
    const lock = L0.lockOf(week), menu = catalog.menus.find(m => m.week_id === week);
    const boxId = `box-${H.account_id}-${week}`;
    const cutoffDate = T.localDate(lock.cutoff, zone);
    const skipWeek = H.skips.includes(week) || (H.skip_rate && r() < H.skip_rate && !H.must_select?.[week]);
    if (skipWeek) {
      const lead = 1 + Math.floor(r() * 12);
      add(beforeCutoff(r, T.addDays(cutoffDate, -lead), zone, lock.cutoff), 'skip', () => h.call('box.skip', {box_id: boxId}));
      if (r() < 0.08) add(beforeCutoff(r, T.addDays(cutoffDate, -Math.max(0, lead - 2)), zone, lock.cutoff), 'unskip', () => h.call('box.unskip', {box_id: boxId}));
    }
    if (menu && (r() < H.select_rate || H.must_select?.[week])) {
      const publish = T.localDate(Date.parse(menu.published_at), zone);
      const span = Math.max(1, Math.round((lock.cutoff - Date.parse(menu.published_at)) / T.DAY) - 1);
      const lead = Math.min(span, Math.floor(Math.pow(r(), 2) * 10));
      const day = T.addDays(cutoffDate, -lead) < publish ? publish : T.addDays(cutoffDate, -lead);
      const at = beforeCutoff(r, day, zone, lock.cutoff);
      add(at, 'select', () => chooseRecipes(h, r, H, week, boxId, H.must_select?.[week]));
      if (r() < H.edit_rate && !H.must_select?.[week]) add(beforeCutoff(r, T.addDays(day, Math.min(lead, 1 + Math.floor(r() * 2))), zone, lock.cutoff), 'edit', () => chooseRecipes(h, r, H, week, boxId));
    }
    if (r() < H.move_rate) {
      const option = pick(r, H.moves);
      add(beforeCutoff(r, T.addDays(cutoffDate, -1 - Math.floor(r() * 5)), zone, lock.cutoff), 'move', () => h.call('box.delivery.set', {box_id: boxId, ...option}));
    }
    // Shipping incidents and problem reports, from the box's own times.
    const ship = lock.ship, windowEnd = lock.windowEnd;
    const roll = r();
    if (roll < H.delay_rate) {
      const at = T.iso(between(r, ship + 6 * 3600e3, windowEnd - 2 * 3600e3), zone);
      const eta = T.iso(windowEnd + (2 + Math.floor(r() * 18)) * 3600e3 + Math.floor(r() * 60) * 60e3, zone);
      add(at, 'delay', () => h.event({event_id: `${household}-delay-${week}`, at, operation: 'ladlebox.box.shipment_delayed', payload: {box_id: boxId, new_eta: eta}}));
      if (r() < 0.7) add(wakingTime(r, T.addDays(T.localDate(Date.parse(eta), zone), 1 + Math.floor(r() * 2)), zone), 'report-late', () => report(h, boxId, 'late_delivery'));
    } else if (roll < H.delay_rate + H.lost_rate) {
      const at = T.iso(between(r, windowEnd - 3 * 3600e3, windowEnd - 600e3), zone);
      add(at, 'lost', () => h.event({event_id: `${household}-lost-${week}`, at, operation: 'ladlebox.box.shipment_lost', payload: {box_id: boxId}}));
      add(wakingTime(r, T.addDays(T.localDate(windowEnd, zone), 1), zone), 'report-lost', () => report(h, boxId, 'lost_box'));
    } else if (roll < H.delay_rate + H.lost_rate + H.substitution_rate) {
      const at = T.iso(between(r, lock.cutoff + 6 * 3600e3, ship - 3600e3), zone);
      add(at, 'substitution', () => substitute(h, r, household, week, boxId, at, catalog.substitutions || []));
    }
    if (r() < H.issue_rate) {
      add(wakingTime(r, T.addDays(T.localDate(windowEnd, zone), Math.floor(r() * 3)), zone), 'report', () => {
        const b = h.call('box.get', {box_id: boxId}).box;
        if (!b || b.status !== 'delivered' || !b.recipes.length) return {status: 'skipped_no_box'};
        return report(h, boxId, r() < 0.7 ? 'missing_ingredient' : 'damaged_ingredient', pick(r, b.recipes).recipe_id);
      });
    }
    // Occasional sell-outs on the published menu before the cutoff.
    if (menu && r() < H.soldout_rate) {
      const at = T.iso(between(r, lock.cutoff - 4 * T.DAY, lock.cutoff - 3 * 3600e3), zone);
      const id = pick(r, menu.recipe_ids);
      add(at, 'soldout', () => h.event({event_id: `${household}-soldout-${week}-${id}`, at, operation: 'ladlebox.menu.recipe_unavailable', payload: {week_id: week, recipe_id: id}}));
    }
  }

  actions.sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.label.localeCompare(b.label));
  const log = {};
  for (const a of actions) {
    if (Date.parse(a.at) > Date.parse(h.now)) h.advance(a.at);
    const out = a.fn() || {status: 'ok'};
    const key = a.label + ':' + out.status;
    log[key] = (log[key] || 0) + 1;
  }
  if (Date.parse(until) > Date.parse(h.now)) h.advance(until);
  const data = h.data;
  data.seed_info = {virtual_now: until, generator: 'scripts/generate.cjs', generated_from: `household ${household}, catalog ${catalog.catalog_id || 'unnamed'}`,
    until, note: `Replayed ${actions.length} actions and events through the App's own handlers.`};
  // Menus are shared catalog data; a seed keeps them all, with sell-outs only up to the clock.
  return {data, binding, log};
}

function chooseRecipes(h, r, H, week, boxId, must) {
  let m;
  try { m = h.call('menu.list', {week_id: week}); } catch { return {status: 'no_menu'}; }
  if (m.status !== 'ok') return m;
  const acct = h.call('account.get').account;
  const plan = acct.plan, pref = acct.preferences;
  const ok = m.recipes.filter(x => x.available && !x.excluded_by_preferences.length);
  const liked = ok.filter(x => x.diet_tags.some(t => pref.diet_tags.includes(t)));
  const pool = liked.length >= plan.recipes_per_week ? liked : ok;
  const n = Math.max(1, Math.min(plan.recipes_per_week, r() < H.full_rate ? plan.recipes_per_week : 1 + Math.floor(r() * plan.recipes_per_week)));
  const chosen = [];
  if (!pool.length) return {status: 'nothing_eligible'};
  if (must && m.recipes.some(x => x.recipe_id === must && x.available)) chosen.push(must);
  const bag = pool.filter(x => !chosen.includes(x.recipe_id) && (r() < H.premium_rate || !x.premium_surcharge_cents));
  while (chosen.length < n && bag.length) chosen.push(bag.splice(Math.floor(r() * bag.length), 1)[0].recipe_id);
  const L = build(h.data, h.now);
  return h.call('box.selection.set', {box_id: boxId, recipe_ids: chosen, expected_total_cents: selectionTotal(L, week, chosen)});
}
function report(h, boxId, kind, recipeId) {
  const args = {box_id: boxId, kind, ...(recipeId ? {recipe_id: recipeId} : {})};
  const p = h.call('issue.preview', args);
  if (p.status !== 'ok') return p;
  return h.call('issue.confirm', {...args, preview_token: p.preview.preview_token});
}
function substitute(h, r, household, week, boxId, at, swaps) {
  const b = h.call('box.get', {box_id: boxId}).box;
  if (!b || !['locked'].includes(b.status) || !b.recipes.length) return {status: 'skipped_no_box'};
  const target = pick(r, b.recipes).recipe_id, recipe = h.data.catalog.recipes.find(x => x.recipe_id === target);
  const options = recipe.ingredients.flatMap(i => swaps.filter(s => s.from === i.ingredient_id && !recipe.ingredients.some(x => x.ingredient_id === s.to)));
  if (!options.length) return {status: 'skipped_no_swap'};
  const s = pick(r, options);
  return h.event({event_id: `${household}-sub-${week}`, at, operation: 'ladlebox.box.ingredient_substituted',
    payload: {box_id: boxId, recipe_id: recipe.recipe_id, from_ingredient: s.from, to_ingredient: s.to, reason: s.reason}});
}

if (require.main === module) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) args[process.argv[i].slice(2)] = process.argv[i + 1];
  if (!args.household) throw Error('Usage: generate.cjs --household hh1|hh2|hh3 [--until ISO] [--out FILE] [--catalog FILE]');
  const catalog = args.catalog ? JSON.parse(fs.readFileSync(path.resolve(args.catalog), 'utf8')) : require('./build-catalog.cjs').buildCatalog();
  const until = args.until || '2026-11-18T09:00:00-08:00';
  const t0 = Date.now();
  const {data, log} = generate({catalog, household: args.household, until});
  const out = path.resolve(args.out || path.join(__dirname, '..', 'fixtures', `lb-${args.household}.json`));
  fs.writeFileSync(out, JSON.stringify(data) + '\n');
  console.log(`Wrote ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KiB, ${data.boxes.length} stored boxes) in ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  console.log(JSON.stringify(log));
}
module.exports = {generate, rng, wakingTime};
