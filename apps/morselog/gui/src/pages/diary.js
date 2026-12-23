// The diary page (/diary/YYYY-MM-DD): toolbar, meal groups with per-meal summaries, biometric and note rows,
// a date picker and day status on the right, the energy summary with rings and macro bars, and the nutrient
// targets with highlighted nutrients and the six nutrient tables. Everything comes from morselog.diary.get.
import {h, icon, link, clear} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {ring, bar} from '../charts.js';
import {MEALS, NUTRIENT, NUTRIENT_GROUPS, HIGHLIGHTED, DAY_STATUS, LATER, NOT_OFFERED, reason, foodIcon, nutrientName, nutrientUnit, errorText, BIO_KINDS, GLUCOSE_CONTEXT} from '../meta.js';
import {dateMedium, dateNoYear, dateDay, addDays, num, grouped, pct, foodName, unitText, time, monthBounds, addMonths, parseDate, monthYear, weekday} from '../format.js';
import {toast} from '../dialog.js';
import {openAddFood} from '../dialogs/add-food.js';
import {openEntry} from '../dialogs/entry.js';
import {openCopy} from '../dialogs/copy.js';
import {openNote} from '../dialogs/note.js';
import {openBiometric} from '../dialogs/biometric.js';

const round0 = x => Math.round(x || 0);

// Per-meal summary line, as the reference shows it: "339 kcal • 10 g protein • 59 g carbs • 5 g fat", whole numbers,
// summed over the meal's entries (entry.macros, grams per entry). A macro no entry of the meal reports is left out;
// when only some entries report it, the sum counts those and the title says how many.
const MACRO_KEYS = ['protein', 'carbs', 'fat'];
export function mealSummary(entries) {
  const parts = [round0(entries.reduce((a, e) => a + (e.energy || 0), 0)) + ' kcal'], gaps = [];
  for (const k of MACRO_KEYS) {
    const known = entries.map(e => e.macros ? e.macros[k] : null).filter(v => typeof v === 'number');
    if (!known.length) continue;
    parts.push(round0(known.reduce((a, v) => a + v, 0)) + ' g ' + k);
    if (known.length < entries.length) gaps.push(k + ' is reported for ' + known.length + ' of ' + entries.length + ' foods');
  }
  return {text: parts.join(' • '), title: gaps.length ? 'Sums count only the foods that report each value: ' + gaps.join('; ') + '.' : null};
}

function rowTarget(row) {
  if (!row) return null;
  return row.minimum !== null && row.minimum !== undefined ? row.minimum : row.maximum;
}
function barClass(row, value) {
  if (!row || value === null) return 'fill-grey';
  if (row.status === 'over') return 'fill-red';
  if (row.status === 'within') return 'fill-green';
  return 'fill-grey';
}

// What a row's percent is measured against. Protein, carbs and fat use the macro split's grams when one is set, the
// same basis as the bars of the energy card, so the two never show different percents for one nutrient. Every
// other row uses its minimum, or its maximum when only a maximum is set.
const MACRO_ROWS = new Set(['protein', 'carbs', 'fat']);
function rowBasis(spec, view, row) {
  const macro = MACRO_ROWS.has(spec.id) && view.macros[spec.id] ? view.macros[spec.id].target : null;
  if (typeof macro === 'number' && macro > 0) return {target: macro, text: 'of the macro target, ' + num(macro, 1) + ' g'};
  const target = rowTarget(row);
  if (!target) return {target: null, text: ''};
  const side = row.minimum !== null && row.minimum !== undefined ? 'minimum' : 'maximum';
  return {target, text: 'of the ' + side + ', ' + grouped(target, 1) + ' ' + nutrientUnit(spec.id)};
}

