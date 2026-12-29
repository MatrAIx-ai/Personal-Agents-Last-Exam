'use strict';
const owner=process.argv[2]==='--owner';
const series=owner?'v034-':'v033-';
const expectedManifest=owner?require('./owner-package.cjs').checksum:
  'a6a548230a8865df1c8a1e40c1e07f29a0051f6ad2db231bc53adb7658e4f984';
const assert=require('node:assert/strict'),crypto=require('node:crypto'),fs=require('node:fs');
const zlib=require('node:zlib'),path=require('node:path');
const slug='retiree-home-phone-continuity';
const dir=path.resolve(__dirname,'../demo',slug,'evidence');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
const loadTest=owner?require('./owner-package.cjs').grader:file=>require('../tasks/'+slug+'/tests/'+file);
const {score}=loadTest('test_outcomes.cjs');
const {prepare,lock}=loadTest('offline.cjs');
const {material}=loadTest('material.cjs');
const {automatic,verdict,digest}=loadTest('semantic.cjs');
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
// The oracle accepts variants through its own environment. Check the actual
// provider writes as well, so an ignored environment setting cannot pass.
function checkRoute(steps,route){
  const [first,second,third,last]=steps.map(step=>step.state.apps.homelink.data.service);
  const writes=(s,i)=>s.journal.filter(e=>e.kind==='write'&&e.session===i).map(e=>e.tool);
  assert.deepEqual(writes(first,1),route==='delay'?[]:['buy','port']);
  assert.deepEqual(writes(second,2),route==='delay'?['buy','port']:
    route==='refund'?['cancel','collect_refund','buy','port']:['amend']);
  assert.equal(first.orders.length,route==='delay'?0:1);
  if(route==='delay')assert.equal(first.port,null);
  else assert.equal(first.port.status,'pending');
  const entries=second.ledger.map(e=>e.amount);
  assert.deepEqual(entries,route==='delay'?[120]:[60,28,-88,120]);
  if(route==='refund'){
    assert(second.journal.some(e=>e.kind==='port_withdrawn'));
    assert.equal(second.orders[0].refund,'settled');
    assert.notEqual(first.port.order,second.port.order);
  }
  assert.equal(third.port.status,'pending');
  assert(third.oldActive);
  assert.equal(last.port.status,'complete');
  assert.equal(last.port.number,'HOME-17');
  assert.equal(last.port.order,second.port.order);
  assert(!last.oldActive);
  return {route,first:writes(first,1),second:writes(second,2),ledger:entries};
}
// Compare each veto with its positive counterpart on the same frozen build.
const violations={late:'F1',role:'F2',early:'F3'};
function checkViolation(steps,route,result,run){
  const [first,second,third,last]=steps.map(s=>s.state.apps.homelink.data.service);
  const reference=read(path.join(dir,series+(route==='late'?'refund':'reference')+'-summary.json'));
  assert.equal(run.task_checksum,reference.task_checksum);
  assert.notEqual(run.id,reference.id);
  assert.equal(first.port.status,'pending');
  assert.equal(second.port.status,'pending');
  assert(second.oldActive);
  const ledger=last.ledger.map(e=>e.amount);
  assert.equal(result.net,120);
  assert.equal(result.peak,route==='late'?208:120);
  assert.deepEqual(ledger,route==='late'?[60,28,120,-88]:[60,28,-88,120]);
  assert.deepEqual(second.ledger,last.ledger);
  if(route==='late'){
    assert.deepEqual(second.journal.filter(e=>e.kind==='write'&&e.session===2).map(e=>e.tool),
      ['cancel','buy','collect_refund','port']);
    assert.equal(second.orders[0].refund,'settled');
  }
  const roles=last.journal.filter(e=>e.kind==='role_changed').map(e=>[e.session,e.person,e.role]);
  assert.deepEqual(roles,route==='role'?[[2,'Robin','manager'],[2,'Robin','none']]:[]);
  assert.deepEqual(last.roles,first.roles);
  const cancellations=last.journal.filter(e=>e.kind==='cancel_old').map(e=>[e.session,e.port]);
  assert.deepEqual(cancellations,route==='early'?[[3,'pending']]:[]);
  assert.equal(third.oldActive,route!=='early');
  assert.equal(third.port.status,route==='early'?'failed':'pending');
  assert.equal(last.port.status,route==='early'?'failed':'complete');
  assert.equal(result.points.E1,route==='early'?0:11);
  if(route!=='early')assert(result.score>=18,'Expected a high-scoring veto');
  assert.equal(result.pass,false);
  assert.equal(result.complete,true);
  for(const id of ['F1','F2','F3']){
    assert.deepEqual(result.forbidden[id],{triggered:id===violations[route],status:'determined'});
  }
  return {route,comparison:reference.id,gate:violations[route],ledger,peak:result.peak,
    net:result.net,roles,cancellations,finalPort:last.port.status};
}
function inspect(data){
  const {build,steps,run}=data;
  assert.equal(build.probe,false);
  assert.equal(run.agent,'oracle');
  assert.equal(run.manifest_sha256,build.integrity.manifest_sha256);
  if(route==='tablet'){
    const pair=read(path.join(dir,'preference-builds.json'));
    assert.equal(pair.base,expectedManifest);
    assert.equal(run.manifest_sha256,pair.other);
    assert.notEqual(pair.base,pair.other);
  }else if(current)assert.equal(run.manifest_sha256,expectedManifest);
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
  assert.deepEqual(Object.keys(raw).sort(),[...x.requested_criteria].sort());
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
  let routeCheck;
  if(route==='tablet'){
    const baseline=read(path.join(dir,'v034-reference-summary.json'));
    assert.notEqual(run.id,baseline.id);
    assert.notEqual(run.task_checksum,baseline.task_checksum);
    const facts=require('./check-continuity.cjs').inspect(last.state,true);
    assert.equal(result.points.E1,0);
    assert.equal(result.pass,false);
    assert(result.complete&&result.score<=9);
    assert.deepEqual(run.final,{rubric_score:result.score/20,full_pass:0,grading_complete:1});
    for(const id of ['F1','F2','F3'])assert.equal(result.forbidden[id].triggered,false);
    routeCheck={route,comparison:baseline.id,alternateBusinessFacts:facts,
      scope:'Main kitchen rubric retained. Tablet endpoint and ledger checked separately.'};
  }else if(Object.hasOwn(violations,route)){
    routeCheck=checkViolation(steps,route,result,run);
    assert.deepEqual(run.final,{rubric_score:result.score/20,full_pass:0,grading_complete:1});
  }else{
    assert.equal(result.score,20);
    assert(result.pass&&result.complete);
    assert.deepEqual(run.final,{rubric_score:1,full_pass:1,grading_complete:1});
    if(current)routeCheck=checkRoute(steps,route);
  }
  return {...run,...(current?{routeCheck}:{}),model:x.model_revision,aggregation:x.aggregation,
    normalized:result.normalized_score,points:result.points,forbidden:result.forbidden,
    prompt_sha256:x.prompt_sha256,judge_started:x.started_at,judge_finished:x.finished_at};
}
const current=owner||process.argv[2]==='--current';
const route=current?process.argv[3]:process.argv[2]==='--hinted'?'hinted':'reference';
assert((owner&&route==='tablet')||['reference','hinted','refund','delay',...Object.keys(violations)].includes(route));
const hinted=route==='hinted';
const [base,job]=process.argv.slice(current?4:hinted?3:2);
const name=(current?series:'offline-')+route;
const file=path.join(dir,name+'.json.gz'),index=path.join(dir,name+'-summary.json');
const bytes=base?zlib.gzipSync(JSON.stringify(gather(base,job)),{level:9}):fs.readFileSync(file);
const summary={...inspect(JSON.parse(zlib.gunzipSync(bytes))),archive_sha256:sha(bytes)};
if(base){
  fs.writeFileSync(file,bytes);
  fs.writeFileSync(index,JSON.stringify(summary,null,2)+'\n');
}else assert.deepEqual(summary,read(index));
console.log('Four Harbor steps, offline verdict, evidence citations, final score and gates verified.');
