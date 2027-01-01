// Dashboard (/dashboard): quick add, today, fasting, streaks, the energy history, the weight goal and trend, last week's
// nutrients, sleep and an invitation. One morselog.dashboard.get read; the chart choices redraw without another one.
import {h, icon, link, clear} from '../dom.js';
import {read, writeForm} from '../bridge.js';
import {ring, bar, timeChart} from '../charts.js';
import {select, toast} from '../dialog.js';
import {errorText} from '../meta.js';
import {openAddFood} from '../dialogs/add-food.js';
import {openNote} from '../dialogs/note.js';
import {openCoach} from '../dialogs/coach.js';
import {openCheckIn} from '../dialogs/weight-goal.js';
import {openBiometric} from '../dialogs/biometric.js';
import {openExercise} from '../dialogs/exercise.js';
import {openFast, planName, hoursText} from '../dialogs/fast.js';
import {num, grouped, atLeast, dateDay, dateMedium, addDays, instant} from '../format.js';
import {askReopen} from './diary.js';
import {address, plural, figure, signed} from './report-parts.js';
import {massDigits, devicesText} from '../body-format.js';
import {helpMark} from '../dialogs/answer.js';
import {lastFood, fourWeeksTo} from '../last-food.js';
import {view, keepView} from '../view-state.js';

const ENERGY = [['consumed', 'Consumed'], ['burned', 'Burned'], ['net', 'Net'], ['combined', 'Consumed and burned']];
const ENERGY_DAYS = [['7', 'Last 7 days'], ['14', 'Last 2 weeks'], ['28', 'Last 4 weeks'], ['56', 'Last 8 weeks']];
const WEIGHT_DAYS = [['7', 'Last 7 days'], ['14', 'Last 2 weeks'], ['21', 'Last 3 weeks'], ['28', 'Last 4 weeks'], ['56', 'Last 8 weeks'], ['92', 'Last 3 months'],
  ['183', 'Last 6 months'], ['366', 'Last year'], ['all', 'All time']];
// The chart choices and the folded cards (their ids), kept in the address, and in this browser for the next visit.
const STANDARD = {energy: 'consumed', energy_days: '7', weight: '92', goal: '1', fit: '1', folded: ''};
const choice = {...STANDARD, ...view.dashboard}, CHOICES = {energy: ENERGY, energy_days: ENERGY_DAYS, weight: WEIGHT_DAYS};
const folded = () => choice.folded.split(',').filter(Boolean);

// The cards of each column, for one, two and three columns. A card keeps its column when others are folded or grow.
const LAYOUT = [
  [['today', 'coach', 'energy', 'fasting', 'streak', 'goal', 'weight', 'week', 'sleep', 'invite']],
  [['today', 'energy', 'goal', 'week', 'invite'], ['coach', 'fasting', 'streak', 'weight', 'sleep']],
  [['today', 'energy', 'sleep'], ['coach', 'fasting', 'streak', 'week'], ['goal', 'weight', 'invite']]
];
const WIDER = [matchMedia('(min-width: 1090px), (min-width: 764px) and (max-width: 900px)'), matchMedia('(min-width: 1470px)')];
function arrange(grid, cards = grid.querySelectorAll('.dash-card')) {
  const by = new Map([...cards].map(c => [c.dataset.card, c]));
  clear(grid, LAYOUT[WIDER.filter(q => q.matches).length].map(ids => h('div', {class: 'dash-col'}, ids.map(id => by.get(id)))));
  return grid;
}
for (const q of WIDER) q.addEventListener('change', () => { const grid = document.querySelector('.dash-grid'); if (grid) arrange(grid); });

const card = (id, title, ...body) => h('details', {class: 'card dash-card', open: !folded().includes(id), dataset: {card: id}},
  h('summary', {}, h('h2', {class: 'card-title'}, title), icon('chevron-down', 'icon dash-chevron')), h('div', {class: 'dash-body'}, body));
