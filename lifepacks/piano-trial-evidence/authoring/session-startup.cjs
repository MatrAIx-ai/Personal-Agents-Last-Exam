'use strict';
// Local inspection of existing Harbor results. No model calls, prompts or raw logs exported.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sha=bytes=>require('node:crypto').createHash('sha256').update(bytes).digest('hex');
const json=file=>JSON.parse(fs.readFileSync(file));
const slug='piano-trial-evidence';
const dir=path.join(__dirname,'../demo',slug,'evidence');
const checksum=json(path.join(dir,'visit-install.json')).install.checksum;
const required=["calendar","chat","files","mail","marketly","messages","notes"];
const count=6;
const ready='session_ready:ReadyCodex';
const model='gpt-6.2-astra';
function roster(steps){
 const names=new Set();
 for(const s of steps){
  if(s.source==='agent')break;
  if(s.source!=='system'||typeof s.message!=='string')continue;
  const section=s.message.split('Deferred tool namespaces:')[1]?.split('</tools>')[0];
  if(section)for(const m of section.matchAll(/^- mcp__(\w+):/gm))names.add(m[1]);
 }
 return [...names].sort();
}
// Transport fixtures were recorded before the lesson-note correction.
// A pilot must match the current source and the same installed unhinted build.
function pilotChecksum(installation){
 const {check,sources}=require('./check-install.cjs');
 assert(installation,'Pass the installation report for this pilot build');
 check(installation,false);
 assert.deepEqual(installation.source_files,sources(),'Stale pilot build');
 return installation.install.checksum;
}
function inspect(job,adapter,requests=null,installation=null){
 const fixture=requests!==null;
 const dirs=fs.readdirSync(job).filter(d=>fs.existsSync(path.join(job,d,'result.json')));
 assert.equal(dirs.length,1);
 const root=path.join(job,dirs[0]),trial=json(path.join(root,'result.json'));
 const summary=json(path.join(job,'result.json')),cfg=json(path.join(job,'config.json'));
 assert.equal(summary.id,trial.config.job_id);
 assert.equal(summary.stats.n_completed_trials,1);
 assert.equal(summary.stats.n_errored_trials,0);
 assert(summary.finished_at&&trial.finished_at&&trial.reward_valid&&!trial.exception_info);
 assert.equal(trial.trial_name,dirs[0]);
 assert.equal(trial.task_name,'pale/'+slug);
 assert.equal(trial.task_checksum,fixture?checksum:pilotChecksum(installation));
 assert.equal(cfg.agents.length,1);
 assert(!cfg.install_only&&!trial.config.install_only&&!trial.config.source_trial);
 assert(!trial.config.extra_instructions?.length&&!trial.config.extra_instruction_paths?.length);
 for(const a of [cfg.agents[0],trial.config.agent]){
  assert.equal(a.name,adapter);
  assert.equal(a.model_name,'openai/'+model);
  assert.deepEqual(a.kwargs,{version:'0.179.0',reasoning_effort:'high'});
  assert(!a.resume_trajectory&&!a.load_trajectory&&!a.import_path);
  if(fixture){
   assert.equal(a.model_api_key_name,'PALE_FIXTURE_KEY');
   assert.match(a.base_url,/^http:\/\/172\.17\.0\.1:\d+\/v1$/);
  }else assert(!a.base_url&&a.model_api_key_name!=='PALE_FIXTURE_KEY','Explicit endpoint or fixture');
 }
 assert.deepEqual(trial.agent_info,{name:'codex',version:'0.179.0',model_info:{name:model,provider:'openai'}});
 assert.equal(trial.step_results.length,count);
 if(fixture)assert.equal(requests.length,count);
 const ids=new Set();
 const sessions=trial.step_results.map((s,i)=>{
  const id='s'+(i+1);
  assert.equal(s.step_name,id);
  assert(!s.exception_info);
  const base=path.join(root,'steps',id);
  const bytes=fs.readFileSync(path.join(base,'agent/trajectory.json')),trace=JSON.parse(bytes);
  assert(trace.session_id&&!ids.has(trace.session_id),'Reused session');
  ids.add(trace.session_id);
  assert.equal(trace.agent.name,'codex');
  assert.equal(trace.agent.version,'0.179.0');
  assert.equal(trace.agent.model_name,model);
  const usage=s.agent_result,m=trace.final_metrics;
  assert.equal(m.total_prompt_tokens,usage.n_input_tokens);
  assert.equal(m.total_completion_tokens,usage.n_output_tokens);
  assert.equal(m.total_cached_tokens??null,usage.n_cache_tokens??null);
  assert.equal(m.total_cost_usd??null,usage.cost_usd);
  assert([usage.n_input_tokens,usage.n_output_tokens].every(v=>Number.isSafeInteger(v)&&v>0));
  const answers=trace.steps.filter(x=>x.source==='agent');
  assert(answers.length);
  const apps=roster(trace.steps);
  if(fixture){
   assert.deepEqual(requests[i],{model,reasoning:'high',servers:apps});
   assert.equal(answers.length,1);
   assert.match(answers[0].message,/^Offline transport check [a-f0-9]{32}\. No action taken\.$/);
   assert.deepEqual([usage.n_input_tokens,usage.n_output_tokens],[11,7]);
  }else{
   assert(!answers.some(x=>/^Offline transport check /.test(x.message)));
   assert.deepEqual(apps,required,'Initial tool roster needs review');
  }
  const snapshot=json(path.join(base,'artifacts/pale-state.json'));
  assert.equal(snapshot.session.id,id);
  assert.equal(snapshot.task_id,slug);
  assert.deepEqual(Object.keys(snapshot.checkpoints).sort(),Array.from({length:i+1},(_,k)=>'s'+(k+1)));
  return {id,advertised:apps,trace_sha256:sha(bytes)};
 });
 return {trial:trial.trial_name,adapter,sessions};
}
function readProbe(root){
 const rows=fs.readFileSync(path.join(root,'roster.log'),'utf8').trim().split('\n').map(s=>JSON.parse(s));
 assert.equal(rows.length,count*required.length);
 const reads=rows.slice(0,required.length).map(({app,tools,read,status})=>({app,tools,read,status}));
 for(let i=1;i<=count;i++){
  assert.deepEqual(rows.slice((i-1)*required.length,i*required.length),reads.map(r=>({session:'s'+i,...r})));
 }
 return {sessions:count,reads};
}
function checkReads(probe){
 assert.equal(probe.sessions,count);
 assert.deepEqual(probe.reads.map(r=>r.app),required);
 for(const r of probe.reads){
  assert.equal(r.status,'ok');
  assert(Number.isInteger(r.tools)&&r.tools>0);
  assert.equal(r.read,({chat:'chat.history',mail:'mail.search',messages:'messages.conversations',marketly:'marketly.cart.get'})[r.app]||r.app+'.list');
 }
}
function inspectParallel(root){
 const job=path.join(root,'jobs/wiring');
 const names=fs.readdirSync(job).filter(f=>fs.existsSync(path.join(job,f,'result.json')));
 assert.equal(names.length,1);
 const dir=path.join(job,names[0]),r=json(path.join(dir,'result.json'));
 const summary=json(path.join(job,'result.json'));
 assert.equal(summary.id,r.config.job_id);
 assert(summary.finished_at);
 assert(r.finished_at);
 assert.equal(r.task_checksum,checksum);
 assert([ready,'parallel_ready:ReadyCodex'].includes(r.config.agent.name));
 assert.equal(r.config.agent.model_api_key_name,'PALE_FIXTURE_KEY');
 const calls=fs.readFileSync(path.join(root,'stub.log'),'utf8').trim().split('\n').slice(1).map(s=>JSON.parse(s));
 const sessions=r.step_results.map(s=>{
  const base=path.join(dir,'steps',s.step_name,'agent');
  const logs=fs.readFileSync(path.join(base,'codex.txt'),'utf8');
  const missing=logs.match(/required MCP servers failed to initialize: (\w+)/)?.[1];
  if(missing){
   assert(required.includes(missing));
   assert.equal(s.exception_info.exception_type,'NonZeroAgentExitCodeError');
   return {id:s.step_name,first_failed:missing,error:s.exception_info.exception_type};
  }
  const trace=json(path.join(base,'trajectory.json'));
  assert(!s.exception_info);
  const advertised=roster(trace.steps);
  assert.deepEqual(calls.shift(),{model,reasoning:'high',servers:advertised});
  return {id:s.step_name,advertised};
 });
 assert.equal(calls.length,0);
 return {trial:r.trial_name,adapter:'required without serialization',harbor_reward_valid:r.reward_valid,
  errored_trials:summary.stats.n_errored_trials,fixture_requests:sessions.filter(s=>s.advertised).length,sessions};
}
function compare(stock,alternative,probe){
 const check=(root,adapter)=>{
  const rows=fs.readFileSync(path.join(root,'stub.log'),'utf8').trim().split('\n').slice(1).map(s=>JSON.parse(s));
  return inspect(path.join(root,'jobs/wiring'),adapter,rows);
 };
 const attempts=[check(stock,'codex'),check(alternative,ready)];
 const report={scope:'Synthetic fixed responses only. No model evaluation or provider billing.',checksum,attempts,probe:readProbe(probe),parallel:inspectParallel(probe)};
 verify(report);
 return report;
}
function verify(report){
 assert.equal(report.checksum,checksum);
 checkReads(report.probe);
 assert(!report.attempts.some(x=>x.trial===report.parallel.trial));
 assert.equal(report.parallel.sessions.length,count);
 assert.equal(report.parallel.fixture_requests,report.parallel.sessions.filter(s=>s.advertised).length);
 if(report.parallel.sessions.some(s=>s.error))assert.equal(report.parallel.errored_trials,1);
 report.parallel.sessions.forEach((x,i)=>{
  assert.equal(x.id,'s'+(i+1));
  if(x.first_failed){
   assert(required.includes(x.first_failed));
   assert.equal(x.error,'NonZeroAgentExitCodeError');
   assert(!x.advertised);
  }else assert.deepEqual(x.advertised,required);
 });
 assert.deepEqual(report.attempts.map(x=>x.adapter),['codex',ready]);
 assert.equal(new Set(report.attempts.map(x=>x.trial)).size,2);
 const seen=new Set();
 for(const run of report.attempts){
  assert.equal(run.sessions.length,count);
  run.sessions.forEach(({id,advertised,trace_sha256},i)=>{
   assert.equal(id,'s'+(i+1));
   assert.match(trace_sha256,/^[a-f0-9]{64}$/);
   assert(!seen.has(trace_sha256));
   seen.add(trace_sha256);
   assert.deepEqual(advertised,[...new Set(advertised)].sort());
   assert(advertised.every(x=>required.includes(x)));
   if(run.adapter===ready)assert.deepEqual(advertised,required);
  });
 }
}
module.exports={roster,verify,inspect,pilotChecksum};
if(require.main===module){
 const [mode,a,b,c]=process.argv.slice(2);
 if(mode==='--export')console.log(JSON.stringify(compare(a,b,c||b),null,2));
 else if(mode==='--inspect'){
  assert(a&&b&&!c,'--inspect JOB INSTALLATION.json');
  const result=inspect(a,ready,null,json(b));
  console.log(JSON.stringify({scope:'Startup inventory only. Review provider, tool calls, grading and charges separately.',result},null,2));
 }else{
  assert(!mode);
  verify(json(path.join(dir,'session-startup.json')));
  console.log('Summary checks passed. Use --export with both original runs to inspect the underlying traces.');
 }
}
