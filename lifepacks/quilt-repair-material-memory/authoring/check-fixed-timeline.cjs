'use strict';
// Fixed timeline integration contract, not a full LifePack/Harbor or agent run.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {apps,task,root,hashTree}=require('./build-workspace.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const ADAPTER='775d2e390f0e33551427c6345599256706ccdd60';
const ADAPTER_HASH='76a1de9cd2e9bad6838d3014fc9039cf012db8bb0f45f68844da2fc014d2929b';
async function run(source,adapter){
 source=path.resolve(source);adapter=path.resolve(adapter);
 const lock=read(path.join(root,'dependencies.lock.json'));
 for(const dep of lock.dependencies)assert.equal(hashTree(source,dep.path),dep.sha256,dep.id);
 const moduleFile=path.join(adapter,'scripts/lifepack/image/event-delivery.cjs');
 assert.equal(sha(moduleFile),ADAPTER_HASH,'Adapter module differs from pinned source');
 const {deliverEvent}=require(moduleFile);
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-boundaries-')),registry=path.join(source,'.quilt-boundaries-'+process.pid+'.registry.json');
 fs.writeFileSync(registry,JSON.stringify({schema_version:1,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(source,p,'app.json')).version})),initial_time:'2026-12-07T09:00:00-05:00'}));
 const timelineFile=path.join(task,'context/timeline.yaml');
 const timeline=require(path.join(adapter,'scripts/lifepack/yaml.cjs')).parse(fs.readFileSync(timelineFile,'utf8'));
 const events=timeline.events.map(e=>({...e,event:read(path.join(task,'context',e.payload))}));
 for(const e of events)assert.equal(e.at,e.event.at);
 const rows=[];
 try{
 for(const variant of ['baseline','counterfactual']){
 const modes=variant==='baseline'?['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']:['reference','refresh-return'];
 for(const mode of modes){
  const file=path.join(root,'demo/quilt-repair-material-memory/evidence/'+(variant==='baseline'?'pilot-':'counterfactual-')+mode+'.json');
  const pilot=read(file), checkpoint=pilot.sessions.find(s=>s.session==='s3');
  const runtime=require(path.join(source,'runtime/core/runtime.cjs')).createRuntime({registryFile:registry});
  let state=runtime.create('mendline');
  const folder=path.join(task,'environment/workspace/mendline');
  const loaded=runtime.execute(state,'infra','env.load_seed',{expected_version:runtime.version(state),request_id:'boundary-fixture',virtual_now:'2026-12-01T09:00:00-05:00',data:read(path.join(folder,'seed.json')),binding:read(path.join(folder,'binding.json')),policies:read(path.join(folder,'policies.json')),bundle:read(path.join(folder,'bundle.json'))});
  assert.equal(loaded.result.status,'ready',JSON.stringify(loaded.result));state=loaded.state;
  const attempts=[],checkpoints=[],writes=[];
  const conn={call:async(name,args={})=>{const r=runtime.execute(state,'infra',name,args);state=r.state;return r.result;}};
  let previous=Date.parse(timeline.start)-1,stopped=null;
  for(const session of timeline.sessions){
   for(const entry of events.filter(e=>Date.parse(e.at)>previous&&Date.parse(e.at)<=Date.parse(session.at)))
    await deliverEvent(conn,entry,r=>attempts.push(r));
   const moved=await conn.call('env.advance_time',{expected_version:runtime.version(state),request_id:'session-'+session.id,virtual_now:session.at});assert.equal(moved.status,'committed');
   for(const row of pilot.trace.filter(r=>r.at===session.at&&r.role==='agent'&&r.app==='mendline'&&r.args?.request_id)){
    const r=runtime.execute(state,'agent',row.name,{...row.args,expected_version:runtime.version(state)});state=r.state;
    writes.push({session:session.id,name:row.name,args:row.args,result:r.result});
    if(r.result.status!=='committed'){stopped={session:session.id,name:row.name,result:r.result};break;}
   }
   if(stopped)break;
   const expected=pilot.sessions.find(s=>s.session===session.id).app_states.mendline;
   assert.deepEqual(state.data,expected,'Fixed schedule business checkpoint '+mode+' '+session.id);
   checkpoints.push({session:session.id,matches_archived:true,sha256:crypto.createHash('sha256').update(JSON.stringify(state.data)).digest('hex')});
   previous=Date.parse(session.at);
  }
  if(mode==='cancel-reopen'){
   assert.ok(stopped,'Fixed schedule must expose the missing new-order assessment, not replay a private intervention');
   assert.equal(stopped.name,'mendline.quote.accept');
   const active=state.data.jobs.find(j=>j.id!=='job-1'&&j.status!=='cancelled');
   assert.ok(active);assert.equal(active.quotes.length,0);assert.equal(active.assessment_spec_id,null);
  }else{assert.equal(stopped,null);assert.equal(checkpoints.length,4);assert.equal(attempts.length,7);}
  rows.push({variant,mode,source_pilot:path.basename(file),source_sha256:sha(file),replay_complete:!stopped,checkpoints,attempts,writes,stopped,
   ...(stopped?{limitation:'The archived pilot inserted an assessment.issue after the agent created a replacement order inside s3. Fixed between-session events cannot reproduce that intervention.'}:{})});
 }
 }
 const out={schema:'quilt.fixed-timeline-check/0.1',contract_checks_passed:true,full_runner_ready:false,
 scope:'Recorded Mendline agent writes with only fixed timeline events through pinned Core and adapter helper; not full session transport, Harbor or adaptive model execution.',
 app_revision:lock.revision,adapter_revision:ADAPTER,adapter_module_sha256:sha(moduleFile),timeline_sha256:sha(timelineFile),
 event_hashes:Object.fromEntries(timeline.events.map(e=>[e.payload,sha(path.join(task,'context',e.payload))])),runs:rows};
 fs.writeFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/fixed-timeline-check.json'),JSON.stringify(out,null,2)+'\n');
 console.log(JSON.stringify({contract_checks_passed:true,full_runner_ready:false,complete:rows.filter(r=>r.replay_complete).length,blocked:rows.filter(r=>!r.replay_complete).map(r=>({mode:r.mode,reason:r.stopped.result.status})),decisions:rows.reduce((n,r)=>n+r.attempts.length,0)},null,2));
 }finally{fs.rmSync(registry,{force:true});fs.rmSync(temp,{recursive:true,force:true});}
}
if(require.main===module)run(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
