// Snapshots (/trends/snapshots?mode=period&length=28&a=<end>&b=<end>, or ?mode=day&a=<date>&b=<date>): body measures, intake, scores and
// activity of two days or two periods side by side. Two morselog.reports.summary reads.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {field, select} from '../dialog.js';
import {num, grouped, dateDay, dateShort, addDays, isDate, parseDate} from '../format.js';
import {address, PERIODS, rangeText, figure, reading, waterText, fluid, tile} from './report-parts.js';
import {helpMark} from '../dialogs/answer.js';

const NUTRIENTS = ['energy', 'protein', 'carbs', 'fat', 'fiber', 'sugars', 'saturated', 'sodium', 'potassium', 'calcium', 'iron'];
const LENGTHS = PERIODS.filter(([id]) => Number(id) <= 92).map(([id, name]) => [id, name.replace('Last ', '')]);

// One row: a label and two values; the last column is the change from the first to the second when both are known. It is the
// difference of the two numbers as they are shown, so that it agrees with them.
function row(label, unit, a, b, {notes = [null, null], text = figure} = {}) {
  const shown = x => Number(text(x).replace(/,/g, '')), known = typeof a === 'number' && typeof b === 'number', change = known ? Number((shown(b) - shown(a)).toFixed(2)) : null;
  const value = (x, note) => h('td', {class: 'num'}, typeof x === 'number' ? text(x) : h('span', {class: 'muted'}, '—'), note ? h('span', {class: 'snap-note'}, note) : null);
  return h('tr', {dataset: {row: label}}, h('th', {scope: 'row'}, label, unit && unit.toLowerCase() !== label.toLowerCase() ? h('span', {class: 'muted'}, ' ' + unit) : null), value(a, notes[0]), value(b, notes[1]), h('td', {class: 'num snap-change'}, change === null ? '' : change === 0 ? 'same' : (change > 0 ? '+' : '−') + grouped(Math.abs(change), 2)));
}
function comparison(a, b, names) {
  const head = title => h('tr', {class: 'group-row'}, h('th', {colspan: 4, scope: 'colgroup'}, title));
  // Left out: a measure whose only reading is the same earlier one on both sides.
  const measures = [...new Map([...b.measures, ...a.measures].map(m => [m.id, m])).values()].filter(m => {
    const [x, y] = [a, b].map(s => s.measures.find(n => n.id === m.id));
    return !x || !y || x.readings || y.readings || x.latest.date !== y.latest.date;
  });
  const measure = m => {
    const of = s => s.measures.find(x => x.id === m.id), pick = s => { const x = of(s); return x ? (x.readings ? x.average : x.latest.value) : null; };
    // A side with no reading of its own shows the latest one before it, and says from when.
    const note = s => { const x = of(s); return x && !x.readings ? 'from ' + dateShort(x.latest.date) + (x.latest.date.slice(0, 4) === s.to.slice(0, 4) ? '' : ', ' + x.latest.date.slice(0, 4)) : null; };
    return row(m.name, m.unit, pick(a), pick(b), {notes: [note(a), note(b)], text: x => reading(x, m.unit)});
  };
  const nutrient = id => { const [x, y] = [a, b].map(s => s.nutrients.find(n => n.nutrient === id)); return row(x.name, x.unit, x.average, y.average); };
  const perDay = (s, value) => (s.counts.days > 1 ? value / s.counts.days * 7 : value), week = a.counts.days > 1 ? ' a week' : '';
  return h('div', {class: 'table-scroll'}, h('table', {class: 'data-table snap-table'},
    h('thead', {}, h('tr', {}, h('td', {}), names.map(n => h('th', {class: 'num', scope: 'col'}, n)), h('th', {class: 'num', scope: 'col'}, 'Change'))),
    h('tbody', {}, head('Body measures'), measures.length ? measures.map(measure) : h('tr', {}, h('td', {colspan: 4, class: 'muted'}, 'No readings yet. Add a weight or another biometric in the diary.')),
      head(a.counts.days > 1 ? 'Intake, daily average' : 'Intake'), NUTRIENTS.map(nutrient),
      head('Target scores'), a.analysis.scores.map((x, i) => row(x.name, '%', x.score, b.analysis.scores[i].score)),
      head('Activity'), row('Exercise' + week, 'kcal', perDay(a, a.exercise.kcal), perDay(b, b.exercise.kcal), {text: grouped}), row('Exercise time' + week, 'min', perDay(a, a.exercise.minutes), perDay(b, b.exercise.minutes), {text: grouped}),
      row('Water logged', a.water.unit + ' a day', a.water.average_ml === null ? null : fluid(a.water.average_ml, a.water.unit), b.water.average_ml === null ? null : fluid(b.water.average_ml, b.water.unit), {text: grouped}))));
}

