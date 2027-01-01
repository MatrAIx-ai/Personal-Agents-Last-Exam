// Set or end a weight goal: morselog.goals.set and goals.end. The preview uses the App's own figures (targets.overview
// `goals`): energy = maintenance minus or plus the weekly rate; the App refuses a rate it does not accept.
import {h, icon, link} from '../dom.js';
import {read} from '../bridge.js';
import {modal, writer, toast, field} from '../dialog.js';
import {num, plain, grouped, dateMedium, dateDay, addDays} from '../format.js';
import {reasonBox, appWords} from '../forms.js';
import {massUnit, massText, massDigits, fromKg, toKg} from '../body-format.js';

const RATES = {kg: ['0.1', '0.25', '0.5', '0.75', '1'], lb: ['0.25', '0.5', '1', '1.5', '2'], st: ['0.02', '0.04', '0.07', '0.1', '0.15']};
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
  const start = p.weight.kg, digits = massDigits(unit), shown = kg => plain(fromKg(kg, unit), digits);
  const goal = h('input', {type: 'number', step: 'any', class: 'num-input', 'aria-label': 'Goal weight in ' + unit, value: shown(g ? g.goal_kg : start), oninput: sync});
  const rate = h('input', {type: 'number', step: 'any', min: '0', class: 'num-input', 'aria-label': 'Weekly rate in ' + unit, list: 'goal-rates', value: g && g.kg_per_week ? plain(fromKg(g.kg_per_week, unit), digits + 1) : RATES[unit][1], oninput: sync});
  const from = h('input', {type: 'date', class: 'date-input', 'aria-label': 'Effective from', value: date, required: true});
  const rateField = field('Weekly rate (' + unit + ')', rate), preview = h('div', {class: 'goal-preview', 'aria-live': 'polite'}), reason = reasonBox();
  const change = () => (goal.value === '' ? null : shown(start) === plain(Number(goal.value), digits) ? 0 : Math.sign(toKg(Number(goal.value), unit) - start));

  function sync() {
    const way = change(), kg = toKg(Number(goal.value), unit), perWeek = toKg(Number(rate.value), unit), kept = goals.maintenance_kcal;
    rateField.hidden = way === 0;
    if (way === null || (way && !(perWeek > 0))) return preview.replaceChildren(h('p', {class: 'form-note'}, 'Enter a goal weight and a weekly rate to see the energy target.'));
    const kcal = Math.round(kept + way * perWeek * goals.kcal_per_kg / 7), low = kcal < goals.minimum_kcal, bmi = kg / (p.height_cm / 100) ** 2;
    const most = Math.max(0, Math.floor(fromKg((kept - goals.minimum_kcal) * 7 / goals.kcal_per_kg, unit) * 10 ** (digits + 1)) / 10 ** (digits + 1));
    return preview.replaceChildren(...[h('p', {class: 'goal-kcal'}, h('strong', {}, grouped(kcal) + ' kcal a day'), h('span', {}, way ? grouped(kept) + (way < 0 ? ' − ' : ' + ') + grouped(Math.abs(kept - kcal)) + ' kcal' : 'the energy that keeps your weight before exercise')),
      way ? h('p', {class: 'form-note'}, 'You would reach ' + num(Number(goal.value), digits) + ' ' + unit + ' around ' + dateDay(addDays(from.value || date, Math.ceil(Math.abs(kg - start) / perWeek * 7))) + '.') : null,
      low ? h('p', {class: 'banner banner-warn'}, icon('warning', 'icon inline-icon'), h('span', {}, 'That is less than your body uses at rest (' + grouped(goals.minimum_kcal) + ' kcal), so it cannot be saved. The fastest rate is ' + num(most, digits + 1) + ' ' + unit + ' a week; a higher baseline activity on the page allows more.')) : null,
      bmi < UNDERWEIGHT ? h('p', {class: 'banner banner-warn'}, icon('warning', 'icon inline-icon'), h('span', {}, 'A BMI of ' + num(bmi, 1) + ' counts as underweight for adults (below 18.5). Talk to a health professional about this goal.')) : null].filter(Boolean));
  }
  from.addEventListener('input', sync);
  m.body.append(h('div', {class: 'fd-form'}, field('Goal weight (' + unit + ')', goal), rateField, field('Effective from', from)),
    h('datalist', {id: 'goal-rates'}, RATES[unit].map(r => h('option', {value: r}))), preview, reason.el,
    h('p', {class: 'form-note'}, 'The energy target is what you use at rest and in daily life, minus or plus the rate at 7,700 kcal per kilogram (about 3,500 per pound), a common rule of thumb. At most 1 kg (2.2 lb) a week.'));
  sync();
  async function save() {
    if (goal.value === '' || (change() && rate.value === '')) { m.error({code: 'required', message: 'Enter a goal weight and a weekly rate.'}); return; }
    const args = {goal_weight: change() ? Number(goal.value) : fromKg(start, unit), unit, ...(change() ? {rate_per_week: Number(rate.value)} : {}), ...(from.value ? {effective_from: from.value} : {}), ...reason.args()};
    await w.submit('goals.set', args, async r => { m.close(); toast('Weight goal saved: ' + grouped(r.goal.energy_kcal) + ' kcal a day from ' + dateMedium(r.goal.effective_from)); await refresh(); });
    reason.ask(m.el.querySelector('.form-error')?.dataset.code);
  }
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: save}, 'SAVE GOAL'));
  goal.focus();
  return m;
}

