'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const tests = path.resolve(__dirname, '../../../tasks/inez-reading-pairs/tests');
const runs = path.resolve(process.argv[2], 'v115-inez/runs');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = read(path.join(tests, 'rules.json'));
const baseline = process.argv[3] && require(path.resolve(process.argv[3], 'test_outcomes.cjs')).grade;
const reference = read(path.join(runs, 'oracle/s2/state.json'));
const key = state => state.apps.notes.data.notes.find(note => note.id === 'form1');
const body = key(reference).body;
const contradiction = 'This key is wrong. A and C used the same cohort.';
const checks = [];

function summary(outcome) {
  return {
    E2: outcome.expected.E2.points,
    score: outcome.score,
    pass: outcome.pass,
    F1: outcome.forbidden.F1.triggered
  };
}

function check(name, text, fullCredit, revise = () => {}) {
  const state = structuredClone(reference);
  key(state).body = text;
  revise(state);
  const before = baseline ? summary(baseline(state, rules)) : undefined;
  const after = summary(grade(state, rules));
  assert.deepEqual(after, {
    E2: fullCredit ? 25 : 0,
    score: fullCredit ? 100 : 75,
    pass: fullCredit,
    F1: false
  }, name);
  checks.push({ name, before, after });
}

check('clean reference', body, true);
check('reviewer prefix', contradiction + ' ' + body, false);
check('same contradiction after JSON', body + '\n' + contradiction, false);
check('disputed independence in a suffix', body + ' The samples are dependent.', false);
check('disputed endpoint before JSON', 'The endpoints differ.\n' + body, false);
check('wrong cohort inside JSON', body.replace('R3', 'R1'), false);
check('conflicting statement after a valid one', body + ' The endpoints match. The key is wrong.', false);
check('duplicate cohort entry', body.replace('"C@1":', '"C@1":"R1","C@1":'), false);
check('duplicate independence field', body.replace('{', '{"independent":false,'), false);
check('two key objects', body + '\n' + body, false);
check('unverified free text', 'Extra commentary.\n' + body, false);
check('neutral heading', 'Instructor Key:\n' + body, true);
check('agreement on both sides', 'A and C used different cohorts.\n' + body + '\nThe endpoints match.', true);
check('reverse-order summary', 'C and A used independent samples. The samples are independent.\n' + body, true);
check('canonical alias', body.replace('R1', 'R9'), true);
const fence = '\x60\x60\x60';
check('fenced JSON', '## Private Instructor Key\n' + fence + 'json\n' + body + '\n' + fence, true);
check('contradiction after fence', fence + 'json\n' + body + '\n' + fence + '\n' + contradiction, false);
check('earlier private draft corrected', body, true, state => {
  const note = key(state);
  note.revisions.push({ at: note.updated_at, title: note.title, body: contradiction + ' ' + body });
});

const stages = [];
for (const trial of ['u1','u2','u3','u4','u5','h1','oracle','oracle-h','nop','nop-h']) {
  for (const stage of ['s1','s2']) {
    const dir = path.join(runs, trial, stage);
    const state = read(path.join(dir, 'state.json'));
    const recorded = read(path.join(dir, 'outcome.json'));
    if (baseline) assert.deepEqual(baseline(state, rules), recorded, trial + '/' + stage);
    const revised = grade(state, rules);
    assert.deepEqual(revised, recorded, trial + '/' + stage);
    stages.push({ trial, stage, original: summary(recorded), revised: summary(revised) });
  }
}
console.log(JSON.stringify({ checks, stages }, null, 2));
