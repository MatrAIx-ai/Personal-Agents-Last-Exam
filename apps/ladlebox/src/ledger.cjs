'use strict';
// Derived state. Box status, chef's-choice fills, charges, discounts and credit
// balances are computed from stored revisions at a given instant; nothing here
// writes. One ledger is built per call and memoizes per-week results.
const T = require('./time.cjs');
const {fail} = require('./domain-utils.cjs');

const ALLERGENS = ['milk', 'egg', 'fish', 'shellfish', 'tree_nut', 'peanut', 'wheat', 'soy', 'sesame'];
const DEFAULT_POLICY = {
  skip_horizon_weeks: 8, pause_max_weeks: 8, menu_publish_weeks_ahead: 5,
  cutoff_days_before_delivery: 5, cutoff_local_time: '23:59', cutoff_zone: 'America/Los_Angeles',
  ship_local_time: '18:00', report_window_days: 7, late_credit_percent: 20, recent_weeks: 6
};
const byAt = (a, b) => Date.parse(a.at) - Date.parse(b.at);
const halfUp = x => Math.floor(x + 0.5);

function boxId(accountId, week) { return `box-${accountId}-${week}`; }
function weekFromBoxId(accountId, id) {
  const prefix = `box-${accountId}-`;
  if (typeof id !== 'string' || !id.startsWith(prefix) || !T.validWeek(id.slice(prefix.length))) return null;
  return id.slice(prefix.length);
}

