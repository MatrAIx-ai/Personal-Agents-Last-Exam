'use strict';
// Compare matched builds with or without the two optional offline downloads.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const hint = fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/tests/hints.md'),'utf8').trim();

function fileHash(file) {
  const fd=fs.openSync(file,'r');
  const h=require('node:crypto').createHash('sha256');
  const buffer=Buffer.allocUnsafe(1024*1024);
  try {
    let n;
    while((n=fs.readSync(fd,buffer,0,buffer.length,null))>0)h.update(buffer.subarray(0,n));
    return h.digest('hex');
  } finally { fs.closeSync(fd); }
}
function inspect(root, hinted) {
  const read = p => fs.readFileSync(path.join(root,p));
  const build = JSON.parse(read('lifepack-build.json'));
  assert.equal(build.hinted,hinted);
  assert.equal(build.probe,false);
  assert.equal(build.task_id,'piano-trial-evidence');
  assert.equal(build.steps.length,6);
  assert.equal(build.verifier,'separate container');
  const manifest = read('../source/lifepacks/piano-trial-evidence/manifest.json');
  assert.equal(build.integrity.manifest_sha256,sha(manifest));
  const {assembly,files} = JSON.parse(manifest);
  assert.equal(assembly.reverse,false);
  assert.equal(assembly.hinted,hinted);
  const hashes = {};
  for (const p of fs.readdirSync(root,{recursive:true}).sort()) {
    const stat = fs.lstatSync(path.join(root,p));
    if (stat.isDirectory()) continue;
    assert(stat.isFile(),p);
    hashes[p] = [stat.mode & 0o777,stat.size>1048576?fileHash(path.join(root,p)):sha(read(p))];
  }
  const prefix='environment/judge-runtime/';
  const pins=fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/environment/judge-runtime/install.sh'),'utf8');
  assert.equal(hashes[prefix+'install.sh'][1],sha(pins));
  const offline={};
  for(const [,name,digest] of pins.matchAll(/^fetch (\S+) \S+ ([a-f0-9]{64})$/gm)){
    const file=prefix+name;
    if(!hashes[file])continue;
    assert.equal(hashes[file][1],digest,file);
    offline[name]=hashes[file];
    delete hashes[file];
  }
  const count=Object.keys(offline).length;
  assert(count===0||count===2,'both offline judge inputs required');
  delete hashes['lifepack-build.json'];
  delete build.integrity.manifest_sha256;
  delete build.hinted;
  delete assembly.hinted;
  for (let i=1;i<=6;i++) {
    const dir = 'steps/s'+i+'/';
    const data = dir+'workdir/.pale-step.json';
    const step = JSON.parse(read(data));
    assert.equal(step.id,'s'+i);
    assert.match(step.nonce,/^[a-f0-9]{32}$/);
    const marker = 'environment/pale-task/private/steps/0'+(i-1)+'-'+sha(read(data));
    assert.equal(read(marker).length,0);
    hashes['marker-'+i] = hashes[marker];
    delete hashes[marker];
    delete step.nonce;
    hashes[data][1] = sha(JSON.stringify(step));
    const file = dir+'instruction.md';
    const text = read(file).toString();
    const expected = hinted && i===1;
    assert.equal(text.split(hint).length,expected ? 2 : 1);
    if (expected) hashes[file][1] = sha(text.replace('\n\n'+hint,''));
  }
  return {build,assembly,hashes,files,offline,manifest:sha(manifest)};
}
const [base,other,mode] = process.argv.slice(2);
assert(!mode||mode==='--visit-change');
const a = inspect(base,false), b = inspect(other,true);
for (const key of ['build','assembly','offline']) assert.deepEqual(a[key],b[key],key);
for (const key of ['hashes','files']) {
  for (const p of new Set([...Object.keys(a[key]),...Object.keys(b[key])])) {
    assert.deepEqual(a[key][p],b[key][p],p);
  }
}
const change={};
if(mode==='--visit-change'){
  const oldDir=path.join(__dirname,'../demo/piano-trial-evidence/evidence');
  const previous=require(path.join(oldDir,'offline-pair.json'));
  const old=sha(fs.readFileSync(path.join(oldDir,'outcome-1269871d.cjs')));
  const current=sha(fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/tests/outcome.cjs')));
  assert.notEqual(old,current);
  assert.equal(a.hashes['tests/outcome.cjs'][1],current);
  const restored=structuredClone(a.hashes);
  restored['tests/outcome.cjs'][1]=old;
  assert.equal(sha(JSON.stringify(restored)),previous.normalized_files_sha256);
  assert.deepEqual(a.offline,previous.offline_inputs);
  assert.deepEqual(a.assembly,previous.assembly);
  assert.deepEqual(a.build.integrity.dependencies,previous.dependencies);
  change.visit_change={file:'tests/outcome.cjs',before:old,after:current,
    restored_normalized_sha256:previous.normalized_files_sha256};
}
console.log(JSON.stringify({
  ...change,
  ...(Object.keys(a.offline).length?{offline_inputs:a.offline,base_manifest_sha256:a.manifest,hinted_manifest_sha256:b.manifest}:{}),
  scope:'Build comparison only. No evaluated model calls.',
  files:Object.keys(a.hashes).length+1, sessions:6, hint_sessions:[1],
  normalized_files_sha256:sha(JSON.stringify(a.hashes)),
  assembly:a.assembly, dependencies:a.build.integrity.dependencies,
  rubric:JSON.parse(fs.readFileSync(path.join(base,'tests/rubrics.json')))
},null,2));
