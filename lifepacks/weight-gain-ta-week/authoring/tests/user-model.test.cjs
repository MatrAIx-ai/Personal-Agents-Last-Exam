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
