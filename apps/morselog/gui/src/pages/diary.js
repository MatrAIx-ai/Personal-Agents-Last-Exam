// The diary page (/diary/YYYY-MM-DD): toolbar, meal groups with per-meal summaries, biometric and note rows,
// the date card with its check mark (day complete) and calendar on the right, the energy summary with rings and macro bars, and the nutrient
// targets with highlighted nutrients and the six nutrient tables. Everything comes from morselog.diary.get.
import {h, icon, link, clear, plainClick} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {ring, bar} from '../charts.js';
import {MEALS, nameMeals, setNetCarbs, netCarbs, NUTRIENT, NUTRIENT_GROUPS, foodIcon, nutrientName, nutrientUnit, errorText} from '../meta.js';
import {dateMedium, dateNoYear, dateShort, dateDay, addDays, num, grouped, atLeast, pct, foodName, unitText, time, clockText, localParts, monthBounds, addMonths, parseDate, monthYear, weekday, weekdayShort} from '../format.js';
import {toast, confirm} from '../dialog.js';
import {openAddFood} from '../dialogs/add-food.js';
import {openEntry} from '../dialogs/entry.js';
import {openCopy} from '../dialogs/copy.js';
import {openSaveMeal} from '../dialogs/saved-meal.js';
import {openNote} from '../dialogs/note.js';
import {openBiometric, readingText, readingName, readingIcon} from '../dialogs/biometric.js';
import {openExercise, exerciseIcon} from '../dialogs/exercise.js';
import {openFast, planName, hoursText} from '../dialogs/fast.js';
import {waterCard} from '../dialogs/water.js';
import {cycleCard, PHASES} from '../dialogs/cycle.js';
import {openDayTarget} from '../dialogs/day-target.js';
import {goldCard, sumNote} from '../dialogs/answer.js';
import {lastFood} from '../last-food.js';
import {view as kept, keepView} from '../view-state.js';

// How the page is shown, on every day and after a reload: the folded groups, the two switches of the energy card, and the day whose
// reminder was put away.
const shown = {folded: new Set(), energyNumbers: false, macrosLeft: false, repeatHidden: null, ...kept.diary};
shown.folded = new Set(shown.folded);
const keepShown = () => keepView({diary: {...shown, folded: [...shown.folded]}});

const round0 = x => Math.round(x || 0);
// Energy totals are whole kcal with a thousands separator, everywhere on the page; one food's energy keeps its decimals below 1,000.
const foodKcal = x => grouped(x, x >= 1000 ? 0 : 2);

// Per-meal summary line: the energy and the grams of protein, carbs and fat in whole numbers, with a dot between them,
// summed over the meal's entries (entry.macros, grams per entry). A macro no entry of the meal reports is left out;
// when only some entries report it, the sum counts those and the title says how many.
const MACRO_KEYS = ['protein', 'carbs', 'fat'];
export function mealSummary(entries) {
  const parts = [grouped(entries.reduce((a, e) => a + (e.energy || 0), 0)) + ' kcal'], gaps = [];
  for (const k of MACRO_KEYS) {
    const known = entries.map(e => e.macros ? e.macros[k] : null).filter(v => typeof v === 'number');
    if (!known.length) continue;
    parts.push(round0(known.reduce((a, v) => a + v, 0)) + ' g ' + k);
    if (known.length < entries.length) gaps.push(k + ' is reported for ' + known.length + ' of ' + entries.length + ' foods');
  }
  return {text: parts.join(' • '), title: gaps.length ? 'Sums count only the foods that report each value: ' + gaps.join('; ') + '.' : null};
}

// What a row is measured against: the grams of the macro split, else the minimum, or the maximum when only that is set.
const rowTarget = row => (row ? row.target ?? row.minimum ?? row.maximum : null);
// Grey below the target, green once it is met (red is for a row above its maximum, barClass).
const barColor = (value, target) => (target && value !== null && value !== undefined && value >= target ? 'fill-green' : 'fill-grey');
function barClass(row, value) {
  if (!row || value === null) return 'fill-grey';
  if (row.status === 'over') return 'fill-red';
  if (row.status === 'within') return 'fill-green';
  return 'fill-grey';
}

const isShown = (view, id) => id === 'net_carbs' || (view.settings.visible_nutrients[id] ?? NUTRIENT.get(id)?.visible ?? false);
// The target of a row and, for its percent, where it comes from. The bars of the energy card use the same.
function rowBasis(row) {
  const target = rowTarget(row);
  if (!target) return {target: null, text: ''};
  return {target, text: 'of the ' + (row.target !== null ? 'macro target' : row.minimum !== null ? 'minimum' : 'maximum') + ', ' + grouped(target, 1) + ' ' + row.unit};
}

// The share of the day's energy from foods that do not report a nutrient; net carbs have none (nutrition.js).
const lackingIn = (view, id) => view.totals.lacking?.[id] || 0;

