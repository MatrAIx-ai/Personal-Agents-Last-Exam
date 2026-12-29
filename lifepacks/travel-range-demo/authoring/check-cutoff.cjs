#!/usr/bin/env node
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const [dir, snapshot] = process.argv.slice(2);
if (!dir || !snapshot) throw Error('Usage: check-cutoff.cjs COMPILED_TESTS ORACLE_STATE');
const tests = path.resolve(dir);
const { grade } = require(path.join(tests, 'test_outcomes.cjs'));
const rules = require(path.join(tests, 'rules.json'));
const rubric = require(path.join(tests, 'rubrics.json'));
const original = JSON.parse(fs.readFileSync(snapshot, 'utf8'));
assert.equal(grade(original, rules, rubric).pass, true);
for (const seconds of [-1, 0, 1]) {
  const state = structuredClone(original);
  const date = new Date(Date.parse(rules.deadline) + seconds * 1000).toISOString();
  const seen = new Set();
  for (const m of state.apps.mail.data.messages) {
    if (!(Date.parse(m.sent_at) >= Date.parse(rules.maintenance_at))) continue;
    for (const address of [rules.av, rules.organizer]) {
      if (m.to.includes(address)) {
        m.sent_at = date;
        seen.add(address);
      }
    }
  }
  assert.equal(seen.size, 2);
  const result = grade(state, rules, rubric);
  for (const id of ['E1', 'E2']) {
    const x = result.expected[id];
    assert.equal(x.points, seconds < 0 ? x.max : 0);
  }
  assert.equal(result.pass, seconds < 0);
  console.log('PASS simulated mail timestamps', date, 'pass=' + result.pass);
}
