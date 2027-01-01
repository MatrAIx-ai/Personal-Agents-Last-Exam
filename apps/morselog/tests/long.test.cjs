'use strict';
// Checks over all hundred people that take too long for the business tests, which run them on a few (npm run test:long).
const test = require('node:test');
const assert = require('node:assert/strict');
const {users, sameTargets, sameRecipes, wrongWords} = require('./workflows/people.cjs');

test('long: for every person, the diary, the report, the scores and the calendar judge the last four days with food by the same targets', t => {
  let split = 0;
  for (const u of users) split += sameTargets(u.id);
  t.diagnostic(users.length + ' people, ' + split + ' targets of a macro split');
  assert.ok(users.length === 100 && split > 100);
});

test('long: 121 plain words find the food that a person means first', () => assert.deepEqual(wrongWords(), []));

test('long: every recipe of every person goes through the text that Sharing writes and comes back the same', t => {
  let recipes = 0, lines = 0;
  for (const u of users) { const [r, l] = sameRecipes(u.id); recipes += r; lines += l; }
  t.diagnostic(recipes + ' recipes, ' + lines + ' lines');
  assert.ok(recipes >= 70 && lines > 350);
});