// One nutrient table row: name, amount, % bar, percent (4 cells, like the reference).
function nutrientRow(spec, view, rows) {
  const total = view.totals.nutrients, absent = view.totals.missing[spec.id] || 0;
  let value, target = null, row = null, color = 'fill-grey', basis = '';
  if (spec.id === 'energy') {
    value = view.energy.consumed; target = view.energy.target; color = barColor(value, target);
    basis = target ? 'of the energy target, ' + grouped(target) + ' kcal' : '';
  } else {
    row = rows.get(spec.id) || null; value = spec.id === 'net_carbs' ? netCarbs(id => total[id]) : total[spec.id]; color = barClass(row, value);
    ({target, text: basis} = rowBasis(row));
  }
  // No food reports it, or those that do add up to nothing while others say nothing: there is no total to measure, so no percent either.
  const written = value === null || value === undefined ? 'n/a' : atLeast((spec.id === 'energy' ? grouped(value) : num(value, 1, 1)) + ' ' + nutrientUnit(spec.id), lackingIn(view, spec.id));
  const name = h('td', {class: 'n-name' + (spec.indent ? ' indent-' + spec.indent : '')}, h('span', {class: 'n-label'}, nutrientName(spec.id)));
  if (row && row.set_by === 'professional') name.append(icon('professional', 'icon tiny-icon', 'Set by a professional'));
  if (row && row.override) name.append(h('span', {class: 'badge badge-override'}, 'override'));
  const amount = h('td', {class: 'n-amount', title: absent && value !== null ? absent + ' of ' + view.totals.entries + ' foods do not report it, or only in part' : null}, written);
  const p = target && written !== 'n/a' ? pct(value, target) : null;
  const barCell = h('td', {class: 'n-bar'}, p === null ? h('span', {class: 'dashes'}, '–   –   –   –') : bar(p / 100, color));
  const pctCell = h('td', {class: 'n-pct', title: p === null ? null : grouped(p) + '% ' + basis, dataset: {basis: basis.split(',')[0]}}, p === null ? '' : grouped(p) + '%');
  return h('tr', {class: 'n-row', dataset: {nutrient: spec.id, status: row ? row.status : 'unset'}}, name, amount, barCell, pctCell);
}

function nutrientTables(view) {
  const rows = new Map(view.targets.rows.map(r => [r.nutrient, r]));
  const table = g => h('section', {class: 'ngroup', dataset: {group: g.id}},
    h('h3', {class: 'ngroup-head'}, g.name),
    h('table', {class: 'ntable'}, h('tbody', {}, g.rows.filter(spec => spec.derived || isShown(view, spec.id)).map(spec => nutrientRow(spec, view, rows)))));
  const left = NUTRIENT_GROUPS.filter(g => ['general', 'carbohydrates', 'lipids', 'protein'].includes(g.id)).map(table);
  const right = NUTRIENT_GROUPS.filter(g => ['vitamins', 'minerals'].includes(g.id)).map(table);
  return h('div', {class: 'ntables'}, h('div', {class: 'ncol'}, left), h('div', {class: 'ncol'}, right));
}

function highlights(view) {
  const rows = new Map(view.targets.rows.map(r => [r.nutrient, r]));
  return h('div', {class: 'highlights'}, view.settings.highlighted.map(id => {
    const label = nutrientName(id).replace(/^Vitamin /, 'Vit. ').replace(/ \(.*\)$/, '');
    const row = rows.get(id), sum = view.totals.nutrients[id], value = sum === 0 && atLeast('0', lackingIn(view, id)) === 'n/a' ? null : sum, target = rowTarget(row), p = target && (value !== null || !view.totals.entries) ? pct(value || 0, target) : null;
    const color = !row || p === null ? 'ring-grey' : row.status === 'over' ? 'ring-red' : row.status === 'within' ? 'ring-green' : 'ring-amber';
    return ring({size: 72, stroke: 6, fraction: p === null ? 0 : p / 100, color, value: p === null ? '–' : grouped(p) + '%', label,
      title: nutrientName(id) + ': ' + (p !== null ? grouped(p) + '% of target' : target ? 'not reported by the foods of this day' : 'no target')});
  }));
}

function nutritionScore(view) {
  // Without food there is nothing to judge: a day at 0 is not "below its sodium maximum".
  if (!view.totals.entries) {
    return h('div', {class: 'score-row'}, ring({size: 78, stroke: 7, value: '–', label: 'Targets met'}),
      h('div', {class: 'score-box'}, h('p', {class: 'score-title'}, 'No food is logged on this day'),
        h('p', {class: 'score-text'}, 'The targets are checked as soon as the day has a food.'),
        lastFood(view.date, day => ['The last day with food is ', link('/diary/' + day, {}, dateMedium(day)), '.'], 'score-text')));
  }
  // Only the nutrients the tables below show, and only those the day's foods report.
  const shown = view.targets.rows.filter(r => isShown(view, r.nutrient));
  const judged = shown.filter(r => r.status !== 'unset' && r.status !== 'not_reported');
  const met = judged.filter(r => r.status === 'within').length;
  const p = judged.length ? Math.round(met / judged.length * 100) : null;
  const notAvailable = shown.filter(r => r.value === null).length;
  const about = (judged.length ? met + ' of ' + judged.length + ' nutrient targets met. ' : 'No nutrient targets apply to this day. ') + 'A target counts as met when the day’s total is inside its minimum and maximum.' +
    (notAvailable ? ' ' + notAvailable + ' nutrients are not reported by any food of this day and are shown as n/a.' : '');
  return h('div', {class: 'score-row'},
    h('div', {class: 'score-all', title: about}, ring({size: 78, stroke: 5, fraction: p === null ? 0 : p / 100, color: 'ring-score', value: p === null ? '–' : p + '%', label: 'All targets', title: about}),
      h('p', {class: 'score-count'}, judged.length ? met + ' of ' + judged.length + ' met' : 'No targets')),
    goldCard({white: true, picture: 'gold-scores', title: 'More scores with Gold', text: 'Gold shows every nutrition score. Here you get one for all your targets, and one for each area below.'}));
}

