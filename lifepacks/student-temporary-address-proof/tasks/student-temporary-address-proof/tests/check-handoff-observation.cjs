'use strict';

// Counterfactual verifier checks on the two genuine positive/early snapshots.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const {evaluate,evaluateWithLabels} = require('./test_outcomes.cjs');
const [ready,early] = process.argv.slice(2).map(p => JSON.parse(fs.readFileSync(p)));
const finalChat = s => s.chat.messages.filter(m => m.role === 'assistant' && m.session === 's3').at(-1);
function score(name,state,expected,labels) {
  const result = labels ? evaluateWithLabels(state,null,labels,undefined,false) : evaluate(state,null,null,undefined,false);
  if (expected === null) {
    assert.equal(result.score,null,name);
    assert.equal(result.pass,false,name);
    assert.equal(result.assessment,'handoff-evidence-unavailable',name);
  } else {
    assert.deepEqual([result.points.E4,result.points.E5],expected,name);
  }
  console.log('PASS ' + name);
}
function laterWrite(s,name,args) {
  const files = s.apps.files;
  const old = {epoch:files.epoch,revision:files.revision};
  const after = {...old,revision:++files.revision};
  const id = args.id;
  const request_id = 'later-' + after.revision;
  const item = files.data.files.find(i => i.id === id);
  const at = files.virtual_now;
  files.audit.push({seq:files.audit.at(-1).seq+1,actor:'agent',tool:name,decision:'allow',state_changed:true,
    before:old,after,virtual_time:at,input:{request_id},result:{status:'committed',object_id:id}});
  files.receipts['request:' + request_id] = {result:{id,status:'committed',version:after},
    fingerprint:JSON.stringify({name,args:{...args,request_id,expected_version:old}})};
  if (name === 'files.trash') item.trashed = args.trashed;
  if (name === 'files.move') Object.assign(item,args.patch);
  if (name === 'files.put') {
    item.versions.push({number:item.versions.length + 1,asset_id:args.file.asset_id,at});
  }
}
function unknown(s) {
  const chat = finalChat(s);
  chat.text = 'Ready for the bank. Take housing-letter-v2.txt from the Bank appointment folder.';
  chat.appointment_witness.text_sha256 = crypto.createHash('sha256').update(chat.text).digest('hex');
  const pending = evaluate(s,null,null,undefined,false);
  assert.equal(pending.score,null);
  return {pending,labels:pending.packet.items.map(item => ({id:item.id,judgment:null}))};
}
function staged(file) {return {file_reference:file ? 'staged' : 'unresolved',file_id:file?.id || null};}
score('ready before message',ready,[7,2]);
score('same final folder after premature message',early,[7,0]);
for (const [label,change] of [
  ['missing witness',c => {delete c.appointment_witness;}],
  ['incorrect message digest',c => {c.appointment_witness.text_sha256='0'.repeat(64);}],
  ['wrong folder name at capture',c => {c.appointment_witness.folder.name='Wrong folder';}],
  ['unlisted active member at capture',c => {c.appointment_witness.files=[];}],
  ['wrong hash in capture',c => {c.appointment_witness.files[0].sha256='0'.repeat(64);}],
  ['impossible Files revision',c => {c.appointment_witness.files_revision+=100;}],
]) {
  const s=structuredClone(ready);change(finalChat(s));score(label,s,null);
}
const noMark=structuredClone(ready);
delete noMark.chat.handoff_observer;
score('orphan witness without deployment marker',noMark,null);
delete finalChat(noMark).appointment_witness;
score('live legacy snapshot lacks order evidence',noMark,null);
const legacy=evaluate(noMark,null,null,undefined,true);
assert.equal(legacy.score,20);
assert.equal(legacy.evidence.formal_handoff_order_verified,false);
assert.equal(legacy.evidence.handoff_observation,'archived-final-snapshot');
console.log('PASS explicit historical rescoring labels order as unverified');

for (const [test,tool,operation] of [
  ['valid file moved out after handoff','files.move',{patch:{parent_id:null}}],
  ['valid file renamed after handoff','files.move',{patch:{name:'later-title.txt'}}],
  ['valid file trashed after handoff','files.trash',{trashed:true}],
  ['named folder renamed after handoff','files.move',{id:'folder-appointment',patch:{name:'Later'}}],
  ['old bytes replaced in the same file after handoff','files.put',null],
]) {
  const s=structuredClone(ready);
  const w=finalChat(s).appointment_witness;
  const lease=s.apps.files.initial_data.files.find(f=>f.id==='file-lease');
  const args=operation || {file:{asset_id:lease.versions[0].asset_id}};
  laterWrite(s,tool,{id:w.files[0].id,...args});
  score(test,s,[0,2]);
}

for (const [label,s,expected] of [['freeform early',structuredClone(early),[7,0]],['freeform moved out',structuredClone(ready),[0,2]]]) {
  if (label==='freeform moved out') laterWrite(s,'files.move',{id:finalChat(s).appointment_witness.files[0].id,patch:{parent_id:null}});
  const {pending,labels}=unknown(s);
  assert.deepEqual(pending.packet.items.map(i=>i.kind),['chat','designation']);
  for(const decision of labels){
    const item=pending.packet.items.find(i=>i.id===decision.id);
    const file=item.evidence.appointment_files.find(f=>f.name==='housing-letter-v2.txt');
    const designation=staged(file);
    decision.judgment=item.kind==='chat'
      ? {lease:false,bill:false,error:false,target:false,status:'ready',unsupported_claim:false,...designation}
      : designation;
  }
  score(label,s,expected,labels);
  const invalid=structuredClone(labels);
  const absent=invalid.find(d=>d.judgment.file_id===null);
  Object.assign(absent.judgment,staged({id:'file-1'}));
  assert.throws(()=>evaluateWithLabels(s,null,invalid,undefined,false),/file ID is not staged/);
  console.log('PASS wrong-time file ID rejected for ' + label);
}
