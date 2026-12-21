'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {make,manifestFor,verifyCandidate,audit}=require('./cpu_reference.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const dir=path.join(__dirname,'cpu_reference_fixture');
const result=audit(sha);
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json'),'utf8'));
const bundle={};
for(const [name,entry] of Object.entries(manifest.artifacts)){
  const bytes=fs.readFileSync(path.join(dir,entry.path));
  if(sha(bytes)!==entry.sha256)throw Error('byte hash mismatch: '+name);
  bundle[name]=JSON.parse(bytes);
}
if(!verifyCandidate(bundle,manifest,sha))throw Error('invalid checked-in artifact');
console.log(JSON.stringify(result,null,2));
