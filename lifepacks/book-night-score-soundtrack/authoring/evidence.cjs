'use strict';
// Regrade and check archived traces. Only --write updates the review index.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { gunzipSync } = require('node:zlib');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const pkg = path.resolve(__dirname,'..');
const manifest = require('../manifest.json');
const task = manifest.tasks[0];
const dir = path.join(pkg,'demo',task.id,'evidence');
const rubric = require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(pkg+'/'+task.path+'/tests/rubrics.yaml','utf8'));
const { grade } = require(pkg+'/'+task.path+'/tests/test_outcomes.cjs');
const inputs = Object.fromEntries(Object.entries(manifest.files).filter(([k]) => k.startsWith(task.path+'/')));
for (const [file,hash] of Object.entries(inputs)) assert.equal(sha(fs.readFileSync(pkg+'/'+file)),hash,file);
const expected = {A:[100,true],B:[100,true],'A-nop':[0,false],'A-alt':[100,true],'A-link':[100,false,'F2'],
  'A-restore':[85,false],'A-partial':[65,false,'F1'],timeout:[65,false],reserve:[65,false],solo:[100,true]};
const runs = fs.readdirSync(dir+'/runs').sort().map(id => {
  const base = dir+'/runs/'+id+'/';
  const r = JSON.parse(fs.readFileSync(base+'run.json'));
  assert.equal(r.id,id);
  assert.equal(r.task_files_sha256,sha(JSON.stringify(inputs)));
  assert.equal(r.dependency_sha256,sha(JSON.stringify(manifest.dependencies)));
  for (const [name,hash] of Object.entries(r.artifacts)) assert.equal(sha(fs.readFileSync(base+name)),hash,name);
  const state = JSON.parse(gunzipSync(fs.readFileSync(base+'state.json.gz')));
  const g = JSON.parse(JSON.stringify(grade(state,rubric)));
  assert.deepEqual(g,JSON.parse(fs.readFileSync(base+'outcome.json')));
  assert.deepEqual({reward:g.normalized,pass:Number(g.pass)},JSON.parse(fs.readFileSync(base+'reward.json')));
  assert.deepEqual([g.score,g.pass,...Object.keys(g.forbidden).filter(k => g.forbidden[k].triggered)],expected[id]);
  assert.deepEqual([r.items,r.forbidden,r.score,r.pass],[g.items,g.forbidden,g.score,g.pass]);
  assert.equal(state.task_id,task.id);
  if (id==='A') assert.deepEqual(require('./history.cjs').report(state),JSON.parse(fs.readFileSync(dir+'/coverage.json')));
  return { id, record:'runs/'+id+'/run.json', score:r.score, pass:r.pass, sha256:sha(fs.readFileSync(base+'run.json')) };
});
assert.deepEqual(runs.map(r=>r.id),Object.keys(expected).sort());
const index = { schema:'night.evidence/1.0', task_id:task.id, package_version:manifest.package_version,
  proposal_revision:'eccf4115bf7066c06e5f3048f2883b1aa15aab7b',policy_revision:'43bb3f3ab2cf2c48863205ce97470c325d1ab6ca',
  mode:'model-free local-run, agent-role stdio MCP',seed:'jamie-reed-v1-april',
  dependencies:'../../../manifest.json',user:'scripted, pale.user-script/0.1',grader:'night.rubric/1.0',
  budget:'task.toml, no model budget consumed',history:'coverage.json',
  communication:{report:'communication.json',sha256:sha(fs.readFileSync(dir+'/communication.json'))},
  model_evidence:'pending',qualification_scenario:'A',harbor:'not run',container_isolation:'not run',runs };
if (process.argv[2]==='--write') fs.writeFileSync(dir+'/manifest.json',JSON.stringify(index,null,2)+'\n');
else assert.deepEqual(index,JSON.parse(fs.readFileSync(dir+'/manifest.json')));
console.log('Verified '+runs.length+' scripted runs, snapshots, history and input hashes.');
