// Nutrition Report (/trends/report?period=28[&days=completed][&all=1]): averages against the targets in effect, days under and over,
// nutrition scores, balances, body measures and activity. ?export=<kind> opens the export dialog. One morselog.reports.summary read.
import {h, icon, link, stackable} from '../dom.js';
import {bar} from '../charts.js';
import {openExport, EXPORT_KINDS} from '../dialogs/export.js';
import {NUTRIENTS, NUTRIENT_GROUPS} from '../meta.js';
import {grouped, dateMedium, dateShort, num} from '../format.js';
import {periodOf, PERIOD_KEYS, address, readSummary, filterBar, errorCard, emptyCard, rangeText, tile, plural, waterText, figure, reading, signed, targetText, comparison, boundOf, scoreRings, balanceList} from './report-parts.js';
import {helpMark} from '../dialogs/answer.js';
import {lastFood, fourWeeksTo} from '../last-food.js';

const MACROS = [['protein', 'Protein', 4, 'fill-protein'], ['carbs', 'Carbs', 4, 'fill-carbs'], ['fat', 'Fat', 9, 'fill-fat'], ['alcohol', 'Alcohol', 7, 'fill-grey']];
export const ALL = NUTRIENTS.map(n => n.id);

export function overview(s) {
  const e = s.nutrients.find(n => n.nutrient === 'energy'), c = s.counts, x = s.exercise;
  return h('div', {class: 'tiles'},
    tile('Days with food', c.logged + ' of ' + c.days, !c.logged ? 'No food logged' : c.counted === c.logged ? 'All of them are counted' : plural(c.counted, 'completed day') + ' counted', 'logged'), tile('Days completed', grouped(c.completed), Math.round(c.completed / c.days * 100) + '% of the period', 'completed'),
    tile('Average energy', e.average === null ? '—' : grouped(e.average) + ' kcal', e.minimum === null ? 'No target' : 'Target ' + grouped(e.minimum) + ' kcal', 'energy'),
    tile('Exercise', x.entries ? grouped(x.kcal) + ' kcal' : 'None', x.entries ? plural(x.entries, 'session') + ', ' + grouped(x.minutes) + ' min' : 'No sessions logged', 'exercise'),
    tile('Water logged', s.water.days ? waterText(s.water.average_ml, s.water.unit) : 'None', s.water.days ? 'A day, on ' + plural(s.water.days, 'day') : 'No glasses logged', 'water'));
}
// Where the energy came from: each macronutrient's average grams and its share of the four together.
export function energySplit(s) {
  const of = id => s.nutrients.find(n => n.nutrient === id).average ?? 0, total = MACROS.reduce((a, [id, , k]) => a + of(id) * k, 0);
  return h('div', {class: 'split'}, MACROS.map(([id, name, k, color]) => {
    const share = total ? of(id) * k / total : 0;
    return h('div', {class: 'macro'}, h('div', {class: 'macro-line'}, h('strong', {}, name), h('span', {class: 'macro-val'}, figure(of(id)) + ' g, ' + grouped(of(id) * k) + ' kcal'), h('span', {class: 'macro-pct'}, num(share * 100, 0) + '%')), bar(share, color));
  }));
}
const partlyText = n => 'On ' + plural(n.days_partial, 'day') + (n.nutrient === 'net_carbs' ? ' some foods do not report their fiber, so this is the most it can be' : ' some foods, or part of a recipe, do not report it, so the true average may be higher');
// The table of one nutrient group. `href(id)` links a name to its chart; without it the names are plain (print).
export function nutrientTable(group, s, {all = false, href = null} = {}) {
  const by = new Map(s.nutrients.map(n => [n.nutrient, n])), rows = group.rows.filter(r => by.has(r.id) && (all || r.derived || by.get(r.id).shown));
  if (!rows.length) return null;
  return h('section', {class: 'ngroup report-group', dataset: {group: group.id}}, h('h3', {class: 'ngroup-head'}, group.name),
    h('div', {class: 'table-scroll'}, h('table', {class: 'data-table report-table'}, h('thead', {}, h('tr', {}, h('th', {}, 'Nutrient'), h('th', {class: 'num'}, 'Average'), h('th', {class: 'r-target'}, 'Target'), h('th', {class: 'r-bar'}, ''), h('th', {class: 'num'}, ''),
      h('th', {class: 'num'}, 'Days under'), h('th', {class: 'num'}, 'Days over'))),
    h('tbody', {}, rows.map(spec => {
      const n = by.get(spec.id), c = comparison(n), judged = n.days_averaged > 0;
      const low = n.days_low_coverage ? h('span', {class: 'na', title: 'On ' + plural(n.days_low_coverage, 'day') + ' more than half of the foods do not report it'}, plural(n.days_low_coverage, 'day') + ' partial') : null;
      return h('tr', {dataset: {nutrient: n.nutrient}}, h('td', {class: spec.indent ? 'indent-' + spec.indent : ''}, href ? link(href(n.nutrient), {class: 'quiet-link'}, n.name) : n.name, ' ', low),
        h('td', {class: 'num', title: n.average !== null && n.days_partial ? partlyText(n) : null}, n.average === null ? h('span', {class: 'muted'}, 'n/a') : boundOf(n.nutrient, n.days_partial) + figure(n.average) + ' ' + n.unit), h('td', {class: 'r-target' + (n.minimum === null && n.maximum === null ? ' r-unset' : '')}, targetText(n)), h('td', {class: 'r-bar'}, c.percent === null ? null : bar(c.percent / 100, c.color)),
        h('td', {class: 'num'}, c.percent === null ? '' : c.percent + '%'), h('td', {class: 'num'}, judged && n.minimum !== null ? n.days_under : '–'), h('td', {class: 'num'}, judged && n.maximum !== null ? n.days_over : '–'));
    })))));
}
// "Steps" are counted in steps: a unit that only repeats the name is left out.
export const unitOf = m => (m.unit.toLowerCase() === m.name.toLowerCase() ? null : h('span', {class: 'muted'}, ' ' + m.unit));
export function measureTable(s) {
  const list = s.measures.filter(m => m.readings);
  if (!list.length) return h('p', {class: 'box-text'}, 'No readings in this period.');
  return h('div', {class: 'table-scroll'}, stackable(h('table', {class: 'data-table measure-table'}, h('thead', {}, h('tr', {}, ['Measure', 'Readings', 'Average', 'Lowest', 'Highest', 'Latest', 'Change'].map((t, i) => h('th', {class: i ? 'num' : ''}, t)))),
    h('tbody', {}, list.map(m => h('tr', {dataset: {measure: m.id}}, h('td', {}, m.name, unitOf(m)), h('td', {class: 'num'}, m.readings), h('td', {class: 'num'}, reading(m.average, m.unit)), h('td', {class: 'num'}, reading(m.lowest, m.unit)),
      h('td', {class: 'num'}, reading(m.highest, m.unit)), h('td', {class: 'num'}, reading(m.last.value, m.unit) + ', ' + dateShort(m.last.date)), h('td', {class: 'num'}, m.change === null ? '—' : signed(Number(m.change.toPrecision(3))))))))));
}
export const partly = s => '≥ marks an average that may be higher in truth: on some days a food, or part of a recipe, does not report the nutrient.' + (s.nutrients.some(n => n.nutrient === 'net_carbs' && n.days_partial) ? ' ≤ is the most the net carbs can be, because some fiber is not reported.' : '');
const section = (title, desc, ...body) => h('section', {class: 'card report-card'}, h('h2', {class: 'card-title card-title-lg'}, title), desc ? h('p', {class: 'card-desc'}, desc) : null, body);