function build(data, nowText) {
  const now = Date.parse(nowText);
  const policy = {...DEFAULT_POLICY, ...data.policy};
  const account = data.account, zone = account.timezone;
  const recipes = new Map(data.catalog.recipes.map(r => [r.recipe_id, r]));
  const ingredients = new Map(data.catalog.ingredients.map(i => [i.ingredient_id, i]));
  const menus = new Map(data.catalog.menus.map(m => [m.week_id, m]));
  const records = new Map(data.boxes.map(b => [b.week_id, b]));
  const windows = new Map(policy.delivery_windows.map(w => [w.window_id, w]));
  const addresses = new Map(account.addresses.map(a => [a.address_id, a]));
  const plans = [...account.plan_revisions].sort(byAt);
  const prefs = [...account.preference_revisions].sort(byAt);
  const subEvents = [...account.subscription_events].sort(byAt);
  const tables = [...data.catalog.price_tables].sort((a, b) => Date.parse(a.effective_at) - Date.parse(b.effective_at));
  const firstWeek = account.first_week;
  const currentWeek = T.weekOf(T.localDate(now, zone));

  const lastAt = (list, at) => { let out = null; for (const x of list) if (Date.parse(x.at) <= at) out = x; return out; };
  const planAt = at => lastAt(plans, at) || plans[0];
  const prefsAt = at => lastAt(prefs, at) || prefs[0];
  function tableAt(at) {
    let out = null;
    for (const t of tables) if (Date.parse(t.effective_at) <= at) out = t;
    if (!out) fail('invalid_state', 'No price table is in force for this box.');
    return out;
  }
  function priceOf(plan, table) {
    const key = `${plan.recipes_per_week}x${plan.servings}`;
    const per = table.per_serving_cents[key];
    if (!Number.isInteger(per)) fail('plan_unavailable', `The ${plan.recipes_per_week} recipes × ${plan.servings} servings plan is not offered.`);
    return per;
  }
  // Subscription state at an instant: cancelled or active, and the pauses in force.
  function subscriptionAt(at) {
    let status = Date.parse(account.started_at) <= at ? 'active' : 'not_started';
    const pauses = new Map();
    for (const e of subEvents) {
      if (Date.parse(e.at) > at) break;
      if (e.kind === 'cancel') status = 'cancelled';
      else if (e.kind === 'reactivate') status = 'active';
      else if (e.kind === 'pause') pauses.set(e.pause_id, e);
      else if (e.kind === 'resume') pauses.delete(e.pause_id);
    }
    return {status, pauses: [...pauses.values()]};
  }
  const pausedWeek = (sub, week) => sub.pauses.some(p => T.weeksBetween(p.from_week, week) >= 0 && T.weeksBetween(p.from_week, week) < p.weeks);

  // Stored revisions folded up to an instant.
  function stateAt(rec, at) {
    const st = {selection: [], skipped: false, delivery: {...account.delivery_default}};
    for (const r of rec ? rec.revisions : []) {
      if (Date.parse(r.at) > at) break;
      if (r.selection) st.selection = [...r.selection];
      if (typeof r.skipped === 'boolean') st.skipped = r.skipped;
      if (r.delivery) st.delivery = {...r.delivery};
    }
    return st;
  }
  function timesFor(week, delivery) {
    const date = T.dateInWeek(week, delivery.weekday);
    const w = windows.get(delivery.window_id);
    if (!w) fail('invalid_state', 'Unknown delivery window.');
    const cutoff = T.zonedInstant(T.addDays(date, -policy.cutoff_days_before_delivery), policy.cutoff_local_time, policy.cutoff_zone);
    return {date, cutoff, ship: T.zonedInstant(T.addDays(date, -1), policy.ship_local_time, zone),
      windowStart: T.zonedInstant(date, w.start, zone), windowEnd: T.zonedInstant(date, w.end, zone)};
  }
  // The instant a box stops accepting changes: its cutoff, or the moment a
  // delivery move put the cutoff in the past.
  function lockOf(week) {
    const rec = records.get(week);
    let delivery = {...account.delivery_default}, closedAt = null;
    for (const r of rec ? rec.revisions : []) {
      if (!r.delivery) continue;
      delivery = {...r.delivery};
      if (Date.parse(r.at) >= timesFor(week, delivery).cutoff) closedAt = Date.parse(r.at);
    }
    const times = timesFor(week, delivery);
    return {...times, delivery, locked: closedAt ?? times.cutoff, closedByMove: closedAt !== null};
  }
  const unavailableAt = (menu, at) => new Set((menu?.unavailable || []).filter(u => Date.parse(u.at) <= at).map(u => u.recipe_id));
  function excludedBy(recipe, pref) {
    const reasons = [];
    for (const a of pref.excluded_allergens) {
      if (recipe.contains.includes(a)) reasons.push({kind: 'allergen', value: a, level: 'contains'});
      else if (recipe.may_contain.includes(a)) reasons.push({kind: 'allergen', value: a, level: 'may_contain'});
    }
    for (const i of pref.excluded_ingredients) if (recipe.ingredients.some(x => x.ingredient_id === i)) reasons.push({kind: 'ingredient', value: i});
    return reasons;
  }

  const memo = new Map();
  // Contents fixed at the lock: the selection then, plus chef's choice for empty places.
  function settle(week) {
    if (memo.has(week)) return memo.get(week);
    const lock = lockOf(week), at = lock.locked, rec = records.get(week);
    const sub = subscriptionAt(Math.min(at, now)), st = stateAt(rec, at);
    let schedule = 'scheduled';
    if (sub.status !== 'active') schedule = 'not_scheduled';
    else if (pausedWeek(sub, week)) schedule = 'paused';
    else if (st.skipped) schedule = 'skipped';
    const out = {week, lock, schedule, selection: st.selection, fill: [], contents: st.selection, plan: planAt(at), pref: prefsAt(at)};
    if (at <= now && schedule === 'scheduled') {
      const menu = menus.get(week), gone = unavailableAt(menu, at);
      const selection = st.selection.filter(id => !gone.has(id));
      const recent = new Set();
      for (let k = 1; k <= policy.recent_weeks; k++) {
        const prev = T.addWeeks(week, -k);
        if (T.weeksBetween(firstWeek, prev) < 0) break;
        const s = settle(prev);
        if (s.schedule === 'scheduled' && s.lock.locked <= now) s.contents.forEach(id => recent.add(id));
      }
      const wanted = Math.max(0, out.plan.recipes_per_week - selection.length);
      const pool = (menu ? menu.recipe_ids : []).map(id => recipes.get(id)).filter(r => r && !gone.has(r.recipe_id) &&
        !selection.includes(r.recipe_id) && r.premium_surcharge_cents === 0 && !excludedBy(r, out.pref).length);
      const score = r => r.diet_tags.filter(t => out.pref.diet_tags.includes(t)).length;
      pool.sort((a, b) => score(b) - score(a) || Number(recent.has(a.recipe_id)) - Number(recent.has(b.recipe_id)) ||
        (a.recipe_id < b.recipe_id ? -1 : a.recipe_id > b.recipe_id ? 1 : 0));
      out.selection = selection;
      out.fill = pool.slice(0, wanted).map(r => r.recipe_id);
      out.contents = [...selection, ...out.fill];
      out.short = out.contents.length < out.plan.recipes_per_week;
    }
    memo.set(week, out);
    return out;
  }
  // Price for a list of recipes under a plan and the table in force at the lock.
  function quote(recipeIds, plan, at, {assumeFull = false} = {}) {
    const table = tableAt(at), per = priceOf(plan, table);
    const count = assumeFull ? Math.max(plan.recipes_per_week, recipeIds.length) : recipeIds.length;
    const lines = recipeIds.map(id => {
      const r = recipes.get(id);
      return {recipe_id: id, base_cents: per * plan.servings, surcharge_cents: r.premium_surcharge_cents * plan.servings};
    });
    const subtotal = per * plan.servings * count;
    const premium = lines.reduce((s, l) => s + l.surcharge_cents, 0);
    const shipping = count > 0 ? table.shipping_cents : 0;
    return {price_table_id: table.price_table_id, per_serving_cents: per, servings: plan.servings, recipes: count,
      subtotal_cents: subtotal, premium_cents: premium, shipping_cents: shipping, lines, total_before_discount_cents: subtotal + premium + shipping};
  }
  const lastWeek = () => {
    let last = T.addWeeks(currentWeek, policy.skip_horizon_weeks);
    for (const w of records.keys()) if (T.weeksBetween(last, w) > 0) last = w;
    return last;
  };
  const allWeeks = () => {
    const out = [];
    for (let w = firstWeek; T.weeksBetween(w, lastWeek()) >= 0; w = T.addWeeks(w, 1)) out.push(w);
    return out;
  };
  // Charges, discounts and credits, allocated in lock order. Open boxes get a projection.
  let money = null;
  function allocate() {
    if (money) return money;
    const grants = [...data.discounts].sort(byAt).map(g => ({...g, used: 0}));
    const credits = [...data.credits].sort(byAt).map(c => ({...c, remaining: c.amount_cents, applied: []}));
    const boxes = allWeeks().map(w => ({w, s: settle(w)})).filter(x => x.s.schedule === 'scheduled' || x.s.lock.locked > now)
      .sort((a, b) => a.s.lock.locked - b.s.lock.locked);
    const byWeek = new Map();
    for (const {w, s} of boxes) {
      const charged = s.lock.locked <= now;
      if (!charged) {
        const sub = subscriptionAt(now), st = stateAt(records.get(w), now);
        if (sub.status !== 'active' || pausedWeek(sub, w) || st.skipped) continue;
      }
      const ids = charged ? s.contents : stateAt(records.get(w), now).selection;
      const plan = charged ? s.plan : planAt(now);
      if (charged && !ids.length) { byWeek.set(w, {charged, total_cents: 0, discount_cents: 0, credits_cents: 0, card_cents: 0, empty: true}); continue; }
      const q = quote(ids, plan, s.lock.locked, {assumeFull: !charged});
      let discount = 0, grant = null;
      for (const g of grants) {
        if (Date.parse(g.at) < s.lock.locked && g.used < g.boxes) { grant = g; break; }
      }
      if (grant) { grant.used++; discount = halfUp((q.subtotal_cents + q.premium_cents) * grant.percent / 100); }
      const total = q.total_before_discount_cents - discount;
      let due = total, used = 0;
      const applied = [];
      for (const c of credits) {
        if (due <= 0) break;
        if (Date.parse(c.at) > s.lock.locked || c.remaining <= 0) continue;
        const take = Math.min(c.remaining, due);
        c.remaining -= take; due -= take; used += take;
        applied.push({credit_id: c.credit_id, amount_cents: take});
        if (charged) c.applied.push({box_id: boxId(data.account_id, w), amount_cents: take});
      }
      byWeek.set(w, {charged, ...q, discount_cents: discount, discount_id: grant?.discount_id || null, discount_percent: grant?.percent || 0, total_cents: total,
        credits_cents: used, credits_applied: applied, card_cents: due, charged_at: charged ? T.iso(s.lock.locked, zone) : null});
      if (!charged) for (const a of applied) credits.find(c => c.credit_id === a.credit_id).remaining += a.amount_cents;
    }
    const balance = credits.reduce((s, c) => s + c.remaining, 0);
    money = {byWeek, credits, grants, balance};
    return money;
  }

  function statusOf(week) {
    const s = settle(week), lock = s.lock;
    if (now < lock.locked) {
      const sub = subscriptionAt(now), st = stateAt(records.get(week), now);
      if (sub.status !== 'active') return 'not_scheduled';
      if (pausedWeek(sub, week)) return 'paused';
      return st.skipped ? 'skipped' : 'open';
    }
    if (s.schedule !== 'scheduled') return s.schedule;
    if (!s.contents.length) return 'not_shipped';
    const ship = records.get(week)?.shipment;
    if (ship?.lost && Date.parse(ship.lost.at) <= now) return 'lost';
    if (now < lock.ship) return 'locked';
    const eta = etaOf(week);
    if (now >= eta) return 'delivered';
    return now >= lock.windowEnd ? 'delayed' : 'in_transit';
  }
  function etaOf(week) {
    const lock = lockOf(week), ship = records.get(week)?.shipment;
    let eta = lock.windowEnd;
    for (const d of ship?.delays || []) if (Date.parse(d.at) <= now) eta = Date.parse(d.new_eta);
    return eta;
  }
  function inRange(week) { return T.weeksBetween(firstWeek, week) >= 0; }
  function menuPublished(week) {
    const m = menus.get(week);
    return !!m && Date.parse(m.published_at) <= now;
  }

  return {data, now, nowText, policy, zone, recipes, ingredients, menus, records, windows, addresses, firstWeek, currentWeek,
    planAt, prefsAt, tableAt, priceOf, subscriptionAt, pausedWeek, stateAt, timesFor, lockOf, settle, quote, allocate,
    statusOf, etaOf, inRange, menuPublished, allWeeks, excludedBy, unavailableAt,
    boxId: w => boxId(data.account_id, w), weekOf: id => weekFromBoxId(data.account_id, id)};
}

module.exports = {build, boxId, weekFromBoxId, ALLERGENS, DEFAULT_POLICY, halfUp};
