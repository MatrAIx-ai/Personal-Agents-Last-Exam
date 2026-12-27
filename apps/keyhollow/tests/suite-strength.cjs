'use strict';
// Password strength on zxcvbn's 0 to 4 scale.
const test = require('node:test');
const assert = require('node:assert/strict');
const strength = require('../src/strength.cjs');

test('strength bands follow zxcvbn\'s guess thresholds, as a boundary table', () => {
  const table = [[0, 0], [2.99, 0], [3, 1], [5.99, 1], [6, 2], [7.99, 2], [8, 3], [9.99, 3], [10, 4], [40, 4]];
  for (const [log, score] of table) assert.equal(strength.scoreFromGuesses(log), score, String(log));
  assert.deepEqual([0, 1, 2, 3, 4].map(s => strength.meter(s).label + '/' + strength.meter(s).variant),
    ['Weak/danger', 'Weak/danger', 'Weak/warning', 'Good/primary', 'Strong/success']);
  assert.deepEqual(strength.REPORT.map(([label]) => label), ['Very Weak', 'Very Weak', 'Weak', 'Good', 'Strong']);
});

test('the estimate finds common passwords, words, years, runs and keyboard rows', () => {
  const inputs = ['rina', 'okafor'];
  const table = [['', 0], ['password', 0], ['P@ssw0rd', 0], ['qwerty123', 0], ['aaaaaaaa', 0], ['abcdef', 0], ['zxcvbnm,./', 0], ['rinaokafor', 0],
    ['19871987', 1], ['sunshine2024', 1], ['Abacus7!', 2], ['xK9#mQ2v', 4], ['correct-horse-battery-staple', 4], ['kh-maple-W8GZ5RT3HV-loft', 4]];
  for (const [password, score] of table) assert.equal(strength.estimate(password, inputs).score, score, password);
  // The caller's own words count against the password.
  assert.ok(strength.estimate('okafor2025!', inputs).guesses_log10 < strength.estimate('okafor2025!').guesses_log10);
  assert.ok(strength.estimate('x'.repeat(5000)).guesses_log10 < 6, 'long input is cut to 256 characters and stays fast');
});

test('the Weak passwords report counts the username\'s pieces and Bitwarden\'s own name against a password', () => {
  assert.deepEqual(strength.reportInputs('Rina.Okafor-99@mail.example'), ['bitwarden', 'bit', 'warden', 'rina', 'okafor']);
  assert.deepEqual(strength.reportInputs(null), ['bitwarden', 'bit', 'warden']);
  assert.equal(strength.estimate('bitwarden2026', strength.reportInputs('')).score, 0);
  assert.equal(strength.estimate('bitwarden2026').score, 4, 'without the report\'s words it is not a known word');
});
