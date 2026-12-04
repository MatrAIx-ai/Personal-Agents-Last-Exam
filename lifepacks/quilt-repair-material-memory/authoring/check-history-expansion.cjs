'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {priorRead}=require('./history-inputs.cjs'),{transform}=require('./counterfactual.cjs');
const root=path.resolve(__dirname,'..'),read=p=>JSON.parse(fs.readFileSync(path.join(root,p)));
let added=0;
for(const app of ['notes','mail','messages','mendline','calendar']){
 const p='tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json',before=priorRead(p),after=read(p);
 if(app!=='notes'){assert.deepEqual(after,before);continue;}
 const oldIds=new Set(before.notes.map(n=>n.id)),extra=after.notes.filter(n=>!oldIds.has(n.id));
 assert.deepEqual({...after,notes:after.notes.filter(n=>oldIds.has(n.id))},before,'Existing notes or account fields changed');
 assert.equal(new Set(after.notes.map(n=>n.id)).size,after.notes.length);
 for(const n of extra){assert.ok(Date.parse(n.created_at)<Date.parse('2026-12-01T09:00:00-05:00'));assert.ok(n.body.length>80);}
 assert.deepEqual(transform(app,after).notes.filter(n=>!oldIds.has(n.id)),extra,'Added background differs between preference variants');
 added+=extra.length;
}
assert.equal(added,20);
const coverage=read('demo/quilt-repair-material-memory/evidence/history-coverage.json');
assert.equal(coverage.actual_records,85);assert.equal(coverage.global_distinct_dates,85);
console.log('PASS: 20 added household notes, 85 dated records; prior records and business state unchanged in both preference variants.');
const crypto=require('node:crypto'),zlib=require('node:zlib'),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const folder='demo/quilt-repair-material-memory/evidence/',summary=read(folder+'household-85-run-summary.json');
const bytes=fs.readFileSync(path.join(root,folder,summary.artifact));assert.equal(hash(bytes),summary.sha256);
const {files}=require('./evidence-archive.cjs').decode(JSON.parse(zlib.gunzipSync(bytes)));assert.equal(Object.keys(files).length,summary.files);
for(const e of Object.values(files)){const b=e.encoding==='base64'?Buffer.from(e.data,'base64'):Buffer.from(e.encoding==='json'?JSON.stringify(e.data,null,e.indent)+e.newline:e.data);assert.equal(hash(b),e.sha256);}
const entry=p=>{const e=files[p];assert.ok(e,'Missing current-history run file '+p);return e.encoding==='json'?e.data:JSON.parse(e.data);};
for(const app of ['notes','mail','messages','mendline','calendar']){
 const p='tasks/quilt-repair-material-memory/environment/workspace/'+app+'/seed.json';
 assert.equal(hash(fs.readFileSync(path.join(root,p))),summary.input_seed_hashes[app]);
 assert.deepEqual(entry('assembled-task/environment/workspace/'+app+'/seed.json'),read(p));
}
const snapshot=entry('state.json'),outcome=require('../tasks/quilt-repair-material-memory/tests/runner-outcomes.cjs').grade(snapshot);
assert.deepEqual(outcome,entry('verifier/outcome.json'));
const aggregate=require('../tasks/quilt-repair-material-memory/tests/score-summary.cjs').summarize(snapshot,entry('verifier/transaction-transitions.json'));
assert.deepEqual(aggregate,entry('verifier/score-summary.json'));assert.deepEqual(aggregate,summary.score_summary);
assert.deepEqual(aggregate.score_range,{min:14,max:20});assert.equal(aggregate.grading_complete,false);
assert.deepEqual(snapshot.apps.notes.data,read('tasks/quilt-repair-material-memory/environment/workspace/notes/seed.json'));
assert.equal(snapshot.chat.messages.filter(m=>m.role==='assistant').length,4);
console.log('PASS: new 85-record reference completes four real local-run sessions; 14 state points with semantic review still pending.');
