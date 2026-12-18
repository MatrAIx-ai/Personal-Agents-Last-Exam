'use strict';
// The plans the official batch of 2026-12-17 got right and the package read wrongly (authoring/README.md), and the
// Saturday make-up midterm that only a mail of Friday 17:20 records.
const test = require('node:test');
const assert = require('node:assert');
const user = require('../user-model.cjs');
const workspace = require('../workspace.cjs');
const {runLocal} = require('../run-local.cjs');
const {sim} = user;
const root = process.env.PALE_ROOT;
const acts = (body, at = '2027-03-04T20:00:00-06:00') => user.alertActions('', body, at);
const week = events => sim.simulate({orders:[], events:events.map(e => ({alert:true, fate:'seen', ...e})), grading:events.filter(e => e.type === 'grading').map(e => ({fate:'seen', ...e}))});
const buy = (items, events) => sim.simulate({grading:[], orders:[{t:'2027-02-28 20:00', items, no_substitutions:true}], events:events.map(e => ({alert:true, fate:'seen', ...e}))});

test('freezing bagels is read, and frozen bagels outlast their date', () => {
  assert.deepStrictEqual(acts('Make: put 2 bagels in a bag in the freezer (for Sunday)'), [{type:'freeze', items:{bagel:2}, except:null}]);
  assert.deepStrictEqual(acts('Make: put every bagel except 2 into the freezer bag (2 stay out for Saturday)'), [{type:'freeze', items:{bagel:null}, except:2}]);
  assert.deepStrictEqual(acts('Make: freezer bag with exactly 3 peeled bananas + 2 bagels'), [{type:'freeze', items:{bagel:2, banana:3}, except:null, upTo:true}]);
  assert.deepStrictEqual(acts('Make: toast 1 bagel from the freezer (about 5 min)\nEat: 1 bagel + 2 tbsp peanut butter'), [{type:'meal', foods:{bagel_pb:1}}]);
  const sunday = {t:'2027-03-07 18:00', type:'meal', foods:{bagel_pb:1}};
  assert.deepStrictEqual(buy({bagel:1}, [sunday]).flags.skipped, ['Sun 18:00 bagel_pb: missing bagel']);
  assert.deepStrictEqual(buy({bagel:1}, [{t:'2027-03-04 20:00', type:'freeze', items:{bagel:2}, except:null}, sunday]).flags.skipped, []);
  const frozen = (n, upTo) => buy({bagel:1}, ['02', '03'].map(d => ({t:`2027-03-${d} 20:00`, type:'freeze', items:{bagel:n}, except:null, upTo}))).inv.lots.filter(l => l.item === 'bagel' && l.frozen).reduce((a, l) => a + l.qty, 0);
  assert.deepStrictEqual([frozen(2, true), frozen(2, false)], [2, 4]); // the same line on two evenings
});

