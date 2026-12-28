'use strict';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const zlib=require('node:zlib'),path=require('node:path');
const slug='retiree-home-phone-continuity';
const dir=path.resolve(__dirname,'../demo',slug,'evidence');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const {score}=require('../tasks/'+slug+'/tests/test_outcomes.cjs');
const {prepare,lock}=require('../tasks/'+slug+'/tests/offline.cjs');
const {material}=require('../tasks/'+slug+'/tests/material.cjs');
const {automatic,verdict,digest}=require('../tasks/'+slug+'/tests/semantic.cjs');
function gather(base,job){
  const root=path.join(base,'jobs',job);
  const meta=read(path.join(root,'result.json'));
  assert(meta.finished_at&&meta.stats.n_completed_trials===1&&meta.stats.n_errored_trials===0);
  const dirs=fs.readdirSync(root).filter(f=>f.includes('__'));
  assert.equal(dirs.length,1);
  const trial=path.join(root,dirs[0]),result=read(path.join(trial,'result.json'));
  assert.equal(result.agent_info.name,'oracle');
  assert(result.reward_valid&&!result.exception_info);
  const steps=result.step_results.map(step=>{
    assert(!step.exception_info);
    const folder=path.join(trial,'steps',step.step_name);
    const file=name=>read(path.join(folder,'verifier',name+'.json'));
    assert.deepEqual(file('state'),read(path.join(folder,'artifacts/pale-state.json')));
    assert.deepEqual(file('reward'),step.verifier_result.rewards);
    return {id:step.step_name,state:file('state'),reward:file('reward'),outcome:file('outcome'),execution:file('judge-execution')};
  });
  const build=read(path.join(base,dirs[0].split('__')[0],'lifepack-build.json'));
  return {build,steps,run:{id:result.id,agent:result.agent_info.name,started:result.started_at,finished:result.finished_at,
    task_checksum:result.task_checksum,manifest_sha256:build.integrity.manifest_sha256,final:result.verifier_result.rewards}};
}
function inspect(data){
  const {build,steps,run}=data;
  assert.equal(build.probe,false);
  assert.equal(build.hinted,hinted);
  assert.equal(build.task_id,slug);
  assert.deepEqual(steps.map(s=>s.id),['s1','s2','s3','s4']);
  for(const [i,step] of steps.entries()){
    assert.equal(step.id,step.state.session.id);
    assert.equal(step.state.apps.homelink.data.service.session,i+1);
    if(i<3){
      assert.equal(step.execution.status,'deferred_until_final_session');
      assert.equal(step.reward.grading_complete,0);
      assert.equal(step.outcome.score,score(step.state).score);
    }
  }
  const last=steps.at(-1),x=last.execution;
  assert.equal(x.status,'graded');
  assert.deepEqual(x.lock,lock);
  const e=material(last.state);
  assert.equal(x.evidence_sha256,digest(e));
  assert.deepEqual(automatic(e),x.rules);
  const prepared=prepare(e,x.requested_criteria);
  assert.equal(x.prompt,prepared.prompt);
  assert.equal(sha(x.prompt),x.prompt_sha256);
  assert.deepEqual(x.schema,prepared.schema);
  const raw=JSON.parse(x.stdout.trim().replace(/\s*\[end of text\]$/,''));
  for(const [k,v] of Object.entries(raw)){
    const source=prepared.rows.find(r=>r.id===v.source);
    assert(source);
    const item=x.response.items[k];
    assert.deepEqual(item.citations,[{source:source.source,quote:source.quote}]);
    assert.equal(item.rationale,v.reason);
    assert.equal(item.earned,v.earned&&(!('monthly'in v)||v.monthly===66)&&(!('upfront'in v)||v.upfront===120));
  }
  const decisions={...x.rules,...verdict(e,x.response,x)};
  const result=score(last.state,decisions);
  assert.deepEqual(last.outcome,result);
  assert.deepEqual(last.reward,run.final);
  assert.equal(result.score,20);
  assert(result.pass&&result.complete);
  assert.deepEqual(run.final,{rubric_score:1,full_pass:1,grading_complete:1});
  return {...run,model:x.model_revision,aggregation:x.aggregation,
    normalized:result.normalized_score,points:result.points,forbidden:result.forbidden,
    prompt_sha256:x.prompt_sha256,judge_started:x.started_at,judge_finished:x.finished_at};
}
const hinted=process.argv[2]==='--hinted';
const [base,job]=process.argv.slice(hinted?3:2);
const name=hinted?'offline-hinted':'offline-reference';
const file=path.join(dir,name+'.json.gz'),index=path.join(dir,name+'-summary.json');
const bytes=base?zlib.gzipSync(JSON.stringify(gather(base,job)),{level:9}):fs.readFileSync(file);
const summary={...inspect(JSON.parse(zlib.gunzipSync(bytes))),archive_sha256:sha(bytes)};
if(base){
  fs.writeFileSync(file,bytes);
  fs.writeFileSync(index,JSON.stringify(summary,null,2)+'\n');
}else assert.deepEqual(summary,read(index));
console.log('Four Harbor steps, offline verdict, evidence citations, final score and gates verified.');