const pair = (label, value) => h('div', {class: 'fact'}, h('dt', {}, label), h('dd', {}, value));

// `giveBack` puts the page's own choices into the address again once a dialog that used it is closed.
function quickAdd(d, ctx, giveBack) {
  const refresh = () => ctx.refresh(), date = d.date, query = ctx.query;
  const opened = m => { if (m) { const closed = m.onclose; m.onclose = () => { if (closed) closed(); giveBack(); }; } };
  const button = (id, label, name) => h('button', {type: 'button', class: 'tool', dataset: {add: id}, onclick: () => open[id]()}, icon(name, 'tool-icon'), label);
  const problem = h('p', {class: 'inline-error quick-problem', role: 'alert', hidden: true});
  // A completed day takes no food, exercise or note (readings and fasts it does), so the page asks to reopen it before the form
  // opens, as the diary does. The day is read for that when a button is pressed: until it arrives the button is dimmed and takes
  // no second click, and another button takes its place.
  let asked = null;
  const waitFor = id => { asked = id; for (const b of node.querySelectorAll('.tool')) if (b.dataset.add === id) b.setAttribute('aria-busy', 'true'); else b.removeAttribute('aria-busy'); };
  async function onToday(id, show) {
    if (asked === id) return;
    waitFor(id);
    problem.hidden = true;
    try {
      const view = await read('diary.get', {date}), form = writeForm();
      if (asked !== id || !node.isConnected || document.querySelector('dialog[open]')) return;
      if (view.day.status === 'completed') {
        const yes = await askReopen(date);
        giveBack();
        if (!yes) return;
        await form.submit('days.reopen', {date});
        toast('Day reopened');
        await ctx.refresh();
      }
      opened(show(view));
    } catch (e) { problem.textContent = errorText(e); problem.hidden = false; }
    finally { if (asked === id) waitFor(null); }
  }
  const open = {
    food: () => onToday('food', () => openAddFood({date, refresh, query: query.get('q') || '', scope: query.get('scope') || 'all'})),
    exercise: () => onToday('exercise', () => openExercise({date, refresh})),
    biometric: () => opened(openBiometric({date, refresh, kind: query.get('kind'), tab: query.get('tab')})),
    note: () => onToday('note', view => openNote({view, refresh: async () => { await ctx.refresh(); return {view: await read('diary.get', {date})}; }})),
    fast: () => opened(openFast({refresh}))
  };
  const node = h('section', {class: 'card quick-card'}, h('h2', {class: 'card-title'}, 'Add to Today'),
    h('div', {class: 'quick-tools'}, button('food', 'FOOD', 'tool-food'), button('exercise', 'EXERCISE', 'tool-exercise'), button('biometric', 'BIOMETRIC', 'tool-biometric'),
      button('note', 'NOTE', 'tool-note'), button('fast', 'FAST', 'tool-fast')), problem);
  return {open, node};
}

function todayCard(d) {
  const t = d.today, over = t.remaining !== null && t.remaining < 0;
  return card('today', 'Today, ' + dateMedium(d.date),
    h('div', {class: 'today-row'}, ring({size: 96, fraction: t.target ? t.consumed / t.target : 0, color: over ? 'ring-red' : 'ring-energy', value: grouped(t.consumed), unit: 'kcal', label: 'Consumed'}),
      h('dl', {class: 'facts'}, pair('Target', t.target === null ? 'Not set' : grouped(t.target) + ' kcal'),
        t.remaining === null ? null : pair(over ? 'Over target' : 'Left to eat', grouped(Math.abs(t.remaining)) + ' kcal'),
        pair('Burn, whole day', t.burned === null ? 'Add a weight to see it' : grouped(t.burned) + ' kcal'), pair('Foods logged', grouped(t.entries)))),
    h('div', {class: 'dash-actions'}, link('/diary/' + d.date, {class: 'btn btn-primary'}, t.entries ? 'OPEN THE DIARY' : 'LOG THE FIRST FOOD')));
}

