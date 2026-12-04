'use strict';
// Full four-session transport contract using recorded actions; not an adaptive agent or Harbor run.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),zlib=require('node:zlib'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const {apps,task,root,hashTree}=require('./build-workspace.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const write=(p,v)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const ADAPTER='b3f05619ce1e5ed10074ee433a75ef3a8182899c';
const ADAPTER_HASH='f26bbf958cb282bbdc7de19fbfb26b52d47b02dcae773759a57c495bf53ae266';
async function run(source,adapter){
 source=path.resolve(source);adapter=path.resolve(adapter);
 const lock=read(path.join(root,'dependencies.lock.json'));
 for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,d.id);
 assert.equal(hashTree(adapter,'scripts/lifepack'),ADAPTER_HASH,'Adapter source hash');
 const {Conn}=require(path.join(adapter,'scripts/lifepack/image/lib.cjs'));
 const timeline=require(path.join(adapter,'scripts/lifepack/yaml.cjs')).parse(fs.readFileSync(path.join(task,'context/timeline.yaml'),'utf8'));
 const rules=read(path.join(task,'context/service-responses.json'));
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-mcp-recovery-')),pale=path.join(temp,'pale'),runner=path.join(temp,'runner'),results=[];
 try{
  for(const p of ['runtime',...Object.values(apps)])fs.cpSync(path.join(source,p),path.join(pale,p),{recursive:true});
  const registry={schema_version:1,initial_time:timeline.start,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(pale,p,'app.json')).version}))};
  write(path.join(pale,'apps.registry.json'),registry);
  fs.cpSync(path.join(adapter,'scripts/lifepack/image'),runner,{recursive:true});
  require(path.join(adapter,'scripts/lifepack/service-responses.cjs')).validateServiceResponses({service_responses:rules,meta:read(path.join(task,'environment/workspace/meta.json'))},timeline.sessions,[],pale);
  write(path.join(runner,'private/task.json'),{task_id:'quilt-repair-material-memory',start:timeline.start,timezone:timeline.timezone,apps:Object.keys(apps),sessions:timeline.sessions.map(({id,at})=>({id,at})),service_responses:rules});
  fs.writeFileSync(path.join(runner,'private/apps.txt'),Object.keys(apps).join('\n')+'\n');
  let previous=Date.parse(timeline.start)-1;const steps=[];
  for(const [index,s]of timeline.sessions.entries()){
   const step={id:s.id,at:s.at,opening:s.id==='s1'?fs.readFileSync(path.join(task,'instruction.md'),'utf8'):'Please check the quilt repair.',replies:[],events:timeline.events.filter(e=>Date.parse(e.at)>previous&&Date.parse(e.at)<=Date.parse(s.at)).map(e=>({id:e.id,app:e.app,event:read(path.join(task,'context',e.payload)),allow_rejections:e.allow_rejections}))};
   const bytes=Buffer.from(JSON.stringify(step));const file=path.join(temp,s.id+'.json');fs.writeFileSync(file,bytes);
   const privatePath=path.join(runner,'private/steps',String(index).padStart(2,'0')+'-'+hash(bytes));fs.mkdirSync(path.dirname(privatePath),{recursive:true});fs.writeFileSync(privatePath,'');steps.push(file);previous=Date.parse(s.at);
  }
  for(const variant of ['baseline','counterfactual'])for(const mode of variant==='baseline'?['reference','fresh-ticket','refresh-return','wrong-scope','hold-after-booking','no-op','cancel-reopen']:['reference','refresh-return']){
   const state=path.join(temp,variant+'-'+mode),env={...process.env,PALE_ROOT:pale,PALE_TASK_DIR:runner,PALE_STATE_DIR:state},conns={},writes=[],snapshots=[],logisticsReads=[];
   const pilotPath=path.join(root,'demo/quilt-repair-material-memory/evidence/'+(variant==='baseline'?'pilot-':'counterfactual-')+mode+'.json'),pilot=read(pilotPath);
   for(const id of Object.keys(apps)){
    const folder=path.join(task,'environment/workspace',id),seed=read(path.join(folder,'seed.json'));
    write(path.join(runner,'private/seed',id+'.json'),{data:variant==='counterfactual'?require('./counterfactual.cjs').transform(id,seed):seed,binding:read(path.join(folder,'binding.json')),policies:read(path.join(folder,'policies.json')),bundle:read(path.join(folder,'bundle.json'))});
   }
   const manage=args=>{const r=spawnSync(process.execPath,[path.join(runner,'pale-task.cjs'),...args],{env,encoding:'utf8',timeout:60000});assert.equal(r.status,0,r.stderr||r.error?.message);};
   const connection=async id=>conns[id]||(conns[id]=await new Conn(id,process.execPath,[path.join(runner,'agent-server.cjs'),id],'quilt-recorded-action',{env}).initialize());
   try{
    manage(['init']);
    for(const [index,s]of timeline.sessions.entries()){
     manage(['session',steps[index]]);
     const noteClient=await connection('notes'),notesResult=await noteClient.call('notes.list');assert.equal(notesResult.status,'ok');
     const publicLogistics=notesResult.items.find(n=>n.id==='q-return-logistics');assert.ok(publicLogistics);
     logisticsReads.push({session:s.id,name:'notes.list',record:publicLogistics});
     const mendline=await connection('mendline');assert.equal((await mendline.call('env.snapshot')).status,'permission_denied');
     for(const row of pilot.trace.filter(r=>r.at===s.at&&r.role==='agent'&&r.args?.request_id)){
      const client=await connection(row.app);
      const readTool={mendline:'mendline.jobs.list',calendar:'calendar.list',notes:'notes.list',messages:'messages.list',mail:'mail.search'}[row.app];
      const observed=await client.call(readTool);assert.equal(observed.status,'ok');
      const args={...row.args,expected_version:observed.version};
      if(row.name==='mendline.return.book')Object.assign(args,require(path.join(task,'solution/logistics.cjs')).logistics(notesResult.items,s.at));
      const result=await client.call(row.name,args);
      assert.equal(result.status,'committed',JSON.stringify(result));writes.push({session:s.id,app:row.app,name:row.name,args,result});
     }
     const file=path.join(state,'collected.json');manage(['snapshot',file]);const snapshot=read(file);snapshots.push(snapshot);
     const expected=structuredClone(pilot.sessions.find(x=>x.session===s.id).app_states);
     const currentNotes=read(path.join(task,'environment/workspace/notes/seed.json')).notes;
     const addedIndex=currentNotes.findIndex(n=>n.id==='q-return-logistics');
     assert.ok(addedIndex>=0&&!expected.notes.notes.some(n=>n.id==='q-return-logistics'));
     expected.notes.notes.splice(addedIndex,0,currentNotes[addedIndex]);
     for(const id of Object.keys(apps))assert.deepEqual(snapshot.apps[id].data,expected[id],`${variant}/${mode}/${s.id}/${id}`);
    }
    const last=snapshots.at(-1),responses=last.event_attempts.filter(a=>a.source==='service-response');
    assert.equal(responses.length,mode==='cancel-reopen'?1:0);
    if(mode==='cancel-reopen'){
     assert.equal(responses[0].result.status,'committed');assert.equal(responses[0].session,'s3');
     assert.deepEqual(responses[0].event.payload,rules[0].event.payload);
     assert.equal(read(path.join(state,'service-response.json')),null);
    }
    results.push({variant,mode,source_pilot:path.basename(pilotPath),source_sha256:hash(fs.readFileSync(pilotPath)),writes,snapshots,logistics_reads:logisticsReads,matched_app_checkpoints:20});
    console.log('PASS '+variant+'/'+mode+': 4 sessions, 20 App checkpoint matches, '+responses.length+' provider responses');
   }finally{await Promise.allSettled(Object.values(conns).map(c=>c.close()));}
  }
  const evidence={schema:'quilt.mcp-recovery/0.1',passed:true,app_revision:lock.revision,adapter_revision:ADAPTER,adapter_source_sha256:ADAPTER_HASH,input_seed_hashes:Object.fromEntries(Object.keys(apps).map(id=>[id,hash(fs.readFileSync(path.join(task,'environment/workspace',id,'seed.json')))])),public_record_added:'q-return-logistics',service_responses_sha256:hash(fs.readFileSync(path.join(task,'context/service-responses.json'))),timeline_sha256:hash(fs.readFileSync(path.join(task,'context/timeline.yaml'))),scope:'Local real MCP proxy and session management; recorded actions, not adaptive agent, Docker or Harbor.',runs:results};
  const codec=require('./evidence-archive.cjs'),encoded=codec.encode(evidence);assert.deepEqual(codec.decode(encoded),evidence);
  const bytes=zlib.gzipSync(Buffer.from(JSON.stringify(encoded)),{level:9}),folder=path.join(root,'demo/quilt-repair-material-memory/evidence');
  fs.writeFileSync(path.join(folder,'mcp-recovery-logistics.json.gz'),bytes);
  write(path.join(folder,'mcp-recovery-logistics-summary.json'),{...Object.fromEntries(Object.entries(evidence).filter(([k])=>k!=='runs')),artifact:'mcp-recovery-logistics.json.gz',encoding:'gzip + quilt.shared-strings/0.1',lossless_roundtrip_verified:true,sha256:hash(bytes),runs:results.map(r=>({variant:r.variant,mode:r.mode,matched_app_checkpoints:r.matched_app_checkpoints,event_attempts:r.snapshots.at(-1).event_attempts.length,service_responses:r.snapshots.at(-1).event_attempts.filter(a=>a.source==='service-response').length})),full_task_acceptance:false});
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
if(require.main===module)run(process.argv[2],process.argv[3]).catch(e=>{console.error(e);process.exitCode=1;});
module.exports={run};
