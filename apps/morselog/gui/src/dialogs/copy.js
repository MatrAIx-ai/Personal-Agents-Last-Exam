// Copy a meal (or the whole day) to another date and meal: morselog.entries.copy.
import {h} from '../dom.js';
import {modal, writer, toast, field, select} from '../dialog.js';
import {MEALS, mealName} from '../meta.js';
import {dateMedium, addDays} from '../format.js';

export function openCopy({view, meal, refresh}) {
  const date = view.date;
  const count = meal ? view.meals[meal].length : view.totals.entries;
  const m = modal({title: meal ? 'Copy ' + mealName(meal) : 'Copy Day', cls: 'modal-small',
    subtitle: 'From ' + dateMedium(date) + (meal ? ' · ' + mealName(meal) : '') + ' · ' + count + (count === 1 ? ' food' : ' foods')});
  const to = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Copy to date', value: addDays(date, 1), required: true});
  const toMeal = meal ? select(MEALS.map(x => [x.id, x.name]), meal, {'aria-label': 'Copy to meal'}) : null;
  const w = writer(m, {reload: () => refresh()});
  m.body.append(h('div', {class: 'fd-form'}, field('Copy to date', to), toMeal ? field('Into meal', toMeal) : null),
    h('p', {class: 'form-note'}, 'Copies are new entries with the same foods, amounts and units. The original day is not changed.'));
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'),
    h('button', {type: 'button', class: 'btn btn-primary', onclick: () => {
      const args = {from_date: date, to_date: to.value};
      if (meal) { args.meal = meal; args.to_meal = toMeal.value; }
      if (to.value === date && (!meal || toMeal.value === meal)) {
        m.error({code: 'same_day', message: meal ? 'Choose another day or another meal to copy to.' : 'Choose another day to copy to.'}); to.focus(); return null;
      }
      return w.submit('entries.copy', args, async r => {
        m.close();
        toast('Copied ' + r.entries.length + (r.entries.length === 1 ? ' food' : ' foods') + ' to ' + dateMedium(args.to_date) + (meal ? ', ' + mealName(args.to_meal) : ''));
        await refresh();
      });
    }}, 'COPY'));
  return m;
}
