// Shared by the report pages: the period of a page (kept in its address), the summary read, and small pieces that show a
// morselog.reports.summary result.
import {h} from '../dom.js';
import {read} from '../bridge.js';
import {ring, bar} from '../charts.js';
import {field, select} from '../dialog.js';
import {errorText} from '../meta.js';
import {num, grouped, atLeast, dateDay, dateShort, addDays, isDate, parseDate} from '../format.js';

export const PERIODS = [['7', 'Last 7 days'], ['14', 'Last 2 weeks'], ['28', 'Last 4 weeks'], ['56', 'Last 8 weeks'], ['92', 'Last 3 months'], ['183', 'Last 6 months'],
  ['366', 'Last year']];
const BASIS = [['logged', 'Days with food'], ['completed', 'Completed days']];
const FL_OZ = 29.5735;

// ---- the period in the address: ?period=28 or ?from=…&to=…, and &days=completed ----
export function periodOf(query, standard = '28') {
  const from = query.get('from'), to = query.get('to'), custom = isDate(from) && isDate(to);
  const period = custom ? 'custom' : PERIODS.some(([id]) => id === query.get('period')) ? query.get('period') : standard;
  const basis = query.get('days') === 'completed' ? 'completed' : 'logged';
  return {period, basis, from: custom ? from : null, to: custom ? to : null, args: {...(custom ? {from, to} : {last_days: Number(period)}), days: basis},
    params: {...(custom ? {from, to} : {period}), ...(basis === 'completed' ? {days: basis} : {})}};
}
// The keys of a period, emptied: a page that changes its period puts the new ones over them.
export const PERIOD_KEYS = {period: '', from: '', to: '', days: ''};
export const address = (path, params) => path + '?' + new URLSearchParams(params);

// The summary of a page's period. A range the App refuses comes back as {error}, so the page keeps its period picker.
export async function readSummary(ctx, args) {
  try {
    const s = await read('reports.summary', args);
    ctx.setAccount(s.account);
    ctx.setToday(s.today);
    return {s, error: null};
  } catch (e) {
    if (e.code !== 'invalid_date_range' && e.code !== 'range_too_large') throw e;
    return {s: null, error: errorText(e)};
  }
}
export const rangeText = s => (s.from === s.to ? dateDay(s.from) : (s.from.slice(0, 4) === s.to.slice(0, 4) ? dateShort(s.from) : dateDay(s.from)) + ' to ' + dateDay(s.to));

// The row of filters above a report. go(params) opens the page with another period; `extra` holds the page's other controls.
export function filterBar({p, s, go, basis = true, extra = []}) {
  const chosen = select([...PERIODS, ['custom', 'Choose dates…']], p.period, {class: 'period-select', 'aria-label': 'Period'});
  const from = h('input', {type: 'date', class: 'date-input', value: p.from || (s ? s.from : '')}), to = h('input', {type: 'date', class: 'date-input', value: p.to || (s ? s.to : '')});
  const problem = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const days = select(BASIS, p.basis, {'aria-label': 'Days counted'});
  const withDays = params => ({...params, ...(days.value === 'completed' ? {days: 'completed'} : {})});
  const customPart = h('span', {class: 'filter-dates', hidden: p.period !== 'custom'}, field('From', from), field('To', to), h('button', {type: 'submit', class: 'btn'}, 'Show'));
  const showDates = () => {
    const wrong = !isDate(from.value) || !isDate(to.value) ? 'Choose a start and an end date.' : from.value > to.value ? 'The end date is before the start date.' :
      (parseDate(to.value) - parseDate(from.value)) / 86400000 >= 366 ? 'Choose at most 366 days.' : null;
    problem.hidden = !wrong;
    problem.textContent = wrong || '';
    if (!wrong) go(withDays({from: from.value, to: to.value}));
  };
  const apply = () => (chosen.value === 'custom' ? showDates() : go(withDays({period: chosen.value})));
  chosen.addEventListener('change', () => { customPart.hidden = chosen.value !== 'custom'; if (chosen.value === 'custom') from.focus(); else apply(); });
  days.addEventListener('change', apply);
  return h('form', {class: 'card filter-card no-print', onsubmit: ev => { ev.preventDefault(); apply(); }},
    h('div', {class: 'filter-line'}, field('Period', chosen), customPart, basis ? field('Days counted', days) : null, extra), problem);
}
export const errorCard = text => h('p', {class: 'card report-problem', role: 'alert'}, text);
export const emptyCard = (title, text, ...actions) => h('section', {class: 'card report-empty'}, h('h2', {class: 'card-title'}, title), h('p', {class: 'card-desc'}, text), actions);

// ---- pieces ----
export const tile = (label, value, detail, id) => h('div', {class: 'tile', dataset: id ? {tile: id} : {}}, h('span', {class: 'tile-label'}, label), h('strong', {class: 'tile-value'}, value),
  detail ? h('span', {class: 'tile-detail'}, detail) : null);
