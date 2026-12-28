'use strict';
// Assemble reviewed source pins in a NEW directory; never overlay a user's checkout.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const {root,hashTree,mendlineRevision}=require('./build-workspace.cjs');
const repo=path.resolve(__dirname,'../../..'),APP='b8bf449055b0c8c5c47bd13906cbd1f7f90b4925',ADAPTER='f32bb1f7b8929013ec71d1421c562bdf10221e97';
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
function build(destination,{variant='baseline'}={}){
 assert.ok(['baseline','counterfactual'].includes(variant),'Unknown preference variant');
 const out=path.resolve(destination);assert.ok(!fs.existsSync(out),'Output must be a new directory');fs.mkdirSync(out,{recursive:true});
 const source=path.join(out,'source');fs.mkdirSync(source);
 const extract=(revision,paths)=>execFileSync('tar',['-x','-C',source],{input:execFileSync('git',['archive',revision,...paths],{cwd:repo,maxBuffer:256*1024*1024})});
 extract(APP,['runtime','package.json','LICENSE','apps','examples/apps','apps.registry.json','examples/registry.json']);
 fs.rmSync(path.join(source,'apps/mendline'),{recursive:true,force:true});
 extract(mendlineRevision,['apps/mendline']);
 extract(ADAPTER,['scripts/lifepack']);
 const lock=read(path.join(root,'dependencies.lock.json'));assert.equal(lock.revision,APP);
 for(const d of lock.dependencies)assert.equal(hashTree(source,d.path),d.sha256,d.id);
 const integrity=require(path.join(source,'scripts/lifepack/integrity.cjs'));
 const original=read(path.join(root,'manifest.json'));assert.deepEqual(original.files,integrity.packageHashes(root),'Refresh reviewed task manifest first');
 const packageDir=path.join(source,'lifepacks/quilt-repair-material-memory');fs.cpSync(root,packageDir,{recursive:true});
 const taskDir=path.join(packageDir,'tasks/quilt-repair-material-memory');
 if(variant==='counterfactual'){
  const {transform}=require('./counterfactual.cjs');
  for(const app of ['notes','messages']){const file=path.join(taskDir,'environment/workspace',app,'seed.json');write(file,transform(app,read(file)));}
 }
 write(path.join(taskDir,'tests/preference-variant.json'),{variant});
 const registry=read(path.join(source,'apps.registry.json'));
 assert.ok(!registry.apps.some(a=>a.app_id==='mendline'),'Unexpected preexisting registration');
 registry.apps.push({app_id:'mendline',version:read(path.join(source,'apps/mendline/app.json')).version,path:'apps/mendline'});write(path.join(source,'apps.registry.json'),registry);
 write(path.join(taskDir,'tests/replay-source-lock.json'),{runtime:lock.dependencies.find(d=>d.id==='runtime'),registry_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(source,'apps.registry.json'))).digest('hex'),packages:registry.apps.map(a=>({path:a.path,sha256:hashTree(source,a.path)}))});
 const assets=[];
 for(const app of read(path.join(taskDir,'environment/workspace/meta.json')).apps){
  const folder=path.join(taskDir,'environment/workspace',app.dir),bundle=read(path.join(folder,'bundle.json'));
  fs.mkdirSync(path.join(folder,'assets'),{recursive:true});
  for(const asset of bundle.catalog.assets){
   const bytes=Buffer.from(bundle.blobs[asset.asset_id],'base64');assert.equal(bytes.length,asset.integrity.bytes);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),asset.integrity.sha256);
   const relative='assets/'+asset.asset_id+path.extname(asset.storage.path);asset.storage.path=relative;fs.writeFileSync(path.join(folder,relative),bytes);assets.push({app:app.app_id,id:asset.asset_id,sha256:asset.integrity.sha256});
  }
  write(path.join(folder,'catalog.json'),bundle.catalog);write(path.join(folder,'dataset.json'),bundle.dataset);
 }
 const manifest=read(path.join(packageDir,'manifest.json'));
 for(const [id,roots]of Object.entries(integrity.SOURCE_ROOTS)){
  const revision=id==='lifepack-harbor-steps'?ADAPTER:APP;
  manifest.dependencies.push({id,kind:id==='lifepack-harbor-steps'?'adapter':id==='pale-runtime'?'core':'apps',version:id==='lifepack-harbor-steps'?'0.5.0':'source-pinned',revision,source:'https://github.com/'+(revision===ADAPTER?'MatrAIx-ai':'XuanmiaoG')+'/Personal-Agents-Last-Exam/tree/'+revision,accepted:false,content_snapshot:{algorithm:'sha256',roots,sha256:integrity.sourceHash(source,roots)}});
  manifest.tasks[0].dependencies.push(id);
 }
 manifest.assembly={preference_variant:variant,preference_changes:variant==='counterfactual'?['notes/q-trial/body','messages/q-choice/text']:[],app_revision:APP,mendline_revision:mendlineRevision,adapter_revision:ADAPTER,source_package_version:original.package_version,transformations:['Register the unchanged pinned Mendline App in the disposable registry','Materialize original base64 attachments into workspace assets; remap catalog storage paths without changing asset bytes'],assets};
 manifest.files=integrity.packageHashes(packageDir);write(path.join(packageDir,'manifest.json'),manifest);
 const built=path.join(out,'built');
 const output=execFileSync(process.execPath,[path.join(source,'scripts/lifepack/to-harbor.cjs'),taskDir,'--out',built],{encoding:'utf8'});
 write(path.join(out,'assembly.json'),{...manifest.assembly,original_package_manifest_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'manifest.json'))).digest('hex'),built_manifest_sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(packageDir,'manifest.json'))).digest('hex'),built,source,accepted:false});
 console.log(output.trim());return {built,source};
}
module.exports={build};
if(require.main===module){if(!process.argv[2])throw Error('Usage: build-harbor.cjs NEW_OUTPUT_DIR');build(process.argv[2],{variant:process.argv[3]||'baseline'});}
