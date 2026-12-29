'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),crypto=require('node:crypto');
function hashTree(root,relative){
 const h=crypto.createHash('sha256');
 const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  const p=path.join(dir,e.name);assert.ok(!e.isSymbolicLink(),'Source symlinks are not supported');
  if(e.isDirectory())walk(p);else{const b=fs.readFileSync(p);h.update(path.relative(root,p).split(path.sep).join('/')+'\0'+b.length+'\0');h.update(b);}
 }};walk(path.join(root,relative));return h.digest('hex');
}
function loadRuntime(root){
 root=path.resolve(root);const lock=JSON.parse(fs.readFileSync(path.join(__dirname,'replay-source-lock.json')));
 assert.equal(hashTree(root,lock.runtime.path),lock.runtime.sha256,'Runtime source differs from assembled lock');
 const registry=path.join(root,'apps.registry.json'),bytes=fs.readFileSync(registry);
 assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),lock.registry_sha256,'Registry differs from assembled lock');
 const registered=JSON.parse(bytes).apps;
 assert.deepEqual(registered.map(a=>a.path),lock.packages.map(a=>a.path),'Incomplete registered-package lock');
 for(const p of lock.packages)assert.equal(hashTree(root,p.path),p.sha256,'App source differs from assembled lock: '+p.path);
 return require(path.join(root,'runtime/core/runtime.cjs')).createRuntime({registryFile:registry});
}
module.exports={loadRuntime};