export async function reportPage(ctx) {
  const p = periodOf(ctx.query), all = ctx.query.get('all') === '1';
  const {s, error} = await readSummary(ctx, {...p.args, nutrients: ALL, daily: false});
  const go = params => ctx.change('/trends/report', {...PERIOD_KEYS, ...params});
  const exportNow = kind => openExport({from: s.from, to: s.to, kind});
  const head = h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Nutrition Report', helpMark('report', 'the Nutrition Report')), h('p', {class: 'page-desc'}, 'Your daily averages beside the targets that applied on each day.')),
    s ? h('div', {class: 'card-actions'}, h('button', {type: 'button', class: 'btn', onclick: () => exportNow('diary')}, icon('download', 'icon inline-icon'), 'EXPORT'), link(address('/trends/print', p.params), {class: 'btn'}, icon('print', 'icon inline-icon'), 'PRINT')) : null);
  const page = (...body) => ({title: 'Nutrition Report', node: h('div', {class: 'report-page'}, head, filterBar({p, s, go}), body)});
  if (!s) return page(errorCard(error));
  const range = h('p', {class: 'report-range'}, rangeText(s));
  if (!s.counts.counted) {
    return page(range, emptyCard('Nothing to average yet', p.basis === 'completed' && s.counts.logged ? 'No day in this period is marked complete. Count every day with food instead, or complete a day in the diary.' : 'No food was logged in this period. Choose another one, or add what you ate in the diary.',
      s.counts.logged ? null : lastFood(s.from, day => ['The last day with food is ' + dateMedium(day) + '. ', link(address('/trends/report', fourWeeksTo(day)), {}, 'Show the four weeks before it')], 'card-desc'),
      link('/diary', {class: 'btn btn-primary'}, 'OPEN THE DIARY')), s.measures.some(m => m.readings) ? section('Body Measures', null, measureTable(s)) : null);
  }
  const href = id => address('/trends/charts', {...p.params, charts: id});
  const showAll = h('label', {class: 'switch-line'}, h('input', {type: 'checkbox', checked: all, onchange: ev => ctx.change('/trends/report', {all: ev.target.checked ? '1' : ''})}), 'Show all ' + ALL.length + ' nutrients');
  const tables = NUTRIENT_GROUPS.map(g => nutrientTable(g, s, {all, href})), column = ids => h('div', {class: 'ncol'}, NUTRIENT_GROUPS.map((g, i) => (ids.includes(g.id) ? tables[i] : null)));
  const result = page(range, overview(s),
    h('div', {class: 'report-pair'}, section('Energy Sources', 'Average share of the energy from each macronutrient, counted with 4, 4, 9 and 7 kcal per gram.', energySplit(s)),
      section('Nutrition Scores', 'How much of the targets each group of nutrients reached, averaged over the days.', scoreRings(s.analysis.scores))),
    section('Nutrients', 'Averages over ' + plural(s.counts.counted, 'day') + '. A day counts as under or over by the target in effect on that day; energy has 10% of room either way.', showAll, h('div', {class: 'report-tables'}, column(['general', 'carbohydrates', 'lipids']), column(['vitamins', 'minerals', 'protein'])), h('p', {class: 'form-note'}, partly(s))),
    section('Nutrient Balances', 'Worked out from all foods of the counted days that report both nutrients. The shaded part is the usual range.', balanceList(s.analysis.balances)),
    section('Body Measures', null, measureTable(s)));
  return {...result, after: () => { const kind = ctx.query.get('export'); if (EXPORT_KINDS.includes(kind)) exportNow(kind); }};
}
