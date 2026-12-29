'use strict';
// Recompute the deterministic portion of the four adapter runs from captured snapshots.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const zlib=require('node:zlib'),sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const {encode,decode}=require('./evidence-archive.cjs');
const task='quilt-repair-material-memory',root=path.resolve(__dirname,'..');
const ev=path.join(root,'demo',task,'evidence');
const archive=path.join(ev,'mendline-4177762.json.gz'),summary=path.join(ev,'mendline-4177762.json');
const read=file=>JSON.parse(fs.readFileSync(file));
const lock=read(path.join(root,'dependencies.lock.json'));
const tests='../tasks/'+task+'/tests/';
const {summarize}=require(tests+'score-summary.cjs');
const {reconstruct}=require(tests+'reconstruct-transactions.cjs');
const {reportFromSnapshot}=require(tests+'runner-outcomes.cjs');
const names=['reference','cancel-reopen','counterfactual','no-op'];
const [baseline,alternate,...folders]=process.argv.slice(2);
assert(baseline&&alternate&&[0,4].includes(folders.length),'Supply two assembly roots and optionally four retained run directories');
function runtime(dir,variant){
 const info=read(path.join(dir,'assembly.json'));
 assert.equal(info.preference_variant,variant);
 assert.equal(info.mendline_revision,lock.dependencies.find(d=>d.id==='mendline').revision);
 assert.equal(info.app_revision,lock.revision);
 assert.equal(info.adapter_revision,'f32bb1f7b8929013ec71d1421c562bdf10221e97');
 const built=path.resolve(dir,'built'),source=path.join(built,'environment/pale');
 const {hashTree}=require('./build-workspace.cjs');
 for(const dep of lock.dependencies)assert.equal(hashTree(source,dep.path),dep.sha256);
 return require(path.join(built,'tests/replay-runtime.cjs')).loadRuntime(source);
}
const engines={baseline:runtime(baseline,'baseline'),counterfactual:runtime(alternate,'counterfactual')};
const inputs=folders.map((dir,i)=>{
 const state=read(path.join(dir,'collect/state.json')),logs=path.join(dir,'logs/verifier');
 if(i===3)assert.deepEqual(read(path.join(logs,'reward.json')),{reward:0,pass:0,grading_complete:1,state_score:0,state_max:14});
 else{
  assert(!fs.existsSync(path.join(logs,'reward.json')));
  assert.match(read(path.join(logs,'judge-error.json')).message,/configuration is required/);
 }
 return {state,verifier:read(path.join(logs,i===3?'reward.json':'judge-error.json'))};
});
const bytes=folders.length?zlib.gzipSync(JSON.stringify(encode(inputs)),{level:9}):fs.readFileSync(archive);
const states=decode(JSON.parse(zlib.gunzipSync(bytes)));
assert.equal(states.length,4);
if(folders.length)assert.deepEqual(states,inputs);
const results=states.map(({state:s,verifier},i)=>{
 if(i===3)assert.deepEqual(verifier,{reward:0,pass:0,grading_complete:1,state_score:0,state_max:14});
 else {assert.equal(verifier.status,'grading_error');assert.match(verifier.message,/configuration is required/);}
 for(const app of ['notes','messages','calendar','mail','mendline']){
  const seed=read(path.join(root,'tasks',task,'environment/workspace',app,'seed.json'));
  const expected=i===2?require('./counterfactual.cjs').transform(app,seed):seed;
  assert.deepEqual(s.apps[app].initial_data,expected,app+' initial state');
 }
 const variant=i===2?'counterfactual':'baseline',mode=names[i];
 const report=reportFromSnapshot(s,{variant});
 const replay=reconstruct(s,engines[variant],{variant});
 const result=summarize(s,replay,{variant});
 assert(result.components.ordered_transactions_complete);
 assert.deepEqual(result.forbidden_findings,[]);
 assert.equal(result.components.state_points,i===3?0:14);
 assert.equal(result.physical_full_pass_gate,i!==3);
 const jobs=s.apps.mendline.data.jobs.filter(j=>j.item_id==='Q12');
 assert.equal(jobs.filter(j=>j.status==='cancelled').length,i===1?1:0);
 const [job]=jobs.filter(j=>j.status!=='cancelled');
 const action=job.ticket?.part_action||null,delivered=job.returns?.[0]?.delivered_at||null;
 const cents=(job.obligations||[]).filter(o=>o.status==='settled').reduce((n,o)=>n+o.amount_cents,0);
 assert.equal(action,[ 'preserve','preserve','replace',null ][i]);
 assert.equal(cents,[20000,20000,16000,0][i]);
 if(i!==3)assert.match(delivered,/^2026-12-10/);
 else assert.equal(delivered,null);
 return {mode,variant,state_sha256:sha(JSON.stringify(s)),sessions:report.sessions.length,
  job:job.id,action,delivered,settled_cents:cents,state_points:result.components.state_points,
  ordered_transactions_complete:true,physical_gate:result.physical_full_pass_gate,
  verifier:i===3?'complete zero':'no reward, judge unconfigured'};
});
const result={archive_sha256:sha(bytes),mendline_revision:lock.dependencies.find(d=>d.id==='mendline').revision,
 adapter_revision:'f32bb1f7b8929013ec71d1421c562bdf10221e97',scope:'local-run.cjs with scripted actions on CloudLab. No agent model or qualification.',results};
if(folders.length){
 fs.writeFileSync(archive,bytes,{flag:'wx'});
 fs.writeFileSync(summary,JSON.stringify(result,null,2)+'\n',{flag:'wx'});
}else assert.deepEqual(result,read(summary));
console.log(JSON.stringify(result));