function fastingCard(d, open) {
  const f = d.fasting, now = f.current, waiting = now && now.hours === 0;
  return card('fasting', 'Fasting',
    now ? [h('p', {class: 'dash-lead'}, h('strong', {}, waiting ? 'Scheduled: ' + planName(now) : hoursText(now.hours) + ' of ' + hoursText(now.goal_hours))), bar(now.hours / now.goal_hours, now.hours >= now.goal_hours ? 'fill-green' : 'fill-fast'),
      h('p', {class: 'muted dash-small'}, (waiting ? 'Starts ' : 'Started ') + instant(now.start_at))] : h('p', {class: 'dash-lead'}, 'You are not fasting right now.'),
    h('dl', {class: 'facts facts-box'}, pair('Finished fasts', grouped(f.completed)), pair('Longest', hoursText(f.longest_hours)), pair('Time fasted in all', hoursText(f.total_hours)),
      pair('Average, last seven', f.average_hours === null ? '—' : hoursText(f.average_hours))),
    h('div', {class: 'dash-actions'}, now ? null : h('button', {type: 'button', class: 'btn btn-primary', onclick: () => open.fast()}, 'START A FAST'), link('/more/fasting', {class: 'btn'}, now ? 'OPEN THE TIMER' : 'PAST FASTS')));
}

function streakCard(d) {
  const s = d.streak, t = d.totals, best = s.current > 0 && s.current === s.longest;
  return card('streak', 'Logging Streak',
    h('div', {class: 'streak'}, icon('streak', 'streak-icon'), h('strong', {class: 'streak-days'}, grouped(s.current)), h('span', {}, s.current === 1 ? 'day in a row' : 'days in a row')),
    h('p', {class: 'dash-small dash-center'}, !s.current ? 'Add something you ate today and a new streak begins.' : best ? 'This is your longest streak so far.' : grouped(s.longest - s.current + 1) + ' more to set a new record.'),
    s.longest ? h('p', {class: 'muted dash-small dash-center'}, 'Longest: ' + plural(s.longest, 'day') + ', ' + dateDay(s.longest_from) + ' to ' + dateDay(s.longest_to)) : null,
    h('h3', {class: 'mini-title'}, 'Since ' + (t.first_day ? dateDay(t.first_day) : 'you began')),
    h('dl', {class: 'facts facts-box'}, pair('Foods', grouped(t.foods)), pair('Days with food', grouped(t.days_logged)), pair('Days completed', grouped(t.days_completed)), pair('Exercises', grouped(t.exercises)),
      pair('Biometrics', grouped(t.readings)), pair('Fasts', grouped(t.fasts))));
}

function energyCard(d, save) {
  const plot = h('div', {}), line = h('p', {class: 'dash-small dash-center'});
  const what = select(ENERGY, choice.energy, {'aria-label': 'Energy shown'}), days = select(ENERGY_DAYS, choice.energy_days, {'aria-label': 'Days shown'});
  const draw = () => {
    const list = d.energy_history.slice(-Number(days.value)), eaten = x => (x.entries ? x.consumed : null);
    const value = {consumed: eaten, burned: x => x.burned, net: x => (x.entries && x.burned !== null ? x.consumed - x.burned : null)};
    const series = (what.value === 'combined' ? ['consumed', 'burned'] : [what.value]).map((id, i) => ({name: id === 'net' ? 'Consumed less burned' : id === 'burned' ? 'Burned' : 'Consumed',
      color: id === 'burned' ? 2 : i + 1, points: list.map(x => ({date: x.date, value: value[id](x)}))}));
    const known = list.slice(0, -1).map(value[what.value === 'combined' ? 'consumed' : what.value]).filter(v => v !== null);
    clear(plot, timeChart({series, limits: what.value === 'consumed' || what.value === 'combined' ? [{name: 'Target', points: list.map(x => ({date: x.date, value: x.target}))}] : [],
      from: list[0].date, to: d.date, unit: 'kcal', height: 210, label: ENERGY.find(([id]) => id === what.value)[1] + ' energy per day'}));
    line.textContent = known.length ? 'Average before today: ' + (what.value === 'net' ? signed(known.reduce((a, v) => a + v, 0) / known.length) : grouped(known.reduce((a, v) => a + v, 0) / known.length)) + ' kcal' +
      (what.value === 'combined' ? ' consumed' : '') : '';
  };
  what.addEventListener('change', () => { save({energy: what.value}); draw(); });
  days.addEventListener('change', () => { save({energy_days: days.value}); draw(); });
  draw();
  return card('energy', 'Energy History', plot, line, h('div', {class: 'dash-filters'}, what, days));
}

