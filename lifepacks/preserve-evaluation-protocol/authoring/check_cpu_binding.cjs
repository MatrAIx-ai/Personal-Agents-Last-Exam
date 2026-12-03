'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {migrateSeed,validateSeed,runTests}=require('./bind_cpu_candidate.cjs');
const {verifyCandidate}=require('./cpu_reference.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const dir=path.join(__dirname,'cpu_reference_fixture');
const manifest=read(path.join(dir,'manifest.json')),bundle={};
for(const [name,a] of Object.entries(manifest.artifacts)){
  const bytes=fs.readFileSync(path.join(dir,a.path));
  if(sha(bytes)!==a.sha256)throw Error('artifact bytes changed: '+name);
  bundle[name]=JSON.parse(bytes);
}
if(!verifyCandidate(bundle,manifest,sha))throw Error('independent candidate verification failed');
const seed=read(path.join(__dirname,'../tasks/preserve-evaluation-protocol/environment/workspace/benchline/seed.json'));
const result=runTests(seed,manifest,bundle.metrics,sha);
const bound=migrateSeed(seed,manifest,bundle.metrics,sha);
if(!validateSeed(bound,seed,manifest,bundle.metrics,sha))throw Error('migration failed');
const staged=read(path.join(__dirname,'cpu_binding_fixture/bound_seed.json'));
if(JSON.stringify(bound)!==JSON.stringify(staged))throw Error('staged seed drift');
console.log(JSON.stringify(result,null,2));
