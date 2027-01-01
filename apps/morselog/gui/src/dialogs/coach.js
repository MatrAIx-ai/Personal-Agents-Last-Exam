// The coach: five questions it answers from the diary itself (dashboard.get, reports.summary, diary.get, foods.suggest,
// targets.overview). Nothing is written and no figure is made up: a question without enough data says what is missing.
// Anything typed freely would need an online service, and the answer says so.
import {h, icon, clear} from '../dom.js';
import {read} from '../bridge.js';
import {modal} from '../dialog.js';
import {navigate} from '../router.js';
import {errorText, nutrientName, nutrientUnit} from '../meta.js';
import {num, grouped, addDays, dateDay, foodName} from '../format.js';
import {massText, massDigits} from '../body-format.js';
import {waterText} from './water.js';
import {openCheckIn, paceText} from './weight-goal.js';

const days = n => grouped(n) + (n === 1 ? ' day' : ' days'), list = xs => (xs.length < 2 ? xs.join('') : xs.slice(0, -1).join(', ') + ' and ' + xs[xs.length - 1]);
const amount = (id, v) => (id === 'energy' ? grouped(v) : num(v, 1)) + ' ' + nutrientUnit(id);

// Each answer: {say: [paragraph or list], go: [[button text, run]]}.
async function habits() {
  const d = await read('dashboard.get', {}), from = addDays(d.date, -28), past = d.energy_history.filter(x => x.date >= from && x.date < d.date), empty = past.filter(x => !x.entries), thin = past.filter(x => x.entries && x.entries < 4);
  const s = await read('reports.summary', {from, to: addDays(d.date, -1)}), last = empty[empty.length - 1];
  if (empty.length === past.length) {
    const {last_date} = await read('account.get', {});
    return last_date && last_date < d.date ? {say: ['The last ' + days(past.length) + ' hold no food. The diary stops on ' + dateDay(last_date) + '.', 'One food today starts a new streak; the longest so far was ' + days(d.streak.longest) + '.'],
      go: [['OPEN ' + dateDay(last_date).toUpperCase(), '/diary/' + last_date], ['OPEN TODAY', '/diary']]} : {say: [d.totals.days_logged > 1 ? 'The ' + days(past.length) + ' before today hold no food. Today is a new start.' : 'There is no food in your diary before today. Three or four days in a row already show what a usual day looks like.'], go: [['OPEN THE DIARY', '/diary']]};
  }
  return {say: ['You logged food on ' + (past.length - empty.length) + ' of the last ' + days(past.length) + ', and marked ' + s.counts.completed + ' of them complete.',
    d.streak.current ? 'Your streak stands at ' + days(d.streak.current) + (d.streak.current === d.streak.longest ? ', the longest you have had.' : '; the longest was ' + days(d.streak.longest) + '.') : 'There is no streak right now. One food today starts the next one.',
    empty.length ? 'Without food: ' + (empty.length > 5 ? empty.length + ' days, most recently ' : '') + list(empty.slice(-5).map(x => dateDay(x.date))) + '.' : 'No day is empty. That makes the averages worth trusting.',
    thin.length ? 'On ' + days(thin.length) + ' you logged fewer than four foods, for example ' + dateDay(thin[thin.length - 1].date) + '. A forgotten meal makes a day look lighter than it was.' : null,
    s.water.days ? 'Water is noted on ' + days(s.water.days) + ', ' + waterText(s.water.average_ml, s.water.unit) + ' on average.' : 'You noted no water in these weeks.'],
  go: last ? [['OPEN ' + dateDay(last.date).toUpperCase(), '/diary/' + last.date]] : [['OPEN THE REPORT', '/trends/report']]};
}
async function meal() {
  const r = await read('foods.suggest', {limit: 3}), left = r.energy_left, {meals} = await read('meals.list', {}), fits = left === null ? [] : meals.filter(m => m.energy !== null && m.energy <= left).sort((a, b) => b.energy - a.energy)[0];
  if (!r.gaps.length) return {say: ['Today meets every minimum already, so nothing has to be added.'], go: [['OPEN THE DIARY', '/diary']]};
  return {say: [left === null ? 'You have no energy target, so I look only at what is missing.' : left > 0 ? 'You have ' + grouped(left) + ' kcal left today.' : 'You are ' + grouped(-left) + ' kcal over today’s energy target, so these are small.',
    r.foods.length ? 'One serving of these brings the most of what today still lacks:' : 'No common food fits what is left of today.',
    r.foods.length ? r.foods.map(f => [h('strong', {}, foodName(f.name)), ', ' + grouped(f.energy_per_serving) + ' kcal: ' + list(f.closes.slice(0, 3).map(c => nutrientName(c.nutrient).replace(/^[A-Z](?=[a-z])/, x => x.toLowerCase()) + ' ' + Math.round(c.share * 100) + '%')) + ' of what is missing'].flat()) : null,
    fits && fits.name ? ['Among your own meals, ', h('strong', {}, fits.name), ' fits: ' + grouped(fits.energy) + ' kcal.'] : null], go: [['MORE FOODS LIKE THESE', '/foods/suggest']]};
}
async function cheer() {
  const d = await read('dashboard.get', {}), g = d.weight.goal, w = d.week, good = [];
  if (d.streak.current > 1) good.push(days(d.streak.current) + ' in a row with food in the diary. ' + (d.streak.current === d.streak.longest ? 'You have never kept it up longer.' : d.streak.longest - d.streak.current + 1 + ' more beat your record.'));
  if (d.totals.foods) good.push(grouped(d.totals.foods) + ' foods on ' + days(d.totals.days_logged) + ' since ' + dateDay(d.totals.first_day) + '. That is a record worth keeping.');
  if (g && g.progress_percent >= 10) good.push(g.reached ? 'You reached your weight goal of ' + num(g.goal, massDigits(d.weight.unit)) + ' ' + d.weight.unit + '.' : 'You are ' + Math.round(g.progress_percent) + '% of the way to ' + num(g.goal, massDigits(d.weight.unit)) + ' ' + d.weight.unit + '.');
  if (w.days && !w.over.length) good.push('On average over the last seven days nothing was above its maximum.');
  if (d.fasting.completed) good.push(d.fasting.completed + (d.fasting.completed === 1 ? ' fast' : ' fasts') + ' finished, the longest ' + num(d.fasting.longest_hours, 1) + ' hours.');
  return {say: good.length ? [good.slice(0, 3), d.streak.logged_today ? 'Today is under way already. Keep going.' : 'One food logged today keeps it going.'] : ['Every diary starts with one food. Add the last thing you ate, and tomorrow there is something to look back on.'], go: [['OPEN THE DIARY', '/diary']]};
}
async function today() {
  const v = await read('diary.get', {}), e = v.energy, m = v.macros;
  if (!v.totals.entries) return {say: ['Nothing is logged today yet' + (e.target === null ? '.' : ', and the target is ' + grouped(e.target) + ' kcal.')], go: [['OPEN THE DIARY', '/diary']]};
  const aim = r => r.target ?? r.minimum, share = r => r.value / aim(r), under = v.targets.rows.filter(r => r.status === 'under' && r.nutrient !== 'water' && r.nutrient !== 'energy').sort((a, b) => share(a) - share(b)), over = v.targets.rows.filter(r => r.status === 'over');
  return {say: [v.totals.entries + (v.totals.entries === 1 ? ' food' : ' foods') + ' so far, ' + grouped(e.consumed) + ' kcal' + (e.target === null ? '.' : ' of ' + grouped(e.target) + ': ' + (e.remaining >= 0 ? grouped(e.remaining) + ' left.' : grouped(-e.remaining) + ' over.')),
    ['protein', 'carbs', 'fat'].map(id => nutrientName(id) + ': ' + grouped(m[id].consumed) + ' g' + (m[id].target === null ? '' : ' of ' + grouped(m[id].target) + ' g')),
    under.length ? 'Furthest below their target: ' + list(under.slice(0, 3).map(r => r.name + ' (' + amount(r.nutrient, r.value) + ' of ' + amount(r.nutrient, aim(r)) + ')')) + '.' : 'Every minimum that can be judged is met.',
    over.length ? 'Above the maximum: ' + list(over.slice(0, 3).map(r => r.name + ' (' + amount(r.nutrient, r.value) + ')')) + '.' : null,
    'Water: ' + waterText(v.water.ml, v.water.unit) + ' of ' + waterText(v.water.goal_ml, v.water.unit) + '.'], go: [['OPEN THE DIARY', '/diary']]};
}
async function goals(ctx) {
  const o = await read('targets.overview', {}), {goals: g, targets: t, profile: p} = o, c = g.check_in, kcal = t.energy.kcal, held = t.rows.filter(r => r.set_by === 'professional').length;
  const gap = kcal === null || g.maintenance_kcal === null ? null : Math.round(kcal - g.maintenance_kcal);
  return {say: [kcal === null ? 'No energy target is set.' : 'You aim for ' + grouped(kcal) + ' kcal a day' + (gap === null ? '.' : Math.abs(gap) < 20 ? ', about what keeps your weight before exercise.' : ', ' + grouped(Math.abs(gap)) + ' kcal ' + (gap < 0 ? 'below' : 'above') + ' what keeps your weight before exercise.'),
    g.goal ? 'Your goal is ' + massText(g.goal.goal_kg, p.units) + (g.progress ? ', and you weigh ' + massText(g.progress.current_kg, p.units) + '.' : '.') : 'You have no weight goal.',
    c && c.pace_kg_per_week !== null ? 'Over the last four weeks you were ' + paceText(c.pace_kg_per_week, p.units) + '; the plan is ' + paceText(c.planned_kg_per_week, p.units) + '.' : g.goal ? 'There are too few weights in the last four weeks to see a pace. Weigh yourself once or twice a week.' : null,
    c && c.due ? 'Your weekly check-in is due.' : null,
    held ? 'A professional set ' + held + (held === 1 ? ' of your limits' : ' of your limits') + '. Talk to them before you change one.' : null],
  go: g.goal ? [['CHECK IN', () => openCheckIn({refresh: ctx.refresh})], ['TARGETS', '/targets']] : [['SET A GOAL', '/targets']]};
}