export const plural = (n, one, many = one + 's') => grouped(n) + ' ' + (n === 1 ? one : many);
export const waterText = (ml, unit) => (unit === 'ml' ? grouped(ml) + ' ml' : num(ml / FL_OZ, 0) + ' fl oz');
export const fluid = (ml, unit) => (unit === 'ml' ? ml : ml / FL_OZ);
// Amounts in reports: whole numbers from 100 up, one decimal below, two below 1.
export const figure = x => (x === null || x === undefined ? '—' : Number(x).toLocaleString('en-US', {maximumFractionDigits: Math.abs(x) >= 100 ? 0 : Math.abs(x) >= 1 ? 1 : 2}));
// A value of a body measure: a weight keeps its decimal above 100 too, because in pounds that is where the change shows.
export const reading = (x, unit) => (unit === 'kg' || unit === 'lb' ? grouped(x, 1) : unit === 'st' ? grouped(x, 2) : figure(x));
// The average of a summarized nutrient, with its unit.
export const average = n => (n.average === null ? 'n/a' : atLeast(figure(n.average) + ' ' + n.unit, n.lacking));
export const signed = (x, unit = '') => (x === null ? '—' : (x > 0 ? '+' : x < 0 ? '−' : '') + figure(Math.abs(x)) + (unit ? ' ' + unit : ''));

// The target of a summarized nutrient, and how its average compares with the targets of the same days (`percent`).
export function targetText(n) {
  if (n.nutrient === 'energy') return n.minimum === null ? 'Not set' : grouped(n.minimum) + ' kcal';
  if (n.minimum === null && n.maximum === null) return 'Not set';
  if (n.minimum === n.maximum) return figure(n.minimum) + ' ' + n.unit;      // the grams of a macro split
  if (n.maximum === null) return 'at least ' + figure(n.minimum) + ' ' + n.unit;
  if (n.minimum === null) return 'at most ' + figure(n.maximum) + ' ' + n.unit;
  return figure(n.minimum) + ' to ' + figure(n.maximum) + ' ' + n.unit;
}
export function comparison(n) {
  if (n.percent === null) return {percent: null, color: 'fill-grey'};
  // One amount instead of a range, such as a macro split: within 10% of it is met.
  const one = n.minimum !== null && n.minimum === n.maximum, over = one ? n.percent > 110 : n.maximum !== null && n.average > n.maximum, met = one ? n.percent >= 90 : n.minimum === null || n.average >= n.minimum;
  return {percent: Math.round(n.percent), color: n.nutrient === 'energy' ? 'fill-energy' : over ? 'fill-red' : met ? 'fill-green' : 'fill-grey'};
}
export const comparisonBar = n => { const c = comparison(n); return c.percent === null ? null : bar(c.percent / 100, c.color); };

export const scoreRings = scores => h('div', {class: 'highlights group-scores'}, scores.map(x => ring({size: 72, stroke: 6, fraction: x.score === null ? 0 : x.score / 100,
  color: 'ring-score', value: x.score === null ? '–' : x.score + '%', label: x.name, title: x.name + ': ' + (x.score === null ? 'too few foods report these nutrients' : x.score + '%')})));
// A scale from scale_min to scale_max with the usual range shaded and a mark at the value.
export function balanceList(balances) {
  return h('div', {class: 'balances'}, balances.map(b => {
    const at = v => Math.max(0, Math.min(100, (v - b.scale_min) / (b.scale_max - b.scale_min) * 100));
    const good = h('span', {class: 'balance-good'}), mark = b.value === null ? null : h('span', {class: 'balance-mark'});
    const lo = at(b.low ?? b.scale_min), hi = at(b.high ?? b.scale_max);
    good.style.left = lo + '%'; good.style.width = hi - lo + '%';
    if (mark) mark.style.left = at(b.value) + '%';
    return h('div', {class: 'balance', dataset: {balance: b.id}}, h('p', {class: 'balance-line'}, h('strong', {}, b.name), h('span', {title: b.missing ? grouped(b.missing) + ' of ' + grouped(b.foods) + ' foods do not report all of it' : null}, b.value === null ? 'Too few foods report it' : atLeast(figure(b.value) + (b.unit ? (b.unit === '%' ? '' : ' ') + b.unit : ''), b.lower_bound ? b.lacking : 0))),
      h('span', {class: 'balance-track', role: 'presentation'}, good, mark), h('p', {class: 'balance-note'}, b.note));
  }));
}
// Every date of a nutrient's target periods as chart limits.
export function limitLines(n) {
  const side = (key, name) => {
    const points = n.targets.flatMap(t => { const out = []; for (let d = t.from; d <= t.to; d = addDays(d, 1)) out.push({date: d, value: t[key]}); return out; });
    return points.some(p => p.value !== null) ? {name, points} : null;
  };
  return (n.nutrient === 'energy' || n.targets.every(t => t.minimum === t.maximum) ? [side('minimum', 'Target')] : [side('minimum', 'Minimum'), side('maximum', 'Maximum')]).filter(Boolean);
}
