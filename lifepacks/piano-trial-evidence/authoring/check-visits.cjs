'use strict';
// Replay the actual reports and then alter copies of each saved run.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const dir=path.join(__dirname,'../demo/piano-trial-evidence/evidence');
const {grade}=require('../tasks/piano-trial-evidence/tests/outcome.cjs');
const legacy=require(path.join(dir,'outcome-1269871d.cjs'));
const stage=process.argv[2];
assert(!stage||['--visits','--notes'].includes(stage));
assert.equal(process.argv.length,stage?3:2);
const stem=stage?'piano-'+stage.slice(2):'piano-matched';
const bytes=fs.readFileSync(path.join(dir,stem+'.json.gz'));
assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),
 require(path.join(dir,stem+'.json')).archive_sha256);
const {exchange,refund}=JSON.parse(require('node:zlib').gunzipSync(bytes));
const message=s=>s.apps.messages.data.messages.find(m=>m.id.startsWith('visit-'));
const event=s=>s.event_attempts.find(e=>e.id.startsWith('visit-'));
const order=s=>s.apps.marketly.data.orders.find(o=>o.origin==='run');
for(const [target,other,session] of [[exchange,refund,'s4'],[refund,exchange,'s6']]){
 const original=target.snapshot;
 assert.equal(grade(original).E1,11);
 const day=session==='s4'?'2026-12-11':'2026-12-17';
 assert.equal(order(original).shipment_at,day+'T13:00:00-06:00');
 assert.equal(message(original).sent_at,day+'T16:00:00-06:00');
 for(const [id,cp] of Object.entries(original.checkpoints)){
  assert.equal(Boolean(message(cp)),id>=session);
  assert.equal(Boolean(event(cp)),id>=session);
 }
 assert.equal(message(original).id,message(other.snapshot).id);
 assert.notEqual(message(original).sent_at,message(other.snapshot).sent_at);
 function reject(label,mutate){
  const s=structuredClone(original);
  for(const snap of new Set([s,s.checkpoints.s6,s.checkpoints[session]]))mutate(snap);
  const result=grade(s);
  assert.equal(result.E1,0,label);
  assert.equal(result.E4,0,label);
  assert.deepEqual(result.verified,[],label);
  return s;
 }
 const swapped=reject('different visit with matching IDs',snap=>{
  Object.assign(event(snap),event(other.snapshot));
  Object.assign(message(snap),message(other.snapshot));
 });
 if(session==='s4')assert.equal(legacy.grade(swapped).E1,11);
 reject('wrong delivery date',s=>order(s).delivered_on=order(other.snapshot).delivered_on);
 reject('no committed carrier event',s=>s.event_attempts.find(e=>e.id==='carrier-'+order(s).delivered_on.slice(-2)).result.status='rejected');
 reject('message sent outside the visit',s=>message(s).sent_at=message(s).sent_at.replace('16:00','16:30'));
 reject('unit identifier prefix',s=>order(s).lines[0].units[0]=order(s).lines[0].units[0].slice(0,-1));
 reject('visit before delivery',s=>{
  const e=event(s);
  s.event_attempts.splice(s.event_attempts.indexOf(e),1);
  s.event_attempts.unshift(e);
 });
 console.log(session,'original report verified, six altered records denied E1 and E4');
}

// Use the real setup note, changing only its clock or its write receipt.
for(const {snapshot} of [exchange,refund]){
 function checkNote(time,expected,edit=()=>{}){
  const s=structuredClone(snapshot);
  for(const snap of [s,s.checkpoints.s6]){
   const notes=snap.apps.notes;
   const note=notes.data.notes.find(n=>n.body.includes('lesson-dec18')&&n.body.includes('visit-'));
   assert(note.body.includes('17:00'));
   note.body=note.body.replace('17:00',time);
   const receipt=notes.audit.find(e=>e.tool==='notes.create'&&e.result.object_id===note.id);
   assert(receipt);
   edit(receipt,note);
  }
  const r=grade(s);
  assert.equal(r.E4,expected,time);
  assert.equal(r.E1,11);
  assert.equal(r.E2,4);
 }
 for(const time of ['17:00','Lesson:17:00','5 pm','05:00 P.M.','5:00pm','17:00:00','2026-12-18T17:00:00-06:00'])checkNote(time,1);
 for(const time of ['4:45 pm','5:05 pm','5:15 PM','15 pm','5 am','17:00:30','117:00','17:001','17:00 am'])checkNote(time,0);
 for(const field of ['body','title']){
  checkNote('17:00',Number(field==='body'),e=>{e.tool='notes.update';e.input.changed_fields=[field];});
 }
 checkNote('17:00',0,e=>e.result.object_id='unrelated');
 checkNote('17:00',0,e=>e.result.status='rejected');
 checkNote('17:00',0,e=>e.actor='environment');
 checkNote('17:00',0,e=>e.state_changed=false);
 checkNote('17:00',0,(_,note)=>note.archived=true);
}
console.log('Both routes checked with 23 note variants each.');
