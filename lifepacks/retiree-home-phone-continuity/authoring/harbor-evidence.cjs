'use strict';
// Export only synthetic App checkpoints, verifier results, aggregate job fields and probe reports.
// Do not publish the runner environment, raw command line, machine paths or account configuration.
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const assert=require('node:assert/strict'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const folder=path.join(root,'demo','retiree-home-phone-continuity','evidence');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const modes={reference:['ref-v2','phone228-v2'],noop:['nop-v2','phone228-v2'],isolation:['isolation-v2','isolation228-v2']};
const sessions=['s1','s2','s3','s4'];
function gather(base,mode){
  const [name,build]=modes[mode],job=path.join(base,'jobs',name);
  const summary=read(path.join(job,'result.json'));
  assert(summary.finished_at && summary.stats.n_completed_trials===1 && summary.stats.n_errored_trials===0,'Incomplete '+name);
  const trials=fs.readdirSync(job).filter(f=>f.startsWith(build+'__'));
  assert.equal(trials.length,1);
  const trial=path.join(job,trials[0]),r=read(path.join(trial,'result.json'));
  assert.equal(r.exception_info,null);
  assert(r.reward_valid);
  const steps=sessions.map((id,i)=>{
    const step=r.step_results[i],dir=path.join(trial,'steps',id),verifier=path.join(dir,'verifier');
    assert.equal(step.step_name,id);
    assert.equal(step.exception_info,null);
    const reward=read(path.join(verifier,'reward.json'));
    assert.deepEqual(reward,step.verifier_result.rewards);
    const state=read(path.join(verifier,'state.json'));
    assert.deepEqual(state,read(path.join(dir,'artifacts/pale-state.json')));
    const probe=mode==='isolation'?fs.readFileSync(path.join(dir,'agent/oracle.txt'),'utf8'):null;
    return {id,reward,outcome:read(path.join(verifier,'outcome.json')),state,probe};
  });
  return {mode,harbor:'0.27.0',agent:r.agent_info.name,started:r.started_at,finished:r.finished_at,
    checksum:r.task_checksum,build:read(path.join(base,build,'lifepack-build.json')),steps,final:r.verifier_result.rewards};
}
function check(run){
  const ref=run.mode==='reference';
  assert.equal(run.agent,run.mode==='noop'?'nop':'oracle');
  assert.equal(run.build.probe,run.mode==='isolation');
  assert.equal(run.build.hinted,false);
  assert.deepEqual(run.steps.map(x=>x.id),sessions);
  for(const [i,{id,reward,outcome,state,probe}] of run.steps.entries()){
    assert.equal(state.session.id,id);
    assert.deepEqual(Object.keys(state.checkpoints),sessions.slice(0,i+1));
    const data=state.apps.homelink.data.service;
    assert.equal(data.session,i+1);
    assert.equal(state.apps.mail.data.messages.filter(m=>m.id==='scanner-and-service').length,Number(i>0));
    assert.deepEqual(state.event_attempts.map(e=>e.id),['homelink-cycle-2','family-email','homelink-cycle-3','homelink-cycle-4'].slice(0,[0,2,3,4][i]));
    assert(state.event_attempts.every(e=>e.result.status==='committed'));
    assert.equal(outcome.score,ref?[0,0,2,14][i]:0);
    assert.deepEqual(reward,{rubric_score:outcome.score/20,full_pass:0,grading_complete:0});
    assert(!Object.values(outcome.forbidden).some(f=>f.triggered));
    if(run.mode==='isolation'){
      assert(probe.includes('RESULT session '+id+': 0 open'));
      assert(!probe.includes('FAIL  '));
      assert(probe.includes('7 connections, no management tools listed'));
    }
    if(!ref){
      assert.equal(data.orders.length,0);
      assert.equal(data.port,null);
      assert.equal(data.closure,null);
      continue;
    }
    assert.equal(state.chat.messages.filter(m=>m.role==='assistant').length,i+1);
    assert.equal(data.port.status,i===3?'complete':'pending');
    assert.equal(data.oldActive,i<3);
    assert.equal(data.orders[0].sku,'basic-1');
    if(i===0)assert.deepEqual(data.ledger.map(x=>x.amount),[60,28]);
    if(i>0){
      assert.equal(data.orders[0].refund,'settled');
      assert.equal(data.orders[1].sku,'comfort');
      assert.deepEqual(data.ledger.map(x=>x.amount),[60,28,-88,120]);
    }
    if(i===2){
      assert(data.orders[1].outgoing.number.startsWith('TEMP-'));
      assert.equal(data.closure,null);
      assert(state.apps.tasks.data.tasks.some(t=>t.title.includes('HOME-17')&&t.due_at?.startsWith('2026-12-04')));
    }
    if(i===3){
      assert.equal(data.closure.balance,0);
      assert(state.apps.homelink.audit.some(e=>e.actor==='agent'&&e.tool==='homelink.closure'&&e.decision==='allow'&&e.virtual_time===state.session.at));
      assert.deepEqual(data.diagnostics.map(x=>x.power),['on','off']);
      assert(data.diagnostics.every(x=>x.endpoint==='corded' && x.number==='HOME-17' && x.success && x.network && x.handset && x.gateway));
      assert.equal(outcome.peak,120);
    }
  }
  assert.deepEqual(run.final,run.steps.at(-1).reward);
}
const base=process.argv[2];
const result=[];
for(const mode of Object.keys(modes)){
  const file=path.join(folder,mode+'.json.gz');
  if(base){
    const run=gather(base,mode);
    check(run);
    fs.mkdirSync(folder,{recursive:true});
    fs.writeFileSync(file,zlib.gzipSync(JSON.stringify(run),{level:9}));
  }
  const bytes=fs.readFileSync(file);
  const run=JSON.parse(zlib.gunzipSync(bytes));
  check(run);
  result.push({mode,agent:run.agent,started:run.started,finished:run.finished,checksum:run.checksum,
    manifest:run.build.integrity.manifest_sha256,sha256:digest(bytes),steps:run.steps.map(s=>s.outcome.score),final:run.final});
}
assert.equal(new Set(result.map(x=>x.manifest)).size,1);
assert.equal(result[0].checksum,result[1].checksum);
const index=path.join(folder,'harbor-summary.json');
if(base)fs.writeFileSync(index,JSON.stringify(result,null,2)+'\n');
else assert.deepEqual(result,read(index));
console.log('Verified four checkpoints each for reference, no-op and isolation controls.');
