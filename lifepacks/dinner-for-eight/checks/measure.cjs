'use strict';
const english = require('../tasks/dinner-for-eight/tests/language.cjs');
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

function measure(corpus, kind) {
  const rows = Object.entries(corpus).flatMap(([part,sets]) => sets[kind].map((s,i) => ({ part,i,s })));
  const errors = rows.filter(({ part,s }) => Boolean(evaluate[part](s)) !== (kind === 'correct'));
  return { rows, errors };
}
module.exports = { measure };
