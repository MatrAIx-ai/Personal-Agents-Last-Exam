// Charts (/trends/charts?period=28&charts=energy,m:weight): any number of charts over one period. A chart is a nutrient (its
// id), a body measure (m:<kind>), exercise energy or minutes, or water. The address keeps the period and the list, so a reload
// or a link shows the same charts. One morselog.reports.summary read for all of them.
import {h, icon, link} from '../dom.js';
import {timeChart} from '../charts.js';
import {select, toast} from '../dialog.js';
import {NUTRIENT, NUTRIENT_GROUPS, nutrientName} from '../meta.js';
import {dateMedium, grouped} from '../format.js';
import {periodOf, PERIOD_KEYS, address, readSummary, filterBar, errorCard, rangeText, limitLines, average, reading, plural, fluid, signed} from './report-parts.js';
import {helpMark} from '../dialogs/answer.js';
import {lastFood, fourWeeksTo} from '../last-food.js';

const STANDARD = ['energy', 'm:weight', 'protein', 'fiber', 'sodium', 'm:blood_pressure', 'exercise', 'water-logged'];
const ACTIVITY = [['exercise', 'Exercise energy', 'kcal'], ['exercise-minutes', 'Exercise time', 'min'], ['water-logged', 'Water logged', null]];
const MOST = 24;
const isNutrient = id => id === 'net_carbs' || NUTRIENT.has(id);
const measureKinds = s => [...new Map(s.measures.map(m => [m.kind, m])).values()].map(m => ({id: 'm:' + m.kind, name: m.kind === 'blood_pressure' ? 'Blood Pressure' : m.name}));

// What one chart shows: title, a line of figures below it and the options of timeChart(); null for an unknown id.
function definition(id, s) {
  const range = {from: s.from, to: s.to};
  if (isNutrient(id)) {
    const n = s.nutrients.find(x => x.nutrient === id), days = s.counts.counted;
    if (!n) return null;
    const what = id === 'net_carbs' ? 'their fiber' : 'it';
    const judged = [n.days_over ? plural(n.days_over, 'day') + ' over' : null, n.days_under ? plural(n.days_under, 'day') + ' under' : null].filter(Boolean);
    return {title: n.name, detail: n.average === null ? (days ? 'No food you logged reports it' : 'No food logged') : 'Average ' + average(n) + ' a day' + (judged.length ? ' · ' + judged.join(', ') + ' target' : ''),
      warn: n.average !== null && n.days_partial ? 'On ' + plural(n.days_partial, 'day') + (n.days_low_coverage ? ' some foods do not report ' + what + ', and on ' + grouped(n.days_low_coverage) + ' of them most do not' : ' some foods do not report ' + what) + ', so those days may be ' + (id === 'net_carbs' ? 'lower.' : 'higher.') : null,
      chart: {...range, unit: n.unit, limits: limitLines(n), label: n.name + ' per day', series: [{name: n.name, color: 1, points: s.days.map(d => ({date: d.date, value: d.counted ? d.values[id] ?? null : null}))}]}};
  }
  const activity = ACTIVITY.find(a => a[0] === id);
  if (activity) {
    const [, title] = activity, unit = activity[2] || s.water.unit;
    const value = {exercise: d => d.exercise_kcal, 'exercise-minutes': d => d.exercise_minutes, 'water-logged': d => fluid(d.water_ml, s.water.unit)}[id];
    const detail = id === 'water-logged' ? (s.water.days ? 'Average ' + grouped(fluid(s.water.average_ml, s.water.unit)) + ' ' + unit + ' on ' + plural(s.water.days, 'day') + ' with water logged' : 'No water logged') :
      !s.exercise.entries ? 'No exercise logged' : id === 'exercise' ? grouped(s.exercise.kcal) + ' kcal in ' + plural(s.exercise.entries, 'session') : grouped(s.exercise.minutes) + ' minutes in ' + plural(s.exercise.entries, 'session');
    return {title, detail, chart: {...range, unit, label: title + ' per day', series: [{name: title, color: 1, points: s.days.map(d => ({date: d.date, value: value(d) || null}))}],
      limits: id === 'water-logged' ? [{name: 'Goal', points: s.days.map(d => ({date: d.date, value: fluid(s.water.goal_ml, s.water.unit)}))}] : []}};
  }
  const list = s.measures.filter(m => 'm:' + m.kind === id);
  if (!list.length) return null;
  // Blood pressure draws its two values, which share a unit; pulse has another and is left to its own measure.
  const shown = list.filter(m => m.unit === list[0].unit), main = shown[0];
  return {title: measureKinds(s).find(k => k.id === id).name, detail: !main.readings ? 'No readings in this period; the latest is from before' : 'Average ' + shown.map(m => reading(m.average, m.unit)).join('/') + ' ' + main.unit +
    (shown.length === 1 && main.change !== null ? ' · ' + signed(Number(main.change.toPrecision(3)), main.unit) + ' from first to last reading' : ' · ' + plural(main.readings, 'reading')),
  chart: {...range, kind: 'line', unit: main.unit, label: measureKinds(s).find(k => k.id === id).name + ' readings', empty: 'No readings in this period', series: shown.map((m, i) => ({name: m.name, color: i + 1, points: m.points}))}};
}

