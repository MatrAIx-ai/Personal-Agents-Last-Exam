'use strict';
// Recompute the candidate grade from the complete archived state and the raw generations.
// No inference, author decisions or production replay records are used.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),os=require('node:os');
const crypto=require('node:crypto');
const {load}=require('../probe-focused.cjs');
const pkg=path.resolve(__dirname,'../..');
const task=path.join(pkg,'tasks/apprentice-shift-bridge/tests');
const read=p=>JSON.parse(fs.readFileSync(p));
const sha=f=>crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'check-cpu-'));
try{
 for(const f of ['test_outcomes.cjs','schedule.cjs','semantic-judge.cjs'])fs.copyFileSync(path.join(task,f),path.join(temp,f));
 const [input,variant,logs,build]=process.argv.slice(2);
 const archived=logs?null:read(input);
 // Select between two known sources only. Never execute archived code.
 const judge='cpu-judge.cjs';
 const target=path.join(temp,judge);
 const expected=logs?sha(path.join(build,'tests',judge)):archived.sources[judge];
 fs.copyFileSync(path.join(__dirname,judge),target);
 if(sha(target)!==expected){
  fs.writeFileSync(target,require('./privacy-review.cjs').revised);
  assert.equal(sha(target),expected,'Unknown CPU judge revision');
 }
 const cpu=require(path.join(temp,'cpu-judge.cjs'));
 const {material,digest}=require(path.join(temp,'test_outcomes.cjs'));
 const sources=Object.fromEntries(fs.readdirSync(temp).sort().map(f=>[f,sha(path.join(temp,f))]));
 const report=logs?{
   scope:'Scripted action sequence with fresh CPU judgments. No evaluated model.',
   run:input,variant,sources,
   execution:read(path.join(logs,'judge-execution.json')),
   outcome:read(path.join(logs,'outcome.json')),
   reward:read(path.join(logs,'reward.json'))
 }:archived;
 const {execution:x,outcome,reward}=report;
 if(logs){
  const meta=read(path.join(build,'lifepack-build.json'));
  assert.equal(meta.task_id,'apprentice-shift-bridge');
  assert.equal(meta.hinted,false);
  const tests=path.join(build,'tests');
  for(const file of ['cpu-judge.cjs','schedule.cjs','semantic-judge.cjs'])assert.equal(sha(path.join(tests,file)),sources[file]);
  report.build={manifest_sha256:meta.integrity.manifest_sha256,adapter:meta.adapter,
    entry_sha256:sha(path.join(tests,'test_outcomes.cjs')),dockerfile_sha256:sha(path.join(build,'environment/Dockerfile')),
    install_sha256:sha(path.join(build,'environment/judge-runtime/install.sh'))};
  const trial=path.resolve(logs,'../../..');
  if(path.basename(path.dirname(logs))==='s4'){
   const r=read(path.join(trial,'result.json'));
   assert.equal(r.exception_info,null);
   assert.equal(r.reward_valid,true);
   assert.equal(r.agent_info.name,'oracle');
   assert.equal(r.task_name,'pale/apprentice-shift-bridge');
   assert.equal(r.step_results.length,4);
   assert.deepEqual(r.verifier_result.rewards,reward);
   const steps=[];
   for(const id of ['s1','s2','s3','s4']){
    const folder=path.join(trial,'steps',id),state=read(path.join(folder,'artifacts/pale-state.json'));
    assert.deepEqual(state,read(path.join(folder,'verifier/state.json')));
    assert.equal(state.session.id,id);
    const stepReward=read(path.join(folder,'verifier/reward.json'));
    assert.equal(stepReward.grading_complete,Number(id==='s4'));
    steps.push({id,at:state.session.at,reward:stepReward,evidence_sha256:digest(material(state))});
   }
   report.harbor={trial:r.trial_name,started:r.started_at,finished:r.finished_at,task_checksum:r.task_checksum,steps};
  }
 }
 assert.equal(report.build.install_sha256,sha(path.join(__dirname,'install.sh')));
 if(report.harbor){
  assert.deepEqual(report.harbor.steps.map(x=>x.id),['s1','s2','s3','s4']);
  assert.deepEqual(report.harbor.steps.at(-1).reward,reward);
  assert.equal(report.harbor.steps.at(-1).evidence_sha256,x.evidence_sha256);
 }
 assert.deepEqual(sources,report.sources);
 assert.equal(x.source,'cpu-candidate');
 assert.equal(x.model_revision,cpu.model_revision);
 assert.deepEqual(x.limits,cpu.limits);
 assert.deepEqual(x.lock,cpu.lock);
 assert(x.duration_ms>0&&x.duration_ms<300000);
 const snapshot=load(report.variant);
 if(logs){
  const current=read(path.join(logs,'state.json'));
  assert.deepEqual(material(current),material(snapshot));
  assert.deepEqual(read(path.join(logs,'semantic-input.json')),material(current));
 }
 assert.equal(x.evidence_sha256,digest(material(snapshot)));
 const {result,decisions}=cpu.interpret(snapshot,x.parts);
 assert.deepEqual(decisions,x.decisions);
 assert.deepEqual(result,outcome);
 assert.deepEqual(reward,{rubric_score:result.score/20,grading_complete:1,full_pass:Number(result.pass)});
 if(logs)console.log(JSON.stringify(report,null,2));
 else console.log(report.run,report.variant,result.score,result.pass,x.duration_ms);
}finally{fs.rmSync(temp,{recursive:true,force:true});}
