'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {build,checkInstall,checkGate}=require('../authoring/evaluation-plan.cjs');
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

test('every violation must fail exactly its own gate and retain its earned points',()=>{
 for(const name of ['late','role','early']){
  const run=require(dir+'v033-'+name+'-summary.json');
  checkGate(name,run,draft.controls);
  for(const mutate of [
   r=>r.final.full_pass=1,
   r=>r.forbidden[r.routeCheck.gate].triggered=false,
   r=>r.forbidden[name==='role'?'F3':'F2'].triggered=true,
   r=>r.final.rubric_score=0.025,
   r=>r.routeCheck.comparison=draft.controls.hinted.id
  ]){
   const copy=structuredClone(run);
   mutate(copy);
   assert.throws(()=>checkGate(name,copy,draft.controls));
  }
 }
});

test('reject mismatched control summaries even if the compressed file hash is valid',()=>{
 const {checkArchive}=require('../authoring/evaluation-plan.cjs');
 const bytes=require('node:fs').readFileSync(require.resolve(dir+'v033-reference.json.gz'));
 const summary=require(dir+'v033-reference-summary.json');
 const hash=summary.manifest_sha256;
 assert.equal(checkArchive('reference',summary,bytes,hash),summary.archive_sha256);
 for(const mutate of [
  r=>r.id='reused',
  r=>r.task_checksum=draft.controls.hinted.checksum,
  r=>r.final.full_pass=0,
  r=>r.forbidden.F2.triggered=true,
  r=>r.points={}
 ]){
  const changed=structuredClone(summary);
  mutate(changed);
  assert.throws(()=>checkArchive('reference',changed,bytes,hash),assert.AssertionError);
 }
 assert.throws(()=>checkArchive('hinted',summary,bytes,hash),assert.AssertionError);
 assert.throws(()=>checkArchive('reference',summary,bytes,require('../authoring/owner-package.cjs').checksum),assert.AssertionError);
});

test('the owner-aware configuration accounts for all attempts without mixing versions',()=>{
 const install=require(dir+'v034-codex-install-only.json');
 const expected=require(dir+'v034-freeze-draft.json');
 const actual=JSON.parse(JSON.stringify(build(install,true)));
 assert.deepEqual(actual,expected);
 assert.equal(actual.model_batch_ready,false);
 assert.equal(actual.pilot_result,null);
 assert.equal(actual.freeze_time,null);
 assert.deepEqual(actual.official_attempts,[]);
 assert.equal(actual.budget.approved_total_usd,null);
 assert.equal(Object.keys(actual.controls).length,8);
 assert.notEqual(actual.judge.provider_sha256,draft.judge.provider_sha256);
 assert.deepEqual(actual.rubric,draft.rubric);
 assert.deepEqual(actual.plan,draft.plan);
 assert.throws(()=>checkInstall(record,actual.controls.reference.checksum),assert.AssertionError);
 assert.throws(()=>checkInstall(install,draft.controls.reference.checksum),assert.AssertionError);
 for(const [name,score] of [['late',1],['role',1],['early',0.3]]){
  const control=actual.controls[name];
  assert.deepEqual(control.final,{rubric_score:score,full_pass:0,grading_complete:1});
  const comparison=name==='late'?'refund':'reference';
  assert.equal(control.checksum,actual.controls[comparison].checksum);
  assert.notEqual(control.id,actual.controls[comparison].id);
 }
});
