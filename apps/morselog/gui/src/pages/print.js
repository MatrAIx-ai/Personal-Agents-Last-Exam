// Print Report (/trends/print?period=28&parts=overview,nutrients): a sheet with the parts chosen, and a button that prints only
// the sheet (gui/styles/reports.css, @media print). One morselog.reports.summary read.
import {h, icon, link, stackable} from '../dom.js';
import {NUTRIENT_GROUPS, mealName} from '../meta.js';
import {num, grouped, dateDay, dateMedium, dateNoYear, unitName, foodName} from '../format.js';
import {periodOf, PERIOD_KEYS, address, readSummary, filterBar, errorCard, rangeText, figure, boundOf, scoreRings, balanceList, plural} from './report-parts.js';
import {ALL, partly, overview, energySplit, nutrientTable, measureTable} from './report.js';
import {helpMark} from '../dialogs/answer.js';
import {lastFood, fourWeeksTo} from '../last-food.js';

const FOOD_DAYS = 31;
const PARTS = [['overview', 'Overview'], ['nutrients', 'Nutrient averages'], ['scores', 'Scores and balances'], ['measures', 'Body measures'], ['days', 'Daily totals'], ['foods', 'Foods and notes']];
const STANDARD = ['overview', 'nutrients', 'measures', 'days'];
const DAILY = [['energy', 'Energy', 'kcal'], ['protein', 'Protein', 'g'], ['carbs', 'Carbs', 'g'], ['fat', 'Fat', 'g'], ['fiber', 'Fiber', 'g'], ['sodium', 'Sodium', 'mg']], withUnit = (name, unit) => h('th', {class: 'num'}, name, h('span', {class: 'unit'}, ' (' + unit + ')'));
const STATUS = {open: 'Open', completed: 'Completed', reopened: 'Reopened'};

const part = (id, title, ...body) => h('section', {class: 'sheet-part', dataset: {part: id}}, h('h2', {class: 'sheet-title'}, title), body);
const dailyTable = s => h('div', {class: 'table-scroll'}, stackable(h('table', {class: 'data-table sheet-days'},
  h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Status'), DAILY.map(([, name, unit]) => withUnit(name, unit)), withUnit('Exercise', 'kcal'))),
  h('tbody', {}, s.days.filter(d => d.entries || d.exercise_minutes).map(d => h('tr', {}, h('td', {}, dateDay(d.date)), h('td', {}, STATUS[d.status]), DAILY.map(([id]) => h('td', {class: 'num'}, boundOf(id, d.partial.includes(id)) + figure(d.values[id]))), h('td', {class: 'num'}, d.exercise_minutes ? grouped(d.exercise_kcal) : '–')))))));
function foodList(s) {
  const days = s.days.filter(d => d.foods.length || d.note);
  if (!days.length) return h('p', {class: 'box-text'}, 'No food was logged in this period.');
  return days.map(d => h('div', {class: 'sheet-day'}, h('h3', {class: 'sheet-day-title'}, dateNoYear(d.date), h('span', {class: 'muted'}, ' ' + grouped(d.values.energy ?? 0) + ' kcal')),
    h('ul', {class: 'sheet-foods'}, d.foods.map((f, i) => h('li', {}, h('span', {class: 'sheet-meal'}, i && d.foods[i - 1].meal === f.meal ? '' : mealName(f.meal)), h('span', {class: 'sheet-food'}, foodName(f.name)),
      h('span', {class: 'sheet-amount muted'}, num(f.amount, 2) + ' ' + unitName(f.unit)), h('span', {class: 'num'}, f.kcal === null ? 'n/a' : grouped(f.kcal))))),
    d.note ? h('p', {class: 'sheet-note'}, 'Note: ' + d.note) : null));
}

