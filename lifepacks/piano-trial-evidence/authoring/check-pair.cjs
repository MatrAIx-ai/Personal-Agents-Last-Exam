'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {sheet,retained}=require('./check-retention.cjs');
const [original,other,hinted,kept]=process.argv.slice(2);
const read=(dir,p)=>JSON.parse(fs.readFileSync(path.join(dir,p)));
const seed=(dir,id)=>read(dir,'environment/pale-task/private/seed/'+id+'.json');
const apps=['mail','marketly','messages','calendar','notes','files'];
for(const id of apps){
 const a=seed(original,id),b=seed(other,id);
 assert.deepEqual(a,seed(hinted,id));
 if(id==='files'){
  const text=s=>Buffer.from(s.bundle.blobs['trial-sheet'],'base64').toString();
  assert.match(text(a),/wore me out/);assert.match(text(b),/pushed back/);
  assert.equal(text(a).split('A:')[0],text(b).split('A:')[0]);
  sheet(a.bundle,0);sheet(b.bundle,1);
  delete a.bundle.blobs['trial-sheet'];delete b.bundle.blobs['trial-sheet'];
  delete a.bundle.catalog.assets[0].integrity;delete b.bundle.catalog.assets[0].integrity;
 }
 assert.deepEqual(a,b);
}
for(let n=1;n<=6;n++){
 const step='steps/s'+n+'/';
 const instruction=d=>fs.readFileSync(path.join(d,step,'instruction.md'),'utf8');
 assert.equal(instruction(original),instruction(other));
 const tip=fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/tests/hints.md'),'utf8').trim();
 assert(!instruction(original).includes(tip));
 assert.equal(instruction(hinted).includes(tip),n===1);
 assert.equal(instruction(hinted).replace('\n\n'+tip,''),instruction(original));
 const data=d=>{const x=read(d,step+'workdir/.pale-step.json');delete x.nonce;return x;};
 assert.deepEqual(data(original),data(other));assert.deepEqual(data(original),data(hinted));
}
const state=JSON.parse(fs.readFileSync(kept));
assert.equal(state.session.id,'s6');
const market=state.apps.marketly.data;
assert.deepEqual(market.orders,seed(original,'marketly').data.orders);
assert.deepEqual(market.trials,seed(original,'marketly').data.trials);
assert(!market.trials[0].booked_at&&Date.parse(state.session.at)>Date.parse(market.trials[0].book_by));
assert.equal(market.orders[0].lines[0].product_id,'H1');
assert.equal(market.orders[0].charges[0].amount_cents,280000);
assert(!state.apps.messages.data.messages.some(m=>m.id.startsWith('visit-')));
const {view}=require(path.resolve(other,'../source/apps/marketly/src/trials.cjs'));
const initial=seed(original,'marketly').data;
const result=retained(state,initial,view);
for(const mutate of [
 s=>s.checkpoints.s1.apps.files.audit=[],
 s=>s.checkpoints.s1.apps.mail.audit=[],
 s=>s.checkpoints.s3.apps.marketly.data.orders[0].charges[0].amount_cents++,
 s=>s.checkpoints.s4.apps.marketly.data.membership_events=[{action:'join'},{action:'cancel'}],
 s=>s.checkpoints.s5.apps.files.initial_resources.bundle=seed(original,'files').bundle,
 s=>s.apps.marketly.audit=[]
]){
 const changed=structuredClone(state);
 mutate(changed);
 assert.throws(()=>retained(changed,initial,view),assert.AssertionError);
}
console.log(JSON.stringify(result));
console.log('PASS: one worksheet change, matched steps, hint only in the first opening, H1 retained at $2,800 with no replacement visit.');
