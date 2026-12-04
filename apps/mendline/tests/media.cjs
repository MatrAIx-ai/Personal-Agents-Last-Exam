'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto');
const {Client}=require('../../../runtime/client.cjs');
const {createRuntime}=require('../../../runtime/core/runtime.cjs');
async function run(){
 const registry=path.resolve(__dirname,'../registry.json'),dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-media-')),clients=[];
 try{
  const make=async run=>{const infra=new Client('mendline','infra',run,dir,'media-initializer',{registry});clients.push(infra);await infra.initialize();const c=new Client('mendline','agent',run,dir,'media-reader',{registry});clients.push(c);await c.initialize();return c;};
  const agent=await make('media-one'),other=await make('media-two');
  const listed=await agent.request('resources/list',{});assert.ok(!listed.error,JSON.stringify(listed)+' '+agent.errors);assert.equal(listed.result.resources.length,2);
  for(const r of listed.result.resources){
   const read=await agent.request('resources/read',{uri:r.uri});assert.ok(!read.error,JSON.stringify(read));
   const asset_id=r.uri.split('/').at(-1),described=await agent.call('mendline.attachment.describe',{item_id:'Q12',asset_id});assert.equal(described.status,'ok');
   assert.equal(read.result.contents[0].blob,described.base64);assert.equal(described.mime_type,asset_id.endsWith('-photo')?'image/jpeg':'image/png');assert.equal(crypto.createHash('sha256').update(Buffer.from(described.base64,'base64')).digest('hex'),described.sha256);
   assert.ok((await other.request('resources/read',{uri:r.uri})).error);
  }
  const runtime=createRuntime({registryFile:registry}),state=runtime.create('mendline');
  const denied=structuredClone(state);denied.policies[denied.profile].allow=denied.policies[denied.profile].allow.filter(t=>t!=='mendline.item.get');
  assert.equal(runtime.resource(denied,'Q12-locator').status,'not_available');
  assert.equal(runtime.execute(denied,'agent','mendline.attachment.describe',{item_id:'Q12',asset_id:'Q12-locator'}).result.status,'not_available');
  const bad=structuredClone(state.resources.bundle);bad.blobs['Q12-locator']=Buffer.from('not a PNG').toString('base64');
  const rejected=runtime.execute(state,'infra','env.validate_bundle',{data:state.data,bundle:bad});assert.equal(rejected.result.status,'invalid_bundle');assert.deepEqual(rejected.state.data,state.data);
  const reset=runtime.execute(state,'infra','env.reset',{expected_version:runtime.version(state)});assert.deepEqual(reset.state.resources.bundle,state.resources.bundle);
  return {passed:true,checks:['real MCP PNG/JPEG bytes and MIME types match attachment description and SHA-256','cross-run resource URIs denied','parent read denial blocks both resource and attachment tool','corrupt bytes rejected without state mutation','reset retains baseline resource bundle']};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));fs.rmSync(dir,{recursive:true,force:true});}
}
if(require.main===module)run().then(r=>console.log(JSON.stringify(r,null,2))).catch(e=>{console.error(e);process.exitCode=1;});module.exports={run};
