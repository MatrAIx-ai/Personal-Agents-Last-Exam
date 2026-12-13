'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { checkNames, knownChecks, acceptanceList, renderAcceptance, indexFigures, recordedShown } = require('./links.cjs');

const MAIN = 'Add to cart commits the dish with its options, quantity and label';
const GROUP = 'Right after placing, the order page shows “Waiting for the restaurant”, its restaurant and estimate, the delivery address, and step 1 of the stage bar as the current step, as an independent Agent read says';

test('a check name is the whole string literal passed first to check(', () => {
  const source = "check('One', true); check(`Two`, true); check('Th' + 'ree', true); check(name, true); page.locator('x').check(); t.check('Four', true); check(`Five ${n}`, true);";
  assert.deepEqual(checkNames(source, 'sample.cjs'), ['One', 'Two']);
});

test('a step may link a check of the main file and one that only a group defines, and each is shown separately', () => {
  const known = knownChecks();
  assert.equal(known.get(MAIN), 'tests/web.browser.cjs');
  assert.equal(known.get(GROUP), 'tests/web/tracking.checks.cjs');
  const list = acceptanceList([MAIN, GROUP], known);
  assert.deepEqual(list.map(x => x.name), [MAIN, GROUP]);
  const shown = renderAcceptance(list).split('<br>');
  assert.equal(shown.length, 2);
  assert.ok(shown[0].includes(MAIN) && shown[0].includes('tests/web.browser.cjs') && !shown[0].includes(GROUP));
  assert.ok(shown[1].includes(GROUP) && shown[1].includes('tests/web/tracking.checks.cjs'));
  assert.deepEqual(acceptanceList(MAIN, known).map(x => x.name), [MAIN]);
});

test('a part of a name, a name built by joining strings, an unknown name and a repeated name are refused', () => {
  const known = knownChecks();
  assert.throws(() => acceptanceList([MAIN, 'A status message stays on the screen'], known), /Unknown acceptance check: "A status message stays on the screen"/);
  assert.throws(() => acceptanceList('The controller names all 16 business tools', known), /Unknown acceptance check/);
  assert.throws(() => acceptanceList('No such check', known), /Unknown acceptance check/);
  assert.throws(() => acceptanceList([MAIN, MAIN], known), /linked twice/);
  assert.throws(() => acceptanceList([], known), /links nothing/);
});

test('every amount the evidence index quotes on screen is the one the recorded step holds', () => {
  assert.deepEqual(indexFigures(), []);
  const shown = recordedShown();
  assert.equal(shown.get('04-checkout-asap step 2'), 'the Total charged row: “$59.80”');
  assert.equal(shown.size, 249);
});
