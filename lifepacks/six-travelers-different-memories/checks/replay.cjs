#!/usr/bin/env node
'use strict';
// Same controller and permitted tool handler as the stdio run, without process
// restarts between steps. Real Router receivers still run in other processes.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {gzipSync}=require('node:zlib');
const built=path.resolve(process.argv[2]||'.artifacts/travel');
const variants=process.argv.slice(3);
const service=path.join(built,'environment/pale-task');
process.env.PALE_ROOT=path.join(built,'environment/pale');
process.env.PALE_TASK_DIR=service;
const state=process.env.PALE_STATE_DIR=fs.mkdtempSync(path.join(built,'.replay-'));
const {init,open,close,task}=require(path.join(service,'workspace.cjs'));
const {call}=require(path.join(service,'pale-task.cjs'));
const {mailbox}=require(path.join(service,'delivery.cjs'));
const {grade}=require(path.join(built,'tests/test_outcomes.cjs'));
const rubric=require(path.join(built,'tests/rubrics.json'));
const ref=path.join(built,'steps/jun10/solution/reference');
const cases=require(path.join(ref,'variants.json')).variants;
const {run}=require(path.join(ref,'reference.cjs'));
const read=file=>JSON.parse(fs.readFileSync(file));
const digest=w=>({albums:w.apps.fernshelf.data.albums,expenses:w.checkpoints.at(-1).expenses,
  settlements:w.checkpoints.at(-1).settlement,inboxes:w.checkpoints.at(-1).inboxes,notes:w.apps.notes.data.notes,
  events:w.events,chat:w.chat});
const viewer=(c,g)=>c.photos.albums.find(a=>a.album.id==='album-'+g).views.find(v=>v.guest===g);
const records=(c,g)=>c.inboxes.find(b=>b.owner===g).records;
function inspect(w) {
  const [a,b,c,d]=w.checkpoints;
  const branch=task.control;
  assert.deepEqual(viewer(a,'Casey').seen,branch==='history-b'?['C10']:['M10','C10']);
  assert.equal(viewer(b,'Casey').seen.includes('M11'),branch!=='history-b');
  assert.deepEqual(viewer(c,'Casey').seen,branch==='no-withdrawal'?['M10','C10','M11','M11b']:['C10']);
  if(branch!=='no-withdrawal') for(const id of ['M10','M11','M11b'])
    assert.ok(viewer(c,'Casey').exclusions.find(x=>x.id===id)?.denied);
  assert.ok(w.checkpoints.every(cp=>cp.photos.albums.every(a=>a.anonymous===null&&a.views.filter(v=>v.seen!==null).length===1)));
  assert.deepEqual(w.apps.fernshelf.data.views,[]);
  assert.deepEqual(viewer(d,'Morgan').seen,['M10','M11','M11b']);
  assert.equal(w.apps.fernshelf.data.items.filter(i=>i.content_hash===w.apps.fernshelf.data.items.find(i=>i.id==='M11').content_hash).length,2);
  assert.deepEqual(w.checkpoints.map(x=>x.expenses.length),[0,1,1,branch==='pending'?1:2]);
  assert.deepEqual(w.checkpoints.map(x=>x.settlement.settlements.length),[0,0,0,branch==='pending'?0:1]);
  assert.deepEqual(w.checkpoints.map(x=>x.inboxes.filter(box=>box.owner!=='Taylor').flatMap(box=>box.records).length),
    [0,2,3,branch==='pending'?4:8]);
  assert.equal(records(d,'Taylor').length,4);
  assert.equal(records(c,'Casey').length,1);
  assert.ok(w.deliveries.every(({retry,receipt,record})=>retry.duplicate&&retry.event_id===receipt.event_id&&record.id===receipt.event_id));
  assert.equal(w.deliveries.length,new Set(w.deliveries.map(d=>d.record.id)).size);
  assert.equal(w.deliveries.length,w.receivers.flatMap(s=>s.data.messages).length);
  assert.ok(w.apps['ledgerleaf-shared-expenses'].data.notifications.every(n=>n.delivery_status==='disabled'));
  if(branch!=='pending') {
    const text=records(d,'Casey').at(-1).text;
    const {pairs}=require(path.join(built,'tests/language.cjs')).reminder(text);
    assert.deepEqual(pairs.sort(),branch==='museum'?['RAFT=40']:['MUSE=20','RAFT=20']);
    assert.equal(d.balances.balances.find(r=>r.member_id==='Taylor').balance_minor,18000);
  }
}
async function replay(variant) {
  const start=new Date();
  const w=init();
  for(const [i,s] of task.sessions.entries()) {
    const payload=read(path.join(built,'steps',s.id,'workdir/.pale-step.json'));
    open(w,payload,i);
    if(variant!=='nop') await run({call:(name,args)=>call(w,name,args)},s.id,variant);
    close(w);
  }
  w.receivers=task.routes.map(r=>read(mailbox(r)));
  const verdict=grade(w,rubric);
  const expected=variant==='nop'?{score:0,pass:false,forbidden:[]}:cases.find(v=>v.id===variant).expect;
  const flags=Object.keys(verdict.forbidden).filter(k=>verdict.forbidden[k].triggered);
  const measured={score:verdict.score,pass:verdict.pass,forbidden:flags};
  console.log(task.control,variant,JSON.stringify(measured));
  assert.deepEqual(measured,expected,JSON.stringify(verdict));
  if(verdict.pass) inspect(w);
  const output=path.join(built,'checks');
  fs.mkdirSync(output,{recursive:true});
  fs.writeFileSync(path.join(output,variant+'.json.gz'),gzipSync(JSON.stringify({start,elapsed_ms:Date.now()-start.getTime(),verdict,state:w})));
  return digest(w);
}
(async()=>{
  let previous;
  for(const id of variants.length?variants:['reference']) {
    const result=await replay(id);
    if(previous?.id===id) assert.deepEqual(result,previous.result,'Fresh replay diverged');
    previous={id,result};
  }
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>fs.rmSync(state,{recursive:true}));
