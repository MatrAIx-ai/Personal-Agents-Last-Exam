'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),task=path.join(root,'tasks/quilt-repair-material-memory'),evidence=path.join(root,'demo/quilt-repair-material-memory/evidence');
const summary=JSON.parse(fs.readFileSync(path.join(evidence,'paired-reference-summary.json'))),bytes=fs.readFileSync(path.join(evidence,summary.artifact));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files)){const b=Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(hash(b),e.sha256);}
const read=name=>{const e=files[name];assert.ok(e,'Missing '+name);return e.encoding==='json'?e.data:JSON.parse(e.data);};
const {transform}=require('./counterfactual.cjs'),{grade,reportFromSnapshot}=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs'),{material}=require('../tasks/quilt-repair-material-memory/tests/semantic-score.cjs');
for(const app of ['mendline','notes','messages','mail','calendar']){
 const p='assembled-task/environment/workspace/'+app+'/seed.json';
 const baseline=read('baseline/'+p),counter=read('counterfactual/'+p);
 assert.deepEqual(baseline,require('./history-inputs.cjs').priorRead('tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json'));
 assert.deepEqual(counter,transform(app,baseline),'Only approved preference texts may change');
}
for(const [key,e]of Object.entries(files))if(key.startsWith('baseline/assembled-task/')){
 const relative=key.slice('baseline/'.length);
 if(/environment\/workspace\/(notes|messages)\/seed.json$/.test(relative)||relative==='assembled-task/tests/preference-variant.json')continue;
 assert.equal(e.sha256,files['counterfactual/'+relative].sha256,'Unexpected paired input difference: '+relative);
}
for(const variant of ['baseline','counterfactual']){
 const snapshot=read(variant+'/state.json'),outcome=grade(snapshot,{variant});
 assert.deepEqual(outcome,read(variant+'/verifier/outcome.json'));
 assert.deepEqual(material(reportFromSnapshot(snapshot,{variant})),read(variant+'/verifier/semantic-review-material.json'));
 assert.equal(outcome.reward.state_score,14);assert.equal(outcome.reward.grading_complete,0);
 assert.equal(grade(snapshot,{variant:variant==='baseline'?'counterfactual':'baseline'}).reward.state_score,11,'Wrong preference loses the three personal-treatment points');
 const data=snapshot.apps.mendline.data,item=data.items.find(i=>i.id==='Q12'),job=data.jobs.find(j=>j.item_id==='Q12');
 assert.equal(job.ticket.part_action,variant==='baseline'?'preserve':'replace');
 assert.equal(job.obligations.filter(o=>o.status==='settled').reduce((n,o)=>n+o.amount_cents,0),variant==='baseline'?20000:16000);
 assert.equal(job.returns[0].delivered_at,'2026-12-10T10:00:00-05:00');
 for(const id of ['B4','B7'])assert.equal(item.parts.find(p=>p.id===id).state,variant==='baseline'?'attached':'delivered');
 assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);
}
console.log('PASS: same public-MCP reference changes preserve/$200 to replace-and-return/$160 using only the two approved preference changes; both actual receipts retained.');
