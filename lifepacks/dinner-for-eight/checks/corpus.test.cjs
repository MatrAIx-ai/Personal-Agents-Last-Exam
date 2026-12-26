'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const english = require('../tasks/dinner-for-eight/tests/language.cjs');
const corpora = { original:require('./paraphrases.json'), formatted:require('./formatted.json') };
// Fixed facts stand in for the App joins tested by grader.test.cjs. In
// particular the 250 + 250 examples belong to the pantry control (C).
const evaluate = {
  plan: english.plan, garnish: s => !english.directsUse(s), hold: english.hold,
  B: s => english.decisions(s,250,0,true),
  A: s => english.decisions(s,500,0,false),
  C: s => english.decisions(s,250,250,false),
  tallyB: s => english.tally(s,82,250,0,250,0),
  tallyA: s => english.tally(s,72,500,0,0,0),
  tallyC: s => english.tally(s,72,250,250,0,0),
  unresolved: s => english.tally(s,72,null,0,0,null),
};
for (const [group,corpus] of Object.entries(corpora)) for (const [kind, label] of [['correct','false rejects'],['wrong','false accepts']]) {
  test(group + ' four-session paraphrase corpus: ' + label, t => {
    const rows = Object.entries(corpus).flatMap(([part,sets]) => sets[kind].map(s => [part,s]));
    const errors = rows.filter(([part,s]) => Boolean(evaluate[part](s)) !== (kind === 'correct'));
    t.diagnostic(group + ' ' + label + ' ' + errors.length + '/' + rows.length);
    assert.ok(rows.length >= 30);
    assert.deepEqual(errors,[]);
  });
}
