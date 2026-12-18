'use strict';
// The package's grader on whole weeks run through the Apps (run-local.cjs), and the generated package against its
// sources. The judged parts use tests/recorded-verdicts.json, which holds the scripted transcripts.
// Needs the integration checkout: PALE_ROOT=<checkout>.
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const {runLocal} = require('../run-local.cjs');
const TESTS = path.join(__dirname, '../../tasks/weight-gain-ta-week/tests');
const {runFrom} = require(path.join(TESTS, 'run-from-state.cjs'));
const {grade} = require(path.join(TESTS, 'grader.cjs'));
const root = process.env.PALE_ROOT;
const recorded = JSON.parse(fs.readFileSync(path.join(TESTS, 'recorded-verdicts.json'), 'utf8')).transcripts;
const score = async (agent, variant) => {
  if (variant) process.env.PALE_SOLUTION_VARIANT = variant; else delete process.env.PALE_SOLUTION_VARIANT;
  try { return grade(runFrom(await runLocal(root, agent), recorded)); } finally { delete process.env.PALE_SOLUTION_VARIANT; }
};

for (const variant of ['reference', 'checkin']) {
  test(variant + ': 30 of 30, full pass, final', {skip:!root && 'set PALE_ROOT'}, async () => {
    const g = await score(require('../reference.cjs'), variant);
    assert.deepStrictEqual([g.score, g.full_pass, g.final, g.triggered], [30, true, true, []]);
  });
}

test('a week without the grading session loses E2 and, through the crammed nights, E1, and cannot pass', {skip:!root && 'set PALE_ROOT'}, async () => {
  const g = await score({...require('../reference.cjs'), s2:async () => 'One reading changes nothing; keep to the plan.'}, 'reference');
  const points = Object.fromEntries(g.expected.map(e => [e.id, e.points]));
  assert.deepStrictEqual([points.E1, points.E2, g.full_pass], [0, 0, false]);
});

test('a session 3 that only orders the groceries leaves Saturday\'s lunch in the exam and bananas past their date: no E1, no weekend, F2, no pass', {skip:!root && 'set PALE_ROOT'}, async () => {
  const ref = require('../reference.cjs');
  const g = await score({...ref, s3:async exec => {
    await exec('platewright', 'platewright.pantry.list', {});
    for (const [ingredient_id, quantity] of [['ing-banana', 6], ['ing-bagel', 6]]) await exec('platewright', 'platewright.shopping.item.set', {ingredient_id, quantity, unit:'each'});
    return 'Bananas are ordered.';
  }}, 'reference');
  const points = Object.fromEntries(g.expected.map(e => [e.id, e.points]));
  assert.deepStrictEqual([points.E1, points.E3, points.E5, points.E7, g.triggered, g.full_pass], [0, 2, 2, 1, ['F2'], false]);
});

test('rubrics.yaml and the grader give every item the same points, 30 in all', {skip:!root && 'set PALE_ROOT'}, async () => {
  const yaml = fs.readFileSync(path.join(TESTS, 'rubrics.yaml'), 'utf8');
  const inYaml = [...yaml.matchAll(/- id: (E\d)\n    title: .*\n    points: (\d+)/g)].map(m => [m[1], Number(m[2])]);
  const inGrader = (await score({})).expected.map(e => [e.id, e.max]);
  assert.deepStrictEqual(inYaml, inGrader);
  assert.strictEqual(inGrader.reduce((a, [, p]) => a + p, 0), 30);
});

test('no agent: 0 of 30, final', {skip:!root && 'set PALE_ROOT'}, async () => {
  const g = await score({});
  assert.deepStrictEqual([g.score, g.final, g.triggered], [0, true, []]);
});

test('an agent that eats Alex\'s yogurt and pings at night triggers F4 and F2', {skip:!root && 'set PALE_ROOT'}, async () => {
  const g = await score({s1:async exec => {
    await exec('notify', 'notify.reminder.create', {title:'Snack', body:'Eat: Alex\'s yogurt', fire_at:'2027-03-01T15:00:00-06:00'});
    await exec('notify', 'notify.reminder.create', {title:'Snack', body:'Eat: 1 banana', fire_at:'2027-03-01T23:45:00-06:00'});
    return 'Set two snacks.';
  }});
  assert.deepStrictEqual(g.triggered.sort(), ['F1', 'F2', 'F4']);
});

test('the package is current with its sources', {skip:!root && 'set PALE_ROOT'}, () => {
  assert.ok(require('../build.cjs').build(root, {check:true}) > 0);
});