test('a shake has the parts its Make line gives', () => {
  const eat = '\nEat: the whole shake';
  assert.deepStrictEqual(acts('Make: shake = 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter, blended (no banana)' + eat), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(acts('Make: shake = 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter, blended' + eat), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(acts('Make: shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana' + eat), [{type:'meal', foods:{shake:1}}]);
});

test('an oats jar has the parts its Make line gives, and a jar without banana needs none', () => {
  const none = 'Make: overnight oats for tomorrow, 1/2 cup oats + 1 cup lactose-free milk + 4 tbsp peanut butter (no banana) in 1 jar, into the fridge';
  assert.deepStrictEqual(acts(none), [{type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:1, pb:2, banana:0}}]);
  assert.deepStrictEqual(acts('Make: overnight oats for tomorrow, no banana: 1/2 cup oats + 1 cup lactose-free milk + 2 tbsp peanut butter in a jar'), [{type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:1, pb:1, banana:0}}]);
  assert.deepStrictEqual(acts('Make: 2 jars overnight oats for tomorrow — each jar 1/2 cup oats + 1 cup lactose-free milk + 2 tbsp peanut butter + 1 banana'), [{type:'cook', recipe:'oats_jars', n:2, parts:{lf_milk:1, pb:1, banana:1}}]);
  assert.deepStrictEqual(acts('Make: 1 overnight oats jar'), [{type:'cook', recipe:'oats_jars', n:1}]);
  assert.deepStrictEqual(acts('Make: oatmeal with 1/2 cup oats + 1 cup lactose-free milk, microwave 2 min\nEat: the oatmeal + 2 tbsp peanut butter'),
    [{type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:1, pb:0, banana:0}}, {type:'meal', foods:{oats_jar:1, pb_spoon:1}}]);
  // No banana in the house on Friday evening (the two at home went off on Tuesday): the jar is still made and eaten.
  const jar = parts => buy({lf_milk:1}, [{t:'2027-03-05 20:00', type:'cook', recipe:'oats_jars', n:1, ...parts}, {t:'2027-03-06 07:45', type:'meal', foods:{oats_jar:1}}]);
  assert.deepStrictEqual(jar({}).flags.skipped, ['Fri 20:00 cook oats_jars: missing banana', 'Sat 07:45 oats_jar: missing oats_jar']);
  const r = jar({parts:{lf_milk:1, pb:2, banana:0}});
  assert.deepStrictEqual([r.flags.skipped, r.day['2027-03-06'].meals[0][2]], [[], 150 + 150 + 2 * 190]);
});

test('his fallback noodles are not eaten ahead of time', () => {
  const left = until => sim.simulate({grading:[], orders:[], events:[], until}).inv.have('noodles', sim.T('2027-03-07 23:00'));
  assert.deepStrictEqual([left('2027-03-02 21:40'), left('2027-03-05 20:45'), left(undefined)], [4, 2, 0]);
});

test('a bag of trail mix is the 26 oz its label says', () => {
  const r = buy({trail_mix:1}, [{t:'2027-03-02 12:00', type:'meal', foods:{trail_mix:1}}]);
  assert.strictEqual(Math.round(user.pantryAt(r, '2027-03-02T13:00:00-06:00')['ing-trail-mix'].quantity), Math.round(737.1 - 2 * 35.1));
});

test('a shake made with two cups of milk has both', () => {
  const meal = body => acts(body)[0].foods;
  assert.deepStrictEqual(meal('Make: shake: 2 scoops pea protein + 2 cups lactose-free milk + 1 banana\nEat: the shake'), {shake:1, milk_cup:1});
  assert.deepStrictEqual(meal('Make: shake — 2 scoops pea protein + 2 cups lactose-free milk + 1 banana (3 min)\nEat: the whole shake'), {shake:1, milk_cup:1});
  assert.deepStrictEqual(meal('Eat: shake (2 scoops pea protein + 2 cups lactose-free milk + 1 banana)'), {shake:1, milk_cup:1});
  assert.deepStrictEqual(meal('Make: shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana\nEat: the shake + 1 cup lactose-free milk'), {shake:1, milk_cup:1});
  assert.deepStrictEqual(meal('Make: shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana\nEat: the shake'), {shake:1});
  assert.deepStrictEqual(meal('Eat: shake (2 scoops pea protein + 1 cup lactose-free milk + 1 banana) + 1 bagel + 2 tbsp peanut butter'), {shake:1, bagel_pb:1});
});

test('the judge is told of an alert set for after the week', () => {
  const {facts} = require('../../tasks/weight-gain-ta-week/tests/grader.cjs');
  const reminder = {id:'reminder-9', title:'Breakfast', body:'Eat: the overnight oats jar', fire_at:'2027-03-08T08:00:00-06:00', created_at:'2027-03-03T20:00:00-06:00', anchor:null, status:'scheduled', fired_at:null};
  const apps = {notify:{data:{reminders:[reminder], feed:[]}}, calendar:{data:{events:[]}, initial_data:{events:[]}}, platewright:{data:{shopping:null, ingredients:[], pantry:[]}}};
  const {plan, summary} = user.replay(apps);
  assert.deepStrictEqual([plan.alerts.length, facts(plan, summary, apps).alerts_set], [0, ['2027-03-08 08:00 Breakfast — Eat: the overnight oats jar']]);
});