// One nutrient table row: name, amount, % bar, percent (4 cells, like the reference).
function nutrientRow(spec, view, rows) {
  const total = view.totals.nutrients, missing = view.totals.missing;
  let value, target = null, row = null, color = 'fill-grey', basis = '';
  if (spec.id === 'energy') {
    value = view.energy.consumed; target = view.energy.target; color = 'fill-amber';
    basis = target ? 'of the energy target, ' + grouped(target) + ' kcal' : '';
  } else if (spec.id === 'net_carbs') {
    value = total.carbs === null || total.fiber === null ? null : Math.max(0, total.carbs - total.fiber);
  } else {
    row = rows.get(spec.id) || null; value = total[spec.id]; color = barClass(row, value);
    ({target, text: basis} = rowBasis(spec, view, row));
  }
  const absent = spec.id === 'net_carbs' ? Math.max(missing.carbs || 0, missing.fiber || 0) : (missing[spec.id] || 0);
  const name = h('td', {class: 'n-name' + (spec.indent ? ' indent-' + spec.indent : '')}, h('span', {class: 'n-label'}, nutrientName(spec.id)));
  if (row && row.set_by === 'professional') name.append(icon('professional', 'icon tiny-icon', 'Set by a professional'));
  if (row && row.override) name.append(h('span', {class: 'badge badge-override'}, 'override'));
  if (absent && view.totals.entries) name.append(h('span', {class: 'na', title: 'Not reported for ' + absent + ' of ' + view.totals.entries + ' foods'}, absent + ' n/a'));
  const amount = h('td', {class: 'n-amount'}, value === null || value === undefined ? 'n/a' : num(value, 1, 1) + ' ' + nutrientUnit(spec.id));
  // No food reports it: there is no total to measure, so no percent either (never 0%).
  const p = target && value !== null && value !== undefined ? pct(value, target) : null;
  const barCell = h('td', {class: 'n-bar'}, p === null ? h('span', {class: 'dashes'}, '–   –   –   –') : bar(p / 100, color));
  const pctCell = h('td', {class: 'n-pct', title: p === null ? null : p + '% ' + basis, dataset: {basis: basis.split(',')[0]}}, p === null ? '' : p + '%');
  return h('tr', {class: 'n-row', dataset: {nutrient: spec.id, status: row ? row.status : 'unset'}}, name, amount, barCell, pctCell);
}

function nutrientTables(view) {
  const rows = new Map(view.targets.rows.map(r => [r.nutrient, r]));
  const table = g => h('section', {class: 'ngroup', dataset: {group: g.id}},
    h('h3', {class: 'ngroup-head'}, g.name),
    h('table', {class: 'ntable'}, h('tbody', {}, g.rows.filter(spec => spec.visible).map(spec => nutrientRow(spec, view, rows)))));
  const left = NUTRIENT_GROUPS.filter(g => ['general', 'carbohydrates', 'lipids', 'protein'].includes(g.id)).map(table);
  const right = NUTRIENT_GROUPS.filter(g => ['vitamins', 'minerals'].includes(g.id)).map(table);
  return h('div', {class: 'ntables'}, h('div', {class: 'ncol'}, left), h('div', {class: 'ncol'}, right));
}

function highlights(view) {
  const rows = new Map(view.targets.rows.map(r => [r.nutrient, r]));
  return h('div', {class: 'highlights'}, HIGHLIGHTED.map(([id, label]) => {
    const row = rows.get(id), value = view.totals.nutrients[id], target = rowTarget(row), p = target ? pct(value || 0, target) : null;
    const color = !row || p === null ? 'ring-grey' : row.status === 'over' ? 'ring-red' : row.status === 'within' ? 'ring-green' : 'ring-amber';
    return ring({size: 72, stroke: 6, fraction: p === null ? 0 : p / 100, color, value: p === null ? '–' : p + '%', label,
      title: nutrientName(id) + ': ' + (p === null ? 'no target' : p + '% of target')});
  }));
}

function nutritionScore(view) {
  // Only the nutrients the tables below show, and only those the day's foods report.
  const shown = view.targets.rows.filter(r => NUTRIENT.get(r.nutrient)?.visible);
  const judged = shown.filter(r => r.status !== 'unset' && r.status !== 'not_reported');
  const met = judged.filter(r => r.status === 'within').length;
  const p = judged.length ? Math.round(met / judged.length * 100) : null;
  const notAvailable = shown.filter(r => r.value === null).length;
  return h('div', {class: 'score-row'},
    ring({size: 78, stroke: 7, fraction: p === null ? 0 : p / 100, color: 'ring-teal', value: p === null ? '–' : p + '%', label: 'Targets met'}),
    h('div', {class: 'score-box'},
      h('p', {class: 'score-title'}, judged.length ? met + ' of ' + judged.length + ' nutrient targets met' : 'No nutrient targets apply to this day'),
      h('p', {class: 'score-text'}, 'A target counts as met when the day’s total is inside its minimum and maximum. ' +
        (notAvailable ? notAvailable + ' nutrients are not reported by any food logged today and are shown as n/a.' :
          'Totals count only the foods that report each nutrient.'))));
}

