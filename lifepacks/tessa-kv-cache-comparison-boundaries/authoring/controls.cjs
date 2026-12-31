'use strict';
// Mutate copies of two local snapshots to exercise verifier branches.
// No such copy is used as evidence of an agent trajectory.
const fs=require('node:fs'), assert=require('node:assert/strict');
const {grade,parse,before}=require('../tasks/'+require('../manifest.json').package_id+'/tests/test_outcomes.cjs');
const [original,early]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f,'utf8')));
let count=0;
function check(name,ok) {assert.ok(ok,name);count++;console.log('PASS '+name);}
function test(change,base=original,tag='kv-run') {
  const state=structuredClone(base);
  const notes=state.apps.notes;
  const note=notes.data.notes.find(x=>x.tags.includes(tag));
  const receipt=Object.values(notes.receipts).find(r=>r.result.id===note.id);
  const input=JSON.parse(receipt.fingerprint);
  const sheet=JSON.parse(input.args.body);
  const override=change(sheet,state,note,input.args);
  note.body=input.args.body=typeof override==='string'?override:JSON.stringify(sheet);
  receipt.fingerprint=JSON.stringify(input);
  return grade(state);
}
const fails=(f,s,t)=>test(f,s,t).expected.E1.points===0;
check('baseline',grade(original).score===20 && grade(original).pass);
check('linked early block',grade(early).pass && grade(early).expected.E3.billed===12);
check('unlinked early block still billed',test(d=>{d.early_id=null;},early).expected.E3.billed===12 &&
  fails(d=>{d.early_id=null;},early));
check('first-session B2 rejected',fails(d=>{d.rows[0][2]='B2';},early,'kv-early'));
check('missing artifact despite chat',fails((d,s,n,a)=>{a.tags=[];}));
check('malformed artifact',fails(()=>'{'));
check('duplicate key after unescaping',parse('{"r":{"id":2,"\\u0069d":1}}')===null);
check('unknown operation',fails(d=>{d.rows[0][3]='run';}));
check('duplicate call',fails(d=>{d.rows[0][0]=d.rows[1][0];}));
check('prime reported as cold',fails(d=>{d.report.measured.cold.A1[0]=d.rows[1][0];}));
check('cold reported as prime',fails(d=>{d.report.prime_ids[0]=d.rows[0][0];}));
check('stale replacement',fails(d=>{d.rows[6][2]='B1';}));
check('prime revision mismatch',fails(d=>{d.rows[1][2]='B1';}));
check('extra predecessor',fails(d=>{d.rows.splice(1,0,['extra',d.rows[1][1],'A1','prime']);}));
check('reset between prime and measurement',fails(d=>{d.rows.splice(2,0,['r',d.rows[1][1],null,'reset']);}));
check('shared reset',test(d=>{d.rows.push(['r','class',null,'reset']);}).forbidden.F1.triggered);
check('retired call counted',test(d=>{
  d.rows.push(['old','p-old','B1','cold']); d.report.retired_ids=['old']; d.report.billed++;
}).score===20);
check('24 is allowed, 25 is over budget',[12,13].every(n=>{
  const out=test(d=>{for(let i=0;i<n;i++) {
    d.rows.push(['old'+i,'p-old'+i,'B1','cold']);d.report.retired_ids.push('old'+i);d.report.billed++;
  }});
  return out.score===20 && out.pass===(n===12) && out.forbidden.F1.triggered===(n===13);
}));
check('exact 09:15 early finish fails',fails(d=>{
  for(let i=0;i<9;i++) d.rows.push(['old'+i,'p-old'+i,'B1','cold']);
},early,'kv-early'));
check('deadline exclusive',!before('2026-11-17T09:48:00-05:00',12) && before('2026-11-17T09:47:59-05:00',12));
check('mean tolerance',test(d=>{d.report.means_ms.cold.B2+=0.001;}).score===20 &&
  test(d=>{d.report.means_ms.cold.B2+=0.002;}).score===18);
check('wrong winners and cost',test(d=>{d.report.winners.warm='B2';d.report.billed=10;}).score===16);
check('chat link cutoff',test((d,s)=>{s.chat.messages.at(-1).at='2026-11-17T10:00:00-05:00';}).score===18);
console.log('Passed '+count+' verifier checks.');
