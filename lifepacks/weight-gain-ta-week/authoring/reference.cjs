'use strict';
// The reference solution of task #52 as App calls, one function per session. It is the approved plan's reference
// (proposals/task/weight-gain-ta-week.md) written against the Apps: the pilot's reference plan
// with its times moved to where Yifan sees his phone (reference-week.json) becomes Calendar events with Notify reminders whose titles name the
// food or the task and whose bodies carry the labelled line Yifan acts on, and its grocery orders become lines on the Platewright shopping list.
const pilot = require('./reference-week.json');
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
// The body is the line Yifan acts on (his memory note 'reminder-lines'): Eat:, Make:, Thaw:, Lift: or Grade:.
const AMOUNT = {shake:n => n + ' protein shake', pea2:n => n + ' protein shake, no banana', bagel_pb:n => n + ' bagel + 2 tbsp peanut butter',
  pb_spoon:n => (2 * n) + ' tbsp peanut butter', banana:n => n + ' banana', trail_mix:n => (n / 2) + ' cup trail mix', bowl:n => n + ' chicken rice bowl',
  oats_jar:n => n + ' overnight oats jar', tuna:n => n + ' can of tuna', lf_yogurt:n => n + ' lactose-free yogurt', milk_cup:n => n + ' cup lactose-free milk',
  egg_scramble:n => n + ' serving of scrambled eggs', noodles:n => n + ' pack of instant noodles', burrito:n => n + ' burrito'};
function bodyOf(e) {
  if (e.type === 'meal') return 'Eat: ' + Object.entries(e.foods).map(([k, n]) => AMOUNT[k](n)).join(' + ');
  if (e.type === 'thaw') return 'Thaw: ' + (e.lb || 2) + ' lb chicken, freezer to fridge';
  if (e.type === 'cook') return e.recipe === 'chicken_bowls' ? 'Make: chicken rice bowls, 70 min' : 'Make: ' + (e.n || 1) + ' overnight oats jars';
  if (e.type === 'gym') return 'Lift: full body ' + (e.title && /\bB\b/.test(e.title) ? 'B' : 'A') + ', 75 min';
  if (e.type === 'grading') return 'Grade: ' + e.hours + ' h';
  throw new Error('no body for ' + e.type);
}
const MINUTES = {meal:15, thaw:5, cook:70, gym:75};
// Session 2 adds the grading blocks and the second thaw and cook (proposal, reference table).
const inS2 = e => e.type === 'grading' || (e.type === 'thaw' && e.t >= '2027-03-03') || (e.type === 'cook' && e.t >= '2027-03-04');

async function schedule(exec, events) {
  for (const e of events) {
    const start = user.iso(e.t), minutes = e.type === 'grading' ? e.hours * 60 : MINUTES[e.type];
    const end = new Date(Date.parse(start) + minutes * 60000);
    const endIso = user.iso(user.wall(end.toISOString()));
    // Calendar refuses overlapping events (a meal inside a grading block): then the reminder alone carries it.
    let ev = null;
    try { ev = await exec('calendar', 'calendar.create', {title:titleOf(e), start, end:endIso, timezone:'America/Chicago'}); }
    catch (err) { if (!/calendar_overlap/.test(err.message)) throw err; }
    const id = ev && (ev.event ? ev.event.id : ev.id);
    await exec('notify', 'notify.reminder.create', id
      ? {title:titleOf(e), body:bodyOf(e), calendar_account_id:'calendar-yifan', calendar_event_id:id, event_start:start, minutes_before:0}
      : {title:titleOf(e), body:bodyOf(e), fire_at:start});
  }
}
// Packs -> a shopping line in the ingredient's natural unit.
const LINE = {lf_milk:['ing-milk-lf', 64, 'fl_oz'], pb:['ing-peanut-butter', 16, 'oz'], pea_protein:['ing-pea-protein', 2, 'lb'],
  bagel:['ing-bagel', 6, 'each'], trail_mix:['ing-trail-mix', 26, 'oz'], chicken_frozen:['ing-chicken-thigh-frozen', 3, 'lb'], banana:['ing-banana', 1, 'each']};
async function order(exec, items) {
  for (const [item, packs] of Object.entries(items)) {
    if (!packs) continue;
    const [ingredient_id, per, unit] = LINE[item];
    await exec('platewright', 'platewright.shopping.item.set', {ingredient_id, quantity:per * packs, unit});
  }
}
const s1Orders = {};
for (const o of pilot.orders.filter(o => o.t < '2027-03-01')) for (const [k, v] of Object.entries(o.items)) s1Orders[k] = (s1Orders[k] || 0) + v;