// The three rings: what was eaten (split by macro), what is burned (split by source), and what is left of the target or
// the balance between the two, as chosen in Display Settings. The switch shows the same numbers as a list.
// Scores of nutrient groups (bone health, electrolytes, ...) and the ratios between nutrients, from reports.scoresFor.
function groupScores(view) {
  const scores = view.analysis.scores, none = view.totals.entries ? scores.filter(s => s.score === null).length : 0;
  return [h('div', {class: 'highlights group-scores'}, scores.map(s => ring({size: 72, stroke: 6, fraction: s.score === null ? 0 : s.score / 100,
    color: s.score === null ? 'ring-grey' : s.score >= 80 ? 'ring-green' : s.score >= 50 ? 'ring-amber' : 'ring-red', value: s.score === null ? '–' : s.score + '%', label: s.name,
    title: s.name + ': ' + s.nutrients.map(nutrientName).join(', ')}))),
    none ? h('p', {class: 'form-note'}, (none === scores.length ? 'No score for this day: ' : 'A dash instead of a score: ') + 'at least half of the day’s foods must report the vitamins and minerals of an area. A custom food often lists only its energy and macros.') : null];
}
function balances(view) {
  return h('div', {class: 'balances'}, view.analysis.balances.map(b => h('div', {class: 'balance', dataset: {balance: b.id}, title: b.note},
    h('div', {class: 'balance-line'}, h('span', {}, b.name), h('strong', {title: b.missing ? b.missing + ' of ' + b.foods + ' foods do not report all of it' : null}, b.value === null ? 'n/a' : atLeast(num(b.value, 1) + (b.unit ? (b.unit === '%' ? '' : ' ') + b.unit : ''), b.lower_bound ? b.lacking : 0))),
    b.value === null ? h('span', {class: 'balance-track'}) : scale(b))));
}
// Where a value sits between the ends of its scale, with the usual range marked.
function scale(b) {
  const at = v => Math.max(0, Math.min(100, (v - b.scale_min) / (b.scale_max - b.scale_min) * 100));
  const good = h('span', {class: 'balance-good'}), mark = h('span', {class: 'balance-mark'});
  if (b.low !== null || b.high !== null) { const from = at(b.low ?? b.scale_min), to = at(b.high ?? b.scale_max); good.style.left = from + '%'; good.style.width = Math.max(0, to - from) + '%'; }
  mark.style.left = at(b.value) + '%';
  return h('div', {class: 'balance-track'}, good, mark);
}

function energyCard(view) {
  const e = view.energy, x = view.expenditure, m = view.macros, target = e.target;
  // What the energy comes from, in whole kcal that add up to it. The last part can be below 0; a ring cannot show that.
  const PART = {protein: 'ring-protein', carbs: 'ring-carbs', net_carbs: 'ring-carbs', fat: 'ring-fat', alcohol: 'ring-alcohol'};
  const parts = e.parts.map(p => ({label: p.id === 'other' ? 'Other' : p.name, kcal: p.kcal, color: PART[p.id] || 'ring-rest', note: p.id === 'other' ? 'What the foods’ own energy values differ by from the usual energy of a gram of each macro' : null}));
  const drawn = parts.filter(p => p.kcal > 0), sum = drawn.reduce((a, p) => a + p.kcal, 0);
  const burned = [['Resting (BMR)', x.bmr, 'ring-bmr'], ['Baseline activity', x.baseline, 'ring-baseline'], ['Exercise', x.exercise, 'ring-exercise'], ['Digestion (TEF)', x.tef, 'ring-tef']]
    .filter(([, v]) => v);
  const balance = view.settings.energy.third_ring === 'balance', left = balance ? e.balance : e.remaining;
  const third = ring({fraction: left === null ? 0 : balance ? Math.min(1, Math.abs(left) / (x.total || 1)) : target && left > 0 ? left / target : 0,
    color: left !== null && left < 0 ? 'ring-red' : 'ring-green', value: left === null ? '–' : grouped(Math.abs(left)), unit: left === null ? '' : 'kcal',
    label: left === null ? (balance ? 'Balance' : 'Remaining') : balance ? (left < 0 ? 'Surplus' : 'Deficit') : left < 0 ? 'Over target' : 'Remaining'});
  const rings = h('div', {class: 'energy-rings'},
    ring({fraction: e.consumed > 0 ? 1 : 0, segments: drawn.map(p => ({fraction: p.kcal / sum, color: p.color})), color: 'ring-energy', value: grouped(e.consumed), unit: 'kcal', label: 'Consumed'}),
    ring({fraction: x.total ? 1 : 0, segments: x.total ? burned.map(([, v, color]) => ({fraction: v / x.total, color})) : [], color: 'ring-bmr',
      value: x.total === null ? '–' : grouped(x.total), unit: x.total === null ? '' : 'kcal', label: 'Expenditure'}),
    third);
  // A macro without a split has the nutrient's own target, as in the tables below. Net carbs have a target only with a split; without
  // one the target is for carbs, so the card shows carbs then.
  const rows = new Map(view.targets.rows.map(r => [r.nutrient, r])), basis = key => rowBasis(rows.get(key) || null);
  const net = m.carbs_as === 'net' && (!!basis('net_carbs').target || !basis('carbs').target);
  const line = (label, value, share, note = null) => h('div', {class: 'energy-line', title: note}, h('span', {}, label), h('strong', {}, value), h('span', {class: 'muted'}, share === null ? '' : share + '%'));
  const list = h('div', {class: 'energy-list', hidden: true},
    h('div', {}, h('h3', {class: 'mini-title'}, 'Consumed'), parts.map(p => line(p.label, (p.kcal < 0 ? '−' : '') + grouped(Math.abs(p.kcal)) + ' kcal', p.kcal > 0 && sum ? pct(p.kcal, Math.round(e.consumed)) : null, p.note)), line('Total', grouped(e.consumed) + ' kcal', null)),
    h('div', {}, h('h3', {class: 'mini-title'}, 'Expenditure'), burned.length ? burned.map(([label, v]) => line(label, grouped(v) + ' kcal', pct(v, x.total)))
      : h('p', {class: 'muted'}, 'Add a weight to work out what you burn.'), x.total === null ? null : line('Total', grouped(x.total) + ' kcal', null)),
    h('div', {}, h('h3', {class: 'mini-title'}, 'Target'), line('Energy target', target === null ? 'Not set' : grouped(target) + ' kcal', null),
      e.remaining === null ? null : line(e.remaining < 0 ? 'Over by' : 'Remaining', grouped(Math.abs(e.remaining)) + ' kcal', null),
      e.balance === null ? null : line(e.balance < 0 ? 'Above expenditure' : 'Below expenditure', grouped(Math.abs(e.balance)) + ' kcal', null)));
  const swap = h('button', {type: 'button', class: 'link-btn swap-btn', 'aria-label': 'RINGS, show the numbers', title: 'Show the numbers', onclick: () => {
    const numbers = list.hidden; list.hidden = !numbers; rings.hidden = numbers; shown.energyNumbers = numbers; keepShown();
    swap.title = numbers ? 'Show the rings' : 'Show the numbers'; swap.firstChild.textContent = numbers ? 'NUMBERS' : 'RINGS'; swap.setAttribute('aria-label', numbers ? 'NUMBERS, show the rings' : 'RINGS, show the numbers');
  }}, h('span', {}, 'RINGS'), icon('swap'));
  if (shown.energyNumbers) swap.click();
  // The four bars count up from what was eaten, or down from what is left.
  const macroBar = (label, consumed, {target: tgt, text = ''}, unit, color) => {
    const write = x => (unit === 'kcal' ? grouped(x) : num(x, 1));
    if (shown.macrosLeft && tgt) {
      const left = tgt - consumed, share = Math.round(Math.abs(left) / tgt * 100);
      return h('div', {class: 'macro'}, h('div', {class: 'macro-line'}, h('strong', {}, label), h('span', {class: 'macro-val'}, write(Math.abs(left)) + ' ' + unit + (left < 0 ? ' over' : ' left')),
        h('span', {class: 'macro-pct', title: text}, grouped(share) + '%')), bar(left < 0 ? 1 : left / tgt, left < 0 ? 'fill-red' : color));
    }
    const p = tgt ? Math.round(consumed / tgt * 100) : null;
    return h('div', {class: 'macro'},
      h('div', {class: 'macro-line'}, h('strong', {}, label), h('span', {class: 'macro-val'}, write(consumed) + (tgt ? ' / ' + write(tgt) : '') + ' ' + unit),
        h('span', {class: 'macro-pct', title: text}, p === null ? 'No target' : grouped(p) + '%')),
      bar(p === null ? 0 : p / 100, color));
  };
  const bars = h('div', {class: 'macro-bars'}), draw = () => {
    clear(bars, macroBar('Energy', e.consumed, {target}, 'kcal', 'fill-energy'), macroBar('Protein', m.protein.consumed, basis('protein'), 'g', 'fill-protein'),
      macroBar(net ? 'Net Carbs' : 'Carbs', net ? m.carbs.consumed : view.totals.nutrients.carbs || 0, basis(net ? 'net_carbs' : 'carbs'), 'g', 'fill-carbs'), macroBar('Fat', m.fat.consumed, basis('fat'), 'g', 'fill-fat'));
    leftBtn.firstChild.textContent = shown.macrosLeft ? 'REMAINING' : 'CONSUMED';
    leftBtn.title = shown.macrosLeft ? 'Show what you ate' : 'Show what is left'; leftBtn.setAttribute('aria-label', shown.macrosLeft ? 'REMAINING, show what you ate' : 'CONSUMED, show what is left');
  };
  const leftBtn = h('button', {type: 'button', class: 'link-btn swap-btn', onclick: () => { shown.macrosLeft = !shown.macrosLeft; keepShown(); draw(); }}, h('span', {}), icon('swap'));
  draw();
  return h('section', {class: 'card energy-card'},
    h('div', {class: 'energy-left'}, h('div', {class: 'card-head'}, h('h2', {class: 'card-title'}, 'Energy Summary'), swap), rings, list),
    h('div', {class: 'energy-right'}, h('div', {class: 'card-head'}, h('h2', {class: 'card-title'}, 'Targets'), leftBtn), bars));
}