const coachCard = refresh => card('coach', 'Coach', h('div', {class: 'goal-row'}, icon('assistant', 'goal-icon'), h('p', {class: 'dash-small'}, 'Ask how well you log, what to eat next or whether your goals still fit. The answers come from your diary.')),
  h('div', {class: 'dash-actions'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: () => openCoach({refresh})}, 'ASK THE COACH')));

function goalCard(d, addWeight, refresh) {
  const w = d.weight, g = w.goal, kg = x => num(x, massDigits(w.unit)) + ' ' + w.unit;
  const direction = g && (g.goal < g.start ? 'Lose ' : g.goal > g.start ? 'Gain ' : 'Keep ');
  const pace = w.trend ? (Math.abs(w.trend.per_week) < (w.unit === 'st' ? 0.008 : 0.05) ? 'Steady' : signed(Number(w.trend.per_week.toFixed(2)), w.unit) + ' a week') : 'Needs a week of readings';
  const open = g && !g.reached, nearing = open && w.trend && w.latest && (g.goal - w.latest.value) * w.trend.per_week > 0;
  return card('goal', 'Weight Goal', g && g.check_in_due ? h('p', {class: 'banner banner-info'}, 'A week has passed: time for your check-in.') : null,
    h('div', {class: 'goal-row'}, icon('goal', 'goal-icon'), h('div', {}, h('strong', {class: 'dash-lead'}, g ? direction + (g.goal === g.start ? kg(g.goal) : kg(Math.abs(g.goal - g.start)) + ', to ' + kg(g.goal)) : 'No weight goal is set'),
      h('p', {class: 'muted dash-small'}, g ? 'Since ' + dateDay(g.from) + (g.per_week ? ', planned at ' + num(g.per_week, massDigits(w.unit, 2)) + ' ' + w.unit + ' a week' : '') : 'A goal turns a weight and a pace into a daily energy target.'))),
    g && g.goal !== g.start ? [bar(g.progress_percent / 100, 'fill-green'), h('p', {class: 'dash-small dash-center'}, g.reached ? 'Goal reached.' : num(g.progress_percent, 0) + '% of the way')] : null,
    h('dl', {class: 'facts facts-box'}, pair('Latest weight', w.latest ? kg(w.latest.value) : '—'), pair('Trend, last 4 weeks', pace),
      open && g.planned_date ? pair('Goal date, planned rate', dateDay(g.planned_date)) : null,
      open && w.trend ? pair('Goal date, this trend', w.forecast_date ? dateDay(w.forecast_date) : nearing ? 'More than 5 years away' : 'Not getting closer') : null),
    open ? h('p', {class: 'muted dash-small'}, 'Both dates count from today and your latest weight. The trend is a line through all readings of the 4 weeks.') : null,
    h('div', {class: 'dash-actions'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: addWeight}, 'ADD WEIGHT'), g ? h('button', {type: 'button', class: 'btn', onclick: () => openCheckIn({refresh})}, 'CHECK IN') : null, link('/targets', {class: g ? 'link-btn' : 'btn'}, g ? 'CHANGE GOAL' : 'SET A GOAL')));
}

