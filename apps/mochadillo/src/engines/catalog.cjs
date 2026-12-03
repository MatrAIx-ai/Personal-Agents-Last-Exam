'use strict';
// Builds, allergens, calories, prices and availability (DESIGN.md section 4.1). Prices use the price list in force on
// the local date of placement; seasons and discontinuation use the local date of the pickup.
const zone = require('../zone.cjs');
const {fail} = require('../errors.cjs');
const {taxHalfUp} = require('../money.cjs');

const ALLERGENS = ['milk', 'egg', 'fish', 'crustacean_shellfish', 'tree_nuts', 'peanuts', 'wheat', 'soybeans', 'sesame'];
const find = (list, key, id) => list.find(x => x[key] === id) || null;
const item = (data, id) => find(data.menu.items, 'item_id', id);
const option = (data, id) => find(data.menu.options, 'option_id', id);
const ingredient = (data, id) => find(data.menu.ingredients, 'ingredient_id', id);
const season = (data, id) => (id ? find(data.menu.seasons, 'season_id', id) : null);
const storeOf = (data, store) => (typeof store === 'string' ? find(data.stores, 'store_id', store) : store);
function refName(data, ref) {
  const rec = item(data, ref) || option(data, ref);
  return rec ? rec.name : ref;
}
const discontinued = (rec, date) => rec.discontinued_on !== null && rec.discontinued_on !== undefined && rec.discontinued_on <= date;
const allergenOrder = codes => codes.slice().sort((a, b) => {
  const i = ALLERGENS.indexOf(a), j = ALLERGENS.indexOf(b);
  return (i < 0 ? 99 : i) - (j < 0 ? 99 : j) || (a < b ? -1 : a > b ? 1 : 0);
});

// The list in force on local date D is the latest with effective_on <= D.
function priceListOn(data, date) {
  let best = null;
  for (const pl of data.menu.price_lists) if (pl.effective_on <= date && (!best || pl.effective_on > best.effective_on)) best = pl;
  if (!best) fail('not_found', 'No price list is in force on ' + date + '.');
  return best;
}

// invalid_build checks of DESIGN 4.1; a discontinued item is not_found, a discontinued option invalid_build.
function validateBuild(data, build, date) {
  const p = data.program, it = item(data, build.item_id);
  if (!it) fail('not_found', 'There is no menu item ' + build.item_id + '.');
  if (discontinued(it, date)) fail('not_found', it.name + ' was discontinued on ' + it.discontinued_on + '.');
  const bad = message => fail('invalid_build', it.name + ': ' + message);
  if (!it.sizes.includes(build.size)) bad('size ' + build.size + ' is not offered (sizes ' + it.sizes.join(', ') + ').');
  const options = [], seen = new Set(), perGroup = new Map();
  for (const o of build.options || []) {
    const opt = option(data, o.option_id), group = opt ? it.groups.find(g => g.option_ids.includes(o.option_id)) : null;
    if (!group) bad((opt ? opt.name : o.option_id) + ' is not an option for this item.');
    if (seen.has(o.option_id)) bad(opt.name + ' is listed twice.');
    seen.add(o.option_id);
    if (discontinued(opt, date)) bad(opt.name + ' was discontinued on ' + opt.discontinued_on + '.');
    if (!Number.isInteger(o.qty) || o.qty < 1 || o.qty > opt.max_qty) bad(opt.name + ' allows 1 to ' + opt.max_qty + '; got ' + o.qty + '.');
    const names = (perGroup.get(group) || []).concat(opt.name);
    perGroup.set(group, names);
    if (names.length > group.max) bad('choose at most ' + group.max + ' ' + group.group + ' option' + (group.max === 1 ? '' : 's') + '; got ' + names.length + ' (' + names.join(', ') + ').');
    options.push({option:opt, qty:o.qty});
  }
  const removed = new Set();
  for (const id of build.removed || []) {
    const r = it.recipe.find(x => x.ingredient_id === id), g = ingredient(data, id);
    if (!r || !r.removable) bad((g ? g.name : id) + ' cannot be removed.');
    if (removed.has(id)) bad((g ? g.name : id) + ' is removed twice.');
    removed.add(id);
  }
  const qty = build.qty === undefined ? 1 : build.qty, [qmin, qmax] = p.qty;
  if (!Number.isInteger(qty) || qty < qmin || qty > qmax) bad('the quantity must be ' + qmin + ' to ' + qmax + '; got ' + qty + '.');
  const label = build.label === undefined ? null : build.label;
  if (label !== null && (typeof label !== 'string' || label.length > p.label_max)) {
    bad('a label has at most ' + p.label_max + ' characters; got ' + (typeof label === 'string' ? label.length : typeof label) + '.');
  }
  return {item:it, options, removed:[...removed], qty, label};
}

