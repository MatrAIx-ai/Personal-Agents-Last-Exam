'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {audit,classify}=require('../scripts/cpu/pilot-audit.cjs');
const {install}=require('../demo/apprentice-shift-bridge/evidence/cpu-preflight.json');
function fixture(){
 return {task_name:'pale/apprentice-shift-bridge',task_checksum:install.checksum,
  finished_at:'fixture',reward_valid:true,agent_info:structuredClone(install.agent),
  config:{agent:{name:'codex',kwargs:structuredClone(install.settings),model_name:install.requested_model}},
  step_results:['s1','s2','s3','s4'].map(step_name=>({step_name}))};
}
test('selection never equates a setup, failed attempt or scripted control to a pilot',()=>{
 assert.equal(classify({},fixture()),'inspect');
 assert.equal(classify({install_only:true},fixture()),'installation');
 const prepared=fixture();
 prepared.config.agent.name='apprentice_ready:ReadyCodex';
 assert.equal(classify({agents:[prepared.config.agent]},prepared),'inspect');
 assert.notEqual(classify({agents:[fixture().config.agent]},prepared),'inspect');
 for(const mutate of [
  r=>r.config.install_only=true,r=>r.agent_info.name='oracle',r=>r.agent_info.name='nop',
  r=>r.finished_at=null,r=>r.reward_valid=false,r=>r.exception_info={},
  r=>r.task_checksum='changed',r=>r.config.agent.kwargs.version='latest',
  r=>r.config.agent.kwargs.reasoning_effort='low',r=>r.config.extra_instructions=['hint'],
  r=>r.config.source_trial='resumed',r=>r.config.agent.resume_trajectory=true,
  r=>r.config.agent.load_trajectory='old',r=>r.step_results.pop(),r=>r.step_results.reverse(),
  r=>r.step_results[1].exception_info={}]){
  const r=fixture();mutate(r);
  assert.notEqual(classify({},r),'inspect');
 }
});
test('keep failed and partial attempts without exporting directory names or raw errors',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'pilot-audit-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const dir=path.join(root,'private-name');
 fs.mkdirSync(dir);
 assert.equal(audit(root).attempts[0].status,'missing-trial');
 fs.writeFileSync(path.join(dir,'config.json'),JSON.stringify({env:{secret:'private-value'}}));
 for(const trial of ['failed','partial','empty']){
  const child=path.join(dir,trial);
  fs.mkdirSync(child);
  if(trial==='empty')continue;
  const r=fixture();
  if(trial==='failed')r.exception_info={message:'private-error'};
  fs.writeFileSync(path.join(child,'result.json'),JSON.stringify(r));
 }
 const report=audit(root);
 assert.deepEqual(report.attempts.map(a=>a.status),['missing-or-invalid-evidence','failed-or-incomplete','missing-or-invalid-evidence']);
 assert.doesNotMatch(JSON.stringify(report),/private-/);
});
test('a provider override cannot pass as the default route even with matching model metadata',()=>{
 const r=fixture();
 const base_url='http://localhost:8000/v1';
 assert.equal(classify({agents:[{base_url}]},r),'endpoint-override');
 r.config.agent.base_url=base_url;
 assert.equal(classify({},r),'endpoint-override');
});
test('cross-check per-session Codex identity and usage against the actual trace',()=>{
 const {checkTrace}=require('../scripts/cpu/pilot-audit.cjs');
 const usage={n_input_tokens:112,n_output_tokens:45,n_cache_tokens:12,cost_usd:null};
 const trace={agent:{name:'codex',version:install.agent.version,model_name:install.agent.model_info.name},
  steps:[{source:'user'},{source:'agent'}],
  final_metrics:{total_prompt_tokens:112,total_completion_tokens:45,total_cached_tokens:12}};
 checkTrace(trace,usage);
 for(const change of [
  x=>x.agent.version='unknown',x=>x.agent.model_name='another',x=>x.steps.pop(),
  x=>x.final_metrics.total_prompt_tokens++,x=>x.final_metrics.total_completion_tokens++,
  x=>x.final_metrics.total_cached_tokens++,x=>x.final_metrics.total_cost_usd=0]){
  const copy=structuredClone(trace);
  change(copy);
  assert.throws(()=>checkTrace(copy,usage));
 }
});
test('tool declarations must precede the first answer and come from system context',()=>{
 const {advertised,requiredApps}=require('../scripts/cpu/pilot-audit.cjs');
 const context=apps=>({source:'system',message:'Deferred tool namespaces:\n'+apps.map(x=>'- mcp__'+x+': test').join('\n')+'\n</tools>'});
 const all=context([...requiredApps].reverse());
 const answer={source:'agent',message:'done'};
 assert.deepEqual(advertised({steps:[all,answer]}),requiredApps);
 assert.deepEqual(advertised({steps:[context(['mail','chat']),{...all,source:'user'},answer,all]}),['chat','mail']);
});
