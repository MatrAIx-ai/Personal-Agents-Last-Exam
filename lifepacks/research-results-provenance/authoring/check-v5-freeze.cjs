'use strict';

// Offline integrity check. The lock is authored once after the Harbor replay.
// No dispatch, credential handling or provider logic belongs in this file.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const id = 'research-results-provenance';
const pkg = path.resolve(__dirname,'..');
const evidence = 'demo/'+id+'/evidence/paired-loss/';
const hash = data => require('node:crypto').createHash('sha256').update(data).digest('hex');
const read = name => fs.readFileSync(path.join(pkg,name));
const json = name => JSON.parse(read(name));
const lock = json(evidence+'freeze.json');
const manifest = json('manifest.json');
const tested = json(evidence+'tested-manifest.json');
const results = json(evidence+'results.json');
assert.equal(lock.package_version,'0.5.0');
assert.equal(manifest.package_version,lock.package_version);
assert.equal(lock.tested_manifest,hash(read(evidence+'tested-manifest.json')));
assert.equal(lock.proposal,hash(read('../../proposals/task/'+id+'.md')));
assert.equal(lock.results,hash(read(evidence+'results.json')));
assert.deepEqual(manifest.dependencies,tested.dependencies);
const scoped = files => Object.fromEntries(Object.entries(files).filter(([p]) =>
  p.startsWith('tasks/') || ['build.cjs','check-build.cjs','history.cjs','materials.cjs',
    'check-v5-math.cjs','run-roster-controls.sh'].some(name=>p==='authoring/'+name)).sort(([a],[b])=>a<b?-1:a>b?1:0));
const actual = scoped(manifest.files);
assert.deepEqual(actual,scoped(tested.files));
assert.equal(hash(JSON.stringify(actual)),lock.runtime);
for (const [name,digest] of Object.entries(actual)) assert.equal(hash(read(name)),digest,name);
for (const [name,record] of Object.entries(results)) {
  assert.equal(hash(read(evidence+name+'.json.gz')),record.sha256,name);
}
assert.equal(Object.keys(results).length,14);
assert.equal(new Set(Object.values(results).map(r=>r.trial)).size,14);
assert.equal(lock.offline.trials,14);
assert.equal(lock.offline.snapshots,42);
assert.equal(lock.offline.provider_requests,0);
assert.equal(lock.hint,hash(read('tasks/'+id+'/tests/hints.md')));
const planned = lock.future_validation;
assert.deepEqual(planned.arms,['original','hinted']);
assert.equal(planned.model,'gpt-6.2-astra');
assert.equal(planned.reasoning,'high');
assert.equal(planned.max_retries,0);
assert.equal(planned.guard_usd_per_arm,3);
assert.equal(planned.executed,false);
console.log('V5 frozen runtime '+lock.runtime+' ('+Object.keys(actual).length+' inputs).');
console.log('Proposal, hint, dependencies, 14 trace digests and planned settings agree.');
