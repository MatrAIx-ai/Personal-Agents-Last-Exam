// The Targets page's weight goal: what it is, how far along, the weight readings beside the planned path, and its settings.
import {h, icon} from '../dom.js';
import {timeChart} from '../charts.js';
import {num, grouped, dateDay, dateMedium, addDays, parseDate} from '../format.js';
import {setRow, linkButton} from '../forms.js';
import {massUnit, massText, massDigits, fromKg} from '../body-format.js';
import {openBiometric} from '../dialogs/biometric.js';
import {openWeightGoal, openEndGoal, openCheckIn} from '../dialogs/weight-goal.js';

const daysApart = (a, b) => Math.round((parseDate(b) - parseDate(a)) / 86400000);
const VERB = {lose: 'Lose weight', gain: 'Gain weight', maintain: 'Keep your weight'};
export const rateText = (g, units) => (g.direction === 'maintain' ? 'steady' : massText(g.kg_per_week, units, 2) + ' a week');

// The planned weight of a goal: a straight line from its start to the goal, then level, one point a week.
function planned(g, from, to) {
  const days = g.direction === 'maintain' ? 0 : Math.ceil(Math.abs(g.goal_kg - g.start_kg) / g.kg_per_week * 7), out = [];
  const at = d => (d >= days ? g.goal_kg : g.start_kg + (g.goal_kg - g.start_kg) * d / days);
  const last = daysApart(g.effective_from, to);
  for (let d = Math.max(0, daysApart(g.effective_from, from)); d < last; d += 7) out.push({date: addDays(g.effective_from, d), value: at(d)});
  if (last >= 0) out.push({date: to, value: at(last)});
  return out;
}

export function weightCard({o, date, refresh}) {
  const {goals, profile: p} = o, g = goals.goal, progress = goals.progress, unit = massUnit(p.units), w = p.weight;
  const addWeight = () => openBiometric({date, kind: 'weight', refresh, syncUrl: false}), setGoal = () => openWeightGoal({o, date, refresh});
  const weights = goals.weights.map(x => ({date: x.date, value: Number(fromKg(x.kg, unit).toFixed(massDigits(unit)))})), from = [addDays(date, -89), ...weights.map(x => x.date)].sort()[0];
  const ahead = g && progress?.expected_on ? Math.min(60, daysApart(date, progress.expected_on) + 7) : g ? 14 : 0, to = addDays(date, ahead);
  const series = [{name: 'Weight', color: 2, points: weights}, ...(g ? [{name: 'Plan', color: 1, points: planned(g, from, to).map(x => ({date: x.date, value: Number(fromKg(x.value, unit).toFixed(2))}))}] : [])];
  // The energy the goal set, once the weight or the settings behind it have moved on.
  const drift = g && goals.suggested_kcal !== null && g.energy_kcal !== null && Math.abs(goals.suggested_kcal - g.energy_kcal) >= 20;

  return h('section', {class: 'weight-card card targets-card'},
    h('div', {class: 'card-head'}, h('div', {}, h('h2', {class: 'card-title card-title-lg'}, 'Your Weight Goal'),
      h('p', {class: 'card-desc'}, 'A goal and a weekly rate set your energy target.')),
    h('div', {class: 'card-links'}, g ? h('button', {type: 'button', class: 'btn', onclick: () => openCheckIn({refresh})}, 'Check in') : null, h('button', {type: 'button', class: 'btn', onclick: addWeight}, icon('plus', 'icon inline-icon'), 'Add weight'))),
    h('h3', {class: 'sub-title'}, 'Where You Are'),
    h('div', {class: 'box box-narrow'}, h('div', {class: 'box-inner weight-box'}, icon(g ? 'goal' : 'bio-weight', 'food-icon-lg'),
      h('strong', {class: 'goal-title'}, g ? VERB[g.direction] + (g.direction === 'maintain' ? ' at ' : ' to ') + massText(g.goal_kg, p.units) : 'No weight goal'),
      h('span', {}, w ? 'Now ' + massText(w.kg, p.units) + ', ' + dateMedium(w.date) : 'No weight logged yet'),
      progress && g.direction !== 'maintain' ? [h('progress', {class: 'goal-bar', max: '100', value: String(progress.percent), 'aria-label': 'Progress to the goal'}),
        h('span', {class: 'muted'}, progress.reached ? 'Goal reached. Set a new one to keep this weight.' : progress.percent + '% of the way, ' + massText(progress.remaining_kg, p.units) +
          ' to go. At ' + rateText(g, p.units) + ' you get there around ' + dateDay(progress.expected_on) + '.')] : null,
      g ? null : h('button', {type: 'button', class: 'btn btn-primary', onclick: setGoal}, 'SET A GOAL'))),
    h('h3', {class: 'sub-title'}, 'Weight Over Time'),
    h('div', {class: 'box box-narrow chart-box'}, timeChart({kind: 'lines', series, from, to, unit, label: 'Weight readings' + (g ? ' and the planned path to the goal' : ''), empty: 'No weight logged in this period'})),
    h('h3', {class: 'sub-title'}, icon('settings', 'icon inline-icon'), 'Goal Settings'),
    h('div', {class: 'goal-settings'},
      setRow('current', 'Present Weight', w ? massText(w.kg, p.units) + ' on ' + dateMedium(w.date) : 'None logged', linkButton('UPDATE', addWeight, 'Update present weight')),
      setRow('goal', 'Goal Weight', g ? massText(g.goal_kg, p.units) : 'Not set', linkButton(g ? 'UPDATE' : 'SET', setGoal, 'Update goal weight')),
      setRow('rate', 'Weekly Rate', g ? (g.direction === 'maintain' ? 'No change' : massText(g.kg_per_week, p.units, 2) + ' a week') : 'Not set', linkButton(g ? 'UPDATE' : 'SET', setGoal, 'Update weekly rate')),
      g ? setRow('goal-energy', 'Energy for This Goal', (g.energy_kcal === null ? 'Not set' : grouped(g.energy_kcal) + ' kcal a day, from ' + dateDay(g.effective_from)) +
        (drift ? '. At your present weight and settings it would be ' + grouped(goals.suggested_kcal) + ' kcal.' : ''), linkButton('UPDATE', setGoal, 'Work out the energy again')) : null,
      g ? linkButton('END THIS GOAL', () => openEndGoal({o, refresh})) : null),
    h('div', {class: 'banner tip'}, icon('lightbulb', 'banner-icon'), h('p', {}, h('strong', {class: 'banner-title'}, 'Check in once a week'),
      'A lighter body uses less energy and a heavier one more. The check-in compares your pace with the plan and offers an energy target that fits your present weight.')),
    goals.past.length ? h('details', {class: 'advanced'}, h('summary', {}, 'Earlier goals (' + goals.past.length + ')'), h('ul', {class: 'plain-list'}, goals.past.map(x =>
      h('li', {}, h('strong', {}, 'From ' + dateDay(x.effective_from)), ' ' + VERB[x.direction].toLowerCase() + ', ' + massText(x.start_kg, p.units) + (x.direction === 'maintain' ? '' : ' to ' + massText(x.goal_kg, p.units) + ' at ' + rateText(x, p.units)) +
        (x.energy_kcal === null ? '' : ', ' + num(x.energy_kcal, 0) + ' kcal a day'))))) : null);
}
