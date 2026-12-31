// Edit, move or delete a diary entry. The unit list is the pinned food version's own units; the form keeps the
// version observed when it opened, and a stale save shows the conflict instead of overwriting.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select, confirm} from '../dialog.js';
import {MEALS, ERRORS, foodIcon, mealName, categoryName} from '../meta.js';
import {num, foodName, instant, dateMedium, clockText} from '../format.js';
import {unitOptions, measureOf, weightLine, preview, aboutFood, sourceNameLine, noWeightNote} from './add-food.js';
import {openRepeat} from './repeat.js';

function historyLines(entry) {
  const lines = [h('li', {}, 'Logged ' + instant(entry.logged_at))];
  for (const x of entry.history || []) {
    const p = x.previous || {};
    lines.push(h('li', {}, (x.change === 'deleted' ? 'Deleted ' : 'Edited ') + instant(x.at) +
      (p.amount !== undefined ? ' · before: ' + num(p.amount, 2) + ' ' + p.unit + ', ' + mealName(p.meal) + ', ' + dateMedium(p.date) + (p.time ? ', ' + clockText(p.time) : '') : '')));
  }
  return h('ul', {class: 'history'}, lines);
}

// `reopen` is given for an entry of a completed day: the dialog then only shows the entry, and offers to reopen the day.
export async function openEntry({view, entry, refresh, reopen = null}) {
  const m = modal({title: 'Edit Diary Entry', cls: 'modal-entry', subtitle: dateMedium(entry.date) + ' · ' + mealName(entry.meal)});
  m.body.append(h('p', {class: 'detail-empty'}, 'Loading…'));
  let food, current = entry, reloaded = false;
  try { food = (await read('foods.get', {food_id: entry.food.id, version: entry.food.version})).food; }
  catch (e) { clear(m.body); m.error(e); return m; }

  const amount = h('input', {type: 'number', step: 'any', class: 'amount-input', 'aria-label': 'Amount'});
  const unit = select(unitOptions(food), entry.unit, {'aria-label': 'Unit', class: 'unit-select'});
  const meal = select(MEALS.map(x => [x.id, x.name]), entry.meal, {'aria-label': 'Meal', class: 'meal-select'});
  const date = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', required: true});
  const at = h('input', {type: 'time', class: 'time-input', 'aria-label': 'Time eaten, optional'});
  const grams = h('span', {class: 'grams'});
  const box = h('div', {class: 'preview-box'});
  const note = h('p', {class: 'form-note', hidden: true});
  const hist = h('div', {class: 'history-box'});
  function fill(e) {
    amount.value = String(e.amount); unit.value = e.unit; meal.value = e.meal; date.value = e.date; at.value = e.time || '';
    clear(hist, h('h4', {class: 'mini-title'}, 'History'), historyLines(e));
    update();
  }
  function update() {
    const held = measureOf(food, Number(amount.value), unit.value);
    grams.textContent = weightLine(held);
    clear(box, preview(food, held));
  }
  amount.addEventListener('input', update); unit.addEventListener('change', update);

  const w = writer(m, {reload: async () => {
    const res = await refresh();
    reloaded = true;
    const fresh = res && res.view ? Object.values(res.view.meals).flat().find(e => e.id === entry.id) : null;
    if (!fresh) { note.hidden = false; note.textContent = 'This entry is no longer on this day; it was moved or deleted elsewhere.'; return; }
    current = fresh; fill(fresh);
    note.hidden = false; note.textContent = 'Reloaded: the form now shows the saved values. Review them and save again.';
  }});
  m.onclose = () => { if (reloaded) refresh(); };

  clear(m.body,
    h('div', {class: 'fd-head'}, icon(foodIcon(entry.food), 'food-icon-lg'), h('div', {},
      h('h3', {class: 'fd-name'}, foodName(food.name)),
      h('p', {class: 'fd-src'}, (food.kind === 'catalog' ? aboutFood(food) : (food.kind === 'custom' ? 'Custom food' : 'Recipe') + (food.category ? ' · ' + categoryName(food.category) : '')) +
        ' · data version ' + food.version + (food.latest_version > food.version ? ' of ' + food.latest_version : '')), sourceNameLine(food))),
    entry.catalog_corrected ? h('p', {class: 'banner banner-info'}, icon('corrected', 'icon inline-icon'),
      'This food’s published data was corrected after you logged it. This entry keeps the values it was logged with (version ' + food.version + ').') : null,
    reopen ? h('div', {class: 'banner banner-done'}, icon('lock', 'icon inline-icon'), h('span', {}, 'This day is marked complete. Reopen it to change this entry.'),
      h('button', {type: 'button', class: 'btn btn-small', onclick: () => { m.close(); reopen(); }}, 'Reopen day')) : null,
    note,
    h('div', {class: 'fd-form'}, field('Amount', amount), field('Unit', unit), grams), noWeightNote(food), box,
    h('div', {class: 'fd-form fd-place'}, field('Meal', meal), field('Date', date, {hint: 'Change the date to move the entry'}), field('Time eaten', at)), hist);
  fill(entry);

  const save = h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
    const args = {entry_id: entry.id};
    // An empty amount is the same mistake as 0: the same message, and nothing is sent.
    if (amount.value.trim() === '') { m.error({code: 'invalid_amount', message: ERRORS.invalid_amount}); amount.focus(); return; }
    const value = Number(amount.value);
    if (value !== current.amount) args.amount = value;
    if (unit.value !== current.unit) args.unit = unit.value;
    if (meal.value !== current.meal) args.meal = meal.value;
    if (date.value !== current.date) args.date = date.value;
    if (at.value !== (current.time || '')) args.time = at.value || null;
    if (Object.keys(args).length === 1) { m.error({code: 'no_change', message: 'Nothing changed, so there is nothing to save.'}); return; }
    await w.submit('entries.update', args, async r => {
      m.close();
      toast(args.date || args.meal ? 'Moved ' + foodName(r.entry.food.name) + ' to ' + mealName(r.entry.meal) + ', ' + dateMedium(r.entry.date) : 'Saved ' + foodName(r.entry.food.name));
      await refresh();
    });
  }}, 'SAVE');
  const del = h('button', {type: 'button', class: 'btn btn-danger-ghost', onclick: async () => {
    if (!await confirm({title: 'Delete this entry?', text: 'Remove ' + foodName(food.name) + ' from ' + mealName(current.meal) + ' on ' + dateMedium(current.date) + '. The entry history keeps a record of the deletion.', yes: 'Delete', danger: true})) return;
    await w.submit('entries.delete', {entry_id: entry.id}, async r => {
      m.close();
      toast('Deleted ' + foodName(r.entry.food.name));
      await refresh();
    });
  }}, icon('trash', 'icon inline-icon'), 'DELETE');
  const again = h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => {
    m.close();
    openRepeat({food, amount: current.amount, unit: current.unit, meal: current.meal, today: view.today, refresh});
  }}, icon('repeat', 'icon inline-icon'), 'REPEAT…');
  if (reopen) for (const el of [amount, unit, meal, date, at, save, del]) el.disabled = true;
  m.foot.append(del, ...(food.status === 'archived' ? [] : [again]), h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), save);
  return m;
}