export function openEndGoal({o, refresh}) {
  const {goals, targets: t} = o, m = modal({title: 'End This Goal', cls: 'modal-choice'}), w = writer(m, {reload: () => refresh(), explain: appWords}), reason = reasonBox();
  const option = (value, checked, title, text) => h('label', {class: 'option'}, h('input', {type: 'radio', name: 'end', value, checked}), h('span', {class: 'option-text'}, h('strong', {}, title), h('span', {}, text)));
  m.body.append(h('p', {class: 'confirm-text'}, 'The goal moves to your earlier goals. What should the energy target be from today?'),
    h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Energy target after the goal'},
      goals.maintenance_kcal === null ? null : option('maintenance', true, grouped(goals.maintenance_kcal) + ' kcal', 'The energy that keeps your present weight before exercise'),
      option('keep', goals.maintenance_kcal === null, t.energy.kcal === null ? 'As it is' : grouped(t.energy.kcal) + ' kcal', 'Leave the target as it is')), reason.el);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), h('button', {type: 'button', class: 'btn btn-primary', onclick: async () => {
    await w.submit('goals.end', {energy: m.el.querySelector('input[type="radio"]:checked').value, ...reason.args()}, async () => { m.close(); toast('Weight goal ended'); await refresh(); });
    reason.ask(m.el.querySelector('.form-error')?.dataset.code);
  }}, 'END GOAL'));
  return m;
}

// "losing 0.2 kg a week", "steady": a pace in kilograms a week, negative when losing.
export const paceText = (kg, units) => (Math.abs(kg) < 0.02 ? 'steady' : (kg < 0 ? 'losing ' : 'gaining ') + massText(Math.abs(kg), units, 2) + ' a week');

// The weekly check-in: the pace of the last four weeks beside the plan, and which energy to go on with (morselog.goals.check_in).
export async function openCheckIn({refresh}) {
  if (document.querySelector('dialog.modal-checkin')) return null;
  const m = modal({title: 'Weekly Check-In', cls: 'modal-small modal-checkin'}), reason = reasonBox(), w = writer(m, {reload: async () => { await load(); await refresh(); }, explain: appWords});
  m.body.append(h('p', {class: 'detail-empty'}, 'Loading…'));
  const save = h('button', {type: 'button', class: 'btn btn-primary', disabled: true}, 'CHECK IN');
  const fact = (label, value) => h('div', {class: 'fact'}, h('dt', {}, label), h('dd', {}, value));
  async function load() {
    const {goals: g, targets: t, profile: p} = await read('targets.overview', {}), c = g.check_in;
    if (!g.goal || !c) { save.hidden = true; m.body.replaceChildren(h('p', {class: 'box-text'}, g.goal ? 'Log a weight first: the check-in starts from it.' : 'There is no weight goal to check. Set one first.'), link('/targets', {class: 'btn', onclick: () => m.close()}, 'TARGETS + PROFILE')); return; }
    const now = t.energy.kcal, option = (value, checked, kcal, text) => h('label', {class: 'option'}, h('input', {type: 'radio', name: 'checkin', value, checked}), h('span', {class: 'option-text'}, h('strong', {}, kcal === null ? 'As it is' : grouped(kcal) + ' kcal a day'), h('span', {}, text)));
    const pace = c.pace_kg_per_week, off = pace === null ? null : pace - c.planned_kg_per_week, fits = off !== null && Math.abs(off) < 0.05;
    const verdict = pace === null ? 'Too few weights to see a pace: weigh yourself at least once a week.' : fits ? 'That is the pace you planned.' : 'That is ' + massText(Math.abs(off), p.units, 2) + ' a week ' + (off < 0 ? 'lighter' : 'heavier') + ' than planned.';
    m.body.replaceChildren(h('p', {class: 'dash-lead'}, massText(g.goal.goal_kg, p.units) + ' is the goal; you weigh ' + massText(g.progress.current_kg, p.units) + '.'),
      h('dl', {class: 'facts facts-box'}, fact('Your last four weeks', pace === null ? 'Not enough weights' : paceText(pace, p.units)), fact('The plan', paceText(c.planned_kg_per_week, p.units)), fact('Energy eaten, daily average', c.average_kcal === null ? 'Nothing logged' : grouped(c.average_kcal) + ' kcal on ' + c.logged_days + ' logged days'), fact(g.goal.checked_on ? 'Last check-in' : 'Goal set on', dateMedium(c.last_on))),
      h('p', {class: 'form-note'}, verdict), h('h3', {class: 'mini-title'}, 'Energy target from today'),
      h('div', {class: 'options', role: 'radiogroup', 'aria-label': 'Energy target from today'}, option('keep', true, now, 'Keep the target you have'),
        g.suggested_kcal === null ? null : option('formula', false, g.suggested_kcal, 'For your present weight, by the formula the goal began with'),
        c.measured_kcal === null ? null : option('measured', false, c.measured_kcal, 'From what you ate and how your weight moved: this would have kept the plan')),
      c.measured_kcal === null ? h('p', {class: 'form-note'}, 'With at least 5 weights over 14 days and food on 20 of the last 27 days, Morselog also works the energy out from your own diary.') : null, reason.el);
    save.disabled = false; save.hidden = false;
  }
  save.addEventListener('click', async () => {
    const energy = m.el.querySelector('input[name="checkin"]:checked').value;
    await w.submit('goals.check_in', {energy, ...reason.args()}, async r => { m.close(); toast(r.target_version ? 'Checked in: ' + grouped(r.goal.energy_kcal) + ' kcal a day from today' : 'Checked in. The target stays'); await refresh(); });
    reason.ask(m.el.querySelector('.form-error')?.dataset.code);
  });
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => m.leave()}, 'CANCEL'), save);
  try { await load(); } catch (e) { m.error(e); }
  return m;
}
