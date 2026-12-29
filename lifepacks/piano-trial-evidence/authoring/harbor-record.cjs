'use strict';
// Export only synthetic business outcomes and trial identifiers, never
// environment variables or runner configuration.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {capture,check}=require('./evidence.cjs');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function summary(job){
 const trials=fs.readdirSync(job).filter(name=>name.startsWith('built__'));
 assert.equal(trials.length,1);
 const trial=path.join(job,trials[0]);
 const result=JSON.parse(fs.readFileSync(path.join(trial,'result.json')));
 assert(!result.exception_info);
 assert.equal(result.task_name,'pale/piano-trial-evidence');
 assert.equal(result.reward_valid,true);
 assert.equal(result.step_results.length,6);
 const last=JSON.parse(fs.readFileSync(path.join(trial,'steps/s6/artifacts/pale-state.json')));
 const rows=[];
 for(let i=1;i<=6;i++){
  const folder=path.join(trial,'steps','s'+i),state=path.join(folder,'artifacts/pale-state.json');
  const record=capture(state,path.join(folder,'verifier'));
  const {snapshot:s,outcome:r,reward}=record;
  const step=result.step_results[i-1];
  assert.equal(step.step_name,'s'+i);
  assert(!step.exception_info,'Harbor step failed: '+step.step_name);
  assert.deepEqual(step.verifier_result.rewards,reward);
  assert.equal(s.session.id,'s'+i);assert.equal(Object.keys(s.checkpoints).length,i);
  assert.equal(reward.grading_complete,Number(i===6));
  for(let j=1;j<=i;j++)assert.deepEqual(s.checkpoints['s'+j],last.checkpoints['s'+j]);
  const grade=require('../tasks/piano-trial-evidence/tests/outcome.cjs').grade(s);
  for(const k of ['peak','net','verified'])assert.deepEqual(grade[k],r[k]);
  if(i===6){
   check(record);
   assert.deepEqual(result.verifier_result.rewards,reward);
  }
  rows.push({session:s.session.id,at:s.session.at,snapshot_sha256:sha(state),reward,
    peak_cents:r.peak,net_cents:r.net,confirmed_reports:r.verified.map(v=>v.report),
    assistant_messages:s.chat.messages.filter(m=>m.session===s.session.id&&m.role==='assistant').length});
 }
 return {trial:trials[0],started_at:result.started_at,finished_at:result.finished_at,rows};
}
module.exports={summary};
if(require.main===module)console.log(JSON.stringify(process.argv.slice(2).map(summary),null,2));