export async function printPage(ctx) {
  const p = periodOf(ctx.query), asked = (ctx.query.get('parts') || '').split(',').filter(x => PARTS.some(([id]) => id === x)), parts = asked.length ? asked : STANDARD;
  const span = p.from ? (Date.parse(p.to) - Date.parse(p.from)) / 86400000 + 1 : Number(p.period), foods = parts.includes('foods') && span >= 1 && span <= FOOD_DAYS;
  const {s, error} = await readSummary(ctx, {...p.args, nutrients: ALL, foods, daily: parts.includes('days') || foods});
  const now = () => { const list = (ctx.asked('/trends/print').get('parts') || '').split(',').filter(x => PARTS.some(([id]) => id === x)); return list.length ? list : STANDARD; };
  const choose = (id, on) => { const list = PARTS.map(([x]) => x).filter(x => (x === id ? on : now().includes(x))); return ctx.change('/trends/print', {parts: list.join() === STANDARD.join() ? '' : list.join(',')}); };
  const boxes = h('fieldset', {class: 'part-boxes'}, h('legend', {class: 'field-label'}, 'Print these parts'), PARTS.map(([id, name]) => {
    const on = parts.includes(id), last = on && parts.length === 1;
    return h('label', {class: 'switch-line'}, h('input', {type: 'checkbox', checked: on, disabled: last, title: last ? 'A report needs at least one part' : null, value: id, onchange: ev => choose(id, ev.target.checked)}), name);
  }));
  const head = h('div', {class: 'page-head no-print'}, h('div', {}, h('h1', {class: 'page-title'}, 'Print Report', helpMark('print', 'the Print Report')), h('p', {class: 'page-desc'}, 'Choose a period and what to include. Only the sheet below is printed.')),
    s ? h('button', {type: 'button', class: 'btn btn-primary', onclick: () => window.print()}, icon('print', 'icon inline-icon'), 'PRINT') : null);
  const page = body => ({title: 'Print Report', node: h('div', {class: 'print-page'}, head, filterBar({p, s, go: params => ctx.change('/trends/print', {...PERIOD_KEYS, ...params}), extra: boxes}), body)});
  if (!s) return page(errorCard(error));
  const some = s.counts.counted > 0, none = () => h('p', {class: 'box-text'}, 'No day with food is counted in this period.');
  const content = {
    overview: () => part('overview', 'Overview', overview(s), some ? energySplit(s) : null),
    nutrients: () => part('nutrients', 'Nutrient Averages', some ? h('div', {class: 'sheet-tables'}, NUTRIENT_GROUPS.map(g => nutrientTable(g, s))) : none(), some ? h('p', {class: 'box-text'}, partly(s)) : null),
    scores: () => part('scores', 'Nutrition Scores and Balances', some ? [scoreRings(s.analysis.scores), balanceList(s.analysis.balances)] : none()),
    measures: () => part('measures', 'Body Measures', measureTable(s)),
    days: () => part('days', 'Daily Totals', s.counts.logged ? dailyTable(s) : none()),
    foods: () => part('foods', 'Foods and Notes', foods ? foodList(s) : h('p', {class: 'box-text'}, 'Foods are listed for periods of at most ' + FOOD_DAYS + ' days. Choose a shorter period to include them.'))
  };
  const late = s.counts.logged ? null : lastFood(s.from, day => ['The last day with food is ' + dateMedium(day) + '. ', link(address('/trends/print', {...fourWeeksTo(day), parts: parts.join(',')}), {}, 'Show the four weeks before it')], 'report-range no-print');
  return page([late, h('article', {class: 'card sheet'}, h('header', {class: 'sheet-head'}, h('div', {}, h('p', {class: 'sheet-name'}, s.account.display_name), h('p', {class: 'sheet-range'}, 'Nutrition report, ' + rangeText(s))),
    h('p', {class: 'muted'}, 'Morselog, made on ' + dateDay(s.today), h('br'), plural(s.counts.counted, 'day') + ' counted')), PARTS.filter(([id]) => parts.includes(id)).map(([id]) => content[id]()))]);
}
