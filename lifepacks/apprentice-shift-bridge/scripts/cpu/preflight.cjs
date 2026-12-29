'use strict';
// Only retain fields needed to inspect the installation and build pair.
// Runner config, environment and raw setup logs stay on the host.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {audit}=require('../audit_modes.cjs');
const {revised}=require('./privacy-review.cjs');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const root=path.resolve(__dirname,'../..');
const ev=path.join(root,'demo/apprentice-shift-bridge/evidence');
const read=file=>JSON.parse(fs.readFileSync(file));
const task='apprentice-shift-bridge';
const settings={version:'0.179.0',reasoning_effort:'high'};
const model='openai/gpt-6.2-astra';
function exportReport(base,hint,job){
 const pair=audit(base,hint);
 const cfg=read(path.join(job,'config.json'));
 assert.equal(cfg.install_only,true);
 assert.equal(cfg.environment.type,'docker');
 assert.equal(cfg.agents.length,1);
 assert.equal(cfg.agents[0].name,'codex');
 assert.equal(cfg.agents[0].model_name,model);
 assert.deepEqual(cfg.agents[0].kwargs,settings);
 const trials=fs.readdirSync(job).filter(f=>fs.existsSync(path.join(job,f,'result.json')));
 assert.equal(trials.length,1);
 const r=read(path.join(job,trials[0],'result.json'));
 assert.equal(r.trial_name,trials[0]);
 assert.equal(r.task_name,'pale/'+task);
 assert.equal(path.resolve(r.config.task.path),path.resolve(base));
 assert.equal(r.config.install_only,true);
 assert.equal(r.exception_info,null);
 assert.deepEqual(r.config.agent.kwargs,settings);
 return {scope:'Installation and build comparison only. No evaluated Agent execution.',
  pair,install:{trial:r.trial_name,checksum:r.task_checksum,agent:r.agent_info,
  setup:r.agent_setup,requested_model:model,settings,reward_valid:r.reward_valid,
  execution:r.agent_execution,steps:r.step_results,verifier:r.verifier_result}};
}
function check({pair,install:i}){
 assert.equal(pair.passed,true);
 const m=pair.normal_build;
 assert.equal(m.task_id,task);
 assert.equal(m.probe,false);
 assert.equal(m.hinted,false);
 assert.deepEqual({...m,hinted:true},pair.hinted_build);
 assert.equal(m.verifier,'separate container');
 assert.deepEqual(pair.stages.map(x=>x.id),['s1','s2','s3','s4']);
 assert.equal(pair.hint,fs.readFileSync(path.join(root,'tasks',task,'tests/hints.md'),'utf8').trim());
 for(const row of pair.stages){
  assert.notEqual(row.normal_prompt_sha256,row.hinted_prompt_sha256);
  for(const field of ['normal_prompt_sha256','hinted_prompt_sha256','shared_event_payload_sha256'])assert.match(row[field],/^[a-f0-9]{64}$/);
 }
 const files=pair.shared_files_sha256;
 assert.equal(Object.keys(files).length,pair.shared_file_count);
 assert.equal(files['tests/cpu-judge.cjs'],sha(revised));
 const pins=fs.readFileSync(path.join(__dirname,'install.sh'));
 assert.equal(files['environment/judge-runtime/install.sh'],sha(pins));
 for(const [,name,digest] of pins.toString().matchAll(/^fetch (\S+) \S+ ([a-f0-9]{64})$/gm))
  assert.equal(files['environment/judge-runtime/'+name],digest);
 for(const name of ['schedule.cjs','semantic-judge.cjs','test.sh'])
  assert.equal(files['tests/'+name],sha(fs.readFileSync(path.join(root,'tasks',task,'tests',name))));
 assert.deepEqual(i.agent,{name:'codex',version:settings.version,model_info:{name:model.split('/')[1],provider:'openai'}});
 assert.equal(i.requested_model,model);
 assert.deepEqual(i.settings,settings);
 assert.match(i.checksum,/^[a-f0-9]{64}$/);
 assert(Date.parse(i.setup.started_at)<Date.parse(i.setup.finished_at));
 assert.equal(i.reward_valid,false);
 assert.deepEqual([i.execution,i.steps,i.verifier],[null,null,null]);
}
function match(report,{pair,install}){
 const f=pair.shared_files_sha256;
 assert.equal(report.build.manifest_sha256,pair.normal_build.integrity.manifest_sha256);
 assert.deepEqual(report.build.adapter,pair.normal_build.adapter);
 assert.equal(report.build.entry_sha256,f['tests/test_outcomes.cjs']);
 assert.equal(report.build.dockerfile_sha256,f['environment/Dockerfile']);
 assert.equal(report.build.install_sha256,f['environment/judge-runtime/install.sh']);
 for(const name of ['cpu-judge.cjs','schedule.cjs','semantic-judge.cjs'])
  assert.equal(report.sources[name],f['tests/'+name],name);
 if(report.harbor){
  assert.notEqual(report.harbor.trial,install.trial);
  assert.equal(report.harbor.task_checksum,install.checksum);
 }
}
module.exports={check,match};
if(require.main===module){
 const args=process.argv.slice(2);
 if(args[0]==='--match'){
  assert(args.length>1);
  const data=read(path.join(ev,'cpu-preflight.json'));
  check(data);
  for(const file of args.slice(1)){
   require('node:child_process').execFileSync(process.execPath,[path.join(__dirname,'verify.cjs'),file],{stdio:'inherit'});
   match(read(file),data);
  }
  console.log('Verified matching CPU control reports.');
  process.exit(0);
 }
 assert([0,3].includes(args.length));
 const data=args.length?exportReport(...args):read(path.join(ev,'cpu-preflight.json'));
 check(data);
 if(args.length)console.log(JSON.stringify(data,null,2));
 else console.log('CPU build pair and CLI installation verified.');
}
