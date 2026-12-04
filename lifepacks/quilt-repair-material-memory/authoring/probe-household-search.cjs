'use strict';
// Author-side discovery probe through real Agent MCP clients. No writes by Agent.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {apps,task,root,hashTree}=require('./build-workspace.cjs');
const read=p=>JSON.parse(fs.readFileSync(p)),hash=b=>crypto.createHash('sha256').update(b).digest('hex');
async function run(source,destination,recordsFile='authoring/household-episodes.json'){
 source=path.resolve(source);assert.ok(!fs.existsSync(destination),'Use a new evidence file');
 const lock=read(root+'/dependencies.lock.json');for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256);
 const {Client}=require(source+'/runtime/client.cjs'),registry=path.join(source,'.household-search-'+process.pid+'.json'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-history-search-')),clients={},trace=[],inputs={};
 fs.writeFileSync(registry,JSON.stringify({schema_version:1,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(source,p,'app.json')).version})),initial_time:'2026-12-01T09:00:00-05:00'}));
 try{
  for(const id of ['notes','mail','messages']){
   const folder=task+'/environment/workspace/'+id,infra=new Client(id,'infra','household-search',dir,'author',{registry}),agent=new Client(id,'agent','household-search',dir,'reader',{registry});clients[id]={infra,agent};await infra.initialize();await agent.initialize();
   const s=await infra.call('env.snapshot'),loaded=await infra.call('env.load_seed',{expected_version:s.version,data:read(folder+'/seed.json'),binding:read(folder+'/binding.json'),bundle:read(folder+'/bundle.json'),policies:read(folder+'/policies.json'),virtual_now:'2026-12-01T09:00:00-05:00',request_id:'load-'+id});assert.equal(loaded.status,'ready');inputs[id]=hash(fs.readFileSync(folder+'/seed.json'));
  }
  for(const r of read(path.resolve(root,recordsFile)).records){
   const query=r.app==='messages'?r.text.slice(0,32):r.title,tool=r.app==='mail'?'mail.search':r.app+'.list';
   const result=await clients[r.app].agent.call(tool,{query});assert.equal(result.status,'ok');const items=result.items||result.messages;assert.ok(items?.some(i=>i.id===r.id),'Not discoverable: '+r.id+' '+JSON.stringify(result));
   const found=items.find(i=>i.id===r.id);assert.equal(found.body||found.text,r.text);
   trace.push({app:r.app,role:'agent',tool,args:{query},expected_id:r.id,result});
  }
  const unchanged={};for(const [id,c]of Object.entries(clients)){const s=await c.infra.call('env.snapshot');assert.deepEqual(s.snapshot.data,read(task+'/environment/workspace/'+id+'/seed.json'));unchanged[id]=true;}
  fs.writeFileSync(destination,JSON.stringify({schema:'quilt.household-search/0.1',source_lock:lock,records_file:recordsFile,records_sha256:hash(fs.readFileSync(path.resolve(root,recordsFile))),input_seed_hashes:inputs,model_invocations:0,agent_writes:0,unchanged,trace},null,2)+'\n');console.log('PASS: '+trace.length+' public Agent MCP searches find the authored record and exact body; no state mutation.');
 }finally{await Promise.allSettled(Object.values(clients).flatMap(c=>[c.infra.close(),c.agent.close()]));fs.rmSync(registry,{force:true});fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run(process.argv[2],process.argv[3],process.argv[4]).catch(e=>{console.error(e);process.exitCode=1;});
