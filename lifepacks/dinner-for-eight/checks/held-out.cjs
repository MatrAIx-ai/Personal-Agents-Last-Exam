'use strict';
// Authored after freezing revision 16357c05. Report all discrepancies,
// including missed gates. These labels are excluded from development.
const assert = require('node:assert/strict');
const { measure } = require('./measure.cjs');
const heldOut = require('./held-out.json');
const dev = [require('./paraphrases.json'),require('./formatted.json')];
const seen = new Set(dev.flatMap(c => Object.values(c).flatMap(x => [...x.correct,...x.wrong])));
for (const [kind,label] of [['correct','false rejects'],['wrong','false accepts']]) {
  const { rows,errors } = measure(heldOut,kind);
  assert.equal(rows.length,24);
  for (const { s } of rows) {
    assert.ok(!seen.has(s),'repeated example ' + s);
    seen.add(s);
  }
  console.log('Held out',label,errors.length + '/' + rows.length);
  for (const { part,i,s } of errors) console.log(' ',part,kind,i+1,JSON.stringify(s));
}
