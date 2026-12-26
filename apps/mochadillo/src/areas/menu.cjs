'use strict';
// Area: menu (DESIGN.md sections 2 "Which date counts", 4.1 and 5 menu.list / menu.item.get). Prices come from the list in
// force now; seasons and discontinuation from the local date of pickup_at (default now). Builds, allergens, calories and
// availability are engines/catalog.cjs.
const c = require('../common.cjs');
const areas = require('../areas.cjs');
const catalog = require('../engines/catalog.cjs');

const LIST_ENDED_DAYS = 30, LIST_UPCOMING_DAYS = 14;
const seasonView = s => (s ? {season_id:s.season_id, name:s.name, from:s.from, until:s.until} : null);
const pricesOf = (pl, it) => Object.fromEntries(it.sizes.filter(z => Number.isInteger((pl.items[it.item_id] || {})[z])).map(z => [z, pl.items[it.item_id][z]]));
const context = (ctx, data, args) => {
  const now = c.now(ctx), st = args.store_id !== undefined ? c.store(data, args.store_id) : null;
  return {now, today:c.localDate(now), st, given:args.pickup_at !== undefined, pickup:args.pickup_at !== undefined ? c.parse(args.pickup_at) : now};
};
// Discontinued on the date: the item first, then the first discontinued option (W5 skipped and unavailable lines).
function unavailable(data, line, date) {
  const it = catalog.item(data, line.item_id);
  if (!it || catalog.discontinued(it, date)) return {reason:'discontinued_item', option_id:null};
  const o = line.options.find(x => {const opt = catalog.option(data, x.option_id); return !opt || catalog.discontinued(opt, date);});
  return o ? {reason:'discontinued_option', option_id:o.option_id} : null;
}
// Listed on the date: not discontinued; an upcoming item from 14 days before it starts; an ended seasonal one for 30 days.
function listed(data, it, date) {
  if (catalog.discontinued(it, date)) return false;
  const s = catalog.season(data, it.season_id), start = s && s.from > it.introduced_on ? s.from : it.introduced_on;
  if (date < start) return date >= c.addDays(start, -LIST_UPCOMING_DAYS);
  return !(s && date > s.until) || date <= c.addDays(s.until, LIST_ENDED_DAYS);
}

function list(ctx, data, args) {
  const x = context(ctx, data, args);
  if (x.st) areas.area('stores').helpers.storeClosed(data, x.st, x.given ? x.pickup : null, x.now);
  const pl = catalog.priceListOn(data, x.today), date = c.localDate(x.pickup);
  const items = data.menu.items.filter(it => (args.category === undefined || it.category === args.category) && listed(data, it, date)).map(it => {
    const av = catalog.availability(data, x.st, {item_id:it.item_id, options:[]}, x.pickup);
    return {item_id:it.item_id, name:it.name, category:it.category, temperature:it.temperature, sizes:[...it.sizes], prices:pricesOf(pl, it),
      season:seasonView(catalog.season(data, it.season_id)), description:it.description,
      availability:av.upcoming.length ? 'upcoming' : av.out_of_season.length ? 'out_of_season' : av.sold_out.length ? 'sold_out' : 'available'};
  });
  return {price_list_id:pl.price_list_id, store_id:x.st ? x.st.store_id : null, pickup_at:c.iso(x.pickup),
    categories:data.menu.categories.map(k => ({category:k.category, name:k.name})), items};
}

function detail(data, it, today, date) {
  const pl = catalog.priceListOn(data, today);
  return {item_id:it.item_id, name:it.name, category:it.category, temperature:it.temperature, description:it.description, sizes:[...it.sizes], prices:pricesOf(pl, it),
    price_list_id:pl.price_list_id, season:seasonView(catalog.season(data, it.season_id)),
    recipe:it.recipe.map(r => ({ingredient_id:r.ingredient_id, name:(catalog.ingredient(data, r.ingredient_id) || {name:r.ingredient_id}).name, role:r.role, removable:r.removable})),
    groups:it.groups.map(g => ({group:g.group, max:g.max, default:g.default,
      options:g.option_ids.map(id => catalog.option(data, id)).filter(o => o && !catalog.discontinued(o, date))
        .map(o => ({option_id:o.option_id, name:o.name, delta_cents:Number.isInteger(pl.options[o.option_id]) ? pl.options[o.option_id] : 0, max_qty:o.max_qty}))}))};
}
function buildView(data, b, today) {
  const unit = catalog.unitCents(data, b, today), cal = catalog.calories(data, b);
  return {size:b.size, options:c.optionLines(data, b.options), removed:[...b.removed], qty:b.qty, unit_cents:unit, line_cents:unit * b.qty, kcal:cal.kcal,
    kcal_note:cal.kcal_note, allergens:catalog.allergens(data, b)};
}
// not_found -> invalid_build -> out_of_season -> store_closed -> sold_out, the availability codes for a requested build only.
function itemGet(ctx, data, args) {
  const it = c.item(data, args.id), x = context(ctx, data, args), date = c.localDate(x.pickup);
  if (catalog.discontinued(it, date)) c.fail('not_found', it.name + ' was discontinued on ' + it.discontinued_on + '.');
  if (args.size === undefined) {
    if (args.options !== undefined || args.removed !== undefined || args.qty !== undefined) {
      c.fail('invalid_build', it.name + ': choose a size (' + it.sizes.join(', ') + ') to price options, removed ingredients or a quantity.');
    }
    return {item:detail(data, it, x.today, date), build:null};
  }
  const b = {item_id:it.item_id, size:args.size, options:(args.options || []).map(o => ({option_id:o.option_id, qty:o.qty})), removed:[...(args.removed || [])],
    qty:args.qty === undefined ? 1 : args.qty, label:null};
  catalog.validateBuild(data, b, date);
  const issues = catalog.lineIssues(data, x.st, b, x.pickup), first = code => issues.find(i => i.code === code);
  if (first('out_of_season')) c.fail('out_of_season', first('out_of_season').message);
  if (x.st) areas.area('stores').helpers.storeClosed(data, x.st, x.given ? x.pickup : null, x.now);
  if (first('sold_out')) c.fail('sold_out', first('sold_out').message + ' Choose another option or store.');
  return {item:detail(data, it, x.today, date), build:buildView(data, b, x.today)};
}

module.exports = {tools:{'menu.list':list, 'menu.item.get':itemGet}, events:{}, helpers:{unavailable}};
