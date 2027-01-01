// How the nutrients of a food, a recipe or a saved meal are shown: the label, the full tables and the energy split.
// `amounts` is what they read: get(id) -> {value, partial, missing}. A partial value is the sum of the foods that report
// the nutrient when others do not, or only in part; it is drawn as "≥ 3.2 mg" and never as a complete total.
import {h, s} from './dom.js';
import {NUTRIENTS, NUTRIENT_GROUPS, netCarbs, netFromFiber, nutrientName, nutrientUnit} from './meta.js';
import {grouped} from './format.js';

// U.S. Daily Values for adults and children from 4 years: 21 CFR 101.9(c)(8)(iv) and (c)(9), based on 2,000 kcal a day.
const DAILY_VALUE = {fat: 78, saturated: 20, cholesterol: 300, sodium: 2300, carbs: 275, fiber: 28, added_sugars: 50, protein: 50, vitamin_a: 900, vitamin_c: 90,
  calcium: 1300, iron: 18, vitamin_d: 20, vitamin_e: 15, vitamin_k: 120, thiamin: 1.2, riboflavin: 1.3, niacin: 16, vitamin_b6: 1.7, folate: 400, vitamin_b12: 2.4,
  biotin: 30, pantothenic_acid: 5, phosphorus: 1250, iodine: 150, magnesium: 420, zinc: 11, selenium: 55, copper: 0.9, manganese: 2.3, chromium: 35, molybdenum: 45,
  potassium: 4700, choline: 550};
const known = v => v !== null && v !== undefined;

// Values of an amount of one food version: `held` is what measureOf (food-search.js) makes of it, or null. A food's own values
// are for 100 g, or for one serving where no weight is known, and `held.factor` says how many times the amount holds them.
// A recipe names in `partial` how many of its ingredients do not report a nutrient.
export const ofFood = (food, held) => ({of: 'ingredients', count: food.ingredient_count, get: id => ({value: food.nutrients[id] === undefined || held === null ? null : food.nutrients[id] * held.factor,
  missing: food.partial?.[id] || 0, partial: !!food.partial?.[id]})});
// Values of several foods: `sums` over those that report each nutrient, `missing` how many do not, times `share` of the whole.
export const ofSums = (sums, missing, count, share = 1, of = 'foods') => ({of, count,
  get: id => ({value: known(sums[id]) ? sums[id] * share : null, missing: missing[id] || 0, partial: !!missing[id] && known(sums[id])})});

function withNet(amounts, id) {
  if (id !== 'net_carbs') return amounts.get(id);
  const value = netCarbs(x => amounts.get(x).value), fiber = amounts.get('fiber');
  return {value, missing: fiber.missing, most: value !== null && netFromFiber() && (!known(fiber.value) || fiber.partial)};
}
// A lower bound, or the most it can be (net carbs without all of the fiber).
const bound = a => (a.partial ? '≥ ' : a.most ? '≤ ' : '');
const written = (a, id, digits) => (known(a.value) ? bound(a) + grouped(a.value, id === 'energy' ? 1 : a.value >= 1000 ? 0 : a.value >= 100 ? 1 : digits) + ' ' + nutrientUnit(id) : 'n/a');
const gap = (a, amounts) => (a.most ? 'Not all of the fiber is reported, so this is the most it can be' : a.partial ? a.missing + ' of ' + amounts.count + ' ' + amounts.of + ' do not report this nutrient, or only in part' : null);
const percent = (a, id, of = DAILY_VALUE) => (known(a.value) && of[id] ? Math.round(a.value / of[id] * 100) + '%' : '');
// The U.S. label before the 2016 rule: its Daily Values, energy from fat, and only the percentages of four vitamins and
// minerals. It counts vitamin A in international units: 0.3 µg of retinol, 0.6 µg of beta-carotene or 1.2 µg of the other
// two carotenoids each.
export const LABEL_STYLES = [['current', 'U.S. label, current'], ['older', 'U.S. label, before 2016'], ['europe', 'European label'], ['anz', 'Australia and New Zealand label'], ['canada', 'Canadian label']];
// Daily Values of the Canadian label (Health Canada, table of daily values, ages 4 and over).
const CANADA = {fat: 75, saturated: 20, sodium: 2300, fiber: 28, sugars: 100, potassium: 3400, calcium: 1300, iron: 18};
const OLDER = {fat: 65, saturated: 20, cholesterol: 300, sodium: 2400, carbs: 300, fiber: 25, vitamin_a_iu: 5000, vitamin_c: 60, calcium: 1000, iron: 18};
function vitaminAIU(amounts) {
  const parts = [['retinol', 0.3], ['beta_carotene', 0.6], ['alpha_carotene', 1.2], ['beta_cryptoxanthin', 1.2]].map(([id, per]) => ({a: amounts.get(id), per})), given = parts.filter(p => known(p.a.value));
  return given.length ? {value: given.reduce((sum, p) => sum + p.a.value / p.per, 0), missing: Math.max(...parts.map(p => p.a.missing || 0)), partial: given.length < parts.length || given.some(p => p.a.partial)} : {value: null, missing: 0};
}

