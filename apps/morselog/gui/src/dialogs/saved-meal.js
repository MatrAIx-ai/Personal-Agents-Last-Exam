// Two small dialogs of saved meals: log one to a day (morselog.meals.log), and save what a diary meal holds as a new one
// (morselog.meals.save with from_date and from_meal).
import {h} from '../dom.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {MEALS, mealName} from '../meta.js';
import {grouped, dateMedium, mealWeight} from '../format.js';

const mealOptions = () => MEALS.map(x => [x.id, x.name]);

export function openLogMeal({meal, today, refresh}) {
  const m = modal({title: 'Log ' + meal.name, cls: 'modal-small', subtitle: meal.item_count + (meal.item_count === 1 ? ' food' : ' foods') + ', each logged as its own entry'});
  const date = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Date', value: today, required: true}), into = select(mealOptions(), 'breakfast', {'aria-label': 'Meal'});
  const times = h('input', {type: 'number', step: 'any', min: '0', class: 'amount-input', 'aria-label': 'Times', value: '1'}), sum = h('p', {class: 'form-note'});
  const update = () => { const n = Number(times.value); sum.textContent = n > 0 ? grouped(meal.energy * n) + ' kcal in all, ' + mealWeight(meal.grams, n) + '.' : 'Enter how many times the meal was eaten; 0.5 is half of it.'; };
  times.addEventListener('input', update); update();
  const w = writer(m, {reload: () => refresh()});
  m.body.append(h('div', {class: 'fd-form'}, field('Date', date), field('Meal', into), field('Times', times)), sum);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: () =>
    w.submit('meals.log', {meal_id: meal.id, date: date.value, meal: into.value, times: Number(times.value)}, async r => {
      m.close();
      toast('Added ' + r.entries.length + (r.entries.length === 1 ? ' food' : ' foods') + ' to ' + mealName(into.value) + ', ' + dateMedium(date.value));
      await refresh();
    })}, 'ADD TO DIARY'));
  return m;
}

// date and meal choose what is saved; `done(meal)` runs after it (default: only refresh). The diary opens it with its own day and meal.
export function openSaveMeal({date, meal = 'breakfast', refresh, done, groups = {}}) {
  const m = modal({title: 'Save a diary meal', cls: 'modal-small', subtitle: 'Keep the foods of one meal together, to log them again in one step.'});
  const day = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Diary date', value: date, required: true}), from = select(mealOptions().map(([id, name]) => [id, groups[id] || name]), meal, {'aria-label': 'Diary meal'});
  const name = h('input', {type: 'text', class: 'text-input', maxlength: '200', 'aria-label': 'Name', placeholder: 'e.g. Weekday breakfast'});
  const w = writer(m, {reload: () => refresh(), explain: e => (e.code === 'not_found' ? 'Nothing is logged in that meal on this day.' : null)});
  m.body.append(field('Name', name), h('div', {class: 'fd-form save-from'}, field('From the diary of', day), field('Meal', from)));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
    if (!name.value.trim()) { m.error({code: 'required', message: 'Give the meal a name.'}); name.focus(); return; }
    await w.submit('meals.save', {name: name.value, from_date: day.value, from_meal: from.value}, async r => {
      m.close();
      toast('Saved ' + r.meal.name + ' with ' + r.meal.item_count + (r.meal.item_count === 1 ? ' food' : ' foods'));
      await (done ? done(r.meal) : refresh());
    });
  }}, 'SAVE MEAL'));
  name.focus();
  return m;
}
