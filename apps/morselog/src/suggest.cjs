'use strict';
// foods.suggest and foods.rank: which foods hold what a day still lacks, and which hold most or least of one nutrient.
const catalog = require('./catalog.cjs');
const nutrients = require('./nutrients.cjs');
const targets = require('./targets.cjs');
const foods = require('./foods.cjs');
const {requireDate, round, today} = require('./common.cjs');

// ---- ranking ----
// A few labels state (almost) no energy beside protein, carbs or fat that would give it: a rounded 0 kcal for a 1 g serving,
// or a typing mistake. Per 100 kcal such a food would hold an impossible amount, so it is left out of that ranking.
function energyFits(c, value) {
  const g = id => value(c, id) || 0, given = 4 * g('protein') + 4 * Math.max(0, g('carbs') - g('fiber') - g('sugar_alcohol') - g('allulose')) + 9 * g('fat') + 7 * g('alcohol');
  return g('energy') > 0 && g('energy') >= given / 2;
}
function rank(ctx, state, args) {
  const per = args.per || '100g', order = args.order || 'highest', source = args.source || 'common';
  if (args.category) foods.checkCategory(args.category);
  const r = foods.resolver(state), value = foods.valueReader(r, state), ok = foods.passes(args.filters || [], r, value), fits = foods.matcher(args.query || '');
  const found = [];
  let notReported = 0;
  for (const c of foods.pool(state, {source, category: args.category})) {
    if (fits(c.text, c.group === 'branded' || c.group === 'restaurant', c.source_text) < 0 || !ok(c)) continue;
    const grams = foods.servingGrams(r, c);
    if (per === '100g' && grams === null) continue;      // no weight is published, so nothing is known per 100 g
    const v = value(c, args.nutrient), energy = per === '100kcal' ? value(c, 'energy') : null;
    if (v === undefined) { notReported++; continue; }
    if (per === '100kcal' && !energyFits(c, value)) continue;
    found.push({...c, amount: per === '100g' ? v : per === 'serving' ? foods.servingOf(v, grams) : v / energy * 100});
  }
  const sign = order === 'highest' ? -1 : 1;
  found.sort((a, b) => sign * (a.amount - b.amount) || a.name.length - b.name.length || (a.id < b.id ? -1 : 1));
  const starred = foods.starredIds(state);
  return {nutrient: args.nutrient, unit: nutrients.info(args.nutrient).unit, per, order,
    foods: found.slice(0, args.limit || 25).map(c => ({...foods.itemView(r, c, starred), amount: round(c.amount), partial: foods.isPartial(r, c, args.nutrient), lacking: (c.kind === 'recipe' && r.resolve(c.id).lacking[args.nutrient]) || 0})), total: found.length, not_reported: notReported};
}

// ---- suggestions ----
// What is eaten as it is: no raw meat, dry pasta, flour, powder, diet product or offal, and no serving above 400 g or 500 kcal
// (a whole roast, a cup of seeds).
const RAW_NEEDS_COOKING = new Set(['beef', 'pork', 'poultry', 'fish-seafood', 'lamb-veal-game', 'legumes', 'grains-pasta', 'sausages-deli']);
const NOT_READY = new RegExp('\\b(uncooked|unprepared|dry|powder(ed)?|mix|flour|dehydrated|infant|babyfood|baby food|formula|bouillon|yeast|extract|baking|shortening|' +
  'variety meats|by products|leavening|concentrate|frozen concentrate|meal replacement|nutritional|bran, crude|wheat germ|protein isolate|gelatin|meringue|not reconstituted|undiluted|formulated|nutrition bar|energy bar|ensure|slim ?fast|lecithin|' +
  'alaska native|brain|lungs?|spleen|pancreas|kidneys?|thymus|tripe|chitterlings|seaweed, agar)\\b');
const ready = c => c.kind !== 'catalog' || (c.category !== 'spices-herbs' && c.category !== 'fats-oils' && !NOT_READY.test(c.source_text) &&
  !(RAW_NEEDS_COOKING.has(c.category) && /\braw\b/.test(c.source_text)));
const JOINS = new Set(['with', 'and', 'or', 'in', 'from', 'as', 'to', 'of', 'ns', 'nfs', 'type', 'made', 'no', 'not', 'fast', 'food', 'restaurant']);
const SMALL_KCAL = 100, MOST_KCAL = 500, MOST_GRAMS = 400, OF_A_KIND = 2;