export async function chartsPage(ctx) {
  const p = periodOf(ctx.query), asked = (ctx.query.get('charts') || '').split(',').filter(Boolean), chosen = [...new Set(asked.length ? asked : STANDARD)].slice(0, MOST);
  const wanted = chosen.filter(isNutrient);
  const {s, error} = await readSummary(ctx, {...p.args, nutrients: wanted.length ? wanted : ['energy']});
  // The charts as the address has them now, which may be more than this page was drawn with.
  const now = () => { const list = (ctx.asked('/trends/charts').get('charts') || '').split(',').filter(Boolean); return list.length ? list : STANDARD; };
  const open = (params, list) => ctx.change('/trends/charts', {...PERIOD_KEYS, ...params, charts: list.join() === STANDARD.join() ? '' : list.join(',')});
  const set = list => open(periodOf(ctx.asked('/trends/charts')).params, list);
  const head = h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Charts', helpMark('charts', 'charts')), h('p', {class: 'page-desc'}, 'Follow any nutrient, body measure or activity over time.')));
  const go = params => open(params, now());
  if (!s) return {title: 'Charts', node: h('div', {class: 'charts-page'}, head, filterBar({p, s, go}), errorCard(error))};

  const shown = chosen.map(id => ({id, d: definition(id, s)})).filter(x => x.d), ids = shown.map(x => x.id);
  const left = list => list.filter(([id]) => !ids.includes(id)).map(([id, name]) => h('option', {value: id}, name));
  const group = (label, options) => (options.length ? h('optgroup', {label}, options) : null);
  const add = h('select', {class: 'chart-select', 'aria-label': 'Add a chart'}, h('option', {value: ''}, 'Choose one…'),
    group('Body measures', left(measureKinds(s).map(k => [k.id, k.name]))), group('Activity', left(ACTIVITY)),
    NUTRIENT_GROUPS.map(g => group(g.name, left(g.rows.map(r => [r.id, nutrientName(r.id)])))));
  add.addEventListener('change', () => {
    if (!add.value) return;
    if (now().length >= MOST) { toast('A page holds ' + MOST + ' charts. Remove one first.'); add.value = ''; return; }
    toast('Added ' + add.selectedOptions[0].textContent);
    const list = now().filter(id => id !== 'none');
    set([add.value, ...list.filter(id => id !== add.value)]);
  });
  const cards = shown.map(({id, d}) => h('section', {class: 'card chart-card', dataset: {chart: id}},
    h('div', {class: 'chart-head'}, h('div', {}, h('h2', {class: 'card-title'}, d.title), h('p', {class: 'chart-detail'}, d.detail)),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Remove the ' + d.title + ' chart', title: 'Remove', onclick: () => { toast('Removed ' + d.title); const rest = now().filter(x => x !== id); set(rest.length ? rest : ['none']); }}, icon('close'))),
    timeChart(d.chart), d.warn ? h('p', {class: 'chart-note'}, d.warn) : null));
  const node = h('div', {class: 'charts-page'}, head,
    filterBar({p, s, go, extra: [h('label', {class: 'field'}, h('span', {class: 'field-label'}, 'Add a chart'), add),
      asked.length ? h('button', {type: 'button', class: 'link-btn filter-reset', onclick: () => set(STANDARD)}, 'STANDARD CHARTS') : null]}),
    h('p', {class: 'report-range'}, rangeText(s) + ' · ' + (p.basis === 'completed' ? plural(s.counts.counted, 'completed day') + ' counted' : plural(s.counts.logged, 'day') + ' with food')),
    s.counts.logged ? null : lastFood(s.from, day => ['The last day with food is ' + dateMedium(day) + '. ', link(address('/trends/charts', {...fourWeeksTo(day), charts: ids.join(',') || 'none'}), {}, 'Show the four weeks before it')], 'report-range'),
    cards.length ? h('div', {class: 'chart-grid-2'}, cards) : h('section', {class: 'card report-empty'}, h('h2', {class: 'card-title'}, 'No charts here'), h('p', {class: 'card-desc'}, 'Add one above, or go back to the standard set.')),
    h('p', {class: 'footnote'}, 'For averages and targets of every nutrient, see the ', link(address('/trends/report', p.params), {}, 'Nutrition Report'), '.'));
  return {title: 'Charts', node};
}
