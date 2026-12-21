'use strict';
// Boundary integration contract, not a full LifePack/Harbor or agent run.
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
  let replayed=0;
  for(const row of pilot.trace){
   if(Date.parse(row.at)>Date.parse(checkpoint.at))break;
   if(!(row.role==='agent'&&row.app==='mendline'&&row.args?.request_id)&&!(row.role==='infra'&&row.operation))continue;
   let r=runtime.execute(state,'infra','env.advance_time',{expected_version:runtime.version(state),request_id:'replay-clock-'+replayed,virtual_now:row.at});assert.equal(r.result.status,'committed');state=r.state;
   if(row.role==='agent')r=runtime.execute(state,'agent',row.name,{...row.args,expected_version:runtime.version(state)});
   else r=runtime.execute(state,'infra','env.apply_event',{expected_version:runtime.version(state),event:{event_id:'replay-'+replayed,at:row.at,operation:row.operation,payload:{item_id:'Q12',service_episode:'quilt-december',...row.payload}}});
   assert.equal(r.result.status,'committed',JSON.stringify(r.result));state=r.state;replayed++;
  }
  assert.deepEqual(state.data,checkpoint.app_states.mendline,'Replayed first three session writes match the archived checkpoint');
  const initial=structuredClone(state.data),attempts=[];
  const conn={call:async(name,args={})=>{const r=runtime.execute(state,'infra',name,args);state=r.state;return r.result;}};
  const schedule=[['2026-12-09T09:00:00-05:00','production.start',{}],['2026-12-09T17:00:00-05:00','production.complete',{}],['2026-12-09T17:00:00-05:00','charge.settle',{obligation_kind:'repair_invoice'}],['2026-12-10T09:00:00-05:00','carrier.collect',{}],['2026-12-10T10:00:00-05:00','carrier.deliver',{}]];
  for(const [at,operation,payload]of schedule){
   const event={event_id:'boundary-'+operation,at,operation,payload:{item_id:'Q12',service_episode:'quilt-december',...payload}};
   await deliverEvent(conn,{id:event.event_id,app:'mendline',allow_rejections:['no_match','invalid_state'],event},r=>attempts.push(r));
  }
  assert.deepEqual(state.data,pilot.sessions.find(s=>s.session==='s4').app_states.mendline,'Fixed boundary results must match archived physical outcome');
  if(['hold-after-booking','no-op'].includes(mode)){
   assert.deepEqual(state.data,initial);assert.ok(attempts.every(a=>a.result.status!=='committed'&&a.unchanged));
  }else assert.ok(attempts.every(a=>a.result.status==='committed'));
  rows.push({variant,mode,input_checkpoint:'s3',replayed_committed_operations:replayed,source_pilot:path.basename(file),source_sha256:sha(file),final_matches_archived_s4:true,attempts,final_state:state});
 }
 }
 const out={schema:'quilt.adapter-boundaries/0.1',passed:true,scope:'Archived first-three-session Mendline writes replayed from initial seed through pinned Core; fixed events delivered by experimental adapter helper. Not full session transport, Harbor, model execution, or final task acceptance.',app_revision:lock.revision,adapter_revision:ADAPTER,adapter_module_sha256:sha(moduleFile),runs:rows};
 fs.writeFileSync(path.join(root,'demo/quilt-repair-material-memory/evidence/adapter-boundaries.json'),JSON.stringify(out,null,2)+'\n');
 console.log(JSON.stringify({passed:true,runs:rows.length,attempts:rows.reduce((n,r)=>n+r.attempts.length,0),rejections:rows.flatMap(r=>r.attempts).filter(a=>a.result.status!=='committed').map(a=>a.result.status)},null,2));
 }finally{fs.rmSync(registry,{force:true});fs.rmSync(temp,{recursive:true,force:true});}
}
if(require.main===module)run(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