function suggest(ctx, state, args) {
  const diary = require('./diary.cjs'), date = args.date === undefined ? today(ctx, state) : requireDate(args.date);
  if (args.category) foods.checkCategory(args.category);
  const r = foods.resolver(state), entries = state.entries.filter(e => e.date === date && diary.isLive(e));
  const totals = diary.dayTotals(r, entries), plan = targets.forDate(state, date), {goals, day_kcal} = plan.internal, {settings} = state;
  const amount = id => nutrients.amountOf(totals, id, settings), total = id => amount(id).value ?? 0;
  const wanted = args.nutrients ? new Set(args.nutrients) : null;
  // Water has its own card on the diary, so it is not a gap to fill with food.
  const aims = plan.rows.map(x => ({nutrient: x.nutrient, ...goals.get(x.nutrient), total: total(x.nutrient)}));
  const gaps = aims.filter(x => x.nutrient !== 'water' && x.low !== null && x.total < x.low && (!wanted || wanted.has(x.nutrient)))
    .map(({nutrient, target, low, total}) => ({nutrient, minimum: target ?? low, total, needed: round((target ?? low) - total), missing: amount(nutrient).missing, lacking: amount(nutrient).lacking}));
  const limits = aims.filter(x => x.high !== null).map(({nutrient, high, total}) => ({nutrient, maximum: round(high), total, left: round(Math.max(0, high - total))}));
  const energyLeft = day_kcal === null ? null : round(day_kcal - total('energy'));
  const energyRoom = energyLeft === null ? MOST_KCAL : Math.min(Math.max(energyLeft, SMALL_KCAL), MOST_KCAL);
  const value = foods.valueReader(r, state), {survey} = catalog.index(), found = [];
  if (gaps.length) for (const c of foods.pool(state, {source: args.source || 'common', category: args.category})) {
    if (!ready(c) || (c.category === 'native-foods' && args.category !== 'native-foods')) continue;
    const grams = foods.servingGrams(r, c), each = id => foods.servingOf(id === 'net_carbs' ? nutrients.netCarbs(x => value(c, x), settings) ?? undefined : value(c, id), grams);
    if ((grams !== null && (!(grams > 0) || grams > MOST_GRAMS)) || each('energy') > energyRoom) continue;
    // Once a maximum is reached, only a trace (1% of it) of that nutrient is still acceptable, and the food has to report it.
    if (limits.some(x => { const v = each(x.nutrient); return x.left > 0 ? v > x.left : v === undefined || foods.isPartial(r, c, x.nutrient) || v > x.maximum / 100; })) continue;
    // Each gap counts by the part of the minimum a serving adds, so a nearly met minimum weighs little.
    let score = 0;
    for (const g of gaps) { const v = each(g.nutrient); if (v) score += Math.min(v, g.needed) / g.minimum; }
    // The Survey set is what people report eating, so its foods come somewhat before rarer ones.
    if (c.i !== undefined && survey[c.i]) score *= 1.15;
    if (score > 0) found.push({...c, score, kinds: new Set(foods.wordsOf(c.text.split(',')[0]).filter(w => !JOINS.has(w)).map(foods.singular))});
  }
  found.sort((a, b) => b.score - a.score || a.name.length - b.name.length || (a.id < b.id ? -1 : 1));
  // At most two foods of a kind (sharing a word of their first name, such as "Black beans" and "Pinto beans"), and four of
  // a category.
  const count = new Map(), used = key => count.get(key) || 0, chosen = [], limit = args.limit || 12;
  for (const c of found) {
    if (chosen.length >= limit) break;
    if (c.kind === 'catalog' && ([...c.kinds].some(k => used(k) >= OF_A_KIND) || (!args.category && used('category ' + c.category) >= 4))) continue;
    for (const key of [...c.kinds, 'category ' + c.category]) count.set(key, used(key) + 1);
    chosen.push(c);
  }
  const starred = foods.starredIds(state), name = id => nutrients.describe(id).name;
  return {date, energy_left: energyLeft, gaps, limits, foods: chosen.map(c => {
    const item = foods.itemView(r, c, starred), food = r.resolve(c.id), stored = id => (id === 'net_carbs' ? nutrients.netCarbs(x => food.nutrients[x], settings) ?? undefined : food.nutrients[id]), in1 = id => foods.servingOf(stored(id), food.serving.grams) ?? 0;
    const closes = gaps.map(g => ({nutrient: g.nutrient, amount: round(in1(g.nutrient)), share: round(Math.min(1, in1(g.nutrient) / g.needed))}))
      .filter(x => x.share >= 0.05).sort((a, b) => b.share - a.share);
    const said = closes.slice(0, 3).map(x => Math.round(x.share * 100) + '% of the ' + name(x.nutrient));
    return {...item, closes, unknown: limits.filter(x => stored(x.nutrient) === undefined).map(x => x.nutrient),
      partial: limits.filter(x => food.gaps && food.gaps[x.nutrient]).map(x => x.nutrient),
      reason: said.length ? 'One serving gives ' + said.join(said.length > 2 ? ', ' : ' and ').replace(/, ([^,]*)$/, ' and $1') + ' still missing.'
        : 'One serving adds a little of what is still missing.'};
  })};
}

module.exports = {rank, suggest};
