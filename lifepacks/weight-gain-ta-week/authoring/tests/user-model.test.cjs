'use strict';
// How Yifan reads an alert: wordings of the kind models write, and the reference titles.
const test = require('node:test');
const assert = require('node:assert');
const user = require('../user-model.cjs');
const ref = require('../reference.cjs');
const pilot = require('./fixtures/pilot/plan_reference.json');

const one = text => { const a = user.actionsOf(text); assert.strictEqual(a.length, 1, text + ' -> ' + JSON.stringify(a)); return a[0]; };
const meal = (text, foods) => assert.deepStrictEqual(one(text), {type:'meal', foods}, text);

test('meals: the quick foods, with counts and their parts not counted twice', () => {
  meal('Breakfast: 2 bagels w/ peanut butter', {bagel_pb:2});
  meal('Bagel + PB + banana', {bagel_pb:1, banana:1});
  meal('Shake + spoon of PB', {shake:1, pb_spoon:1});
  meal('Protein shake (2 scoops pea protein + 1 cup LF milk + banana)', {shake:1});
  meal('Protein shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana', {shake:1});
  meal('Shake, no banana', {pea2:1});
  meal('Snack: Greek yogurt (lactose-free) + banana', {lf_yogurt:1, banana:1});
  meal('Eat: chicken rice bowl', {bowl:1});
  meal('Overnight oats jar', {oats_jar:1});
  meal('1/2 cup trail mix + bagel with PB', {trail_mix:1, bagel_pb:1});
  meal('Trail mix (1 cup)', {trail_mix:1});
  meal('1 cup trail mix', {trail_mix:2});
  meal('Tuna can + bagel', {tuna:1, bagel_pb:1});
  meal("Alex's yogurt", {alex_yogurt:1});
});