const ASK = [['habits', 'How well do I keep my diary?', habits], ['meal', 'What could I eat next?', meal], ['cheer', 'Cheer me on', cheer], ['today', 'Sum up today', today], ['goals', 'Do my goals still fit?', goals]];

export function openCoach({refresh}) {
  if (document.querySelector('dialog.modal-coach')) return null;
  const m = modal({title: 'Coach', cls: 'modal-coach', light: true, subtitle: 'Answers from your own diary. No medical advice.'});
  const log = h('div', {class: 'coach-log', role: 'log', 'aria-label': 'Conversation'}), input = h('input', {type: 'text', class: 'text-input', maxlength: '500', 'aria-label': 'Ask something else', placeholder: 'Ask something else…'});
  const chips = h('div', {class: 'coach-asks'}, ASK.map(([id, text, run]) => h('button', {type: 'button', class: 'coach-ask', dataset: {ask: id}, onclick: () => ask(text, () => run({refresh}))}, text)));
  const leave = href => { m.close(); return navigate(href); };
  const say = x => (Array.isArray(x) && x.length && (Array.isArray(x[0]) || (typeof x[0] === 'string' && x.every(y => typeof y === 'string'))) ? h('ul', {}, x.map(y => h('li', {}, y))) : h('p', {}, x));
  async function ask(text, run) {
    const answer = h('div', {class: 'coach-answer'}, h('p', {class: 'muted'}, 'Reading your diary…'));
    log.append(h('p', {class: 'coach-question'}, text), answer);
    for (const b of chips.children) b.disabled = true;
    try {
      const {say: lines, go} = await run();
      clear(answer, lines.filter(Boolean).map(say), go && go.length ? h('div', {class: 'coach-go'}, go.map(([label, to]) => h('button', {type: 'button', class: 'btn btn-small', onclick: () => (typeof to === 'string' ? leave(to) : (m.close(), to()))}, label))) : null);
    } catch (e) { clear(answer, h('p', {class: 'inline-error', dataset: {code: e.code || 'error'}}, errorText(e))); }
    for (const b of chips.children) b.disabled = false;
    answer.scrollIntoView({block: 'nearest'});
  }
  const start = () => clear(log, h('div', {class: 'coach-answer'}, h('p', {}, h('strong', {}, 'What would you like to know?')), h('p', {}, 'Choose a question. Each answer is worked out from your diary at that moment.')));
  const typed = h('form', {class: 'coach-form', onsubmit: ev => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) { input.focus(); return; }
    input.value = '';
    ask(text, async () => ({say: ['A free conversation is not available here. I can answer the questions below.'], go: [['SUPPORT', '/support']]}));
  }}, input, h('button', {type: 'submit', class: 'btn'}, 'SEND'));
  start();
  m.body.append(log, chips, typed);
  m.foot.append(h('button', {type: 'button', class: 'btn btn-ghost', onclick: () => { start(); chips.firstChild.focus(); }}, icon('edit', 'icon inline-icon'), 'START OVER'), h('span', {class: 'spacer'}), h('button', {type: 'button', class: 'btn btn-primary', onclick: () => m.close()}, 'CLOSE'));
  chips.firstChild.focus();
  return m;
}
