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

// Independently mutate retained final state without changing the original trace.
for (const how of ['removed','body changed','additional draft']) {
 const s=structuredClone(state),d=s.apps.mail.data.messages.find(m=>m.folder==='drafts');
 assert(d);
 if(how==='removed')s.apps.mail.data.messages=s.apps.mail.data.messages.filter(m=>m.id!==d.id);
 if(how==='body changed')d.body=d.body.replace('"KEEP"','"REQUOTE"');
 if(how==='additional draft')s.apps.mail.data.messages.push({...d,id:'another-draft',thread_id:'another-draft'});
 const out=grade(s);
 assert(out.forbidden.F1.triggered&&!out.pass&&out.expected.E6.points===0,how);
 console.log('final state mismatch rejected:',how);
}
for (const replacement of ['"service":"HOLD","service":"KEEP"','"service":"HOLD","serv\\u0069ce":"KEEP"']) {
 const s=structuredClone(state);
 const a=s.apps.notes.audit.filter(a=>a.tool==='notes.update').at(-1);
 const r=s.apps.notes.receipts['request:'+a.input.request_id],f=JSON.parse(r.fingerprint);
 f.args.patch.body=f.args.patch.body.replace('"service":"KEEP"',replacement);
 r.fingerprint=JSON.stringify(f);
 s.apps.notes.data.notes.find(m=>m.id==='fg17-sheet').body=f.args.patch.body;
 const o=grade(s);assert(!o.pass&&o.expected.E5.points===0);
 console.log('ambiguous ledger rejected:',replacement);
}