// The European and the Australian and New Zealand label: plain amounts, for the serving and for 100 g where its weight is
// known, energy in kilojoules first, and in Europe salt (2.5 times the sodium) in place of sodium.
const ROWS = {
  europe: [['fat', 'Fat'], ['saturated', 'of which saturates', 1], ['carbs', 'Carbohydrate'], ['sugars', 'of which sugars', 1], ['fiber', 'Fibre'], ['protein', 'Protein'], ['salt', 'Salt']],
  anz: [['protein', 'Protein'], ['fat', 'Fat, total'], ['saturated', '– saturated', 1], ['carbs', 'Carbohydrate'], ['sugars', '– sugars', 1], ['fiber', 'Dietary fibre'], ['sodium', 'Sodium']]
};
function amountsLabel({title, serving, amounts, style, grams}) {
  const columns = [['Per serving', 1], ...(grams > 0 ? [['Per 100 g', 100 / grams]] : [])];
  const cell = (a, id, by) => {
    if (!known(a.value)) return 'n/a';
    const sign = a.partial ? '≥ ' : '';
    if (id === 'energy') return sign + grouped(a.value * by * KJ) + ' kJ / ' + grouped(a.value * by) + ' kcal';
    return sign + (id === 'salt' ? grouped(a.value * by * 2.5 / 1000, 2) + ' g' : grouped(a.value * by, 1) + ' ' + nutrientUnit(id));
  };
  const row = ([id, label, sub]) => { const a = amounts.get(id === 'salt' ? 'sodium' : id);
    return h('tr', {class: sub ? 'facts-under' : null, title: gap(a, amounts), dataset: {nutrient: id}}, h('td', {}, label), columns.map(([, by]) => h('td', {class: 'num'}, cell(a, id, by)))); };
  return h('section', {class: 'card facts-card facts-metric', 'aria-label': 'Nutrition facts'}, h('h2', {class: 'facts-title'}, style === 'europe' ? 'Nutrition Declaration' : 'Nutrition Information'),
    h('p', {class: 'facts-serving'}, h('span', {}, 'Serving size '), h('strong', {}, serving)),
    h('table', {class: 'facts-table'}, h('thead', {}, h('tr', {}, h('th', {}), columns.map(([name]) => h('th', {class: 'num'}, name)))), h('tbody', {}, row(['energy', 'Energy']), ROWS[style].map(row))),
    h('p', {class: 'facts-note'}, 'Amounts only: this label gives no share of a daily amount.'));
}

