// Water. waterCard() is the card of the diary's side column: a row of glasses to fill and empty, one button per saved size, the
// progress to the daily goal, and, when the page passes `total`, the day's water from food and drink together. Its two links
// open the dialogs below: an amount of any size with the day's entries, and the water settings. The App stores milliliters;
// fluid ounces are only how they are shown.
import {h, s, icon, clear} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {bar} from '../charts.js';
import {modal, writer, toast, field} from '../dialog.js';
import {errorText} from '../meta.js';
import {view as kept, keepView} from '../view-state.js';
import {time, localParts, dateMedium, grouped} from '../format.js';

const ML_PER_FLOZ = 29.5735295625;   // US fluid ounce, exact
const MAX_GLASSES = 16, MAX_SIZES = 6;
const shown = (ml, unit) => (unit === 'ml' ? Math.round(ml) : Number((ml / ML_PER_FLOZ).toFixed(1)));
const toMl = (amount, unit) => (unit === 'ml' ? amount : Number((amount * ML_PER_FLOZ).toFixed(1)));
const written = (ml, unit) => grouped(shown(ml, unit), 1);
export const waterText = (ml, unit) => written(ml, unit) + ' ' + unit;
// The App's own message says what was wrong with an amount; a completed day has its text in meta.js.
const explain = e => (e.code === 'invalid_amount' || e.code === 'implausible_value' || e.code === 'invalid_range' ? e.message : null);
// The limits of the settings come in milliliters; a form in fluid ounces says them in fluid ounces.
const inUnit = (text, unit) => (unit === 'ml' ? text : text && text.replace(/([\d,]+) ml/g, (_, ml) => Math.floor(Number(ml.replace(/,/g, '')) / ML_PER_FLOZ) + ' fl oz'));

// One glass, `level` 0 to 1 full.
function glass(level) {
  const y = 27 - 22 * level, edge = 4 + (y - 3) / 12;
  return s('svg', {class: 'glass-svg', viewBox: '0 0 24 30', width: 24, height: 30, 'aria-hidden': 'true'},
    level > 0 ? s('path', {class: 'glass-water', d: `M${edge.toFixed(2)} ${y.toFixed(2)}H${(24 - edge).toFixed(2)}L18 27H6z`}) : null,
    s('path', {class: 'glass-line', d: 'M4 3h16l-2 24H6z'}));
}

