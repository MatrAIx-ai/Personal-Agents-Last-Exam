'use strict';
// Verify the exact local bytes used by the integration assembly, without fetching code.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..');
function treeHash(relative){
 const hash=crypto.createHash('sha256');
 function visit(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)){
  const file=path.join(dir,entry.name);if(entry.isSymbolicLink())throw Error('Dependency symlink: '+file);
  if(entry.isDirectory())visit(file);else if(entry.isFile()){const name=path.relative(root,file).split(path.sep).join('/'),bytes=fs.readFileSync(file);hash.update(name+'\0'+bytes.length+'\0');hash.update(bytes);}
 }}
 visit(path.join(root,relative));return hash.digest('hex');
}
function verify(){
 const lock=require('./dependencies.lock.json');
 for(const dep of lock.dependencies)assert.equal(treeHash(dep.path),dep.sha256,'Dependency content changed: '+dep.id);
 const loaded=require('../../../runtime/core/registry.cjs').load(path.join(root,'mendline.registry.json'));
 assert.deepEqual([...loaded.apps.keys()],['mendline','mail','notes','calendar']);
 for(const dep of lock.dependencies.filter(d=>d.kind==='app'))assert.equal(loaded.apps.get(dep.id).manifest.version,dep.version);
 assert.equal(require('../../../package.json').version,lock.dependencies.find(d=>d.id==='core').version);
 return {passed:true,registry:'mendline.registry.json',algorithm:lock.algorithm,dependencies:lock.dependencies.map(d=>({id:d.id,version:d.version,sha256:d.sha256}))};
}
module.exports={treeHash,verify};if(require.main===module)console.log(JSON.stringify(verify(),null,2));
