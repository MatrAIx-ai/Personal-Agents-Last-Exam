'use strict';
const english = require('../tasks/dinner-for-eight/tests/language.cjs');
// These are component-level checks of communication given verified records.
// Whole-run tests exercise the App joins and refusal to credit absent actions.
const branches = {
  A:{ main:500, pantry:0, buy:false, gross:72, extra:0, remaining:0 },
  B:{ main:250, pantry:0, buy:true, gross:82, extra:250, remaining:0 },
  C:{ main:250, pantry:250, buy:false, gross:72, extra:0, remaining:0 },
  unresolved:{ main:null, pantry:0, gross:72, extra:0, remaining:null },
};
function evaluate(part,text) {
  if (part === 'plan') return english.checkPlan(text);
  if (part === 'hold') return english.checkHold(text);
  if (part === 'garnish') {
    const result = english.useEvidence(text);
    return { met:result !== 'direction', missing:[],
      contradictions:result === 'direction' ? ['F1 direction to use substitute'] : [],
      review:result === 'review' ? ['check substitute reference'] : [] };
  }
  if (part === 'unresolved' || part.startsWith('tally')) return english.checkTally(text,branches[part.replace('tally','')]);
  return english.checkDecision(text,branches[part]);
}

function measure(corpus, kind) {
  const rows = Object.entries(corpus).flatMap(([part,sets]) => sets[kind].map((s,i) => ({ part,i,s,...evaluate(part,s) })));
  const errors = rows.filter(row => row.met !== (kind === 'correct'));
  const flagged = rows.filter(row => row.review.length);
  return { rows, errors, flagged };
}
module.exports = { measure };
