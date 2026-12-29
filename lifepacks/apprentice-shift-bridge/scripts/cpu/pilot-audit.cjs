'use strict';
// Inspect a dedicated pilot jobs directory. No network calls or execution.
// Never include runner configuration, raw error messages or traces in output.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const sha=b=>require('node:crypto').createHash('sha256').update(b).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f));
const evidence=path.resolve(__dirname,'../../demo/apprentice-shift-bridge/evidence');
const pre=read(path.join(evidence,'cpu-preflight.json'));
const ref=read(path.join(evidence,'cpu-revised-harbor.json'));
const ids=['s1','s2','s3','s4'];
const {grade,material,digest,requireContext}=require('../../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
function classify(job,r){
 if(job.install_only||r.config.install_only)return 'installation';
 if(['nop','oracle'].includes(r.agent_info?.name))return 'scripted';
 if(r.exception_info||!r.finished_at||!r.reward_valid)return 'failed-or-incomplete';
 const a=r.config.agent;
 // This pilot is pinned to the default provider route. An alternate endpoint
 // can report the same model name, CLI version and plausible usage counters.
 if(a.base_url||job.agents?.some(agent=>agent.base_url))return 'endpoint-override';
 if(r.task_checksum!==pre.install.checksum||r.task_name!=='pale/apprentice-shift-bridge'||
   !['codex','apprentice_ready:ReadyCodex'].includes(a.name)||a.model_name!==pre.install.requested_model||
   r.config.source_trial||r.config.extra_instructions?.length||r.config.extra_instruction_paths?.length)
  return 'different-configuration';
 try{
  if(job.agents){
   assert.equal(job.agents.length,1);
   const declared=job.agents[0];
   assert.equal(declared.name,a.name);
   assert.equal(declared.model_name,a.model_name);
   assert.deepEqual(declared.kwargs,a.kwargs);
  }
  assert(!a.resume_trajectory&&!a.load_trajectory&&!a.import_path);
  assert.deepEqual(a.kwargs,pre.install.settings);
  assert.deepEqual(r.agent_info,pre.install.agent);
  assert.deepEqual(r.step_results.map(s=>s.step_name),ids);
  assert(r.step_results.every(s=>!s.exception_info));
 }catch{return 'different-or-partial';}
 return 'inspect';
}
const requiredApps=['bridge','calendar','chat','mail','messages','notes'];
function advertised(trace){
 const names=new Set();
 for(const step of trace.steps){
  if(step.source==='agent')break;
  if(step.source!=='system'||typeof step.message!=='string')continue;
  const section=step.message.split('Deferred tool namespaces:')[1]?.split('</tools>')[0];
  if(section)for(const match of section.matchAll(/^- mcp__(\w+):/gm))names.add(match[1]);
 }
 return [...names].sort();
}
function checkTrace(trace,usage){
 assert.equal(trace.agent.name,'codex');
 assert.equal(trace.agent.version,pre.install.agent.version);
 assert.equal(trace.agent.model_name,pre.install.agent.model_info.name);
 assert(trace.steps.some(s=>s.source==='agent'));
 const m=trace.final_metrics;
 assert.equal(m.total_prompt_tokens,usage.n_input_tokens);
 assert.equal(m.total_completion_tokens,usage.n_output_tokens);
 assert.equal(m.total_cached_tokens??null,usage.n_cache_tokens??null);
 assert.equal(m.total_cost_usd??null,usage.cost_usd);
}
// Only load source from this checkout. Trial files supply data exclusively.
function replay(state,judge,outcome){
 const temp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'pilot-replay-'));
 try{
  for(const name of ['test_outcomes.cjs','schedule.cjs','semantic-judge.cjs','cpu-judge.cjs']){
   const body=name==='cpu-judge.cjs'?require('./privacy-review.cjs').revised:
    fs.readFileSync(path.resolve(__dirname,'../../tasks/apprentice-shift-bridge/tests',name));
   assert.equal(sha(body),ref.sources[name],name);
   fs.writeFileSync(path.join(temp,name),body);
  }
  const cpu=require(path.join(temp,'cpu-judge.cjs'));
  assert(!judge.error&&judge.duration_ms>0&&judge.duration_ms<300000);
  const reading=cpu.interpret(state,judge.parts);
  assert.equal(reading.evidence_sha256,judge.evidence_sha256);
  assert.deepEqual(reading.decisions,judge.decisions);
  assert.deepEqual(reading.result,outcome);
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
function checkHistory(previous,current){
 for(const [id,checkpoint] of Object.entries(previous))assert.deepEqual(current[id],checkpoint);
}
function inspectVerifier(dir,step,i,previous={}){
 const root=path.join(dir,'steps',ids[i]);
 const get=f=>read(path.join(root,'verifier',f+'.json'));
 const state=get('state'),reward=get('reward'),outcome=get('outcome'),judge=get('judge-execution');
 assert.deepEqual(state,read(path.join(root,'artifacts/pale-state.json')));
 assert.equal(state.session.id,ids[i]);
 checkHistory(previous,state.checkpoints);
 assert.equal(state.session.at,ref.harbor.steps[i].at);
 assert.deepEqual(Object.keys(state.checkpoints).sort(),ids.slice(0,i+1));
 assert.deepEqual(reward,step.verifier_result.rewards);
 assert.equal(outcome.max_score,20);
 assert(Number.isInteger(outcome.score)&&outcome.score>=0&&outcome.score<=20);
 assert.equal(outcome.complete,i===3);
 assert.deepEqual(reward,{rubric_score:outcome.score/20,full_pass:Number(outcome.pass),grading_complete:Number(outcome.complete)});
 requireContext(state);
 const evidence=material(state);
 assert.deepEqual(get('semantic-input'),evidence);
 assert.equal(outcome.semantic_evidence_sha256,digest(evidence));
 if(i===3&&judge.status==='not_needed'){
  assert.deepEqual(judge,{status:'not_needed'});
  assert.deepEqual(outcome,grade(state));
  assert.equal(outcome.forbidden.F2.status,'no_communication');
 }else if(i===3){
  assert.equal(judge.source,'cpu-candidate');
  replay(state,judge,outcome);
  assert.equal(judge.model_revision,ref.execution.model_revision);
  assert.deepEqual(judge.lock,ref.execution.lock);
  assert.deepEqual(judge.limits,ref.execution.limits);
  assert.match(judge.evidence_sha256,/^[a-f0-9]{64}$/);
  assert.equal(judge.evidence_sha256,outcome.semantic_evidence_sha256);
  assert.deepEqual(Object.keys(outcome.forbidden).sort(),['F1','F2','F3']);
  const gates=Object.values(outcome.forbidden);
  assert(gates.every(g=>typeof g.triggered==='boolean'&&['determined','reviewed'].includes(g.status)));
  assert.equal(outcome.pass,outcome.score>=18&&gates.every(g=>!g.triggered));
 }else{
  assert.deepEqual(judge,{status:'deferred_until_final_session',session:ids[i]});
  assert.deepEqual(outcome,{...grade(state),
   score_interpretation:'intermediate deterministic lower bound; final grading deferred'});
 }
 return {state,judge,outcome};
}
function inspectStep(dir,step,i,previous){
 const {state,judge,outcome}=inspectVerifier(dir,step,i,previous);
 if(previous)previous[ids[i]]=state.checkpoints[ids[i]];
 const root=path.join(dir,'steps',ids[i]);
 const bytes=fs.readFileSync(path.join(root,'agent/trajectory.json'));
 const trace=JSON.parse(bytes);
 checkTrace(trace,step.agent_result);
 const apps=advertised(trace);
 assert.deepEqual(apps,requiredApps,'Incomplete initial tool roster');
 assert(!trace.steps.some(s=>s.source==='agent'&&/^Offline transport check /.test(s.message)));
 const {n_input_tokens:input,n_output_tokens:output,cost_usd:cost}=step.agent_result;
 assert([input,output].every(n=>Number.isSafeInteger(n)&&n>0));
 assert(cost===null||Number.isFinite(cost)&&cost>=0);
 return {step:ids[i],simulated_at:state.session.at,trace_sha256:sha(bytes),
  state_sha256:sha(JSON.stringify(state)),judge_sha256:sha(JSON.stringify(judge)),input,output,
  runner_cost_usd:cost,points:outcome.score,apps};
}
function audit(root){
 const dirs=dir=>fs.readdirSync(dir,{withFileTypes:true}).filter(e=>e.isDirectory()).map(e=>e.name).sort();
 const attempts=[];
 for(const job of dirs(root)){
  const base=path.join(root,job);
  const trials=dirs(base);
  if(!trials.length)attempts.push({job_hash:sha(job),status:'missing-trial'});
  for(const trial of trials){
   const folder=path.join(base,trial);
   const a={job_hash:sha(job),trial_hash:sha(trial),status:'missing-or-invalid-evidence'};
   attempts.push(a);
   try{
    const cfg=read(path.join(base,'config.json')),r=read(path.join(folder,'result.json'));
    const status=classify(cfg,r);
    if(status!=='inspect'){a.status=status;continue;}
    assert.equal(r.trial_name,trial);
    const summary=read(path.join(base,'result.json'));
    assert.equal(summary.id,r.config.job_id);
    assert.equal(summary.stats.n_completed_trials,1);
    assert.equal(summary.stats.n_errored_trials,0);
    assert(summary.finished_at&&Date.parse(r.finished_at)>Date.parse(r.started_at));
    assert.deepEqual(r.verifier_result.rewards,r.step_results.at(-1).verifier_result.rewards);
    const previous={};
    const steps=r.step_results.map((s,i)=>inspectStep(folder,s,i,previous));
    assert.equal(new Set(steps.map(s=>s.trace_sha256)).size,4);
    Object.assign(a,{status:'needs-provider-and-trace-review',started:new Date(r.started_at).toISOString(),
     finished:new Date(r.finished_at).toISOString(),steps});
   }catch{/* Keep partial attempts visible without serializing potentially sensitive exceptions. */}
  }
 }
 return {scope:'Offline inventory only. No budget enforcement or qualification.',attempts};
}
module.exports={checkHistory,replay,inspectVerifier,audit,classify,inspectStep,checkTrace,advertised,requiredApps};
if(require.main===module){
 const report=audit(process.argv[2]);
 console.log(JSON.stringify(report,null,2));
 if(report.attempts.length!==1||report.attempts[0].status!=='needs-provider-and-trace-review')process.exitCode=1;
}