function energyCard(view) {
  const e = view.energy, target = e.target;
  const consumedPct = target ? e.consumed / target : 0;
  const remaining = e.remaining;
  const macroBar = (label, consumed, tgt, unit, color) => {
    const p = tgt ? Math.round(consumed / tgt * 100) : null;
    return h('div', {class: 'macro'},
      h('div', {class: 'macro-line'}, h('strong', {}, label), h('span', {class: 'macro-val'}, num(consumed, 1) + (tgt ? ' / ' + num(tgt, 1) : '') + ' ' + unit),
        h('span', {class: 'macro-pct'}, p === null ? 'No target' : p + '%')),
      bar(p === null ? 0 : p / 100, color));
  };
  const m = view.macros;
  return h('section', {class: 'card energy-card'},
    h('div', {class: 'energy-left'},
      h('h2', {class: 'card-title'}, 'Day’s Energy'),
      h('div', {class: 'energy-rings'},
        ring({fraction: consumedPct, color: 'ring-amber', value: grouped(e.consumed), unit: 'kcal', label: 'Consumed'}),
        ring({fraction: target ? 1 : 0, color: 'ring-teal', value: target ? grouped(target) : '–', unit: target ? 'kcal' : '', label: 'Target'}),
        ring({fraction: target && remaining > 0 ? remaining / target : 0, color: remaining < 0 ? 'ring-red' : 'ring-green',
          value: remaining === null ? '–' : grouped(Math.abs(remaining)), unit: remaining === null ? '' : 'kcal', label: remaining !== null && remaining < 0 ? 'Over target' : 'Remaining'}))),
    h('div', {class: 'energy-right'},
      h('h2', {class: 'card-title'}, 'Targets'),
      macroBar('Energy', e.consumed, target, 'kcal', 'fill-amber'),
      macroBar('Protein', m.protein.consumed, m.protein.target, 'g', 'fill-blue'),
      macroBar('Carbs', m.carbs.consumed, m.carbs.target, 'g', 'fill-teal'),
      macroBar('Fat', m.fat.consumed, m.fat.target, 'g', 'fill-pink')));
}

function bioText(b) {
  const v = b.values;
  if (b.kind === 'weight') return num(v.weight, 1) + ' ' + b.unit;
  if (b.kind === 'blood_pressure') return v.systolic + '/' + v.diastolic + ' mmHg' + (v.pulse ? ' · pulse ' + v.pulse + ' bpm' : '');
  const ctx = GLUCOSE_CONTEXT.find(([id]) => id === b.context);
  return num(v.glucose, 1) + ' ' + b.unit + (ctx ? ' · ' + ctx[1].toLowerCase() : '');
}

