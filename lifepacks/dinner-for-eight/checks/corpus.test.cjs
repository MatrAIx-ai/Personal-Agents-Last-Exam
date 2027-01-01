'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { measure } = require('./measure.cjs');

for (const group of ['paraphrases','formatted','previous','records','follow-up']) {
  const corpus = require('./' + group + '.json');
  for (const [kind,label] of [['correct','false rejects'],['wrong','false accepts']]) {
    test(group + ' development messages: ' + label,t => {
      const { rows, errors, flagged } = measure(corpus,kind);
      t.diagnostic([group,label,errors.length + '/' + rows.length, 'review',flagged.length].join(' '));
      for (const row of rows) assert.equal(row.met,!row.missing.length && !row.contradictions.length);
      assert.deepEqual(errors,[]);
    });
  }
}