function weightCard(d, save) {
  const w = d.weight, plot = h('div', {}), title = h('p', {class: 'dash-lead'});
  const days = select(WEIGHT_DAYS, choice.weight, {'aria-label': 'Weight period'});
  const toggle = (label, key, off) => h('label', {class: 'switch-line'}, h('input', {type: 'checkbox', checked: choice[key] === '1' && !off, disabled: off, onchange: ev => { save({[key]: ev.target.checked ? '1' : '0'}); draw(); }}), label);
  const draw = () => {
    const from = days.value === 'all' ? (w.points[0] || {date: addDays(d.date, -27)}).date : addDays(d.date, 1 - Number(days.value)), list = w.points.filter(p => p.date >= from);
    const change = list.length > 1 ? list[list.length - 1].value - list[0].value : null, goal = w.goal && choice.goal === '1' ? w.goal.goal : null;
    title.textContent = change === null ? 'Change: not enough readings' : 'Change: ' + signed(Number(change.toFixed(massDigits(w.unit))), w.unit) + ', first to last reading';
    clear(plot, timeChart({kind: 'line', series: [{name: 'Weight', color: 1, points: list}], limits: goal === null ? [] : [{name: 'Goal', points: every(from, d.date).map(date => ({date, value: goal}))}],
      from, to: d.date, unit: w.unit, height: 210, fit: choice.fit === '1', label: 'Weight readings', empty: 'No weight in this period'}));
  };
  days.addEventListener('change', () => { save({weight: days.value}); draw(); });
  draw();
  return card('weight', 'Weight Trend', title, plot, h('div', {class: 'dash-filters'}, days), toggle('Show the goal line' + (w.goal ? '' : ' (no goal set)'), 'goal', !w.goal), toggle('Zoom in on the readings', 'fit'));
}
const every = (from, to) => { const out = []; for (let date = from; date <= to; date = addDays(date, 1)) out.push(date); return out; };

function weekCard(d) {
  const w = d.week;
  const row = (n, over) => h('li', {class: 'week-row'}, h('span', {class: 'week-name'}, link('/trends/charts?' + new URLSearchParams({period: '28', charts: n.nutrient}), {}, n.name),
    h('span', {class: 'muted', title: n.partial ? 'On some days a food does not report it' : null}, atLeast(figure(n.average), n.lacking) + ' of ' + figure(n.limit) + ' ' + n.unit)), bar(n.percent === null ? 1 : n.percent / 100, over ? 'fill-red' : 'fill-grey'), h('span', {class: 'week-pct'}, n.percent === null ? '' : num(n.percent, 0) + '%'));
  return card('week', 'Last Week’s Nutrients', !w.days ? [h('p', {class: 'dash-lead'}, 'Nothing was logged in the seven days before today.'), lastFood(w.from, day => ['The last day with food is ' + dateMedium(day) + '. ', link(address('/trends/report', fourWeeksTo(day)), {}, 'Show the four weeks before it')], 'dash-small')] : [
    h('p', {class: 'muted dash-small'}, 'Daily averages, ' + dateDay(w.from) + ' to ' + dateDay(w.to) + ', against your targets.'),
    w.short.length ? [h('h3', {class: 'mini-title'}, 'Furthest below target'), h('ul', {class: 'week-list'}, w.short.map(n => row(n, false)))] : h('p', {class: 'dash-small'}, 'On average no nutrient that can be judged was below its target.'),
    w.over.length ? [h('h3', {class: 'mini-title'}, 'Above the maximum'), h('ul', {class: 'week-list'}, w.over.map(n => row(n, true)))] : h('p', {class: 'dash-small'}, 'On average no nutrient was above its maximum.')],
  h('div', {class: 'dash-actions'}, link(address('/trends/report', {from: w.from, to: w.to}), {class: 'btn'}, 'FULL REPORT'), w.short.length ? link('/foods/suggest', {class: 'btn'}, 'SUGGEST FOODS') : null));
}

