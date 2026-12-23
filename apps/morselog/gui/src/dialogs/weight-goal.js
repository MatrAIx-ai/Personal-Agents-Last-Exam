// Set or end a weight goal: morselog.goals.set and goals.end. The preview uses the App's own figures (targets.overview
// `goals`): energy = maintenance minus or plus the weekly rate; the App refuses a rate it does not accept.
import {h, icon} from '../dom.js';
import {modal, writer, toast, field} from '../dialog.js';
import {num, grouped, dateMedium, dateDay, addDays} from '../format.js';
import {overrideBox, appWords} from '../forms.js';
import {massUnit, massText, fromKg, toKg} from '../body-format.js';

const RATES = {kg: ['0.1', '0.25', '0.5', '0.75', '1'], lb: ['0.25', '0.5', '1', '1.5', '2']};
const UNDERWEIGHT = 18.5;   // BMI, CDC adult categories

export function openWeightGoal({o, date, refresh}) {
  const {goals, profile: p} = o, g = goals.goal, unit = massUnit(p.units);
  const m = modal({title: 'Set a Weight Goal', cls: 'modal-target modal-goal', subtitle: p.weight ? 'You weigh ' + massText(p.weight.kg, p.units) + ', logged on ' + dateMedium(p.weight.date) : null});
  const w = writer(m, {reload: () => refresh(), explain: appWords});
  if (!p.weight) {
    m.body.append(h('p', {class: 'box-text'}, 'Log your weight first: a goal starts from your present weight. Close this window and choose “Add weight”.'));
    m.foot.append(h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'CLOSE'));
    return m;
  }
  const start = p.weight.kg, shown = kg => num(fromKg(kg, unit), 1);
  const goal = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Goal weight in ' + unit, value: shown(g ? g.goal_kg : start), oninput: sync});
  const rate = h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': 'Weekly rate in ' + unit, list: 'goal-rates', value: g && g.kg_per_week ? num(fromKg(g.kg_per_week, unit), 2) : RATES[unit][1], oninput: sync});
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Effective from', value: date, required: true});
  const rateField = field('Weekly rate (' + unit + ')', rate), preview = h('div', {class: 'goal-preview', 'aria-live': 'polite'}), over = overrideBox();
  const change = () => (goal.value === '' ? null : shown(start) === num(Number(goal.value), 1) ? 0 : Math.sign(toKg(Number(goal.value), unit) - start));

  function sync() {
    const way = change(), kg = toKg(Number(goal.value), unit), perWeek = toKg(Number(rate.value), unit), kept = goals.maintenance_kcal;
    rateField.hidden = way === 0;
    if (way === null || (way && !(perWeek > 0))) return preview.replaceChildren(h('p', {class: 'form-note'}, 'Enter a goal weight and a weekly rate to see the energy target.'));
    const kcal = Math.round(kept + way * perWeek * goals.kcal_per_kg / 7), low = kcal < goals.minimum_kcal, bmi = kg / (p.height_cm / 100) ** 2;
    const most = Math.max(0, Math.floor(fromKg((kept - goals.minimum_kcal) * 7 / goals.kcal_per_kg, unit) * 100) / 100);
    return preview.replaceChildren(...[h('p', {class: 'goal-kcal'}, h('strong', {}, grouped(kcal) + ' kcal a day'), h('span', {}, way ? grouped(kept) + (way < 0 ? ' − ' : ' + ') + grouped(Math.abs(kept - kcal)) + ' kcal' : 'the energy that keeps your weight')),
      way ? h('p', {class: 'form-note'}, 'You would reach ' + num(Number(goal.value), 1) + ' ' + unit + ' around ' + dateDay(addDays(from.value || date, Math.ceil(Math.abs(kg - start) / perWeek * 7))) + '.') : null,
      low ? h('p', {class: 'banner banner-warn'}, icon('warning', 'icon inline-icon'), h('span', {}, 'That is less than your body uses at rest (' + grouped(goals.minimum_kcal) + ' kcal), so it cannot be saved. The fastest rate is ' + num(most, 2) + ' ' + unit + ' a week; a higher baseline activity on the page allows more.')) : null,
      bmi < UNDERWEIGHT ? h('p', {class: 'banner banner-warn'}, icon('warning', 'icon inline-icon'), h('span', {}, 'A BMI of ' + num(bmi, 1) + ' counts as underweight for adults (below 18.5). Talk to a health professional about this goal.')) : null].filter(Boolean));
  }
  from.addEventListener('input', sync);
  m.body.append(h('div', {class: 'fd-form'}, field('Goal weight (' + unit + ')', goal), rateField, field('Effective from', from)),
    h('datalist', {id: 'goal-rates'}, RATES[unit].map(r => h('option', {value: r}))), preview, over.el,
    h('p', {class: 'form-note'}, 'The energy target is what you use at rest and in daily life, minus or plus the rate at 7,700 kcal per kilogram (about 3,500 per pound), a common rule of thumb. At most 1 kg (2.2 lb) a week.'));
  sync();
  async function save() {
    if (goal.value === '' || (change() && rate.value === '')) { m.error({code: 'required', message: 'Enter a goal weight and a weekly rate. Nothing was sent.'}); return; }
    const args = {goal_weight: change() ? Number(goal.value) : fromKg(start, unit), unit, ...(change() ? {rate_per_week: Number(rate.value)} : {}), ...(from.value ? {effective_from: from.value} : {}), ...over.args()};
    await w.submit('goals.set', args, async r => { m.close(); toast('Weight goal saved: ' + grouped(r.goal.energy_kcal) + ' kcal a day from ' + dateMedium(r.goal.effective_from)); await refresh(); });
    over.ask(m.el.querySelector('.form-error')?.dataset.code);
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'SAVE GOAL'));
  goal.focus();
  return m;
}

export function openEndGoal({o, refresh}) {
  const {goals, targets: t} = o, m = modal({title: 'End This Goal', cls: 'modal-choice'}), w = writer(m, {reload: () => refresh(), explain: appWords}), over = overrideBox();
  const option = (value, checked, title, text) => h('label', {class: 'option'}, h('input', {type: 'radio', name: 'end', value, checked}), h('span', {class: 'option-text'}, h('strong', {}, title), h('span', {}, text)));
  m.body.append(h('p', {class: 'confirm-text'}, 'The goal moves to your earlier goals. What should the energy target be from today?'),
    h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Energy target after the goal'},
      goals.maintenance_kcal === null ? null : option('maintenance', true, grouped(goals.maintenance_kcal) + ' kcal', 'The energy that keeps your present weight'),
      option('keep', goals.maintenance_kcal === null, t.energy.kcal === null ? 'As it is' : grouped(t.energy.kcal) + ' kcal', 'Leave the target as it is')), over.el);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.close()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
    await w.submit('goals.end', {energy: m.el.querySelector('input[type="radio"]:checked').value, ...over.args()}, async () => { m.close(); toast('Weight goal ended'); await refresh(); });
    over.ask(m.el.querySelector('.form-error')?.dataset.code);
  }}, 'END GOAL'));
  return m;
}
