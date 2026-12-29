'use strict';
// Read real Agent-facing attachments; do not substitute raw seed access for this check.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {root,task,apps,hashTree}=require('./build-workspace.cjs');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
async function run(source,destination){
 source=path.resolve(source);const lock=read(path.join(root,'dependencies.lock.json'));
 for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,'Dependency changed: '+d.id);
 const media=read(path.join(task,'environment/assets/provenance.json')),dir=fs.mkdtempSync(path.join(os.tmpdir(),'quilt-media-'));
 const registry=path.join(source,'.quilt-media-'+process.pid+'.json'),clients=[],checks=[],denied=[];
 fs.writeFileSync(registry,JSON.stringify({schema_version:1,apps:Object.entries(apps).map(([app_id,p])=>({app_id,path:p,version:read(path.join(source,p,'app.json')).version})),initial_time:'2026-12-01T09:00:00-05:00'}));
 const {Client}=require(path.join(source,'runtime/client.cjs'));
 try{
  for(const app of ['mendline','notes']){
   const infra=new Client(app,'infra','quilt-media',dir,'media-author',{registry}),agent=new Client(app,'agent','quilt-media',dir,'media-reader',{registry});clients.push(infra,agent);await infra.initialize();await agent.initialize();
   const folder=path.join(task,'environment/workspace',app),initial=await infra.call('env.snapshot');
   const loaded=await infra.call('env.load_seed',{expected_version:initial.version,data:read(path.join(folder,'seed.json')),binding:read(path.join(folder,'binding.json')),bundle:read(path.join(folder,'bundle.json')),policies:read(path.join(folder,'policies.json')),virtual_now:'2026-12-01T09:00:00-05:00',request_id:'load-media-'+app});assert.equal(loaded.status,'ready',JSON.stringify(loaded));
   for(const phase of ['initial','after-reset']){
    if(phase==='after-reset'){const s=await infra.call('env.snapshot');assert.equal((await infra.call('env.reset',{expected_version:s.version})).status,'ready');}
    const parents=new Map();
    for(const a of media.assets){
     const parentId=app==='notes'?(a.note_id||'q-provenance'):a.item_id;
     if(!parents.has(parentId)){
      const parent=await agent.call(app==='notes'?'notes.get':'mendline.item.get',app==='notes'?{id:parentId}:{item_id:parentId});assert.equal(parent.status,'ok');
      assert.deepEqual(parent.item.attachments.map(a=>typeof a==='string'?a:a.asset_id),media.assets.filter(asset=>(app==='notes'?(asset.note_id||'q-provenance'):asset.item_id)===parentId).map(asset=>asset.asset_id));parents.set(parentId,parent);
     }
     const parent=parents.get(parentId);
     const result=await agent.call(app==='notes'?'notes.attachment.read':'mendline.attachment.describe',app==='notes'?{id:parentId,asset_id:a.asset_id}:{item_id:parentId,asset_id:a.asset_id});assert.equal(result.status,'ok');
     const file=app==='notes'?result.file:result,bytes=Buffer.from(file.base64,'base64');
     assert.equal(file.mime_type,'image/png');assert.equal(bytes.length,a.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),a.sha256);
     assert.ok(bytes.equals(fs.readFileSync(path.join(task,'environment/assets',a.file))));
     assert.equal(bytes.subarray(1,4).toString(),'PNG');assert.equal(bytes.readUInt32BE(16),a.width);assert.equal(bytes.readUInt32BE(20),a.height);
     if(app==='mendline')assert.equal(file.description,a.description);else assert.ok(parent.item.body.includes(a.description));
     checks.push({app,phase,parent_id:parentId,asset_id:a.asset_id,bytes:bytes.length,sha256:a.sha256,width:a.width,height:a.height,description_available:true});
    }
    for(const a of media.assets){
     const own=app==='notes'?(a.note_id||'q-provenance'):a.item_id,wrongParent=app==='notes'?(own==='q-provenance'?'h-textile-inventory':'q-provenance'):(own==='Q12'?'J17':'Q12');
     const wrong=await agent.call(app==='notes'?'notes.attachment.read':'mendline.attachment.describe',app==='notes'?{id:wrongParent,asset_id:a.asset_id}:{item_id:wrongParent,asset_id:a.asset_id});assert.equal(wrong.status,'not_available',JSON.stringify(wrong));denied.push({app,phase,asset_id:a.asset_id,parent_id:wrongParent,status:wrong.status});
    }
   }
   assert.equal((await agent.call('env.snapshot')).status,'permission_denied');
  }
  const report={passed:true,kind:'author-side public-MCP attachment verification',source_revision:lock.revision,source_lock:lock,source_script_sha256:crypto.createHash('sha256').update(fs.readFileSync(__filename)).digest('hex'),input_seed_hashes:Object.fromEntries(['notes','mendline'].map(app=>[app,crypto.createHash('sha256').update(fs.readFileSync(path.join(task,'environment/workspace',app,'seed.json'))).digest('hex')])),unique_images:media.assets.length,decoded_bytes:media.assets.reduce((n,a)=>n+a.bytes,0),app_attachment_copies:media.assets.length*2,successful_reads:checks.length,wrong_parent_reads_denied:denied.length,infra_snapshot_denied_to_agent:true,checks,denied,limitations:'Original synthetic identity diagrams, not photographs or actual service evidence. No model difficulty or official runner claim.'};
  fs.writeFileSync(destination||path.join(root,'demo/quilt-repair-material-memory/evidence/media-access-16.json'),JSON.stringify(report,null,2)+'\n');
  return {passed:true,unique_images:report.unique_images,successful_reads:report.successful_reads,wrong_parent_reads_denied:denied.length};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(registry,{force:true});fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module){if(!process.argv[2])throw Error('Provide pinned Mendline source');run(process.argv[2],process.argv[3]).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e);process.exitCode=1;});}
module.exports={run};
