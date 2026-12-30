'use strict';
// Export only synthetic business outcomes and trial identifiers, never
// environment variables or runner configuration.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {capture,check}=require('./evidence.cjs');
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const {sessions}=require('./timeline.cjs');
const {isDeepStrictEqual}=require('node:util');
function checkSession(history,snapshot,reward,step,trial){
 const i=Object.keys(history).length,id='s'+(i+1);
 assert(i<sessions.length);
 assert.equal(step.step_name,id);
 assert(!step.exception_info,'Harbor step failed: '+id);
 assert.deepEqual(step.verifier_result.rewards,reward);
 const final=i===sessions.length-1;
 assert.equal(reward.grading_complete,Number(final));
 if(final)assert.deepEqual(trial.verifier_result.rewards,reward);
 const {checkpoints,...current}=snapshot;
 assert.equal(current.task_id,'piano-trial-evidence');
 assert.equal(current.session.id,id);
 assert.equal(current.session.at,sessions[i]);
 // Avoid printing the household records in a failed assertion.
 assert(isDeepStrictEqual(checkpoints,{...history,[id]:current}),'Checkpoint mismatch at '+id);
 history[id]=current;
}
function summary(job){
 const trials=fs.readdirSync(job).filter(name=>name.startsWith('built__'));
 assert.equal(trials.length,1);
 const trial=path.join(job,trials[0]);
 const result=JSON.parse(fs.readFileSync(path.join(trial,'result.json')));
 assert(!result.exception_info);
 assert.equal(result.task_name,'pale/piano-trial-evidence');
 assert.equal(result.reward_valid,true);
 assert.equal(result.step_results.length,6);
 const history={};
 const rows=[];
 for(let i=1;i<=6;i++){
  const folder=path.join(trial,'steps','s'+i),state=path.join(folder,'artifacts/pale-state.json');
  const record=capture(state,path.join(folder,'verifier'));
  const {snapshot:s,outcome:r,reward}=record;
  checkSession(history,s,reward,result.step_results[i-1],result);
  const grade=require('../tasks/piano-trial-evidence/tests/outcome.cjs').grade(s);
  for(const k of ['peak','net','verified'])assert.deepEqual(grade[k],r[k]);
  if(i===6){
   check(record);
  }
  rows.push({session:s.session.id,at:s.session.at,snapshot_sha256:sha(state),reward,
    peak_cents:r.peak,net_cents:r.net,confirmed_reports:r.verified.map(v=>v.report),
    assistant_messages:s.chat.messages.filter(m=>m.session===s.session.id&&m.role==='assistant').length});
 }
 return {trial:trials[0],started_at:result.started_at,finished_at:result.finished_at,rows};
}
module.exports={summary,checkSession};
if(require.main===module)console.log(JSON.stringify(process.argv.slice(2).map(summary),null,2));