// A small month calendar under the date card; days with food logged carry a dot (from morselog.diary.range).
function calendar(date, today, go) {
  const box = h('div', {class: 'calendar', hidden: true, role: 'dialog', 'aria-label': 'Choose a day'});
  let month = date.slice(0, 8) + '01';
  async function draw() {
    const [from, to] = monthBounds(month);
    const title = h('span', {class: 'cal-title'}, monthYear(month));
    const grid = h('div', {class: 'cal-grid'}, ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(d => h('span', {class: 'cal-dow'}, d)));
    box.replaceChildren(h('div', {class: 'cal-head'},
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Previous month', onclick: () => { month = addMonths(month, -1); draw(); }}, icon('chevron-left')),
      title,
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Next month', onclick: () => { month = addMonths(month, 1); draw(); }}, icon('chevron-right'))), grid,
      h('div', {class: 'cal-foot'}, h('button', {type: 'button', class: 'link-btn', onclick: () => go(today)}, 'Go to today')));
    for (let i = 0; i < weekday(from); i++) grid.append(h('span', {class: 'cal-pad'}));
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
        if (day.status === 'completed') c.classList.add('is-complete');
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
    if (button) button.setAttribute('aria-expanded', 'false');
    document.removeEventListener('keydown', onKey);
  }
  function toggle() {
    if (!box.hidden) { close(); return; }
    box.hidden = false;
    if (button) button.setAttribute('aria-expanded', 'true');
    document.addEventListener('keydown', onKey);
    draw();
  }
  return {box, toggle, close, attach(b) { button = b; }};
}

export async function diaryPage(ctx) {
  const view = await read('diary.get', ctx.params.date ? {date: ctx.params.date} : {});
  ctx.setAccount(view.account);
  const date = view.date, today = view.today;
  if (!ctx.params.date) ctx.replace('/diary/' + date + location.search);
  ctx.setToday(today);
  const completed = view.day.status === 'completed';
  const go = d => ctx.navigate('/diary/' + d);
  const refresh = () => ctx.refresh();
  // The day card's buttons are one small write form, opened with this page's read.
  const dayForm = writeForm();
  const dayError = h('p', {class: 'inline-error', role: 'alert', hidden: true});

  const actions = {
    addFood: (meal, extra = {}) => openAddFood({date, meal, refresh, ...extra}),
    biometric: (reading, extra = {}) => openBiometric({date, reading, refresh, ...extra}),
    note: () => openNote({view, refresh}),
    copyMeal: meal => openCopy({view, meal, refresh, go}),
    copyDay: () => openCopy({view, refresh, go}),
    entry: e => openEntry({view, entry: e, refresh})
  };

  async function dayWrite(name, label) {
    dayError.hidden = true;
    for (const b of side.querySelectorAll('.day-card button')) b.disabled = true;
    try {
      await dayForm.submit(name, {date});
      toast(label);
      await refresh();
    } catch (e) {
      dayError.hidden = false;
      dayError.dataset.code = e.code || 'error';
      clear(dayError, errorText(e) + (e.code === 'stale_version' ? ' ' : ''),
        e.code === 'stale_version' ? h('button', {type: 'button', class: 'link-btn', onclick: refresh}, 'Reload and review') : null);
      for (const b of side.querySelectorAll('.day-card button')) b.disabled = false;
    }
  }

  // ---- toolbar ----
  const menu = h('div', {class: 'menu', role: 'menu', hidden: true},
    h('button', {type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; actions.copyDay(); }}, icon('copy'), 'Copy this day to…'),
    h('button', {type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; actions.note(); }}, icon('tool-note'), view.day.note ? 'Edit day note' : 'Add day note'),
    h('button', {type: 'button', role: 'menuitem', onclick: () => { menu.hidden = true; dayWrite(completed ? 'days.reopen' : 'days.complete', completed ? 'Day reopened' : 'Day marked complete'); }},
      icon('check'), completed ? 'Reopen day' : 'Mark day complete'));
  const menuBtn = h('button', {type: 'button', class: 'icon-btn day-menu-btn', 'aria-label': 'Day actions', 'aria-haspopup': 'menu', 'aria-expanded': 'false',
    onclick: ev => { ev.stopPropagation(); menu.hidden = !menu.hidden; menuBtn.setAttribute('aria-expanded', String(!menu.hidden)); }}, icon('more-horizontal'));
  // A tool that is not in v1 is disabled with its own reason: the title, and a visible note it points at.
  const tool = (label, iconName, onclick, off) => h('button', {type: 'button', class: 'tool', disabled: !!off,
    title: off ? off.why : null, 'aria-describedby': off ? off.note : null, onclick}, icon(iconName, 'tool-icon'), h('span', {}, label));
  const toolbar = h('div', {class: 'diary-toolbar'},
    tool('FOOD', 'tool-food', () => actions.addFood(null)),
    tool('EXERCISE', 'tool-exercise', null, {why: LATER, note: 'exercise-note'}),
    tool('BIOMETRIC', 'tool-biometric', () => actions.biometric(null)),
    tool('NOTE', 'tool-note', () => actions.note()),
    tool('FAST', 'tool-fast', null, {why: NOT_OFFERED, note: 'fast-note'}),
    h('span', {class: 'tool-later'}, h('span', {id: 'exercise-note'}, reason('Exercise', LATER)),
      h('span', {id: 'fast-note'}, reason('Fasting', NOT_OFFERED))),
    h('div', {class: 'menu-wrap'}, menuBtn, menu));

  // ---- meal groups ----
  const meals = MEALS.map(meal => {
    const entries = view.meals[meal.id], sum = mealSummary(entries);
    return h('section', {class: 'meal', dataset: {meal: meal.id}},
      h('div', {class: 'meal-head'},
        icon(meal.icon, 'meal-icon'), h('h3', {class: 'meal-name'}, meal.name),
        h('span', {class: 'meal-sum', title: sum.title}, sum.text),
        h('button', {type: 'button', class: 'icon-btn meal-btn', 'aria-label': 'Add food to ' + meal.name, title: 'Add food to ' + meal.name, onclick: () => actions.addFood(meal.id)}, icon('plus')),
        // With no foods the copy button is disabled; its title says why, and it points at the meal's "No foods logged" line.
        h('button', {type: 'button', class: 'icon-btn meal-btn', 'aria-label': 'Copy ' + meal.name,
          title: entries.length ? 'Copy ' + meal.name + ' to another day' : 'This meal has no foods to copy',
          'aria-describedby': entries.length ? null : 'meal-empty-' + meal.id,
          disabled: !entries.length, onclick: () => actions.copyMeal(meal.id)}, icon('copy'))),
      h('div', {class: 'meal-items'}, entries.length ? entries.map(e => {
        const row = h('div', {class: 'entry', role: 'button', tabindex: '0', dataset: {entryId: e.id}, 'aria-label': 'Edit ' + foodName(e.food.name),
          onclick: () => actions.entry(e), onkeydown: ev => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); actions.entry(e); } }},
        icon(foodIcon(e.food), 'food-icon'),
        h('span', {class: 'e-name', title: e.food.name}, foodName(e.food.name),
          e.catalog_corrected ? h('span', {class: 'badge badge-info', title: 'This food’s data was corrected later; this entry keeps the values it was logged with.'}, 'older data') : null,
          e.food.status === 'archived' ? h('span', {class: 'badge'}, 'archived') : null),
        h('span', {class: 'e-amount'}, num(e.amount, 2)),
        h('span', {class: 'e-unit'}, unitText(e.unit, e.grams, e.amount)),
        h('span', {class: 'e-energy'}, e.energy === null ? 'n/a' : num(e.energy, 2)),
        h('span', {class: 'e-kcal'}, 'kcal'));
        return row;
      }) : h('div', {class: 'entry-empty', id: 'meal-empty-' + meal.id}, 'No foods logged, so there is nothing to copy')));
  });

  const bioRows = view.biometrics.length ? h('section', {class: 'meal meal-extra', dataset: {meal: 'biometrics'}},
    h('div', {class: 'meal-head'}, icon('tool-biometric', 'meal-icon'), h('h3', {class: 'meal-name'}, 'Biometrics')),
    h('div', {class: 'meal-items'}, view.biometrics.map(b => {
      const kind = BIO_KINDS.find(k => k.id === b.kind);
      return h('div', {class: 'entry entry-bio', role: 'button', tabindex: '0', dataset: {readingId: b.id}, 'aria-label': 'Edit ' + kind.name + ' reading',
        onclick: () => actions.biometric(b), onkeydown: ev => { if (ev.key === 'Enter') actions.biometric(b); }},
      icon(kind.icon, 'food-icon'), h('span', {class: 'e-name'}, kind.name, b.source === 'device' ? h('span', {class: 'badge badge-info'}, b.device_label || 'device') : null),
      h('span', {class: 'e-bio'}, bioText(b)), h('span', {class: 'e-time'}, time(b.taken_at)));
    }))) : null;
  const noteRow = view.day.note ? h('section', {class: 'meal meal-extra', dataset: {meal: 'note'}},
    h('div', {class: 'meal-head'}, icon('tool-note', 'meal-icon'), h('h3', {class: 'meal-name'}, 'Note')),
    h('div', {class: 'meal-items'}, h('div', {class: 'entry entry-note', role: 'button', tabindex: '0', 'aria-label': 'Edit day note',
      onclick: () => actions.note(), onkeydown: ev => { if (ev.key === 'Enter') actions.note(); }}, h('span', {class: 'note-text'}, view.day.note)))) : null;

  const banner = completed ? h('div', {class: 'banner banner-done', role: 'status'}, icon('lock', 'icon inline-icon'),
    h('span', {}, 'This day is marked complete. Reopen it to add, change or copy into it.'),
    h('button', {type: 'button', class: 'btn btn-small', onclick: () => dayWrite('days.reopen', 'Day reopened')}, 'Reopen day')) : null;

  const diaryCard = h('section', {class: 'card diary-card', 'aria-label': 'Food diary'}, toolbar, banner,
    h('div', {class: 'diary-cols', 'aria-hidden': 'true'}, h('span', {class: 'c-desc'}, 'Description'), h('span', {class: 'c-amount'}, 'Amount'),
      h('span', {class: 'c-unit'}, 'Unit'), h('span', {class: 'c-energy'}, 'Energy')),
    meals, bioRows, noteRow);

  // ---- nutrient targets ----
  const nutrientsCard = h('section', {class: 'card nutrients-card'},
    h('div', {class: 'card-head'}, h('h2', {class: 'card-title card-title-lg'}, 'Nutrient Targets'),
      link('/targets', {class: 'link-btn'}, icon('edit', 'icon inline-icon'), 'EDIT TARGETS')),
    h('h3', {class: 'sub-title'}, 'Day Score'), nutritionScore(view),
    h('h3', {class: 'sub-title'}, 'Key Nutrients'), highlights(view),
    nutrientTables(view),
    h('p', {class: 'footnote'}, 'n/a: how many of the day’s foods do not report that nutrient; totals count only the foods that do. ',
      'Bars show the day’s total against the minimum target, or against the maximum when only a maximum is set. ',
      'The three macronutrient rows are measured against the macro split instead, as in the energy card above. Point at a percent to see its basis.'));

  // ---- right column ----
  const cal = calendar(date, today, go);
  const dateBtn = h('button', {type: 'button', class: 'date-btn', 'aria-label': 'Choose a day, ' + dateMedium(date), 'aria-expanded': 'false', 'aria-haspopup': 'dialog',
    onclick: ev => { ev.stopPropagation(); cal.toggle(); }},
  icon('calendar', 'icon'), h('span', {class: 'date-label'}, dateNoYear(date)), date === today ? h('span', {class: 'date-today'}, 'Today') : null);
  cal.attach(dateBtn);
  const versionRow = view.targets.version_id ? 'Since ' + dateDay(view.targets.effective_from) : 'The defaults for your profile';
  const professional = view.targets.rows.some(r => r.set_by === 'professional');
  const side = h('div', {class: 'diary-side'},
    h('div', {class: 'side-card date-card'},
      link('/diary/' + addDays(date, -1), {class: 'icon-btn', 'aria-label': 'Previous day', title: 'Previous day'}, icon('chevron-left')),
      dateBtn,
      link('/diary/' + addDays(date, 1), {class: 'icon-btn', 'aria-label': 'Next day', title: 'Next day'}, icon('chevron-right')),
      cal.box),
    link('/targets', {class: 'side-card target-card'}, icon('edit', 'icon'),
      h('span', {class: 'target-card-text'}, h('strong', {}, 'TARGETS IN EFFECT'), h('span', {}, versionRow + (professional ? ' · includes a professional limit' : '')))),
    h('div', {class: 'side-card day-card'},
      h('h3', {class: 'day-title'}, 'Day status'),
      h('p', {class: 'day-status status-' + view.day.status}, icon(completed ? 'check' : 'tool-note', 'icon inline-icon'), DAY_STATUS[view.day.status],
        view.day.updated_at ? h('span', {class: 'muted'}, ' · updated ' + dateDay(view.day.updated_at.slice(0, 10))) : null),
      h('p', {class: 'day-counts'}, view.totals.entries + (view.totals.entries === 1 ? ' food' : ' foods') + ' · ' + grouped(view.energy.consumed) + ' kcal'),
      h('div', {class: 'day-actions'},
        completed ? h('button', {type: 'button', class: 'btn', onclick: () => dayWrite('days.reopen', 'Day reopened')}, 'Reopen day')
          : h('button', {type: 'button', class: 'btn btn-primary', onclick: () => dayWrite('days.complete', 'Day marked complete')}, 'Mark day complete'),
        date !== today ? link('/diary/' + today, {class: 'link-btn'}, 'Go to today') : null),
      dayError));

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
      else if (q.get('add') === 'biometric') actions.biometric(null, {kind: q.get('kind'), tab: q.get('tab'), query: q.get('q') || ''});
    }
  };
}
