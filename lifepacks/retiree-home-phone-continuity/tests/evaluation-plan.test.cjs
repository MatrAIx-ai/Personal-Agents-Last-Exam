'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {build,checkInstall}=require('../authoring/evaluation-plan.cjs');
const dir='../demo/retiree-home-phone-continuity/evidence/';
const record=require(dir+'codex-install-only.json');
const draft=require(dir+'freeze-draft.json');
test('a reproducible control and install record cannot assert model readiness',()=>{
 const fresh=JSON.parse(JSON.stringify(build(record)));
 assert.deepEqual(fresh,draft);
 assert.equal(fresh.model_batch_ready,false);
 assert.equal(fresh.agent.resolved_revision,null);
 assert.equal(fresh.freeze_time,null);
 assert.equal(fresh.pilot_result,null);
 assert.deepEqual(fresh.official_attempts,[]);
 assert.equal(fresh.budget.approved_total_usd,null);
 assert.equal(fresh.budget.per_trial_usd,null);
 assert.equal(fresh.budget.per_trial_tokens,null);
});
test('reject an installation from a different build, CLI, model or reasoning setting',()=>{
 const checksum=draft.controls.reference.checksum;
 for(const change of [
  r=>r.task_checksum=draft.controls.hinted.checksum,
  r=>r.agent_info.version='latest',
  r=>r.agent_info.model_info.name='other',
  r=>r.settings.reasoning_effort='low'
 ]){
  const r=structuredClone(record);
  change(r);
  assert.throws(()=>checkInstall(r,checksum));
 }
});
test('keep failed setup, model execution and grading records out of the installation control',()=>{
 for(const change of [
  {exception_info:{error:'fixture'}},{step_results:[]},{agent_execution:{}},
  {verifier_result:{}},{reward_valid:true},{install_only:false}
 ])assert.throws(()=>checkInstall({...record,...change},record.task_checksum));
});
