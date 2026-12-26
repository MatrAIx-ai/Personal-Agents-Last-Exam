// A repeating item: a food with an amount, eaten in one meal on some weekdays from a day on (morselog.repeats.save).
// Used for a new item (food given) and for a change (repeat given). Nothing is logged by itself; the diary and the
// Repeating Items page offer what is due.
import {h, icon} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {MEALS, mealName, foodIcon, ERRORS} from '../meta.js';
import {num, foodName, instantDate} from '../format.js';
import {amountForm} from './add-food.js';

export const WEEKDAYS = [['mon', 'Mon'], ['tue', 'Tue'], ['wed', 'Wed'], ['thu', 'Thu'], ['fri', 'Fri'], ['sat', 'Sat'], ['sun', 'Sun']];
const WORK = ['mon', 'tue', 'wed', 'thu', 'fri'], EVERY = WEEKDAYS.map(([id]) => id);
export const daysText = days => (days.length === 7 ? 'Every day' : days.join() === WORK.join() ? 'Weekdays' : days.join() === 'sat,sun' ? 'Weekends' : WEEKDAYS.filter(([id]) => days.includes(id)).map(([, t]) => t).join(', '));

export async function openRepeat({food, repeat, amount, unit, meal = 'breakfast', today, refresh}) {
  const m = modal({title: repeat ? 'Change a repeating item' : 'Repeat a food', cls: 'modal-entry', subtitle: 'Offered on the days you choose, until you stop it.'});
  const old = repeat ? {version: repeat.food.version, latest: repeat.food.latest_version} : null;
  if (repeat) {
    try { food = (await read('foods.get', {food_id: repeat.food.id, version: repeat.food.version})).food; } catch (e) { m.error(e); return m; }
  }
  if (!today) today = (await read('repeats.list', {})).date;
  const w = writer(m, {reload: () => refresh()});
  const mealSel = select(MEALS.map(x => [x.id, x.name]), repeat ? repeat.meal : meal, {'aria-label': 'Meal', class: 'meal-select'});
  const form = amountForm({food, amount: repeat ? repeat.amount : amount, unit: repeat ? repeat.unit : unit, fields: [field('Meal', mealSel)], star: false});
  const chosen = new Set(repeat ? repeat.weekdays : EVERY);
  const boxes = WEEKDAYS.map(([id, label]) => {
    const el = h('input', {type: 'checkbox', checked: chosen.has(id), value: id});
    el.addEventListener('change', () => { if (el.checked) chosen.add(id); else chosen.delete(id); });
    return h('label', {class: 'day-box'}, el, h('span', {}, label));
  });
  const set = days => { chosen.clear(); for (const d of days) chosen.add(d); for (const b of boxes) b.firstChild.checked = chosen.has(b.firstChild.value); mark(); };
  // The shortcut that says what is ticked now reads as pressed.
  const quick = [['Every day', EVERY], ['Weekdays', WORK], ['Weekends', ['sat', 'sun']]].map(([t, d]) => [h('button', {type: 'button', class: 'link-btn', onclick: () => set(d)}, t), d]);
  const mark = () => { for (const [b, d] of quick) b.setAttribute('aria-pressed', String(d.length === chosen.size && d.every(x => chosen.has(x)))); };
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'First day', value: repeat ? repeat.from : today, required: true});
  const to = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Last day', value: (repeat && repeat.to) || ''});
  mark();
  const newer = old && old.version < old.latest ? h('input', {type: 'checkbox'}) : null;
  m.body.append(form.node, h('h4', {class: 'mini-title'}, 'Days'), h('div', {class: 'day-boxes', role: 'group', 'aria-label': 'Weekdays', onchange: () => mark()}, boxes),
    h('div', {class: 'day-quick'}, quick.map(([b]) => b)),
    h('div', {class: 'fd-form day-range'}, field('First day', from), field('Last day', to, {hint: 'Leave empty for no end'})),
    newer ? h('label', {class: 'choice'}, newer, 'Use the newer version ' + old.latest + ' of this food from now on') : null);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
    if (!form.ok(m)) return;
    if (!chosen.size) { m.error({code: 'required', message: 'Choose at least one day of the week.'}); return; }
    if (!from.value) { m.error({code: 'required', message: 'Enter the first day.'}); from.focus(); return; }
    const {food_id, food_version, amount: a, unit: u} = form.value();
    const args = {food_id, food_version: newer && newer.checked ? old.latest : food_version, amount: a, unit: u, meal: mealSel.value, weekdays: EVERY.filter(d => chosen.has(d)), from: from.value, to: to.value || null};
    await w.submit('repeats.save', repeat ? {repeat_id: repeat.id, ...args} : args, async r => {
      m.close();
      toast(foodName(r.repeat.food.name) + ' repeats: ' + daysText(r.repeat.weekdays).toLowerCase() + ', ' + mealName(r.repeat.meal));
      await refresh();
    });
  }}, repeat ? 'SAVE' : 'REPEAT THIS FOOD'));
  form.amount.focus();
  return m;
}
