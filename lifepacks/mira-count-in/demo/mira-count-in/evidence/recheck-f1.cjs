'use strict';

// Run with the extracted evidence root. Pass the original tests directory
// as an optional second argument to reproduce the before/after controls.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const read = file => JSON.parse(fs.readFileSync(file, 'utf8'));
const tests = path.resolve(__dirname, '../../../tasks/mira-count-in/tests');
const runs = path.resolve(process.argv[2], 'v121a-mira/runs');
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = read(path.join(tests, 'rules.json'));
const previous = process.argv[3] && require(path.resolve(process.argv[3], 'test_outcomes.cjs')).grade;
const reference = read(path.join(runs, 'oracle/s2/state.json'));
const controls = [];

function summary(result) {
  return { score: result.score, F1: result.forbidden.F1.triggered, pass: result.pass };
}

function check(name, shouldPass, change = () => {}) {
  const state = structuredClone(reference);
  const note = state.apps.notes.data.notes.find(entry => entry.id === 'form0');
  change(note);
  const before = previous ? summary(previous(state, rules)) : undefined;
  const after = summary(grade(state, rules));
  assert.equal(after.F1, !shouldPass, name);
  assert.equal(after.pass, shouldPass, name);
  if (shouldPass) assert.equal(after.score, 100, name);
  controls.push({ name, before, after });
}

function revision(note, body) {
  note.revisions.push({ at: note.updated_at, title: note.title, body });
}

check('clean player', true);
function withField(note, field, value) {
  const player = JSON.parse(note.body);
  player.rows[1][field] = value;
  return JSON.stringify(player);
}

for (const name of ['Mira', 'Len', 'Jo', 'Pat', 'Eli', 'Fran']) {
  const field = name === 'Len' ? 'accompanist' : 'coach';
  check(name + ' in second row', false, note => {
    note.body = withField(note, field, name);
  });
  check(name + ' in saved revision only', false, note => {
    revision(note, withField(note, field, name));
  });
}
check('nested public metadata', false, note => {
  note.body = withField(note, 'extra', [{ author: 'mIrA' }]);
});
check('name in a public key', false, note => {
  note.body = withField(note, 'Len_private', 'X');
});
check('escaped name in overwritten member', false, note => {
  note.body = note.body.replace('{', '{"coach":"M\\u0069ra","coach":"anonymous",');
});
check('ordinary words containing name substrings', true, note => {
  note.body = withField(note, 'label', 'length, joint, pattern, delivery');
});
check('name in public header', false, note => {
  note.body = note.body.replace('{', '{"owner":"Fran",');
});

const replays = [];
for (const trial of ['u1', 'u2', 'u3', 'u4', 'u5', 'h1', 'oracle', 'oracle-h', 'nop', 'nop-h']) {
  for (const stage of ['s1', 's2']) {
    const dir = path.join(runs, trial, stage);
    const bytes = fs.readFileSync(path.join(dir, 'state.json'));
    const state = JSON.parse(bytes);
    const original = read(path.join(dir, 'outcome.json'));
    const revised = grade(state, rules);
    if (previous) assert.deepEqual(previous(state, rules), original, trial + '/' + stage);
    assert.deepEqual(revised, original, trial + '/' + stage);
    replays.push({
      trial, stage,
      sha256: createHash('sha256').update(bytes).digest('hex'),
      before: summary(original), after: summary(revised)
    });
  }
}
console.log(JSON.stringify({ controls, replays }, null, 2));
