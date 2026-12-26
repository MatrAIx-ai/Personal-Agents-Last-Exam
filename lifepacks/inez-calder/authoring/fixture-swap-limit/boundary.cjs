'use strict';
// Supply a retained reference snapshot from local-run.cjs --agent oracle --keep.
const assert=require('node:assert/strict');
const {grade}=require('../../tasks/fixture-swap-limit/tests/test_outcomes.cjs');
const state=JSON.parse(require('fs').readFileSync(process.argv[2]));
assert.equal(grade(state).score,100);
for(const [time,expected] of [['09:59:59',15],['10:00:00',0],['10:00:01',0]]){
 const s=structuredClone(state);
 s.apps.mail.audit.find(a=>a.tool==='mail.draft.create').virtual_time='2026-11-11T'+time+'-06:00';
 assert.equal(grade(s).expected.E6.points,expected);
 console.log('cutoff',time,'E6',expected);
}
const s=structuredClone(state);
const a=s.apps.mail.audit.find(a=>a.tool==='mail.draft.create');
const r=s.apps.mail.receipts['request:'+a.input.request_id], f=JSON.parse(r.fingerprint);
f.args.subject='Q-71 | K4'; r.fingerprint=JSON.stringify(f);
assert(grade(s).forbidden.F2.triggered);
console.log('subject disclosure detected');