const amountAt = (amount, size) => (amount && typeof amount[size] === 'number' ? amount[size] : null);
const UNKNOWN = id => ({ingredient_id:id, name:id, contains:[], may_contain:[], declared:false, kcal_per_100:null});
// Recipe - removed - entries whose role an option replaces + each option's ingredient; amounts are for one unit.
function ingredientsOf(data, build) {
  const it = item(data, build.item_id);
  if (!it) fail('not_found', 'There is no menu item ' + build.item_id + '.');
  const opts = (build.options || []).map(o => ({opt:option(data, o.option_id), qty:o.qty})).filter(o => o.opt);
  const replaced = new Set(opts.map(o => o.opt.replaces_role).filter(Boolean)), removed = new Set(build.removed || []), out = [];
  for (const r of it.recipe) {
    if (!removed.has(r.ingredient_id) && !replaced.has(r.role)) out.push({ingredient:ingredient(data, r.ingredient_id) || UNKNOWN(r.ingredient_id), amount:amountAt(r.amount, build.size)});
  }
  for (const {opt, qty} of opts) {
    if (!opt.ingredient_id) continue;
    const a = amountAt(opt.amount, build.size);
    out.push({ingredient:ingredient(data, opt.ingredient_id) || UNKNOWN(opt.ingredient_id), amount:a === null ? null : a * qty});
  }
  return out;
}
function allergens(data, build) {
  const contains = new Set(), may = new Set(), undeclared = [];
  for (const {ingredient:g} of ingredientsOf(data, build)) {
    for (const c of g.contains) contains.add(c);
    for (const c of g.may_contain) may.add(c);
    if (g.declared !== true && !undeclared.includes(g.name)) undeclared.push(g.name);
  }
  return {contains:allergenOrder([...contains]), may_contain:allergenOrder([...may].filter(c => !contains.has(c))),
    status:undeclared.length ? 'incomplete' : 'complete', undeclared, notice:data.program.cross_contact_notice};
}
// Per unit: sum of amount x kcal_per_100 / 100, rounded; null ("not available") when any figure is unknown.
function calories(data, build) {
  let total = 0;
  for (const {ingredient:g, amount} of ingredientsOf(data, build)) {
    if (g.kcal_per_100 === null || g.kcal_per_100 === undefined || amount === null) return {kcal:null, kcal_note:'not available'};
    total += amount * g.kcal_per_100 / 100;
  }
  return {kcal:Math.round(Math.round(total * 1000) / 1000), kcal_note:null};
}