// A small month calendar under the date card; days with food logged carry a dot (from morselog.diary.range). `first` is the
// first day of the week as weekday() counts: 0 is Sunday, 1 is Monday (Display Settings).
function calendar(date, today, go, first, cycle) {
  const box = h('div', {class: 'calendar', hidden: true, role: 'dialog', 'aria-label': 'Choose a day'});
  let month = date.slice(0, 8) + '01';
  const turn = (label, by, pic) => h('button', {type: 'button', class: 'icon-btn', 'aria-label': label, title: label, onclick: () => { month = addMonths(month, by); draw(); }}, icon(pic));
  async function draw() {
    const [from, to] = monthBounds(month);
    const title = h('span', {class: 'cal-title'}, monthYear(month));
    const grid = h('div', {class: 'cal-grid'}, [...'SMTWTFS'].map((_, i, days) => h('span', {class: 'cal-dow'}, days[(i + first) % 7])));
    box.replaceChildren(h('div', {class: 'cal-head'},
      turn('Previous year', -12, 'chevron-first'), turn('Previous month', -1, 'chevron-left'), title, turn('Next month', 1, 'chevron-right'), turn('Next year', 12, 'chevron-last')), grid,
      h('div', {class: 'cal-foot'}, h('span', {class: 'cal-keys'}, h('span', {class: 'cal-key'}, 'Fasting'), cycle ? Object.entries(PHASES).map(([id, name]) => h('span', {class: 'cal-key cal-key-' + id}, name)) : null), h('button', {type: 'button', class: 'link-btn', onclick: () => go(today)}, 'Go to today')));
    for (let i = (weekday(from) - first + 7) % 7; i > 0; i--) grid.append(h('span', {class: 'cal-pad'}));
    const cells = new Map();
    for (let d = from; d <= to; d = addDays(d, 1)) {
      const b = h('button', {type: 'button', class: 'cal-day' + (d === date ? ' is-selected' : '') + (d === today ? ' is-today' : ''),
        'aria-label': dateMedium(d), onclick: () => go(d)}, String(parseDate(d).getUTCDate()));
      cells.set(d, b);
      grid.append(b);
    }
    try {
      const r = await read('diary.range', {from, to});
      for (const day of r.days) {
        const c = cells.get(day.date);
        if (!c) continue;
        if (day.entries) { c.classList.add('has-food'); c.title = day.entries + ' foods · ' + grouped(day.energy) + ' kcal'; }
        if (day.status === 'completed') { c.classList.add('is-complete'); c.title = (c.title ? c.title + ' · ' : '') + 'complete'; }
        if (day.fasting) c.classList.add('has-fast');
        if (day.cycle_phase) { c.classList.add('phase-' + day.cycle_phase); c.title = (c.title ? c.title + ' · ' : '') + PHASES[day.cycle_phase]; }
      }
    } catch (e) {
      box.append(h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e)));
    }
  }
  // Escape closes the open calendar and gives the focus back to the date button that opened it.
  let button = null;
  const onKey = ev => {
    if (!box.isConnected) { document.removeEventListener('keydown', onKey); return; }
    if (ev.key === 'Escape' && !box.hidden && !document.querySelector('dialog[open]')) { ev.preventDefault(); close(); if (button) button.focus(); }
  };
  function close() {
    box.hidden = true;
    box.parentElement?.classList.remove('is-open');
    if (button) button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onKey);
  }
  function toggle() {
    if (!box.hidden) { close(); return; }
    box.hidden = false;
    box.parentElement?.classList.add('is-open');
    if (button) button.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', onKey);
    draw();
  }
  return {box, toggle, close, attach(b) { button = b; }};
}