let noteHidden = !!kept.waterNoteHidden;      // the note under the glasses, put away for good once it was closed
export function waterCard({water, date, refresh, locked = false, total = null}) {
  let form = writeForm(), view = water;
  const error = h('p', {class: 'inline-error', role: 'alert', hidden: true});
  const body = h('div', {class: 'water-body'});
  const card = h('section', {class: 'side-card water-card', 'aria-label': 'Water'}, body, error);

  async function change(name, args, text) {
    const focused = card.contains(document.activeElement);
    error.hidden = true;
    for (const b of card.querySelectorAll('button')) b.disabled = true;
    try {
      const r = await form.submit(name, {date, ...args});
      form = writeForm();
      view = r.water;
      draw();
      toast(text);
      await refresh();
      // The page drew a new card: a keyboard user goes on from the next glass.
      if (focused) document.querySelector('.water-card .glass-add')?.focus({preventScroll: true});
    } catch (e) {
      draw();
      error.hidden = false;
      error.dataset.code = e.code || 'error';
      clear(error, explain(e) || errorText(e), e.code === 'stale_version' ? h('button', {type: 'button', class: 'link-btn', onclick: () => refresh()}, 'Reload and review') : null);
    }
  }
  const add = ml => change('water.add', {ml}, 'Added ' + waterText(ml, view.unit) + ' of water');
  const remove = ml => change('water.remove', {ml}, 'Removed ' + waterText(ml, view.unit) + ' of water');

  function draw() {
    const {ml, goal_ml, unit, sizes_ml} = view, size = sizes_ml[0], glasses = ml / size;
    const count = Math.min(MAX_GLASSES, Math.max(1, Math.ceil(goal_ml / size - 0.05), Math.ceil(glasses - 0.01)));
    const row = Array.from({length: count}, (_, i) => {
      const level = Math.max(0, Math.min(1, glasses - i)), full = level > 0.01, label = 'glass ' + (i + 1) + ' of ' + count;
      if (locked) return h('span', {class: 'glass'}, glass(level));
      const amount = full ? Math.min(size, ml) : size;
      return h('button', {type: 'button', class: 'glass ' + (full ? 'glass-remove' : 'glass-add'), title: (full ? 'Remove ' : 'Add ') + waterText(amount, unit),
        'aria-label': (full ? 'Remove ' : 'Add ') + waterText(amount, unit) + ', ' + label, onclick: () => (full ? remove(amount) : add(amount))}, glass(level),
      h('span', {class: 'glass-sign', 'aria-hidden': 'true'}, full ? '−' : '+'));
    });
    const line = (label, value, goal, color) => h('div', {class: 'water-line'},
      h('div', {class: 'water-nums'}, h('span', {}, label), h('strong', {}, Math.round(value / goal * 100) + '%')), bar(value / goal, color));
    clear(body,
      h('div', {class: 'water-head'}, icon('water', 'icon'), h('h3', {class: 'water-title'}, 'Water'),
        h('span', {class: 'water-sum'}, written(ml, unit) + ' / ' + waterText(goal_ml, unit))),
      h('div', {class: 'glasses'}, row),
      noteHidden || locked ? null : h('div', {class: 'water-note'}, h('p', {}, view.count_in_totals === false ? 'Water logged here is kept apart from the day’s total water.' : 'Water logged here counts toward the day’s total water.'), h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Hide this note', title: 'Hide this note', onclick: () => { noteHidden = true; keepView({waterNoteHidden: true}); draw(); }}, icon('close'))),
      locked ? null : h('div', {class: 'water-sizes'}, sizes_ml.map(x => h('button', {type: 'button', class: 'chip', 'aria-label': 'Add ' + waterText(x, unit),
        onclick: () => add(x)}, '+ ' + waterText(x, unit)))),
      line('Goal for the day', ml, goal_ml, ml >= goal_ml ? 'fill-green' : 'fill-grey'),
      total && total.target_ml ? line('With food: ' + shown(total.ml ?? 0, unit) + ' / ' + waterText(total.target_ml, unit), total.ml ?? 0, total.target_ml, (total.ml ?? 0) >= total.target_ml ? 'fill-green' : 'fill-grey') : null,
      locked ? null : h('div', {class: 'water-links'},
        h('button', {type: 'button', class: 'link-btn', onclick: () => openWater({water: view, date, refresh})}, icon('plus', 'icon inline-icon'), 'ADD CUSTOM'),
        h('button', {type: 'button', class: 'link-btn', onclick: () => openWaterSettings({refresh})}, icon('settings', 'icon inline-icon'), 'WATER SETTINGS')));
  }
  draw();
  return card;
}

// Any amount, and the day's entries with a delete button each.
export function openWater({water, date, refresh}) {
  if (document.querySelector('dialog.modal-water')) return null;
  const m = modal({title: 'Add water', cls: 'modal-small modal-water', subtitle: dateMedium(date)});
  let view = water;
  const amount = h('input', {type: 'number', class: 'num-input', min: '0', step: 'any', 'aria-label': 'Amount'});
  const unit = h('select', {'aria-label': 'Unit', class: 'water-unit'}, ['fl oz', 'ml'].map(u => h('option', {value: u}, u)));
  unit.value = view.unit;
  const list = h('div', {class: 'water-entries'});
  const w = writer(m, {explain, reload: async () => { view = (await read('water.get', {date})).water; drawList(); await refresh(); }});
  // An entry added on another day than its own has no time worth showing.
  const when = e => (localParts(e.at).date === date ? time(e.at) : 'added ' + dateMedium(localParts(e.at).date));
  function drawList() {
    clear(list, h('h3', {class: 'mini-title'}, 'Logged this day'), view.entries.length ? h('ul', {class: 'water-list'}, view.entries.map(e => h('li', {},
      h('strong', {}, waterText(e.ml, view.unit)), h('span', {class: 'muted'}, when(e)),
      h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Delete ' + waterText(e.ml, view.unit) + ', ' + when(e), onclick: () => w.submit('water.remove', {date, water_id: e.id}, async r => {
        view = r.water; w.form.rebase(); drawList(); toast('Removed ' + waterText(e.ml, view.unit) + ' of water'); await refresh();
      })}, icon('trash'))))) : h('p', {class: 'detail-empty'}, 'No water yet.'));
  }
  async function save() {
    if (!(Number(amount.value) > 0)) { m.error({message: 'Enter how much you drank.'}); amount.focus(); return; }
    await w.submit('water.add', {date, ml: toMl(Number(amount.value), unit.value)}, async r => {
      m.close(); toast('Added ' + waterText(r.added.ml, unit.value) + ' of water'); await refresh();
    });
  }
  amount.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); save(); } });
  m.body.append(h('div', {class: 'fd-form'}, field('Amount', amount), field('Unit', unit)), list);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'ADD'));
  drawList();
  amount.focus();
  return m;
}