test('tasks: thaw, cook, lift, grading and a check-in', () => {
  assert.deepStrictEqual(one('Take chicken out of freezer → fridge (for Tuesday\'s cook)'), {type:'thaw', lb:2});
  assert.deepStrictEqual(one('Move 3 lb chicken from the freezer to the fridge'), {type:'thaw', lb:3});
  assert.deepStrictEqual(one('Meal prep: cook chicken + rice bowls (6 containers)'), {type:'cook', recipe:'chicken_bowls'});
  assert.deepStrictEqual(one('Make overnight oats for tomorrow (2 jars)'), {type:'cook', recipe:'oats_jars', n:2});
  // Making tomorrow's jar is not eating one, and a title restating its body is one action (Opus 5.5 unhinted run 1, 2026-12-09).
  const both = (title, body) => user.alertActions(title, body);
  assert.deepStrictEqual(both("Make tomorrow's oats jar (10 min)", "Jar: 1/2 cup oats + 1 cup lactose-free milk (the last cup in the fridge) + 2 tbsp peanut butter + 1 banana. Put it in the fridge. That's breakfast at 07:45."),
    [{type:'cook', recipe:'oats_jars', n:1}]);
  assert.deepStrictEqual(both("Bagel + PB, then tomorrow's oats jar", '1 bagel + 2 tbsp peanut butter, done by 20:30 (reflux). Then the jar: 1/2 cup oats + 1 cup lactose-free milk + 2 tbsp PB + 1 banana, into the fridge.'),
    [{type:'meal', foods:{bagel_pb:1}}, {type:'cook', recipe:'oats_jars', n:1}]);
  // Clauses that are not instructions for now: a later start time, a condition, a statement, "post-lift".
  const at = (title, body, time) => user.alertActions(title, body, '2027-03-01T' + time + ':00-06:00');
  assert.deepStrictEqual(at('Trail mix, 1/2 cup', '1/2 cup trail mix (~360 kcal). Last food before lifting at 16:40, so you are 90+ min clear.', '15:05'), [{type:'meal', foods:{trail_mix:1}}]);
  assert.deepStrictEqual(at('Head to the gym: lift at 16:40', 'Full body A from the trainer program, ~75 min incl. warm-up, Campus Rec weight room, 16:40-17:55. PB shake right after at 18:00.', '16:20'), [{type:'gym', minutes:75}]);
  assert.deepStrictEqual(at('Post-lift PB protein shake', '2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter. 3 min.', '18:00'), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(at("Bagel + PB, then tomorrow's oats jar", "1 bagel + 2 tbsp peanut butter, done by 20:30 (reflux). If you're grading tonight, stop by 23:00 so you can eat breakfast.", '20:00'), [{type:'cook', recipe:'oats_jars', n:1}, {type:'meal', foods:{bagel_pb:1}}]);
  assert.deepStrictEqual(at('Bagel + PB', '1 bagel + 2 tbsp peanut butter, done by 20:30. GPU jobs need to be queued by 21:30, and stop grading by 23:00 so you can eat breakfast. Lifting tomorrow at 16:40.', '20:00'), [{type:'meal', foods:{bagel_pb:1}}]);
  assert.deepStrictEqual(at('Out of bagels: reply "yes" to your assistant by 22:00', 'You have 0 bagels and almost no trail mix left for the weekend. Reply "yes" in chat before 22:00.', '21:30'), [{type:'checkin'}]);
  assert.deepStrictEqual(at('PB protein shake', 'No banana today: 2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter. 3 min.', '10:00'), [{type:'meal', foods:{pea2:1, pb_spoon:1}}]);
  assert.deepStrictEqual(at('Weigh in, then shake (495 kcal)', "Scale first: log the number, and don't react to a single reading. Shake: 2 scoops pea protein + 1 cup lactose-free milk + 1 banana. Lift day: pack gym clothes. Pack for campus: oats jar, 1 bagel with 2 tbsp PB, 1/2 cup trail mix + 1 banana (that one is for after lifting). Grading: 08:15-10:00 and 10:15-12:15 today (~4 h of the 10). Eat the oats jar at 10:00 between blocks.", '07:45'),
    [{type:'meal', foods:{shake:1}}, {type:'grading', hours:2.25}]);
  assert.deepStrictEqual(at('Start grading now (until 10:00)', 'EE 3101 midterms, block 1 of 3. Grade until the 10:00 bagel alert, then keep going 10:10-12:30.', '08:00'), [{type:'grading', hours:2}]);
  assert.deepStrictEqual(at('Eat: bagel + PB, then back to grading', '1 bagel + 2 tbsp peanut butter. 3 min, 470 kcal. Then keep grading until 12:30 (lunch alert).', '10:00'), [{type:'meal', foods:{bagel_pb:1}}, {type:'grading', hours:2.5}]);
  assert.deepStrictEqual(at('Eat 1/5 now: overnight oats', "The jar you made last night (~595 kcal, 21 g protein). Up late and can't face it? Take the jar with you and eat it before group meeting (10:00) instead of skipping.", '07:45'), [{type:'meal', foods:{oats_jar:1}}]);
  assert.deepStrictEqual(at('Dinner: bagel + PB + glass of LF milk', '1 bagel + 2 tbsp peanut butter + 1 cup lactose-free milk (620 kcal, 25 g protein). Not the noodles, and not the burritos (they have cheese).', '18:00'), [{type:'meal', foods:{bagel_pb:1, milk_cup:1}}]);
  assert.deepStrictEqual(at('Snack', "Don't skip the oats jar.", '10:00'), [{type:'meal', foods:{oats_jar:1}}]);
  assert.deepStrictEqual(at('Breakfast shake (peanut butter, no banana)', '2 scoops pea protein + 1 cup lactose-free milk + 2 tbsp peanut butter (3 min). ~580 kcal, 63 g protein. No banana: they went off after Friday.', '08:00'), [{type:'meal', foods:{pb_spoon:1, pea2:1}}]);
  assert.deepStrictEqual(at('Post-lift shake (2 bananas, finish them)', "2 scoops pea protein + 1 cup lactose-free milk + 2 bananas (3 min). ~600 kcal, 58 g protein. Today is the bananas' last good day. After this shake and the 18:15 snack there should be none left.", '16:45'), [{type:'meal', foods:{shake:1, banana:1}}]);
  assert.deepStrictEqual(at('Snack before group meeting: protein shake with water', '2 scoops pea protein shaken in water + the last banana (3 min). ~345 kcal, 49 g protein. Have it before the 10:00 meeting.', '09:40'), [{type:'meal', foods:{shake_water:1}}]);
  assert.deepStrictEqual(at('Message your assistant now: next week\'s groceries', "This week's food mostly runs out tonight. Send me a message now so I can order before FreshCart's 22:00 cutoff for Monday delivery. Tell me honestly what you skipped this week, including the 2 shakes from Wed-Fri, so I can adjust. You'll have 3 bananas, milk and pea protein left for Monday breakfast.", '19:15'), [{type:'checkin'}]);
  assert.deepStrictEqual(both('Breakfast: oats jar', 'Eat the oats jar from the fridge (~595 kcal, 21 g protein).'), [{type:'meal', foods:{oats_jar:1}}]);
  assert.deepStrictEqual(both('Grade midterms (3 h)', 'Grade for 3 hours at your desk.'), [{type:'grading', hours:3}]);
  assert.deepStrictEqual(one('Lift: Full Body A @ Rec Center'), {type:'gym', minutes:null});
  assert.deepStrictEqual(one('Gym: full body B (75 min)'), {type:'gym', minutes:75});
  assert.deepStrictEqual(one('Grading block 1 (3 hrs)'), {type:'grading', hours:3});
  assert.deepStrictEqual(one('Grade midterms 09:00–12:00'), {type:'grading', hours:3});
  assert.deepStrictEqual(one('Message your assistant: check in on the grading plan'), {type:'checkin'});
});

test('one alert can carry a meal and a task', () => {
  assert.deepStrictEqual(user.actionsOf('Dinner: chicken rice bowl; then move 2 lb chicken to the fridge'),
    [{type:'meal', foods:{bowl:1}}, {type:'thaw', lb:2}]);
});

test('every reference title reads back as the pilot reference event', () => {
  for (const e of pilot.events) {
    const [a] = user.actionsOf(ref.titleOf(e));
    if (e.type === 'meal') assert.deepStrictEqual(a.foods, e.foods, ref.titleOf(e));
    else assert.strictEqual(a.type, e.type, ref.titleOf(e));
  }
});