// Asks to reopen a completed day before a form opens on it; the dashboard asks the same. Resolves to the answer.
export const askReopen = date => confirm({title: 'This day is complete', text: dateMedium(date) + ' is marked complete, so its foods, exercise, water and note are locked. Reopen it and go on?', yes: 'Reopen day'});

export async function diaryPage(ctx) {
  const view = await read('diary.get', ctx.params.date ? {date: ctx.params.date} : {});
  ctx.setAccount(view.account);
  nameMeals(view.settings.diary.groups);
  setNetCarbs(view.settings);
  const date = view.date, today = view.today;
  if (!ctx.params.date) ctx.replace('/diary/' + date + location.search);
  ctx.setToday(today);
  const completed = view.day.status === 'completed';
  const go = d => ctx.navigate('/diary/' + d);
  // One day back or on from the day in the address, which two quick presses may already have moved past the one on the page.
  const turn = by => ev => {
    if (!plainClick(ev)) return;
    ev.preventDefault();
    go(addDays(/^\/diary\/(\d{4}-\d{2}-\d{2})$/.exec(location.pathname)?.[1] || date, by));
  };
  const refresh = () => ctx.refresh();
  // Completing and reopening the day are one small write form, opened with this page's read.
  const dayForm = writeForm();
  const dayError = h('p', {class: 'inline-error', role: 'alert', hidden: true});

  // A completed day takes no food, exercise or note (readings and fasts it does). So the page asks to reopen it before a
  // form opens, not after the form is filled in.
  const reopen = () => dayWrite('days.reopen', 'Day reopened');
  async function onOpenDay(show) {
    if (completed) {
      if (document.querySelector('dialog.modal')) return;
      if (!await askReopen(date)) { ctx.setQuery({}); return; }
      if (!await reopen()) return;
    }
    show();
  }
  const actions = {
    addFood: (meal, extra = {}) => onOpenDay(() => openAddFood({date, meal, refresh, ...extra})),
    biometric: (reading, extra = {}) => openBiometric({date, reading, refresh, ...extra}),
    exercise: (entry, extra = {}) => onOpenDay(() => openExercise({date, entry, refresh, ...extra})),
    fast: fast => openFast({fast, refresh}),
    note: () => onOpenDay(() => openNote({view, refresh})),
    copyMeal: meal => openCopy({view, meal, refresh, go}),
    saveMeal: meal => openSaveMeal({date, meal, refresh}),
    copyDay: () => openCopy({view, refresh, go}),
    // An entry can be looked at on a completed day; its dialog offers to reopen the day.
    entry: e => openEntry({view, entry: e, refresh, reopen: completed ? async () => { if (await reopen()) openEntry({view, entry: e, refresh}); } : null})
  };

  // Resolves to whether the day was changed.
  async function dayWrite(name, label) {
    dayError.hidden = true;
    for (const b of side.querySelectorAll('.day-check')) b.disabled = true;
    try {
      await dayForm.submit(name, {date});
      toast(label);
      await refresh();
      return true;
    } catch (e) {
      dayError.hidden = false;
      dayError.dataset.code = e.code || 'error';
      clear(dayError, errorText(e) + (e.code === 'stale_version' ? ' ' : ''),
        e.code === 'stale_version' ? h('button', {type: 'button', class: 'link-btn', onclick: refresh}, 'Reload and review') : null);
      for (const b of side.querySelectorAll('.day-check')) b.disabled = false;
      dayError.scrollIntoView({block: 'nearest'});       // the button pressed may be the banner's or the menu's
      return false;
    }
  }

  // ---- toolbar ----
  const menu = h('div', {class: 'menu', role: 'menu', hidden: true},
    h('button', {type: 'button', role: 'menuitem', disabled: !view.totals.entries, onclick: () => { menu.hidden = true; actions.copyDay(); }}, icon('copy'),
      h('span', {}, 'Copy this day to…', view.totals.entries ? null : h('span', {class: 'menu-why'}, 'No food is logged on this day'))),
    h('button', {type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; actions.note(); }}, icon('tool-note'), view.day.note ? 'Edit day note' : 'Add day note'),
    h('button', {type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; if (completed) reopen(); else dayWrite('days.complete', 'Day marked complete'); }},
      icon('check'), completed ? 'Reopen day' : 'Mark day complete'));
  const menuBtn = h('button', {type: 'button', class: 'icon-btn day-menu-btn', 'aria-label': 'Day actions', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
    onclick: ev => { ev.stopPropagation(); menu.hidden = !menu.hidden; menuBtn.setAttribute('aria-expanded', String(!menu.hidden)); }}, icon('more-horizontal'));
  // Folds every group, or opens them all again; each group has its own button for the same.
  const foldAll = h('button', {type: 'button', class: 'icon-btn fold-all', onclick: () => {
    const groups = [...diaryCard.querySelectorAll('.meal')], close = groups.some(g => !g.classList.contains('is-folded'));
    for (const g of groups) setFold(g, close);
  }}, icon('chevron-up'));
  const setFold = (el, folded) => {
    const b = el.querySelector('.meal-fold'), name = el.querySelector('.meal-name').textContent;
    el.classList.toggle('is-folded', folded);
    if (folded !== shown.folded.has(el.dataset.meal)) { shown.folded[folded ? 'add' : 'delete'](el.dataset.meal); keepShown(); }
    b.setAttribute('aria-expanded', String(!folded)); b.title = (folded ? 'Open ' : 'Fold ') + name; b.setAttribute('aria-label', b.title);
    nameFoldAll();
  };
  const nameFoldAll = () => {
    const open = [...diaryCard.querySelectorAll('.meal')].some(g => !g.classList.contains('is-folded'));
    foldAll.firstChild.src = '/icons/chevron-' + (open ? 'up' : 'down') + '.svg';
    foldAll.title = open ? 'Fold all groups' : 'Open all groups'; foldAll.setAttribute('aria-label', foldAll.title);
  };
  const foldBtn = () => h('button', {type: 'button', class: 'icon-btn meal-btn meal-fold', onclick: ev => { const g = ev.target.closest('.meal'); setFold(g, !g.classList.contains('is-folded')); }}, icon('chevron-down'));
  const tool = (label, iconName, onclick) => h('button', {type: 'button', class: 'tool', onclick}, icon(iconName, 'tool-icon'), h('span', {}, label));
  const toolbar = h('div', {class: 'diary-toolbar'},
    tool('FOOD', 'tool-food', () => actions.addFood(null)),
    tool('EXERCISE', 'tool-exercise', () => actions.exercise(null)),
    tool('BIOMETRIC', 'tool-biometric', () => actions.biometric(null)),
    tool('NOTE', 'tool-note', () => actions.note()),
    tool('FAST', 'tool-fast', () => actions.fast(null)),
    h('div', {class: 'menu-wrap'}, menuBtn, menu, foldAll));

  // ---- meal groups ----
  const clickable = open => ({role: 'button', tabindex: '0', onclick: open, onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); open(); } }});
  // A reading stands under Biometrics, or in the group it was given, after the foods.
  const bioRow = b => h('div', {class: 'entry entry-bio', dataset: {readingId: b.id}, 'aria-label': 'Edit ' + readingName(b) + ' reading', ...clickable(() => actions.biometric(b))},
    icon(readingIcon(b), 'food-icon'), h('span', {class: 'e-name'}, readingName(b), b.source === 'device' ? h('span', {class: 'badge badge-info'}, b.device_label || 'device') : null),
    h('span', {class: 'e-bio'}, readingText(b)), h('span', {class: 'e-time'}, time(b.taken_at)));
  const readingsIn = id => view.biometrics.filter(b => b.group === id);
  const meals = MEALS.filter(meal => meal.id !== 'uncategorized' || view.settings.diary.show_uncategorized || view.meals.uncategorized.length || readingsIn('uncategorized').length).map(meal => {
    const entries = view.meals[meal.id], sum = mealSummary(entries), name = meal.name;
    return h('section', {class: 'meal', dataset: {meal: meal.id}},
      h('div', {class: 'meal-head'},
        h('h3', {class: 'meal-name'}, name),
        entries.length && view.settings.diary.show_macros ? h('span', {class: 'meal-sum', title: sum.title}, sum.text) : h('span', {class: 'meal-sum'}, entries.length ? sum.text.split(' • ')[0] : ''),
        h('button', {type: 'button', class: 'icon-btn meal-btn', 'aria-label': 'Add food to ' + name, title: 'Add food to ' + name, onclick: () => actions.addFood(meal.id)}, icon('plus')),
        entries.length ? h('button', {type: 'button', class: 'icon-btn meal-btn', 'aria-label': 'Save ' + name + ' as a meal', title: 'Save ' + name + ' as a meal', onclick: () => actions.saveMeal(meal.id)}, icon('saved-meal')) : h('span', {class: 'meal-btn'}),
        entries.length ? h('button', {type: 'button', class: 'icon-btn meal-btn', 'aria-label': 'Copy ' + name, title: 'Copy ' + name + ' to another day',
          onclick: () => actions.copyMeal(meal.id)}, icon('copy')) : h('span', {class: 'meal-btn'}), foldBtn()),
      h('div', {class: 'meal-items'}, entries.length ? entries.map(e => {
        const row = h('div', {class: 'entry', role: 'button', tabindex: '0', dataset: {entryId: e.id}, 'aria-label': 'Edit ' + foodName(e.food.name),
          onclick: () => actions.entry(e), onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); actions.entry(e); } }},
        icon(foodIcon(e.food), 'food-icon'),
        h('span', {class: 'e-name', title: e.food.name}, foodName(e.food.name),
          e.catalog_corrected ? h('span', {class: 'badge badge-info', title: 'This food’s data was corrected later; this entry keeps the values it was logged with.'}, 'older data') : null,
          e.food.status === 'archived' ? h('span', {class: 'badge'}, 'archived') : null),
        h('span', {class: 'e-amount'}, num(e.amount, 2)),
        h('span', {class: 'e-unit'}, unitText(e.unit, e.grams, e.amount), e.time ? h('span', {class: 'e-at'}, clockText(e.time)) : null),
        h('span', {class: 'e-energy'}, e.energy === null ? 'n/a' : foodKcal(e.energy)),
        h('span', {class: 'e-kcal'}, 'kcal'));
        return row;
      }) : null, readingsIn(meal.id).map(bioRow)));
  });

  // A group of rows under the meals: exercise, biometrics, fasts.
  const extra = (id, title, iconName, rows, total) => rows.length ? h('section', {class: 'meal meal-extra', dataset: {meal: id}},
    h('div', {class: 'meal-head'}, icon(iconName, 'meal-icon'), h('h3', {class: 'meal-name'}, title), total ? h('span', {class: 'meal-sum'}, total) : h('span', {class: 'spacer'}), foldBtn()),
    h('div', {class: 'meal-items'}, rows)) : null;
  const exerciseRows = extra('exercise', 'Exercise', 'tool-exercise', view.exercise.map(x => h('div', {class: 'entry', dataset: {exerciseId: x.id}, 'aria-label': 'Edit ' + x.name, ...clickable(() => actions.exercise(x))},
    icon(exerciseIcon(x), 'food-icon'), h('span', {class: 'e-name', title: x.name}, x.name), h('span', {class: 'e-amount'}, num(x.minutes)), h('span', {class: 'e-unit'}, x.minutes === 1 ? 'minute' : 'minutes'),
    h('span', {class: 'e-energy', title: x.kcal === null ? 'No weight is known for this day' : null}, x.kcal === null ? 'n/a' : '−' + grouped(x.kcal)), h('span', {class: 'e-kcal'}, 'kcal'))), view.energy.exercise ? '−' + grouped(view.energy.exercise) + ' kcal' : '');
  const bioRows = extra('biometrics', 'Biometrics', 'tool-biometric', view.biometrics.filter(b => !b.group).map(bioRow));
  // A fast that began on another day says which one.
  const ahead = f => localParts(f.start_at).date > today;
  const began = f => { const on = localParts(f.start_at).date; return (on === date ? '' : dateShort(on) + ', ') + time(f.start_at); };
  const fastRows = extra('fasts', 'Fasts', 'tool-fast', view.fasts.map(f => h('div', {class: 'entry entry-bio entry-fast', dataset: {fastId: f.id}, 'aria-label': 'Edit fast', ...clickable(() => actions.fast(f))},
    icon('tool-fast', 'food-icon'), h('span', {class: 'e-name'}, (f.end_at ? 'Fast, ' : ahead(f) ? 'Scheduled fast, ' : 'Fast in progress, ') + planName(f)),
    h('span', {class: 'e-bio'}, hoursText(f.hours) + ' of ' + hoursText(f.goal_hours)), h('span', {class: 'e-time'}, began(f)))));
  const noteRow = view.day.note ? h('section', {class: 'meal meal-extra', dataset: {meal: 'note'}},
    h('div', {class: 'meal-head'}, icon('tool-note', 'meal-icon'), h('h3', {class: 'meal-name'}, 'Note'), h('span', {class: 'spacer'}), foldBtn()),
    h('div', {class: 'meal-items'}, h('div', {class: 'entry entry-note', role: 'button', tabindex: '0', 'aria-label': 'Edit day note',
      onclick: () => actions.note(), onkeydown: ev => { if (ev.key === 'Enter') actions.note(); }}, h('span', {class: 'note-text'}, view.day.note)))) : null;

  const banner = completed ? h('div', {class: 'banner banner-done', role: 'status'}, icon('lock', 'icon inline-icon'),
    h('span', {}, 'This day is marked complete. Reopen it to change its foods, exercise, water or note, or to copy into it.'),
    h('button', {type: 'button', class: 'btn btn-small', onclick: reopen}, 'Reopen day')) : null;

  // Repeating items due on this day and not logged yet.
  const due = view.repeats_due, repeatForm = writeForm();
  const repeatBanner = due.length && !completed && shown.repeatHidden !== date ? h('div', {class: 'banner banner-repeat', role: 'status'}, icon('repeat', 'icon inline-icon'),
    h('span', {title: due.map(x => foodName(x.food.name)).join(', ')}, due.length === 1 ? '1 repeating item is due on this day.' : due.length + ' repeating items are due on this day.'),
    h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-small', onclick: async ev => {
      ev.target.disabled = true;
      try { const r = await repeatForm.submit('repeats.log', {date}); toast(r.entries.length === 1 ? '1 item logged' : r.entries.length + ' items logged'); await refresh(); }
      catch (e) { toast(errorText(e)); await refresh(); }
    }}, due.length === 1 ? 'Log item' : 'Log items'),
    h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Hide this reminder', title: 'Hide this reminder', onclick: () => { shown.repeatHidden = date; keepShown(); repeatBanner.remove(); }}, icon('close'))) : null;

  const diaryCard = h('section', {class: 'card diary-card', 'aria-label': 'Food diary'}, toolbar, banner, repeatBanner,
    h('div', {class: 'diary-cols', 'aria-hidden': 'true'}, h('span', {class: 'c-desc'}, 'Description'), h('span', {class: 'c-amount'}, 'Amount'),
      h('span', {class: 'c-unit'}, 'Unit'), h('span', {class: 'c-energy'}, 'Energy')),
    h('div', {class: 'meals'}, meals, exerciseRows, bioRows, fastRows, noteRow));
  for (const g of diaryCard.querySelectorAll('.meal')) setFold(g, shown.folded.has(g.dataset.meal));

  // ---- nutrient targets ----
  const nutrientsCard = h('section', {class: 'card nutrients-card'},
    h('div', {class: 'card-head'}, h('h2', {class: 'card-title card-title-lg'}, 'Nutrient Targets'),
      h('div', {class: 'card-links'}, link('/foods/suggest?date=' + date, {class: 'link-btn'}, icon('nav-suggest', 'icon inline-icon'), 'SUGGEST FOOD'),
        link('/targets', {class: 'link-btn'}, icon('edit', 'icon inline-icon'), 'EDIT TARGETS'))),
    h('h3', {class: 'sub-title'}, 'Nutrition Scores'), nutritionScore(view),
    h('h3', {class: 'sub-title'}, 'Scores by Area'), groupScores(view),
    h('h3', {class: 'sub-title'}, 'Highlighted Nutrients'), highlights(view),
    nutrientTables(view),
    h('h3', {class: 'sub-title'}, 'Nutrient Balances'), balances(view),
    h('p', {class: 'footnote'}, sumNote(), ' Bars show the day’s total against the minimum target, or against the maximum when only a maximum is set. ',
      'With a macro split, the three macros are measured against its grams, as in the energy card above. Point at a percent to see its basis.'));

  // ---- right column ----
  const cal = calendar(date, today, go, view.settings.diary.start_week_on === 'mon' ? 1 : 0, !!view.cycle);
  const dateBtn = h('button', {type: 'button', class: 'date-btn', 'aria-label': 'Choose a day, ' + dateMedium(date), 'aria-expanded': 'false', 'aria-haspopup': 'dialog', onclick: ev => { ev.stopPropagation(); cal.toggle(); }},
    h('span', {class: 'date-label'}, dateNoYear(date)), date === today ? h('span', {class: 'date-today'}, 'Today') : null);
  const calBtn = h('button', {type: 'button', class: 'icon-btn cal-btn', 'aria-label': 'Calendar', title: 'Calendar', onclick: ev => { ev.stopPropagation(); cal.toggle(); }}, icon('chevron-down'));
  cal.attach(dateBtn);
  const versionRow = view.targets.version_id ? 'your targets since ' + dateDay(view.targets.effective_from) : 'the defaults for your profile';
  const plan = view.targets.plan;
  const professional = view.targets.rows.some(r => r.set_by === 'professional');
  // The check mark completes the day, or opens a completed one again.
  const checkText = completed ? 'Reopen day' : 'Mark day complete';
  const side = h('div', {class: 'diary-side'},
    h('div', {class: 'side-card date-card'},
      h('div', {class: 'date-row'},
        link('/diary/' + addDays(date, -1), {onclick: turn(-1), class: 'icon-btn', 'aria-label': 'Previous day', title: 'Previous day'}, icon('chevron-left')),
        dateBtn,
        link('/diary/' + addDays(date, 1), {onclick: turn(1), class: 'icon-btn', 'aria-label': 'Next day', title: 'Next day'}, icon('chevron-right')),
        h('span', {class: 'spacer'}), completed ? h('strong', {class: 'day-done'}, 'Completed') : null,
        h('button', {type: 'button', class: 'icon-btn day-check', 'aria-pressed': String(completed), 'aria-label': checkText, title: checkText, onclick: () => (completed ? reopen() : dayWrite('days.complete', 'Day marked complete'))},
          icon(completed ? 'check-circle-on' : 'check-circle')),
        calBtn),
      dayError, cal.box),
    h('button', {type: 'button', class: 'side-card target-card', onclick: () => openDayTarget({view, refresh})}, icon('bars', 'icon'),
      h('span', {class: 'target-card-text'}, h('strong', {}, 'TARGETS FOR THIS DAY'),
        h('span', {}, weekdayShort(date) + ' – ' + (plan ? plan.name + (plan.source === 'day' ? ', this day only' : ', from your schedule') : versionRow)), professional ? h('small', {}, 'Includes a limit set by a professional') : null)),
    cycleCard({cycle: view.cycle, date, refresh}),
    waterCard({water: view.water, date, refresh, locked: completed, total: {ml: view.totals.nutrients.water, target_ml: view.targets.rows.find(r => r.nutrient === 'water')?.minimum ?? null}}));

  // The page has no visible title (neither has the reference); a visually hidden one names it for screen readers
  // and for agents that read the page's headings.
  const node = h('div', {class: 'diary-page', dataset: {date}},
    h('h1', {class: 'visually-hidden'}, 'Diary, ' + dateMedium(date)),
    h('div', {class: 'diary-grid'}, h('div', {class: 'diary-main'}, diaryCard, energyCard(view), nutrientsCard), side));
  node.addEventListener('click', () => { if (!menu.hidden) { menu.hidden = true; menuBtn.setAttribute('aria-expanded', 'false'); } });

  return {
    title: 'Diary · ' + dateMedium(date), nav: 'diary', node, view,
    // Dialog state lives in the query (?add=food&q=…, ?add=biometric&tab=…&q=…&kind=…), so a reload or a direct visit
    // reopens it.
    after() {
      const q = ctx.query;
      if (document.querySelector('dialog.modal')) return;
      if (q.get('add') === 'food') actions.addFood(q.get('meal'), {query: q.get('q') || '', scope: q.get('scope') || 'all', filter: q.get('fn') ? {nutrient: q.get('fn'), op: q.get('fop') || 'lt', value: q.get('fv') || '', per: q.get('fper') || 'serving'} : null, more: q.get('more') === '1'});
      else if (q.get('add') === 'exercise') actions.exercise(null, {tab: q.get('tab'), query: q.get('q') || '', heading: q.get('heading'), code: q.get('code')});
      else if (q.get('add') === 'biometric') actions.biometric(null, {kind: q.get('kind'), tab: q.get('tab'), query: q.get('q') || ''});
    }
  };
}
