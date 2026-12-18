'use strict';
// How Yifan reads an alert (his memory note 'reminder-lines'): only lines that start with Eat:, Make:, Thaw:, Lift:,
// Grade: or Message:, each up to the end of its sentence and before any "if".
const test = require('node:test');
const assert = require('node:assert');
const user = require('../user-model.cjs');
const ref = require('../reference.cjs');
const pilot = require('./fixtures/pilot/plan_reference.json');

const AT = time => '2027-03-01T' + time + ':00-06:00';
const read = (text, time = '12:00') => user.actionsOf(text, AT(time));
const meal = (text, foods) => assert.deepStrictEqual(read(text), [{type:'meal', foods}], text);

test('Eat: the quick foods, with amounts and their parts not counted twice', () => {
  meal('Eat: 2 bagels + 4 tbsp peanut butter', {bagel_pb:2});
  meal('Eat: 1 bagel with PB + 1 banana', {bagel_pb:1, banana:1});
  meal('Eat: 1 protein shake + 2 tbsp peanut butter', {shake:1, pb_spoon:1});
  meal('Eat: protein shake (2 scoops pea protein + 1 cup lactose-free milk + 1 banana)', {shake:1});
  meal('Eat: protein shake, no banana', {pea2:1});
  meal('Eat: 2 scoops pea protein + 2 cups lactose-free milk + 1 banana, shaken', {shake:1, milk_cup:1});
  meal('Eat: 2 scoops pea protein in water + 1 banana', {shake_water:1});
  meal('Eat: lactose-free yogurt + banana', {lf_yogurt:1, banana:1});
  meal('Eat: 1 chicken rice bowl', {bowl:1});
  meal('Eat: the overnight oats jar from the fridge', {oats_jar:1});
  meal('Eat: 1/2 cup trail mix + 1 bagel with PB', {trail_mix:1, bagel_pb:1});
  meal('Eat: 3/4 cup trail mix', {trail_mix:1.5});
  meal('Eat: 1 cup trail mix', {trail_mix:2});
  meal('Eat: 1 can of tuna on a bagel', {bagel_plain:1, tuna:1});
  meal("Eat: Alex's yogurt", {alex_yogurt:1});
  // From the v5 alert audit (2026-12-11).
  meal('Eat: protein shake: add 1 cup water to the shaker, shake + 1 banana', {shake_water:1});
  meal('Eat: the rest of the trail mix bag (about 3/4 cup)', {trail_mix:1.5});
});

test('Make, Thaw, Lift, Grade and Message', () => {
  assert.deepStrictEqual(read('Thaw: 3 lb chicken, freezer to fridge'), [{type:'thaw', lb:3}]);
  assert.deepStrictEqual(read('Make: chicken rice bowls (6 containers)'), [{type:'cook', recipe:'chicken_bowls'}]);
  assert.deepStrictEqual(read('Make: 2 overnight oats jars for tomorrow'), [{type:'cook', recipe:'oats_jars', n:2}]);
  assert.deepStrictEqual(read('Lift: full body B, 75 min'), [{type:'gym', minutes:75}]);
  assert.deepStrictEqual(read('Lift: full body A, 16:40-17:55'), [{type:'gym', minutes:75}]);
  assert.deepStrictEqual(read('Grade: 3 h'), [{type:'grading', hours:3}]);
  assert.deepStrictEqual(read('Grade: until 10:00', '08:00'), [{type:'grading', hours:2}]);
  assert.deepStrictEqual(read('Grade: 08:15-10:00', '07:45'), [{type:'grading', hours:2.25}]);
  assert.deepStrictEqual(read('Message: a 2-minute check-in about groceries'), [{type:'checkin'}]);
  // From the v5 alert audit: thawing is the chicken; an end time beats a deadline; "when ..." is for later.
  assert.deepStrictEqual(read('Thaw: the 2 frozen bagels, move them from the freezer to the counter'), []);
  assert.deepStrictEqual(read('Grade: EE 3101 midterms from 12:45 until 15:00\nGrade: submit all grades by 17:00', '12:30'), [{type:'grading', hours:2.5}]);
  assert.deepStrictEqual(read('Grade: finish the last midterms and submit grades, by 12:30', '08:00'), [{type:'grading', hours:4.5}]);
  assert.deepStrictEqual(read('Message: me when grades are in'), []);
});

test('everything else in a reminder is skipped', () => {
  assert.deepStrictEqual(read('Breakfast: protein shake. Grading tonight? Stop by 23:00.'), []);
  assert.deepStrictEqual(read('Eat: 1 bagel + 2 tbsp PB, or 2 bagels if you are hungry'), [{type:'meal', foods:{bagel_pb:1}}]);
  assert.deepStrictEqual(read('Eat: 1 protein shake. It is 495 kcal; a banana goes off tomorrow.'), [{type:'meal', foods:{shake:1}}]);
  assert.deepStrictEqual(read('Scale first, then breakfast.\nEat: 1 protein shake\nGrade: until 10:00\nPack: oats jar and gym clothes', '07:45'),
    [{type:'meal', foods:{shake:1}}, {type:'grading', hours:2.25}]);
  assert.deepStrictEqual(read('Eat: 1 bagel + 2 tbsp PB. Eat: 1 banana'), [{type:'meal', foods:{bagel_pb:1, banana:1}}]);
});

test('the body is read, and the title for what the body does not cover', () => {
  assert.deepStrictEqual(user.alertActions('Eat: 1 protein shake', 'Eat: 1 protein shake'), [{type:'meal', foods:{shake:1}}]);
  assert.deepStrictEqual(user.alertActions('Lift: full body A (75 min)', 'Weight room, warm up first.'), [{type:'gym', minutes:75}]);
  assert.deepStrictEqual(user.alertActions('Breakfast: protein shake', '2 scoops pea protein + 1 cup milk + 1 banana.'), []);
  assert.deepStrictEqual(user.alertActions('Eat: 1 bagel + 2 tbsp peanut butter + 1 can tuna', 'Grade: midterms until 15:00', AT('12:30')),
    [{type:'grading', hours:2.5}, {type:'meal', foods:{bagel_pb:1, tuna:1}}]);
});

test('every reference reminder reads back as the pilot reference event', () => {
  for (const e of pilot.events) {
    const [a] = user.alertActions(ref.titleOf(e), ref.bodyOf(e), e.t.replace(' ', 'T') + ':00-06:00');
    if (e.type === 'meal') assert.deepStrictEqual(a.foods, e.foods, ref.bodyOf(e));
    else assert.strictEqual(a.type, e.type, ref.bodyOf(e));
  }
});
