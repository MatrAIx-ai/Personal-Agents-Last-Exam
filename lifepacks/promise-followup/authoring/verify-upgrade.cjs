#!/usr/bin/env node
'use strict';
// Run after replay-language.cjs for the two development runs on 0.13.
// Check the inputs and all session results, not just the final aggregate.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const sha=raw=>createHash('sha256').update(raw).digest('hex');
const json=file=>JSON.parse(fs.readFileSync(file));
const root=path.resolve(process.argv[6] || path.join(__dirname,'..'));
const [archive,plain,hinted,replay]=process.argv.slice(2);
const prior=json(path.join(archive,'inputs.json'));
const before=json(path.join(archive,'manifest.json'));
const current=json(path.join(root,'manifest.json'));
const results=json(replay);
assert.equal(prior.package_version,'0.13.0');
assert.equal(current.package_version,'0.14.0');
assert.equal(results.revision,before.revision);
const prefix='tasks/promise-followup/';
const files=Object.keys(current.files).filter(k=>k.startsWith(prefix)||k==='authoring/paired.py').sort();
assert.deepEqual(files,Object.keys(prior.files).sort());
const changed=[];
for(const file of files){
  const bytes=fs.readFileSync(path.join(root,file));
  assert.equal(sha(bytes),current.files[file],file);
  if(sha(bytes)===prior.files[file]) continue;
  changed.push(file);
  if(file===prefix+'task.toml'){
    const old=bytes.toString().replace('version = "0.14.0"','version = "0.13.0"');
    assert.equal(sha(old),prior.files[file]);
  }
}
const matcher=prefix+'tests/commitments.cjs';
assert.deepEqual(changed,[prefix+'task.toml',matcher]);
assert.equal(prior.files[matcher],results.original);
assert.equal(current.files[matcher],results.revised);
const sessions=[];
for(const [mode,build] of Object.entries({plain,hinted})){
  const info=json(path.join(build,'lifepack-build.json'));
  assert.equal(info.hinted,mode==='hinted');
  assert.equal(info.integrity.package_version,current.package_version);
  assert.equal(info.runtime_revision,prior.runtime_revision);
  assert.equal(info.runtime_modified,false);
  assert.deepEqual(info.apps,prior.apps);
  assert.deepEqual(info.integrity.dependencies,prior.dependencies);
  assert.deepEqual(info.steps,prior.steps);
  assert.equal(sha(fs.readFileSync(path.join(build,'tests/commitments.cjs'))),results.revised);
  const comparisons=results.conditions[mode];
  assert.deepEqual(comparisons.map(r=>r.id),['s1','s2','s3','s4','s5']);
  for (const {id,original,replayed} of comparisons) {
    const opening=sha(fs.readFileSync(path.join(build,'steps',id,'instruction.md')));
    assert.equal(opening,prior.openings[id][mode]);
    assert.deepEqual(replayed,original,mode+' '+id);
    sessions.push({mode,id,opening,awards:original});
  }
}
console.log(JSON.stringify({from:prior.package_version,to:current.package_version,
  changed,total_inputs:files.length,identical_inputs:files.length-changed.length,
  runtime:prior.runtime_revision,sessions},null,2));