// With `noWeight` the label reads "Per serving" and says that the weight is not listed.
export function factsLabel({title, serving, amounts, style = 'current', grams = null, noWeight = false}) {
  if (ROWS[style]) return amountsLabel({title, serving, amounts, style, grams});
  const canada = style === 'canada', values = style === 'older' ? OLDER : canada ? CANADA : DAILY_VALUE;
  const energy = amounts.get('energy'), older = style === 'older', fat = amounts.get('fat');
  const line = (id, label, cls = '') => {
    const a = amounts.get(id);
    return h('div', {class: 'facts-line ' + cls, title: gap(a, amounts), dataset: {nutrient: id}}, h('span', {}, label || nutrientName(id)), h('span', {class: 'facts-amount'}, written(a, id, 1)),
      h('span', {class: 'facts-dv'}, id === 'protein' ? '' : percent(a, id, values)));
  };
  // A vitamin or mineral of the older label: its percentage alone.
  const share = (id, label, a = amounts.get(id)) => h('div', {class: 'facts-line', title: gap(a, amounts), dataset: {nutrient: id}}, h('span', {}, label || nutrientName(id)), h('span', {class: 'facts-amount'}), h('span', {class: 'facts-dv'}, known(a.value) ? (a.partial ? '≥ ' : '') + percent(a, id, OLDER) : 'n/a'));
  const gaps = NUTRIENTS.filter(n => !known(amounts.get(n.id).value)).length, partial = NUTRIENTS.some(n => amounts.get(n.id).partial);
  if (canada) {
    // Saturated and trans fat share one percentage there.
    const [sat, trans] = ['saturated', 'trans'].map(amounts.get), both = {value: known(sat.value) ? sat.value + (trans.value || 0) : null};
    const plusTrans = line('trans', '+ Trans', 'facts-sub');
    plusTrans.querySelector('.facts-dv').textContent = percent(both, 'saturated', CANADA);
    const saturated = line('saturated', 'Saturated', 'facts-sub');
    saturated.querySelector('.facts-dv').textContent = '';
    return h('section', {class: 'card facts-card', 'aria-label': 'Nutrition facts'}, h('h2', {class: 'facts-title'}, title), h('p', {class: 'facts-serving'}, h('span', {}, 'Per '), h('strong', {}, serving)),
      h('div', {class: 'facts-energy'}, h('span', {}, 'Calories'), h('strong', {}, known(energy.value) ? grouped(energy.value) : 'n/a')), h('p', {class: 'facts-dvhead'}, '% Daily Value'),
      line('fat', 'Fat', 'facts-major'), saturated, plusTrans, line('carbs', 'Carbohydrate', 'facts-major'), line('fiber', 'Fibre', 'facts-sub'), line('sugars', 'Sugars', 'facts-sub'), line('protein', 'Protein', 'facts-major'),
      line('cholesterol', 'Cholesterol', 'facts-major'), line('sodium', 'Sodium', 'facts-major'), line('potassium'), line('calcium'), line('iron'),
      h('p', {class: 'facts-note'}, 'On this label, 5% or less is a little and 15% or more is a lot.'));
  }
  return h('section', {class: 'card facts-card', 'aria-label': 'Nutrition facts'},
    h('h2', {class: 'facts-title'}, title),
    h('p', {class: 'facts-serving'}, noWeight ? [h('strong', {}, 'Per ' + serving), h('span', {class: 'facts-aside'}, 'Weight not listed')] : [h('span', {}, 'Serving size '), h('strong', {}, serving)]),
    h('div', {class: 'facts-energy'}, h('span', {}, 'Calories'), h('strong', {}, known(energy.value) ? grouped(energy.value) : 'n/a')),
    older ? h('p', {class: 'facts-fromfat'}, 'Calories from fat ', h('strong', {}, known(fat.value) ? grouped(fat.value * 9) : 'n/a')) : null,
    h('p', {class: 'facts-dvhead'}, '% DV'),
    line('fat', 'Total Fat', 'facts-major'), line('saturated', 'Saturated Fat', 'facts-sub'), line('trans', 'Trans Fat', 'facts-sub'),
    line('cholesterol', null, 'facts-major'), line('sodium', null, 'facts-major'),
    line('carbs', 'Total Carbohydrate', 'facts-major'), line('fiber', 'Dietary Fiber', 'facts-sub'), line('sugars', 'Total Sugars', 'facts-sub'),
    older ? null : line('added_sugars', 'Added Sugars', 'facts-sub2'), line('protein', null, 'facts-major'),
    older ? [share('vitamin_a_iu', 'Vitamin A', vitaminAIU(amounts)), share('vitamin_c'), share('calcium'), share('iron')] : [line('vitamin_d'), line('calcium'), line('iron'), line('potassium')],
    h('p', {class: 'facts-note'}, '% DV compares one serving with the ' + (older ? 'reference amounts of the U.S. label before 2016' : 'U.S. label reference amounts') + ', not with your own targets.' +
      (gaps ? ' ' + gaps + ' of ' + NUTRIENTS.length + ' nutrients are not reported and show as n/a.' : '') + (partial ? ' ≥ marks a sum to which some ' + amounts.of + ' add nothing, because they do not report the nutrient.' : '')));
}