export function openWaterSettings({refresh}) {
  if (document.querySelector('dialog.modal-water')) return null;
  const m = modal({title: 'Water settings', cls: 'modal-small modal-water'});
  const form = h('div', {class: 'water-form'}, h('p', {class: 'detail-empty'}, 'Loading…'));
  const save = h('button', {type: 'button', class: 'btn btn-primary', disabled: true}, 'SAVE');
  m.body.append(form);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), save);
  let saved, next, w;
  m.holds = () => JSON.stringify(next) !== JSON.stringify(saved);      // another unit draws every field anew

  function draw() {
    const amountInput = (label, ml, set) => h('input', {type: 'number', class: 'num-input', min: '0', step: 'any', 'aria-label': label, value: ml ? String(shown(ml, next.unit)) : '',
      oninput: ev => set(Number(ev.target.value) > 0 ? toMl(Number(ev.target.value), next.unit) : 0)});
    const unit = u => h('button', {type: 'button', role: 'radio', class: 'seg', 'aria-checked': String(next.unit === u),
      onclick: () => { next.unit = u; draw(); form.querySelector('[aria-checked="true"]').focus(); }}, u === 'ml' ? 'Milliliters (ml)' : 'Fluid ounces (fl oz)');
    clear(form,
      h('div', {class: 'segments', role: 'radiogroup', 'aria-label': 'Unit'}, unit('fl oz'), unit('ml')),
      field('Daily goal (' + next.unit + ')', amountInput('Daily goal', next.goal_ml, x => { next.goal_ml = x; })),
      h('fieldset', {class: 'water-fieldset'}, h('legend', {class: 'field-label'}, 'Glass and bottle sizes (' + next.unit + ')'),
        h('p', {class: 'field-hint'}, 'The first size is the glass drawn on the card. Up to ' + MAX_SIZES + '.'),
        next.sizes_ml.map((x, i) => h('div', {class: 'size-row'}, amountInput('Size ' + (i + 1), x, v => { next.sizes_ml[i] = v; }),
          h('button', {type: 'button', class: 'icon-btn', 'aria-label': 'Remove size ' + (i + 1), disabled: next.sizes_ml.length === 1,
            title: next.sizes_ml.length === 1 ? 'The card needs one size' : null, onclick: () => { next.sizes_ml.splice(i, 1); draw(); }}, icon('trash')))),
        next.sizes_ml.length < MAX_SIZES ? h('button', {type: 'button', class: 'link-btn', onclick: () => { next.sizes_ml.push(0); draw(); [...form.querySelectorAll('.size-row input')].pop().focus(); }},
          icon('plus', 'icon inline-icon'), 'ADD A SIZE') : null),
      h('label', {class: 'check-row'}, h('input', {type: 'checkbox', checked: next.count_in_totals, onchange: ev => { next.count_in_totals = ev.target.checked; }}),
        h('span', {}, 'Count this water in the diary’s Water nutrient')));
  }
  async function load() {
    saved = (await read('settings.get', {})).settings.water;
    next = structuredClone(saved);
    draw();
  }
  save.addEventListener('click', async () => {
    if (!(next.goal_ml > 0) || next.sizes_ml.some(x => !(x > 0))) { m.error({message: 'Every amount must be more than 0. Remove a size you do not need.'}); return; }
    const water = Object.fromEntries(Object.entries(next).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(saved[k])));
    if (!Object.keys(water).length) { m.close(); return; }
    await w.submit('settings.update', {water}, async () => { m.close(); toast('Water settings saved'); await refresh(); });
  });
  load().then(() => { w = writer(m, {explain: e => inUnit(explain(e), next.unit), reload: load}); save.disabled = false; }, e => { clear(form, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); });
  return m;
}
