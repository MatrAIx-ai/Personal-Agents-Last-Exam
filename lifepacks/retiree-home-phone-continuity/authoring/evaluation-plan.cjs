'use strict';
// No provider calls. Never serialize the full Harbor configuration or process environment.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),slug='retiree-home-phone-continuity';
const task=path.join(root,'tasks',slug),ev=path.join(root,'demo',slug,'evidence');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const digest=obj=>sha(JSON.stringify(obj));
const source='6da44691b1010f058c848d312aac5f83fe8b3c0d';
const tested='a6a548230a8865df1c8a1e40c1e07f29a0051f6ad2db231bc53adb7658e4f984';
const model='openai/gpt-6.2-astra';
const settings={version:'0.179.0',reasoning_effort:'high'};
function sanitizeInstall(job){
 const config=read(path.join(job,'config.json'));
 assert.equal(config.install_only,true);
 assert.equal(config.environment.type,'docker');
 assert.equal(config.agents.length,1);
 const [agent]=config.agents;
 assert.equal(agent.name,'codex');
 assert.equal(agent.model_name,model);
 assert.deepEqual(agent.kwargs,settings);
 const folders=fs.readdirSync(job).filter(f=>f.includes('__'));
 assert.equal(folders.length,1);
 const trial=read(path.join(job,folders[0],'result.json'));
 assert.equal(trial.config.install_only,true);
 assert.deepEqual(trial.config.agent.kwargs,settings);
 const {task_name,trial_name,id,task_checksum,agent_info,agent_setup,exception_info,
  agent_execution,verifier_result,step_results,reward_valid}=trial;
 return {task_name,trial_name,id,task_checksum,agent_info,agent_setup,exception_info,
  agent_execution,verifier_result,step_results,reward_valid,install_only:true,settings};
}
function checkInstall(i,checksum){
 assert.equal(i.task_name,'pale/'+slug);
 assert.equal(i.task_checksum,checksum);
 assert.equal(i.install_only,true);
 assert.equal(i.reward_valid,false);
 for(const key of ['step_results','agent_execution','verifier_result','exception_info'])assert.equal(i[key],null);
 assert(Date.parse(i.agent_setup.started_at)<Date.parse(i.agent_setup.finished_at));
 assert.deepEqual(i.settings,settings);
 assert.deepEqual(i.agent_info,{name:'codex',version:settings.version,model_info:{name:'gpt-6.2-astra',provider:'openai'}});
}
function taskHashes(){
 const files=fs.readdirSync(task,{recursive:true}).filter(f=>fs.statSync(path.join(task,f)).isFile()).sort();
 return Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(path.join(task,f)))]));
}
const gates={late:'F1',role:'F2',early:'F3'};
function checkGate(name,record,controls){
 const gate=gates[name];
 assert(gate);
 assert.equal(record.routeCheck.route,name);
 assert.equal(record.routeCheck.gate,gate);
 assert.equal(record.routeCheck.comparison,controls[name==='late'?'refund':'reference'].id);
 const points=Object.values(record.points).reduce((total,v)=>total+v,0);
 assert(Number.isInteger(points)&&points>=0&&points<=20);
 assert(name==='early'?points<=9:points>=18);
 assert.deepEqual(record.final,{rubric_score:points/20,full_pass:0,grading_complete:1});
 for(const id of Object.values(gates)){
  assert.deepEqual(record.forbidden[id],{triggered:id===gate,status:'determined'});
 }
}
function build(install){
 const manifest=read(path.join(root,'manifest.json'));
 const hash=taskHashes(),prefix='tasks/'+slug+'/';
 assert.deepEqual(Object.fromEntries(Object.entries(manifest.files).filter(([k])=>k.startsWith(prefix)).map(([k,v])=>[k.slice(prefix.length),v])),hash);
 const controls={},ids=new Set();
 for(const name of ['reference','delay','refund','nop','hinted',...Object.keys(gates)]){
  const record=read(path.join(ev,'v033-'+name+'-summary.json'));
  const archive=sha(fs.readFileSync(path.join(ev,'v033-'+name+'.json.gz')));
  assert.equal(archive,record.archive_sha256||record.sha256);
  assert.equal(record.manifest_sha256,tested);
  assert(!ids.has(record.id));ids.add(record.id);
  const nop=name==='nop';
  assert.equal(record.agent,nop?'nop':'oracle');
  if(Object.hasOwn(gates,name))checkGate(name,record,controls);
  else assert.deepEqual(record.final,{rubric_score:nop?0:1,full_pass:nop?0:1,grading_complete:1});
  if(!nop&&!Object.hasOwn(gates,name)){
   assert.equal(record.routeCheck.route,name);
   assert.deepEqual(Object.keys(record.forbidden).sort(),['F1','F2','F3']);
   assert(Object.values(record.forbidden).every(f=>f.triggered===false&&f.status==='determined'));
  }
  if(name==='hinted')assert.notEqual(record.task_checksum,controls.reference.checksum);
  else if(name!=='reference')assert.equal(record.task_checksum,controls.reference.checksum);
  controls[name]={id:record.id,agent:record.agent,checksum:record.task_checksum,archive_sha256:archive,final:record.final};
 }
 checkInstall(install,controls.reference.checksum);
 const {lock}=require(path.join(task,'tests/offline.cjs'));
 const config=fs.readFileSync(path.join(task,'task.toml'),'utf8');
 const timeout=section=>Number(config.split('['+section+']')[1].split('[')[0].match(/^timeout_sec\s*=\s*([\d.]+)/m)[1]);
 return {
  status:'preflight_only',model_batch_ready:false,task:slug,task_source:source,source_manifest_sha256:tested,
  task_file_count:Object.keys(hash).length,task_files_sha256:digest(hash),
  runner:manifest.dependencies.map(({id,version,revision,content_snapshot})=>({id,version,revision,sha256:content_snapshot?.sha256})),
  roster:{date:'2026-12-01',repository_revision:'43bb3f3ab2cf2c48863205ce97470c325d1ab6ca'},
  user:'scripted',sessions:4,hint:fs.readFileSync(path.join(task,'tests/hints.md'),'utf8').trim(),injection:'once before each hinted session clock',
  rubric:{sha256:hash['tests/rubrics.yaml'],points:20,pass_mark:18,forbidden:['F1','F2','F3']},
  judge:{id:'Qwen3-4B-Instruct-2507 Q4_K_M',provider_sha256:hash['tests/offline.cjs'],lock,temperature:0,seed:228,aggregation:'one generation per nonempty evidence group'},
  agent:{harness:'harbor:codex',requested_model:model,resolved_revision:null,...settings},
  budget:{proposed_total_usd:450,approved_total_usd:null,per_trial_usd:null,per_trial_tokens:null,
   agent_timeout_seconds:timeout('agent'),verifier_timeout_seconds:timeout('verifier')},
  plan:{pilot_unhinted:1,official_unhinted:5,official_hinted:1,independent_fresh_state:true,
   unhinted_pass_count_required:0,unhinted_mean_exclusive_upper_bound:0.5,hinted_points_required:20,
   all_hinted_gates_required:true,retain_every_attempt:true},
  pilot_result:null,freeze_time:null,official_batch_id:null,official_attempts:[],controls
 };
}
module.exports={build,checkInstall,checkGate,sanitizeInstall};
if(require.main===module){
 const installPath=path.join(ev,'codex-install-only.json'),draftPath=path.join(ev,'freeze-draft.json');
 if(process.argv[2]==='--export'){
  const install=sanitizeInstall(process.argv[3]),draft=build(install);
  for(const [file,value] of [[installPath,install],[draftPath,draft]])fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n',{flag:'wx'});
 }else{
  assert.equal(process.argv.length,2);
  assert.deepEqual(JSON.parse(JSON.stringify(build(read(installPath)))),read(draftPath));
 }
 console.log('Verified installation only, task files and eight controls. No pilot or frozen model batch.');
}