function sleepCard(d, addSleep) {
  const s = d.sleep;
  return card('sleep', 'Sleep', h('div', {class: 'goal-row'}, icon('sleep', 'goal-icon'), h('div', {}, h('strong', {class: 'dash-lead'}, s.latest ? hoursText(s.latest.value) : 'No sleep recorded'),
    h('p', {class: 'muted dash-small'}, s.latest ? 'On ' + dateDay(s.latest.date) + (s.average === null ? '' : '. Average, last 4 weeks: ' + hoursText(s.average)) : 'Add how long you slept as a biometric.'))),
  s.points.length ? timeChart({series: [{name: 'Sleep', color: 1, points: s.points}], from: addDays(d.date, -27), to: d.date, unit: 'hours', height: 150, label: 'Hours slept, last 4 weeks'}) : null,
  h('p', {class: 'muted dash-small'}, (s.latest ? 'This is the time you slept; sleep stages are not recorded. ' : '') + devicesText(d.devices)),
  h('div', {class: 'dash-actions'}, h('button', {type: 'button', class: 'btn btn-primary', onclick: addSleep}, 'ADD SLEEP'), link('/more/devices', {class: 'btn'}, 'DEVICES')));
}
const inviteCard = () => card('invite', 'Bring a Friend', h('div', {class: 'goal-row'}, icon('invite', 'goal-icon'), h('p', {class: 'dash-small'}, 'Keeping a diary is easier in company. See how an invitation to Morselog works.')),
  h('div', {class: 'dash-actions'}, link('/more/referrals', {class: 'btn'}, 'REFERRALS')));

export async function dashboardPage(ctx) {
  for (const key of Object.keys(choice)) { const asked = ctx.query.get(key); if (asked && (!CHOICES[key] || CHOICES[key].some(([id]) => id === asked))) choice[key] = asked; }
  const d = await read('dashboard.get', {});
  ctx.setAccount(d.account);
  ctx.setToday(d.date);
  // Only what differs from the standard page goes into the address.
  const show = () => { if (location.pathname === '/dashboard') ctx.setQuery(Object.fromEntries(Object.entries(choice).filter(([k, v]) => v !== STANDARD[k]))); };
  const save = change => { Object.assign(choice, change); keepView({dashboard: {...choice}}); show(); };
  const quick = quickAdd(d, ctx, show), reading = kind => () => openBiometric({date: d.date, kind, refresh: () => ctx.refresh(), syncUrl: false});
  const grid = arrange(h('div', {class: 'dash-grid'}), [todayCard(d), coachCard(() => ctx.refresh()), energyCard(d, save), fastingCard(d, quick.open), streakCard(d), goalCard(d, reading('weight'), () => ctx.refresh()), weightCard(d, save), weekCard(d), sleepCard(d, reading('sleep')), inviteCard()]);
  // "toggle" does not bubble, so it is caught on the way down.
  grid.addEventListener('toggle', ({target}) => {
    if (!target.dataset.card || target.open !== folded().includes(target.dataset.card)) return;
    save({folded: (target.open ? folded().filter(id => id !== target.dataset.card) : [...folded(), target.dataset.card]).join(',')});
  }, true);
  const node = h('div', {class: 'dashboard-page'},
    h('div', {class: 'page-head'}, h('div', {}, h('h1', {class: 'page-title'}, 'Dashboard', helpMark('dashboard', 'the Dashboard')), h('p', {class: 'page-desc'}, 'Where you stand today, and how the last weeks went.'))),
    quick.node, grid);
  return {title: 'Dashboard', node, after: () => {
    const add = ctx.query.get('add'), other = {coach: () => openCoach({refresh: () => ctx.refresh()}), checkin: () => openCheckIn({refresh: () => ctx.refresh()})}[ctx.query.get('open')];
    if (!Object.hasOwn(quick.open, add)) show(); else if (!document.querySelector('dialog[open]')) quick.open[add]();
    if (other) other();
  }};
}