// A label as plain HTML, to put on a web page of one's own: its rows as a table, without any style or link.
export function labelHtml(label) {
  const clean = t => t.replace(/\s+/g, ' ').trim().replace(/[&<>]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;'})[c]), row = cells => '  <tr>' + cells.map(c => '<td>' + clean(c) + '</td>').join('') + '</tr>';
  const lines = [...label.querySelectorAll('.facts-serving, .facts-energy, .facts-line, .facts-table tr')].map(x => row([...x.children].map(c => c.textContent)));
  return '<table>\n  <caption>' + clean(label.querySelector('.facts-title').textContent) + '</caption>\n' + lines.join('\n') + '\n</table>';
}

// The six nutrient tables, two beside each other where there is room, or one under the other (`stacked`). Energy is also
// given in kilojoules (1 kcal is 4.184 kJ), worked out from the kilocalories.
const KJ = 4.184, kilojoules = a => (known(a.value) ? (a.partial ? '≥ ' : '') + grouped(a.value * KJ, 0) + ' kJ' : 'n/a');
export function nutrientTables(amounts, {per100, stacked} = {}) {
  const kjRow = () => {
    const a = amounts.get('energy');
    return h('tr', {class: known(a.value) ? null : 'is-na', dataset: {derived: 'kilojoules'}}, h('td', {class: 'nt-name'}, 'Kilojoules'), h('td', {class: 'num', title: gap(a, amounts)}, kilojoules(a)),
      per100 ? h('td', {class: 'num'}, kilojoules(per100.get('energy'))) : null, h('td', {class: 'num nt-dv'}));
  };
  const row = r => {
    const a = withNet(amounts, r.id);
    return h('tr', {class: known(a.value) ? null : 'is-na', dataset: {nutrient: r.id}}, h('td', {class: 'nt-name' + (r.indent ? ' indent-' + r.indent : '')}, nutrientName(r.id)),
      h('td', {class: 'num' + (a.partial ? ' is-partial' : ''), title: gap(a, amounts)}, written(a, r.id, 2)),
      per100 ? h('td', {class: 'num'}, written(withNet(per100, r.id), r.id, 2)) : null, h('td', {class: 'num nt-dv'}, percent(a, r.id)));
  };
  const table = g => h('table', {class: 'data-table nt-table', dataset: {group: g.id}},
    h('thead', {}, h('tr', {}, h('th', {}, g.name), h('th', {class: 'num'}, 'Amount'), per100 ? h('th', {class: 'num'}, '100 g') : null, h('th', {class: 'num nt-dv'}, '% DV'))),
    h('tbody', {}, g.rows.map(r => (r.id === 'energy' ? [row(r), kjRow()] : row(r)))));
  const side = ids => h('div', {class: 'nt-side'}, NUTRIENT_GROUPS.filter(g => ids.includes(g.id)).map(table));
  return h('div', {class: 'nt-wrap' + (per100 ? ' nt-wide' : '') + (stacked ? ' nt-stacked' : '')}, h('div', {class: 'nt-tables'}, side(['general', 'carbohydrates', 'lipids']), side(['protein', 'vitamins', 'minerals'])));
}

// Where the energy comes from, by the usual 4, 4, 9 and 7 kcal per gram: one bar and its legend.
const PARTS = [['protein', 4, 'protein'], ['carbs', 4, 'carbs'], ['fat', 9, 'fat'], ['alcohol', 7, 'alcohol']];
export function energySplit(amounts) {
  const parts = PARTS.map(([id, kcal, color]) => ({id, color, grams: amounts.get(id).value || 0, kcal: (amounts.get(id).value || 0) * kcal})), all = parts.reduce((a, p) => a + p.kcal, 0);
  let x = 0;
  const bar = s('svg', {class: 'esrc-bar', viewBox: '0 0 100 4', preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Where the energy comes from'},
    s('rect', {class: 'esrc-none', x: 0, y: 0, width: 100, height: 4}),
    all ? parts.map(p => { const w = p.kcal / all * 100, r = s('rect', {class: 'esrc-' + p.color, x, y: 0, width: w, height: 4}); x += w; return r; }) : null);
  return h('div', {class: 'esrc'}, bar, h('ul', {class: 'esrc-legend'}, parts.map(p => h('li', {dataset: {nutrient: p.id}}, h('span', {class: 'dot esrc-dot-' + p.color}),
    nutrientName(p.id) + ' ' + grouped(p.grams, 1) + ' g' + (all ? ' (' + Math.round(p.kcal / all * 100) + '%)' : '')))));
}
