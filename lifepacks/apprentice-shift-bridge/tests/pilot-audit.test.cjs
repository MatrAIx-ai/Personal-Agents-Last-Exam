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
 for(const mutate of [
  r=>r.config.install_only=true,r=>r.agent_info.name='oracle',r=>r.agent_info.name='nop',
  r=>r.finished_at=null,r=>r.reward_valid=false,r=>r.exception_info={},
  r=>r.task_checksum='changed',r=>r.config.agent.kwargs.version='latest',
  r=>r.config.agent.kwargs.reasoning_effort='low',r=>r.config.extra_instructions=['hint'],
  r=>r.config.source_trial='resumed',r=>r.step_results.pop(),r=>r.step_results.reverse(),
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