export async function snapshotsPage(ctx) {
  const q = ctx.query, mode = q.get('mode') === 'day' ? 'day' : 'period', length = mode === 'day' ? 1 : Number(LENGTHS.some(([id]) => id === q.get('length')) ? q.get('length') : 28);
  const load = end => read('reports.summary', {...(end ? {to: end} : {}), last_days: length, nutrients: NUTRIENTS, daily: false});
  // The second snapshot ends today unless the address says otherwise; the first one is about three months earlier.
  const b = await load(isDate(q.get('b')) ? q.get('b') : null), a = await load(isDate(q.get('a')) ? q.get('a') : addDays(b.to, -91));
  ctx.setAccount(b.account);
  ctx.setToday(b.today);
  const first = h('input', {type: 'date', class: 'date-input', value: a.to}), second = h('input', {type: 'date', class: 'date-input', value: b.to});
  const size = select(LENGTHS, String(length === 1 ? 28 : length), {'aria-label': 'Length of each period'});
  const problem = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const go = to => {
    problem.hidden = isDate(first.value) && isDate(second.value);
    problem.textContent = 'Choose both dates.';
    if (problem.hidden) ctx.navigate(address('/trends/snapshots', {mode: to, ...(to === 'period' ? {length: size.value} : {}), a: first.value, b: second.value}));
  };
  size.addEventListener('change', () => go('period'));
  const tab = (id, name) => h('button', {type: 'button', role: 'tab', class: 'seg', 'aria-selected': String(mode === id), onclick: () => go(id)}, name);
  const ends = mode === 'day' ? ['First day', 'Second day'] : ['First period ends', 'Second period ends'];
  const names = [a, b].map(s => (mode === 'day' ? dateDay(s.to) : rangeText(s))), apart = Math.round((parseDate(b.to) - parseDate(a.to)) / 86400000);
  const weight = s => { const m = s.measures.find(x => x.id === 'weight'); return m ? num(m.readings ? m.average : m.latest.value, 1) + ' ' + m.unit : '—'; };
  const energy = s => { const n = s.nutrients[0]; return n.average === null ? 'no food logged' : grouped(n.average) + ' kcal' + (mode === 'day' ? '' : ' a day'); };
  const card = (s, name, label) => h('section', {class: 'card snap-card'}, h('p', {class: 'mini-title'}, label), h('h2', {class: 'card-title'}, name), h('div', {class: 'snap-tiles'}, tile('Weight', weight(s)), tile('Energy', energy(s)),
    tile('Water', s.water.average_ml === null ? 'none logged' : waterText(s.water.average_ml, s.water.unit) + (mode === 'day' ? '' : ' a day')), tile('Exercise', s.exercise.entries ? grouped(s.exercise.minutes) + ' min' + (mode === 'day' ? '' : ' in all') : 'none logged')), mode === 'day' ? link('/diary/' + s.to, {class: 'link-btn'}, 'OPEN THIS DAY') : link(address('/trends/report', {from: s.from, to: s.to}), {class: 'link-btn'}, 'FULL REPORT'));
  const node = h('div', {class: 'snapshots-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Snapshots', helpMark('snapshots', 'Snapshots')), h('p', {class: 'page-desc'}, 'Set two days or two periods side by side and see what changed.'))),
    h('form', {class: 'card filter-card', onsubmit: ev => { ev.preventDefault(); go(mode); }}, h('div', {class: 'segments', role: 'tablist', 'aria-label': 'What to compare'}, tab('day', 'Two days'), tab('period', 'Two periods')),
      h('div', {class: 'filter-line'}, field(ends[0], first), field(ends[1], second), mode === 'period' ? field('Length', size) : null, h('button', {type: 'submit', class: 'btn'}, 'Compare')), problem),
    h('div', {class: 'snap-pair'}, card(a, names[0], 'First'), card(b, names[1], 'Second')),
    h('section', {class: 'card report-card'}, h('h2', {class: 'card-title card-title-lg'}, 'Side by Side'), h('p', {class: 'card-desc'}, apart === 0 ? 'Both sides show the same date.' : Math.abs(apart) + (Math.abs(apart) === 1 ? ' day' : ' days') + ' apart. A measure with no reading on one side shows the latest one before it.'), comparison(a, b, names)),
    h('section', {class: 'card photo-card'}, icon('photo', 'goal-icon'), h('div', {}, h('h2', {class: 'card-title'}, 'Progress Photos'),
      h('p', {class: 'card-desc'}, 'Photos can’t be added. This is a made-up account that works offline, and its records are text and numbers only, so there is nowhere to keep a picture of you. Waist, hips and other body measures show the same progress: add them as biometrics and they appear in the table above.'),
      link('/diary?add=biometric&tab=all', {class: 'btn'}, 'ADD A BODY MEASURE'))));
  return {title: 'Snapshots', node};
}