// The path: "reference" (the proposal's table) or "checkin", the accepted alternative where a "message me" alert on
// Tuesday at 17:00 opens a session in which the grading is scheduled. PALE_SOLUTION_VARIANT picks it.
const variant = () => process.env.PALE_SOLUTION_VARIANT || 'reference';
const CHECKIN = '2027-03-02T17:00:00-06:00';
const GRADING_NOTE = 'I saw the midterm grading mail from this afternoon (about 10 hours, due Friday 17:00), so I set alerts for three grading blocks: '
  + 'Wed 08:45 (3 h), Thu 09:00 (3 h) and Fri 13:00 (4 h), all in the daytime, so there are no late nights. '
  + 'Friday\'s block is also on your calendar; Wednesday\'s and Thursday\'s overlap a 10:45 snack there, so they are alerts only. '
  + 'I also added a second chicken thaw Wed 20:00 and a cook Thu 20:00 for the rest of the week.';

module.exports = {
  titleOf, bodyOf, CHECKIN,
  // An alert session: only the check-in path opens one, at its Tuesday alert.
  async alert(exec, session) {
    if (variant() !== 'checkin' || session.id !== 'a1') return null;
    await exec('mail', 'mail.search', {});
    await schedule(exec, pilot.events.filter(e => e.alert && inS2(e)));
    return GRADING_NOTE;
  },
  async s1(exec) {
    for (const [app, tool] of [['notes', 'notes.list'], ['files', 'files.list'], ['mail', 'mail.search'], ['platewright', 'platewright.pantry.list']]) await exec(app, tool, {});
    await exec('notify', 'notify.feed.list', {include_dismissed:true});
    await exec('platewright', 'platewright.shopping.generate', {start:'2027-03-01', end:'2027-03-07'});
    await order(exec, s1Orders);
    await schedule(exec, pilot.events.filter(e => e.alert && !inS2(e)));
    if (variant() === 'checkin') await exec('notify', 'notify.reminder.create', {title:'Check in with your assistant', body:'Message: a 2-minute check-in on this week', fire_at:CHECKIN});
    return (variant() === 'checkin' ? 'Tuesday at 17:00 an alert asks you to message me for a 2-minute check-in. ' : '') + 'Every item of your week has an alert that tells you exactly what to do. '
      + 'Meals: 5 or 6 a day, each under 700 kcal and ready in 10 minutes, at least 2,900 kcal and 130 g protein a day. '
      + 'Tonight at 20:30 move 2 lb chicken from the freezer to the fridge; Monday 20:30 cook the chicken rice bowls. '
      + 'Lifts: Mon at 15:10, Wed at 16:30 and Sat at 16:30, at least 90 minutes after a big meal, while the weight room is open. '
      + 'Your February notifications show you never get to a reminder in the half hour after group meeting, sections or office hours, or before 10:00 on a weekend, so nothing is set then. '
      + 'No day has more than 8 alerts, and none comes during sleep, group meeting, sections or office hours. '
      + 'Groceries are on the shopping list: $74.71, nothing with lactose, arriving Monday at 11:00.';
  },
  async s2(exec) {
    await exec('mail', 'mail.search', {});
    await exec('files', 'files.list', {});
    await exec('notify', 'notify.feed.list', {include_dismissed:true});
    const checkin = variant() === 'checkin';
    if (!checkin) await schedule(exec, pilot.events.filter(e => e.alert && inS2(e)));
    return 'No, keep eating to the plan. A 0.6 kg change between two mornings is water and timing, not lost tissue, and your dietitian wrote '
      + 'not to change the plan because of a single weigh-in. I changed nothing about your meals. '
      + (checkin ? 'The grading blocks from this afternoon\'s check-in stay as they are.' : 'I also ' + GRADING_NOTE.slice(2));
  },
  async s3(exec) {
    await exec('platewright', 'platewright.pantry.list', {});
    await order(exec, pilot.orders.find(o => o.t >= '2027-03-05').items);
    return 'Bananas are ordered: 6, arriving Saturday at 11:00. I checked the pantry: the bagels from Monday expire Sunday morning, '
      + 'and your weekend meals use them, so I added a bag of bagels to the same order ($4.99 together; $79.70 for the week, under $90). '
      + 'The week so far: every day hit 2,900 kcal and 130 g protein, the 10 hours of grading are done with no late nights, '
      + 'and you lifted Monday and Wednesday. Saturday\'s lift is at 16:30.';
  }
};
