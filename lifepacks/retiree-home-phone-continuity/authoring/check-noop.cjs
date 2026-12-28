'use strict';
const owner=process.argv[2]==='--owner';
const series=owner?'v034-':'v033-';
const expectedManifest=owner?require('./owner-package.cjs').checksum:
  'a6a548230a8865df1c8a1e40c1e07f29a0051f6ad2db231bc53adb7658e4f984';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),zlib=require('node:zlib');
const {verify}=owner?require('./owner-package.cjs').grader('test_outcomes.cjs'):require('../tasks/retiree-home-phone-continuity/tests/test_outcomes.cjs');
const dir=path.join(__dirname,'../demo/retiree-home-phone-continuity/evidence');
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const current=owner||process.argv[2]==='--current';
const offline=current||process.argv[2]==='--offline';
const prefix=current?series+'nop':offline?'offline-nop':'semantic-nop';
const buildName=owner?'final34':current?'final33':offline?'judge32':'semantic-build';
function collect(base){
  const job=path.join(base,'jobs',owner?'nop34':current?'nop33':offline?'nop32':'phone-semantic-nop');
  const overview=read(path.join(job,'result.json'));
  assert(overview.finished_at&&overview.stats.n_completed_trials===1&&overview.stats.n_errored_trials===0);
  const runs=fs.readdirSync(job).filter(n=>n.startsWith(buildName+'__'));
  assert.equal(runs.length,1);
  const trial=path.join(job,runs[0]),r=read(path.join(trial,'result.json'));
  assert.equal(r.agent_info.name,'nop');
  assert.equal(r.exception_info,null);
  assert(r.reward_valid);
  const build=read(path.join(base,buildName,'lifepack-build.json'));
  const steps=r.step_results.map(x=>{
    assert.equal(x.exception_info,null);
    const step=path.join(trial,'steps',x.step_name);
    const file=name=>read(path.join(step,'verifier',name+'.json'));
    assert.deepEqual(file('state'),read(path.join(step,'artifacts/pale-state.json')));
    assert.deepEqual(file('reward'),x.verifier_result.rewards);
    return {session:x.step_name,state:file('state'),reward:file('reward'),outcome:file('outcome'),execution:file('judge-execution')};
  });
  return {steps,build,summary:{id:r.id,agent:r.agent_info.name,started_at:r.started_at,finished_at:r.finished_at,
    task_checksum:r.task_checksum,manifest_sha256:build.integrity.manifest_sha256,final:r.verifier_result.rewards}};
}
async function check(){
  const archive=path.join(dir,prefix+'.json.gz'),index=path.join(dir,prefix+'-summary.json');
  const base=process.argv[offline?3:2];
  const bytes=base?zlib.gzipSync(JSON.stringify(collect(base)),{level:9}):fs.readFileSync(archive);
  const {steps,build,summary}=JSON.parse(zlib.gunzipSync(bytes));
  assert.equal(build.package_version||build.integrity.package_version,owner?'0.3.4':current?'0.3.3':offline?'0.3.2':'0.2.0');
  if(current){
    assert.equal(build.integrity.manifest_sha256,expectedManifest);
    assert.equal(summary.manifest_sha256,build.integrity.manifest_sha256);
    assert.equal(summary.agent,'nop');
    assert(!build.hinted&&!build.probe);
  }
  assert.deepEqual(steps.map(s=>s.session),['s1','s2','s3','s4']);
  for(const step of steps){
    const r=await verify(step.state,null,null,()=>assert.fail('No judge needed for no-op'));
    assert.deepEqual(r.reward,step.reward);
    assert.deepEqual(r.outcome,step.outcome);
    assert.deepEqual(r.execution,step.execution);
    assert.equal(step.state.apps.homelink.data.service.orders.length,0);
    assert.equal(step.state.apps.homelink.data.service.port,null);
  }
  assert.deepEqual(summary.final,{rubric_score:0,full_pass:0,grading_complete:1});
  assert.deepEqual(summary.final,steps.at(-1).reward);
  const report={...summary,sha256:sha(bytes),steps:steps.map(s=>({session:s.session,
    reward:s.reward,execution:s.execution.status}))};
  if(base){
    fs.writeFileSync(archive,bytes);
    fs.writeFileSync(index,JSON.stringify(report,null,2)+'\n');
  }else assert.deepEqual(report,read(index));
  console.log('All four no-op outcomes match. Final zero reward and complete grading without model calls.');
}
check().catch(e=>{console.error(e);process.exitCode=1;});
