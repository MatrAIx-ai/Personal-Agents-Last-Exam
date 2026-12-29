'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {substitute}=require('./tablet-package.cjs');
const sha=data=>require('node:crypto').createHash('sha256').update(data).digest('hex');
const base=require('./owner-package.cjs').checksum;
const other='4058bbc20e8934e9ad272fde198ab1c50c5123255387b6f2538c720eebfc916c';
const seed='environment/pale-task/private/seed/messages.json';
function inventory(dir,tablet){
 const files={};
 const read=file=>fs.readFileSync(path.join(dir,file));
 const meta=JSON.parse(read('lifepack-build.json'));
 assert.equal(meta.task_id,'retiree-home-phone-continuity');
 assert.equal(meta.hinted,false);
 assert.equal(meta.probe,false);
 assert.equal(meta.integrity.manifest_sha256,tablet?other:base);
 delete meta.source;
 delete meta.integrity.manifest_sha256;
 const markers=new Map();
 for(let i=1;i<=4;i++){
  const file='steps/s'+i+'/workdir/.pale-step.json';
  const bytes=read(file);
  const step=JSON.parse(bytes);
  assert.equal(step.id,'s'+i);
  assert.match(step.nonce,/^[a-f0-9]{32}$/);
  markers.set('environment/pale-task/private/steps/0'+(i-1)+'-'+sha(bytes),'marker-'+i);
 }
 const descriptors=new Map();
 for(const file of fs.readdirSync(dir,{recursive:true}).sort()){
  const full=path.join(dir,file),stat=fs.lstatSync(full);
  if(stat.isDirectory())continue;
  assert(stat.isFile(),file);
  let data;
  if(file==='lifepack-build.json')data=JSON.stringify(meta);
  else if(file===seed&&!tablet){const s=JSON.parse(read(file));s.data=substitute(s.data);data=JSON.stringify(s);}
  else if(file===seed)data=JSON.stringify(JSON.parse(read(file)));
  else if(file.endsWith('/.pale-step.json')){
   const step=JSON.parse(read(file));
   delete step.nonce;
   data=JSON.stringify(step);
  }else if(markers.has(file)){
   assert.equal(stat.size,0);
   data='';
  }else if(stat.size>1048576){
   descriptors.set(file,{full,mode:stat.mode&0o777});
   continue;
  }else data=read(file);
  files[markers.get(file)||file]=[stat.mode&0o777,sha(data)];
 }
 assert(files[seed]);
 for(const key of markers.values())assert(files[key]);
 return {files,descriptors};
}
async function compare(a,b){
 const first=inventory(a,false),second=inventory(b,true);
 assert.deepEqual(Object.keys(first.files).sort(),Object.keys(second.files).sort());
 for(const key in first.files)assert.deepEqual(first.files[key],second.files[key],key);
 assert.deepEqual([...first.descriptors.keys()],[...second.descriptors.keys()]);
 const large={};
 for(const [file,left] of first.descriptors){
  const right=second.descriptors.get(file);
  assert.equal(left.mode,right.mode);
  const digest=async f=>{
   const h=require('node:crypto').createHash('sha256');
   for await(const chunk of fs.createReadStream(f))h.update(chunk);
   return h.digest('hex');
  };
  large[file]=await digest(left.full);
  assert.equal(large[file],await digest(right.full),file);
 }
 return {base,other,files:Object.keys(first.files).length+first.descriptors.size,
  changed:seed,normalized_sha256:sha(JSON.stringify(Object.entries(first.files).sort())),large};
}
module.exports={compare};
if(require.main===module)compare(...process.argv.slice(2)).then(report=>console.log(JSON.stringify(report,null,2)));