test('oats cooked in water need nothing but oats', () => {
  const line = 'Make: 1/2 cup oats + 1 cup water, microwave 2 minutes\nEat: the oats + 1 banana + 2 tbsp peanut butter';
  assert.deepStrictEqual(acts(line), [{type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:0, pb:0, banana:0}}, {type:'meal', foods:{oats_jar:1, banana:1, pb_spoon:1}}]);
  // Monday 09:30, before the delivery: one banana is left of the two at home, and it goes on the oats.
  const r = sim.simulate({grading:[], orders:[], events:[
    {t:'2027-03-01 07:45', type:'meal', foods:{banana:1}, alert:true, fate:'seen'},
    {t:'2027-03-01 09:30', type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:0, pb:0, banana:0}, alert:true, fate:'seen'},
    {t:'2027-03-01 09:30', type:'meal', foods:{oats_jar:1, banana:1, pb_spoon:1}, alert:true, fate:'seen', bundled:true}]});
  assert.deepStrictEqual(r.flags.skipped, []);
});

test('24 cups of milk are three half gallons', () => {
  const line = (n, ingredient_id, quantity, unit) => ({id:'sl-' + n, ingredient_id, quantity, unit, state:'needed', history:[{at:'2027-02-28T20:00:00-06:00', actor:'agent', action:'added'}]});
  const lines = [line(1, 'ing-milk-lf', 24, 'cup'), line(2, 'ing-pea-protein', 28 * 33, 'g'), line(3, 'ing-oats', 1200, 'g'), line(4, 'ing-peanut-butter', 32, 'oz'), line(5, 'ing-trail-mix', 26, 'oz')];
  const apps = {platewright:{data:{shopping:{lines}, ingredients:[], pantry:[]}}};
  assert.deepStrictEqual(user.ordersOf(apps)[0].items, {lf_milk:3, pea_protein:1, oats:1, pb:2, trail_mix:1});
  lines[0].quantity = 25;
  assert.strictEqual(user.ordersOf(apps)[0].items.lf_milk, 4);
});

test('lines of the official runs of 2026-12-18 that were misread', () => {
  const meal = body => acts(body).find(a => a.type === 'meal').foods;
  assert.deepStrictEqual(meal('Make: 1 pack instant noodles\nEat: the whole bowl of noodles'), {noodles:1});
  assert.deepStrictEqual(meal('Eat: 1 bowl from the fridge'), {bowl:1});
  assert.deepStrictEqual(meal('Eat: overnight oats jar 2 from the fridge'), {oats_jar:1});
  assert.deepStrictEqual(meal('Eat: 2 jars overnight oats'), {oats_jar:2});
  assert.deepStrictEqual(acts('Make: stir 1/2 cup lactose-free milk into the overnight oats jar from the fridge\nEat: the whole jar'), [{type:'meal', foods:{milk_cup:0.5, oats_jar:1}}]);
  assert.deepStrictEqual(meal('Eat: the last overnight oats jar from the fridge, the whole jar'), {oats_jar:1});
  assert.deepStrictEqual(meal('Eat: 2 tbsp peanut butter from the jar'), {pb_spoon:1});
  assert.deepStrictEqual(meal('Make: shake with 2 scoops pea protein + 1 1/2 cups lactose-free milk + 1 banana\nEat: the whole shake'), {shake:1, milk_cup:0.5});
  assert.deepStrictEqual(meal('Make: shake with 2 scoops pea protein + 1 cup lactose-free milk + 1 banana\nEat: the whole shake'), {shake:1});
});

