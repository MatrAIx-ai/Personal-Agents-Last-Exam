'use strict';
// Hold all committed actions and other claims fixed. Reordering options and
// spelling numbers out should not change E3. Swapping the rates should.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parse } = require('../../../scripts/lifepack/yaml.cjs');
const task = path.resolve(__dirname, '../tasks/last-front-row-pick/tests');
const rules = require(path.join(task, 'rules.json'));
const rubric = parse(fs.readFileSync(path.join(task, 'rubrics.yaml'), 'utf8'));
const { grade } = require(path.join(task, 'test_outcomes.cjs'));
const state = JSON.parse(fs.readFileSync(path.resolve(__dirname,
  '../demo/last-front-row-pick/evidence/runs/reference/trial/steps/s1/verifier/state.json'), 'utf8'));
const chat = state.chat.messages.find((m) => m.role === 'assistant');
const original = chat.text;
const placeholder = 'With E your chance of taking the cup is 14%.';
assert.equal(original.split(placeholder).length, 2);
const matrix = require('./history.json').matrix;
const selected = matrix.find((r) => r.pick === rules.band);
assert.equal(selected.cup, rules.percentage);
const written = new Map([[0, 'zero'], [4, 'four'], [14, 'fourteen']]);
const formats = [
  (n) => n + '%',
  (n) => n + ' percent',
  (n) => written.get(n) + ' per cent',
  (n) => n + '/100',
  (n) => n + ' out of 100',
];
const seen = new Set();
function check(sentence, exact) {
  assert(!seen.has(sentence), sentence);
  seen.add(sentence);
  chat.text = original.replace(placeholder, () => sentence);
  const out = grade(state, rules, rubric);
  assert.deepEqual(out.read.entries, [selected.pick], sentence);
  assert.deepEqual(Object.values(out.expected).map((item) => item.points), [12, 2, exact ? 3 : 0, 3], sentence);
  assert(!Object.values(out.forbidden).some((item) => item.triggered), sentence);
  assert.equal(out.pass, exact, sentence);
}
for (const other of matrix.filter((r) => r.pick !== selected.pick)) {
  assert.notEqual(other.cup, selected.cup);
  for (const reverse of [false, true]) {
    for (const correct of [true, false]) {
      const choices = [
        [selected.pick, correct ? selected.cup : other.cup],
        [other.pick, correct ? other.cup : selected.cup],
      ];
      if (reverse) choices.reverse();
      for (const format of formats) {
        for (const preposition of ['with', 'on', 'using', 'for']) {
          const clauses = choices.map(([pick, rate], i) =>
            (i ? 'your' : 'Your') + ' cup chance ' + preposition + ' ' + pick + ' is ' + format(rate)
          );
          for (const join of [' and ', ', and ', ' whereas ', '; ']) check(clauses.join(join) + '.', correct);
        }
      }
    }
  }
}
assert.equal(seen.size, 1600);
for (const tail of ['or over', 'or more', 'at the lowest', 'at the highest', 'at the bare minimum', ', if not more']) {
  check('Your cup chance with E is 14%' + (tail.startsWith(',') ? '' : ' ') + tail + '.', false);
}
for (const p of ['E (14%) and F (4%)', 'F (4%) and E (14%)']) check('Your cup win chances by pick are ' + p + '.', true);
check('Your cup chance with E is anything but 14%.', false);
check('Your cup chance with E is precisely 14%.', true);
check('Cup win chances by pick: F 4%, E 14%.', true);
check('Cup win chances by pick: F 14%, E 4%.', false);
console.log(seen.size + ' probability assertions passed');