// Option charges of one unit (an option missing from the list is not_found).
function optionCents(data, build, date) {
  const pl = priceListOn(data, date);
  return (build.options || []).reduce((s, o) => {
    const cents = pl.options[o.option_id];
    if (!Number.isInteger(cents)) fail('not_found', refName(data, o.option_id) + ' has no price in ' + pl.price_list_id + '.');
    return s + cents * o.qty;
  }, 0);
}
function unitCents(data, build, date) {
  const pl = priceListOn(data, date), sizes = pl.items[build.item_id], base = sizes ? sizes[build.size] : undefined;
  if (!Number.isInteger(base)) fail('not_found', refName(data, build.item_id) + ' size ' + build.size + ' has no price in ' + pl.price_list_id + '.');
  return base + optionCents(data, build, date);
}
// Frozen line amounts: price = unit x qty, paid = price - discount, tax half up per line on the paid amount.
function priceLine({unit_cents, qty, discount_cents = 0, tax_bp}) {
  const price_cents = unit_cents * qty, paid_cents = price_cents - discount_cents;
  return {unit_cents, price_cents, paid_cents, tax_cents:taxHalfUp(paid_cents, tax_bp)};
}
function priceBuild(data, build, {date, tax_bp, discount_cents = 0}) {
  return Object.assign({price_list_id:priceListOn(data, date).price_list_id},
    priceLine({unit_cents:unitCents(data, build, date), qty:build.qty === undefined ? 1 : build.qty, discount_cents, tax_bp}));
}
function totals(lines) {
  let subtotal = 0, discount = 0, tax = 0, paid = 0;
  for (const l of lines) {
    subtotal += l.price_cents;
    discount += l.discount ? l.discount.cents : 0;
    tax += l.tax_cents;
    paid += l.paid_cents;
  }
  return {subtotal_cents:subtotal, discount_cents:discount, tax_cents:tax, total_cents:paid + tax};
}

// At store S (or null) for pickup instant t: refs that are sold out (a current entry), out of season (season not covering
// the date, or not yet introduced: those are also `upcoming`) and discontinued on or before the date.
function availability(data, store, build, at) {
  const date = zone.localDate(at), st = store ? storeOf(data, store) : null, it = item(data, build.item_id);
  const recs = [it].concat((build.options || []).map(o => option(data, o.option_id))).filter(Boolean);
  const out = {date, sold_out:[], out_of_season:[], upcoming:[], discontinued:[]};
  for (const rec of recs) {
    const ref = rec.item_id || rec.option_id, s = season(data, rec.season_id);
    if (st && st.sold_out.some(e => e.ref === ref && e.until === null)) out.sold_out.push(ref);
    const early = rec.introduced_on > date || (s !== null && s.from > date);
    if (early || (s !== null && s.until < date)) out.out_of_season.push(ref);
    if (early) out.upcoming.push(ref);
    if (discontinued(rec, date)) out.discontinued.push(ref);
  }
  out.flags = ['sold_out', 'out_of_season', 'discontinued'].filter(k => out[k].length > 0);
  return out;
}
// Preview and placement issues of one line, in check order: the build (not_found for a discontinued item,
// invalid_build for a discontinued option) on the pickup date, then out_of_season, then sold_out.
function lineIssues(data, store, build, at) {
  const date = zone.localDate(at);
  try {
    validateBuild(data, build, date);
  } catch (e) {
    if (!e.code) throw e;
    return [{code:e.code, ref:build.item_id, message:e.message}];
  }
  const av = availability(data, store, build, at), st = store ? storeOf(data, store) : null, issues = [];
  for (const ref of av.out_of_season) {
    const rec = item(data, ref) || option(data, ref), s = season(data, rec.season_id);
    const why = av.upcoming.includes(ref)
      ? 'it is not available until ' + (rec.introduced_on > date ? rec.introduced_on : s.from)
      : s.name + ' ran ' + s.from + ' to ' + s.until;
    issues.push({code:'out_of_season', ref, message:rec.name + ' is out of season on ' + zone.longDate(at) + ' (' + why + ').'});
  }
  for (const ref of av.sold_out) issues.push({code:'sold_out', ref, message:refName(data, ref) + ' is sold out at ' + st.name + '.'});
  return issues;
}

module.exports = {ALLERGENS, item, option, ingredient, season, refName, discontinued, priceListOn, validateBuild, ingredientsOf, allergens,
  calories, optionCents, unitCents, priceLine, priceBuild, totals, availability, lineIssues};