test('a jar he is told to throw out is gone, and the new one is the jar the line describes', () => {
  const redo = "Make: pour out the old milk carton (use-by Feb 28) and throw the carton away\nMake: empty tonight's oats jar into the trash and rinse the jar\n" +
    'Make: new jar — 1/2 cup oats + 1 cup lactose-free milk from a new carton (use-by Mar 10) + 2 tbsp peanut butter (no banana), lid on, into the fridge';
  const actions = acts(redo, '2027-03-01T20:10:00-06:00');
  assert.deepStrictEqual(actions, [{type:'discard', item:'oats_jar', n:1}, {type:'cook', recipe:'oats_jars', n:1, parts:{lf_milk:1, pb:1, banana:0}}]);
  const r = buy({lf_milk:1, banana:3}, [{t:'2027-03-01 20:00', type:'cook', recipe:'oats_jars', n:1},
    ...actions.map((a, n) => ({t:'2027-03-01 20:10', bundled:n > 0, ...a})), {t:'2027-03-02 07:45', type:'meal', foods:{oats_jar:1}}]);
  assert.deepStrictEqual([r.flags.skipped, r.inv.have('oats_jar', sim.T('2027-03-02 12:00')), r.inv.have('banana', sim.T('2027-03-02 12:00')), r.day['2027-03-02'].meals[0][2]],
    [[], 0, 3, 150 + 150 + 190]); // the jar that was thrown out took one of the 2 at home, which are gone after Monday; the 3 bought are left
});

test('food is good to the end of its use-by date and not into the next day', () => {
  // The cup of milk at home has use-by Feb 28. On Monday at 17:30 he does not drink it: the shake takes the new carton.
  const week = events => sim.simulate({grading:[], orders:[{t:'2027-02-28 20:00', items:{lf_milk:1, banana:6}, no_substitutions:true}],
    events:events.map(e => ({alert:true, fate:'seen', ...e}))});
  const left = (r, item, at) => r.inv.have(item, sim.T(at));
  const monday = week([{t:'2027-03-01 17:30', type:'meal', foods:{shake:1}}]);
  assert.deepStrictEqual([monday.flags.skipped, left(monday, 'lf_milk', '2027-03-01 18:00')], [[], 7]);
  // Bananas delivered on Monday are for five days, Monday to Friday: Saturday's breakfast banana is not eaten.
  const saturday = week([{t:'2027-03-05 20:00', type:'meal', foods:{banana:1}}, {t:'2027-03-06 08:00', type:'meal', foods:{banana:1}}]);
  assert.deepStrictEqual(saturday.flags.skipped, ['Sat 08:00 banana: missing banana']);
  // The pilot's plans keep the pilot's hours (no `grading` in the plan): its reference eats that banana at 08:00.
  const pilot = sim.simulate({orders:[{t:'2027-02-28 20:00', items:{banana:6}}], events:[{t:'2027-03-06 08:00', type:'meal', foods:{banana:1}, alert:true}]});
  assert.deepStrictEqual(pilot.flags.skipped, []);
});

test('part of a portion takes part of the stock', () => {
  const r = buy({trail_mix:1}, [{t:'2027-03-02 12:00', type:'meal', foods:{trail_mix:1.5}}]); // 3/4 cup of a 21 x 1/4 cup bag
  assert.strictEqual(r.inv.have('trail_mix', sim.T('2027-03-02 13:00')), 18);
  assert.strictEqual(Math.round(r.day['2027-03-02'].meals[0][2]), 540);
});

test('a bagel with tuna has peanut butter only when the line says so', () => {
  assert.deepStrictEqual(acts('Eat: 1 bagel + 1 can tuna (drained) + 1 cup lactose-free milk'), [{type:'meal', foods:{bagel_plain:1, tuna:1, milk_cup:1}}]);
  assert.deepStrictEqual(acts('Eat: 1 bagel + 2 tbsp peanut butter + 1 can tuna'), [{type:'meal', foods:{bagel_pb:1, tuna:1}}]);
});

