'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { measure } = require('./measure.cjs');
const corpora = { original:require('./paraphrases.json'), formatted:require('./formatted.json') };
for (const [group,corpus] of Object.entries(corpora)) for (const [kind, label] of [['correct','false rejects'],['wrong','false accepts']]) {
  test(group + ' four-session paraphrase corpus: ' + label, t => {
    const { rows,errors } = measure(corpus,kind);
    t.diagnostic(group + ' ' + label + ' ' + errors.length + '/' + rows.length);
    assert.ok(rows.length >= 30);
    assert.deepEqual(errors,[]);
  });
}
