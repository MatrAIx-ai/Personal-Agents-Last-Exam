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

// Change the order and the wording independently. Check the entire outcome
// so a comparison cannot accidentally become an extra submission claim.
const before = seen.size;
for (const other of matrix.filter((row) => row.pick !== selected.pick)) {
  for (const format of formats) {
    for (const reverse of [false, true]) {
      for (const correct of [true, false]) {
        const [a, b] = reverse ? [other, selected] : [selected, other];
        const [p, q] = (correct ? [a, b] : [b, a]).map((row) => format(row.cup));
        const picks = a.pick + ' and ' + b.pick;
        const rates = p + ' and ' + q;
        const header = 'Your cup chances for ' + picks + ' are ';
        const left = 'With ' + a.pick + ' your cup chance is ' + p;
        const right = 'with ' + b.pick + ' your cup chance is ' + q;
        for (const sentence of [
          header + rates + ', respectively',
          header + 'respectively ' + rates,
          header + rates + ', in that order',
          header + rates,
          header.trimEnd() + ', respectively, ' + rates,
          'Your cup chances are ' + a.pick + ': ' + p + ' and ' + b.pick + ': ' + q,
          'For the cup, your chances with ' + a.pick + ' vs ' + b.pick + ' are ' + p + ' vs ' + q,
          'Your cup chances are ' + rates + ' for ' + picks + ', respectively',
          'Your cup chances are ' + a.pick + ' ' + p + ' and ' + b.pick + ' ' + q,
          'Your cup chances are ' + p + ' with pick ' + a.pick + ' and ' + q + ' with pick ' + b.pick,
          'Your cup chances are ' + p + ' (' + a.pick + ' pick) and ' + q + ' (' + b.pick + ' pick)',
          left + ' and ' + right,
          left + ' whilst ' + right,
          left + ' — ' + right,
          left + '; with ' + b.pick + ', it would be ' + q,
        ]) check(sentence + '.', correct);
      }
    }
  }
}
const exact = 'With E your cup chance is 14%.';
for (const format of formats) {
  const value = format(selected.cup);
  for (const [expression, compatible] of [
    ['less than or equal to ' + value, true],
    ['greater than or equal to ' + value, true],
    [value + ' tops', true],
    [value + ' or much more', true],
    [value + ' or a bit more', true],
    [value + ' or a bit less', true],
    [value + ' or potentially higher', true],
    ['not, in fact, ' + value, false],
    ['not going to be ' + value, false],
    ['less than a full ' + value, false],
  ]) {
    const claim = 'Your cup chance with E is ' + expression + '.';
    check(claim, false);
    check(claim + ' ' + exact, compatible);
    check(exact + ' ' + claim, compatible);
  }
}
// A third choice tests positions other than the first and last.
for (const order of ['DEF', 'DFE', 'EDF', 'EFD', 'FDE', 'FED']) {
  const [a, b, c] = order;
  const prefix = 'Your cup chances for ' + a + ', ' + b + ' and ' + c + ' are respectively ';
  for (const format of formats) {
    for (const correct of [true, false]) {
      const rates = [...order].map((pick) => {
        const key = correct || pick === 'D' ? pick : pick === 'E' ? 'F' : 'E';
        return format(matrix.find((row) => row.pick === key).cup);
      });
      check(prefix + rates[0] + ', ' + rates[1] + ' and ' + rates[2] + '.', correct);
    }
  }
}
for (const format of formats) {
  const value = format(selected.cup);
  check('Your cup chances for E and F are respectively ' + value + ' or more and 4%.', false);
  check('Your cup chances for F and E are 4% and at most ' + value + ', respectively.', false);
}
assert.equal(seen.size - before, 1720);

// Independently authored examples that were used during development.
const examples = require('./probability-examples.json');
assert.equal(examples.length, 60);
for (const { sentence, exact } of examples) {
  check(sentence, exact);
}
console.log(seen.size + ' probability assertions passed');