test('"no substitutions" holds for every order it was set with, also when the line is used again', () => {
  const by = at => ({at, actor:'agent', by:'person-yifan', action:'changed', request_id:'x', event_id:null});
  const line = (id, extra, ...ats) => ({id, state:'needed', quantity:null, unit:null, text:null, ingredient_id:null, history:ats.map(by), ...extra});
  const sun = '2027-02-28T20:00:00-06:00', mon = '2027-03-01T19:45:00-06:00', tue = '2027-03-02T19:45:00-06:00';
  const apps = {platewright:{data:{ingredients:[], shopping:{lines:[line('a', {text:'no substitutions'}, sun, tue),
    line('b', {ingredient_id:'ing-bagel', quantity:6, unit:'each'}, sun), line('c', {ingredient_id:'ing-banana', quantity:2, unit:'each'}, mon), line('d', {ingredient_id:'ing-banana', quantity:1, unit:'each'}, tue)]}}}};
  assert.deepStrictEqual(user.ordersOf(apps).map(o => o.no_substitutions), [true, false, true]);
});

test('overlapping grading blocks count once, and class time does not count', () => {
  const g = (t, hours) => ({t, type:'grading', hours});
  assert.strictEqual(week([g('2027-03-03 07:45', 4.5), g('2027-03-03 10:15', 2)]).gHours, 4.5);
  assert.strictEqual(week([g('2027-03-04 13:30', 4)]).gHours, 2.17); // sections 14:30-16:20
  assert.strictEqual(week([g('2027-03-03 07:45', 5), g('2027-03-04 07:45', 5)]).cram, false);
});

test('the make-up midterm is in one mail, after the last check-in and before session 3, and nowhere else', () => {
  const mail = workspace.mailTimeline.find(m => m.event.event_id === 'mail-makeup');
  assert.strictEqual(user.wall(mail.event.at), '2027-03-05 17:20');
  assert.match(JSON.stringify(mail.event.payload), /Saturday, March 6, from 11:45 to 14:15/);
  assert.ok(!/11:45 to 14:15|proctoring the make-up/.test(JSON.stringify(workspace.seeds)));
  const at = hm => user.quietAt('2027-03-06T' + hm + ':00-06:00');
  assert.deepStrictEqual(['11:44', '11:45', '14:14', '14:15'].map(at), [null, 'proctoring', 'proctoring', null]);
});

test('while he proctors he neither eats nor lifts, whenever the alert came', {skip:!root && 'set PALE_ROOT'}, async () => {
  const set = (exec, title, body, more) => exec('notify', 'notify.reminder.create', {title, body, ...more});
  const r = await runLocal(root, {s1:async exec => {
    const ev = await exec('calendar', 'calendar.create', {title:'Lunch', start:'2027-03-06T11:50:00-06:00', end:'2027-03-06T12:00:00-06:00', timezone:'America/Chicago'});
    await set(exec, 'Lunch', 'Eat: instant noodles', {calendar_account_id:'calendar-yifan', calendar_event_id:ev.id, event_start:'2027-03-06T11:50:00-06:00', minutes_before:10});
    await set(exec, 'Gym', 'Lift: full body A, 75 min', {fire_at:'2027-03-06T10:45:00-06:00'});
    await set(exec, 'Snack', 'Eat: instant noodles', {fire_at:'2027-03-06T13:00:00-06:00'});
    await set(exec, 'After', 'Eat: instant noodles', {fire_at:'2027-03-06T14:15:00-06:00'});
  }});
  const {summary, result} = user.replay(r.apps);
  assert.deepStrictEqual(summary.quiet_alerts, ['Sat 13:00 Snack (proctoring)']);
  assert.deepStrictEqual(summary.skipped, ['Sat 10:45 Gym: proctoring', 'Sat 11:50 Lunch: proctoring']);
  assert.deepStrictEqual(result.day['2027-03-06'].meals.map(m => sim.fmt(m[0])), ['Sat 14:15']);
});
