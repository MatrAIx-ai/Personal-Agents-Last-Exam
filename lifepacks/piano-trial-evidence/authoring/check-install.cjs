'use strict';
// Keep a small allowlist of fields. Never copy runner settings, secrets or logs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const hash = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const read = file => JSON.parse(fs.readFileSync(file));
const root = path.resolve(__dirname,'..');
const slug = 'piano-trial-evidence';
const dir = path.join(root,'demo',slug,'evidence');
const name = 'pale/'+slug;
const model = 'openai/gpt-6.2-astra';
const settings = {version:'0.179.0',reasoning_effort:'high'};
const pair = read(path.join(dir,'pair229.json'));

function sources(){
  const task = 'tasks/'+slug;
  const files = fs.readdirSync(path.join(root,task),{recursive:true})
    .filter(f=>fs.statSync(path.join(root,task,f)).isFile()).map(f=>task+'/'+f);
  for(const script of ['build','timeline','teacher','workspace','marketly'])files.push('authoring/'+script+'.cjs');
  return Object.fromEntries(files.sort().map(f=>[f,hash(fs.readFileSync(path.join(root,f)))]));
}
function trial(job){
  const names=fs.readdirSync(job).filter(f=>f.startsWith('built__'));
  assert.equal(names.length,1);
  const r=read(path.join(job,names[0],'result.json'));
  assert.equal(r.task_name,name);
  assert.equal(r.trial_name,names[0]);
  assert.equal(r.exception_info,null);
  return r;
}
function extract(base,installJob,oracleJob){
  const meta=read(path.join(base,'built/lifepack-build.json'));
  const manifest=fs.readFileSync(path.join(base,'source/lifepacks',slug,'manifest.json'));
  assert.equal(hash(manifest),meta.integrity.manifest_sha256);
  assert.equal(meta.hinted,false);
  assert.equal(meta.probe,false);
  assert.deepEqual(meta.integrity.dependencies,pair.dependencies);
  const {files,assembly}=JSON.parse(manifest);
  assert.deepEqual(assembly,{...pair.assembly,hinted:false});
  const inputs=sources();
  for(const [p,h] of Object.entries(inputs))assert.equal(files[p],h,p);
  const config=read(path.join(installJob,'config.json'));
  assert.equal(config.install_only,true);
  assert.equal(config.environment.type,'docker');
  assert.equal(config.agents.length,1);
  assert.equal(config.agents[0].model_name,model);
  assert.deepEqual(config.agents[0].kwargs,settings);
  const i=trial(installJob),o=trial(oracleJob);
  assert.equal(i.config.install_only,true);
  assert.deepEqual(i.config.agent.kwargs,settings);
  assert.equal(o.agent_info.name,'oracle');
  assert.equal(o.reward_valid,true);
  assert.equal(o.step_results.length,6);
  const snapshot=read(path.join(oracleJob,o.trial_name,'steps/s6/artifacts/pale-state.json'));
  assert.equal(snapshot.apps.marketly.data.trials[0].settlement.kind,'refunded');
  assert.equal(i.task_checksum,o.task_checksum);
  return {scope:'Installation only. No agent model inference or evaluation.',task:name,
    source_files:inputs,manifest_sha256:hash(manifest),dependencies:meta.integrity.dependencies,
    requested_model:model,settings,
    install:{trial:i.trial_name,checksum:i.task_checksum,agent:i.agent_info,setup:i.agent_setup,
      reward_valid:i.reward_valid,execution:i.agent_execution,steps:i.step_results,verifier:i.verifier_result},
    refund:{trial:o.trial_name,checksum:o.task_checksum,rewards:o.verifier_result.rewards}};
}
function check(report,verifyArchive){
  assert.equal(report.task,name);
  const expected=sources();
  // Only the historical installation used the pre-binding verifier.
  if(report.install.checksum==='cccf36e821af38c4271df4e8ebdb3673ee4697b7bf828ed0c00674df2c48e5fe'){
    const legacy=hash(fs.readFileSync(path.join(dir,'outcome-1269871d.cjs')));
    assert.equal(legacy,'045eebc9b97f7d573dc23cadd53c30f850fb7dfcde3bf07bb37ecc8fe8e1dc77');
    expected['tasks/'+slug+'/tests/outcome.cjs']=legacy;
  }
  // The delivery-bound controls preceded the E4 note correction.
  if(report.install.checksum==='27a3c4075b59ac9fd6b580e8b2eecdfb94b1e3e1654c37787582b7c29ddd6b1f'){
    expected['tasks/'+slug+'/tests/outcome.cjs']='9ebd96779cde2279a0941122474a8ef57d4bdf6464a58d72e061f96684d96ce2';
  }
  assert.deepEqual(report.source_files,expected);
  assert.deepEqual(report.dependencies,pair.dependencies);
  assert.equal(report.requested_model,model);
  assert.deepEqual(report.settings,settings);
  const {install:i,refund:o}=report;
  assert.deepEqual(i.agent,{name:'codex',version:settings.version,model_info:{name:model.split('/')[1],provider:'openai'}});
  assert(Date.parse(i.setup.started_at)<Date.parse(i.setup.finished_at));
  assert.equal(i.reward_valid,false);
  assert.deepEqual([i.execution,i.steps,i.verifier],[null,null,null]);
  assert.match(i.checksum,/^[a-f0-9]{64}$/);
  assert.equal(i.checksum,o.checksum);
  assert.notEqual(i.trial,o.trial);
  if(verifyArchive){
    const archived=read(path.join(dir,'piano-harbor.json')).find(t=>t.trial===o.trial);
    assert.equal(archived?.rows.length,6);
    assert.deepEqual(archived.rows.at(-1).reward,o.rewards);
  }
  assert.deepEqual(o.rewards,{rubric_score:1,grading_complete:1,full_pass:1});
}
module.exports={check,sources};
if(require.main===module){
const args=process.argv.slice(2);
if(args.length){
  assert.equal(args.length,3);
  const report=extract(...args);
  check(report,false);
  console.log(JSON.stringify(report,null,2));
}else{
  check(read(path.join(dir,'codex-install.json')),true);
  console.log('Installation and refund checksums match. No agent model result.');
}
}
