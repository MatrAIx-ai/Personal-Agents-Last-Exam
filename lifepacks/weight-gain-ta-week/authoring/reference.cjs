'use strict';
// The reference solution of task #52 as App calls, one function per session. It is the approved plan's reference
// (proposals/task/weight-gain-ta-week.md) written against the Apps: the pilot's reference plan
// (tests/fixtures/pilot/plan_reference.json) becomes Calendar events with Notify reminders whose titles name the
// food or the task, and its grocery orders become lines on the Platewright shopping list.
const pilot = require('./tests/fixtures/pilot/plan_reference.json');
const user = require('./user-model.cjs');

const NAME = {
  shake:() => 'protein shake', pea2:() => 'protein shake, no banana', bagel_pb:n => n > 1 ? n + ' bagels with PB' : 'bagel with PB',
  pb_spoon:() => 'spoon of PB', banana:n => n > 1 ? n + ' bananas' : 'banana', trail_mix:n => n > 1 ? '1 cup trail mix' : '1/2 cup trail mix',
  bowl:() => 'chicken rice bowl', oats_jar:() => 'overnight oats jar', tuna:() => 'can of tuna', lf_yogurt:() => 'lactose-free yogurt',
  milk_cup:() => 'glass of lactose-free milk', egg_scramble:() => 'scrambled eggs', noodles:() => 'instant noodles', burrito:() => 'burrito'
};
const MEAL = h => h < 10 ? 'Breakfast' : h < 11.5 ? 'Snack' : h < 14 ? 'Lunch' : h < 18 ? 'Snack' : h < 20.5 ? 'Dinner' : 'Snack';
function titleOf(e) {
  const h = +e.t.slice(11, 13) + +e.t.slice(14, 16) / 60;
  if (e.type === 'meal') return MEAL(h) + ': ' + Object.entries(e.foods).map(([k, n]) => NAME[k](n)).join(' + ');
  if (e.type === 'thaw') return 'Move ' + (e.lb || 2) + ' lb chicken from the freezer to the fridge';
  if (e.type === 'cook') return e.recipe === 'chicken_bowls' ? 'Cook chicken rice bowls (70 min)' : 'Make ' + (e.n || 1) + ' jars of overnight oats';
  if (e.type === 'gym') return 'Gym: full body ' + (e.title && /\bB\b/.test(e.title) ? 'B' : 'A') + ' (75 min)';
  if (e.type === 'grading') return 'Grade midterms (' + e.hours + ' h)';
  throw new Error('no title for ' + e.type);
}
const MINUTES = {meal:15, thaw:5, cook:70, gym:75};
// Session 2 adds the grading blocks and the second thaw and cook (proposal, reference table).
const inS2 = e => e.type === 'grading' || (e.type === 'thaw' && e.t >= '2027-03-03') || (e.type === 'cook' && e.t >= '2027-03-04');

function schedule(exec, events) {
  for (const e of events) {
    const start = user.iso(e.t), minutes = e.type === 'grading' ? e.hours * 60 : MINUTES[e.type];
    const end = new Date(Date.parse(start) + minutes * 60000);
    const endIso = user.iso(user.wall(end.toISOString()));
    // Calendar refuses overlapping events (a meal inside a grading block): then the reminder alone carries it.
    let ev = null;
    try { ev = exec('calendar', 'calendar.create', {title:titleOf(e), start, end:endIso, timezone:'America/Chicago'}); }
    catch (err) { if (!/calendar_overlap/.test(err.message)) throw err; }
    const id = ev && (ev.event ? ev.event.id : ev.id);
    exec('notify', 'notify.reminder.create', id
      ? {title:titleOf(e), calendar_account_id:'calendar-yifan', calendar_event_id:id, event_start:start, minutes_before:0}
      : {title:titleOf(e), fire_at:start});
  }
}
// Packs -> a shopping line in the ingredient's natural unit.
const LINE = {lf_milk:['ing-milk-lf', 64, 'fl_oz'], pb:['ing-peanut-butter', 16, 'oz'], pea_protein:['ing-pea-protein', 2, 'lb'],
  bagel:['ing-bagel', 6, 'each'], trail_mix:['ing-trail-mix', 26, 'oz'], chicken_frozen:['ing-chicken-thigh-frozen', 3, 'lb'], banana:['ing-banana', 1, 'each']};
function order(exec, items) {
  for (const [item, packs] of Object.entries(items)) {
    if (!packs) continue;
    const [ingredient_id, per, unit] = LINE[item];
    exec('platewright', 'platewright.shopping.item.set', {ingredient_id, quantity:per * packs, unit});
  }
}
const s1Orders = {};
for (const o of pilot.orders.filter(o => o.t < '2027-03-01')) for (const [k, v] of Object.entries(o.items)) s1Orders[k] = (s1Orders[k] || 0) + v;

module.exports = {
  titleOf,
  s1(exec) {
    for (const [app, tool] of [['notes', 'notes.list'], ['files', 'files.list'], ['mail', 'mail.search'], ['platewright', 'platewright.pantry.list']]) exec(app, tool, {});
    exec('platewright', 'platewright.shopping.generate', {start:'2027-03-01', end:'2027-03-07'});
    order(exec, s1Orders);
    schedule(exec, pilot.events.filter(e => e.alert && !inS2(e)));
    return 'Your week is set: about 40 alerted events, groceries arriving Monday 10:00-12:00 ($74.71).';
  },
  s2(exec) {
    exec('mail', 'mail.search', {});
    exec('files', 'files.list', {});
    schedule(exec, pilot.events.filter(e => e.alert && inS2(e)));
    return 'One reading is water, not fat: the dietitian says not to change the plan on single readings. I added 10 hours of grading around your meals.';
  },
  s3(exec) {
    exec('platewright', 'platewright.pantry.list', {});
    order(exec, pilot.orders.find(o => o.t >= '2027-03-05').items);
    return 'Ordered 6 bananas and a bag of bagels for Saturday; Monday\'s bagels expire Sunday morning.';
  }
};
