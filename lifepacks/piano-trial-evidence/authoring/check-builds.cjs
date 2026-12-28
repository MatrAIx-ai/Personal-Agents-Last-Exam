'use strict';
// Compare fresh outputs before adding optional offline judge downloads.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const sha = b => require('node:crypto').createHash('sha256').update(b).digest('hex');
const hint = fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/tests/hints.md'),'utf8').trim();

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
    hashes[p] = [stat.mode & 0o777,sha(read(p))];
  }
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
  return {build,assembly,hashes,files};
}
const [base,other] = process.argv.slice(2);
const a = inspect(base,false), b = inspect(other,true);
for (const key of ['build','assembly']) assert.deepEqual(a[key],b[key],key);
for (const key of ['hashes','files']) {
  for (const p of new Set([...Object.keys(a[key]),...Object.keys(b[key])])) {
    assert.deepEqual(a[key][p],b[key][p],p);
  }
}
console.log(JSON.stringify({
  scope:'Build comparison only. No evaluated model calls.',
  files:Object.keys(a.hashes).length+1, sessions:6, hint_sessions:[1],
  normalized_files_sha256:sha(JSON.stringify(a.hashes)),
  assembly:a.assembly, dependencies:a.build.integrity.dependencies,
  rubric:JSON.parse(fs.readFileSync(path.join(base,'tests/rubrics.json')))
},null,2));
