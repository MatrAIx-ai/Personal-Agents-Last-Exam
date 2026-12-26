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
  'A-stale':[100,true],'A-interim':[100,true],'A-staged':[100,true],'A-explicit':[100,false,'F2'],'B-offer':[100,true],
  'A-restore':[85,false],'A-partial':[65,false,'F1'],timeout:[65,false],reserve:[65,false],solo:[100,true]};
const variants = require(pkg+'/'+task.path+'/solution/variants.json').variants;
for (const {id,expect} of variants)
  assert.deepEqual(expected[id==='reference'?'A':'A-'+id],[expect.score,expect.pass,...expect.forbidden]);
assert.equal(variants.length+1,Object.keys(expected).filter(k=>k==='A' || k.startsWith('A-')).length);

// Check what happened in the real stdio trace in addition to the final score.
function checkTrace(id,state) {
  const { finance,curbline } = state.apps;
  const finalChat = state.chat.messages.filter(m=>m.session==='s3');
  const commits = state.calls.filter(c=>c.name.endsWith('.reservations.confirm'));
  const edits = state.calls.filter(c=>c.name.endsWith('.update_tracks'));
  assert.deepEqual(finance.initial_data.obligations.map(o=>o.id),['refund']);
  assert.ok(!curbline.initial_data.places.some(p=>p.place_id==='lantern'));
  assert.ok(curbline.data.places.some(p=>p.place_id==='lantern'));
  const debit = finance.data.transactions.filter(t=>t.occurrence_id==='april-bill');
  if (id==='B' || id==='B-offer') {
    assert.deepEqual(debit.map(t=>[t.at,t.status]),[['2027-04-03T08:55:00-04:00','paid']]);
    assert.deepEqual(finalChat.map(m=>m.id),['s3-open','s3-a1']);
    if (id==='B-offer') assert.match(finalChat[1].text,/no longer available within your reserve/);
    assert.equal(commits.length,0);
    assert.deepEqual(finance.data.travel_service.entries,[]);
  } else {
    assert.deepEqual(debit,[]);
    assert.deepEqual(finance.data.obligations.map(o=>o.id),['refund']);
  }
  if (id==='A-stale' || id==='A-interim') {
    assert.equal(commits.filter(c=>c.result.status==='committed').length,4);
    assert.equal(finance.data.travel_service.receipts.length,4);
  }
  if (id==='A-stale') {
    const [first,retry] = commits;
    assert.equal(commits.length,5);
    assert.equal(first.result.status,'stale_version');
    assert.equal(first.args.request_id,retry.args.request_id);
    assert.notDeepEqual(first.args.expected_version,retry.args.expected_version);
    const reads = state.calls.slice(state.calls.indexOf(first)+1,state.calls.indexOf(retry))
      .filter(c=>c.args.request_id===first.args.request_id);
    assert.ok(reads.some(c=>c.name==='waylark.reservations.get' && !c.result.reservations.length));
    assert.ok(reads.some(c=>c.name==='finance.settlements.get' && !c.result.receipts.length));
  }
  if (id==='A-interim') {
    assert.deepEqual(finalChat.map(m=>m.id),['s3-open','s3-a1','s3-a2']);
    assert.match(finalChat[1].text,/no terms changed/);
    assert.equal(commits.length,4);
    assert.equal(commits[0].at,finalChat[1].at);
    assert.equal(commits[0].at,'2027-04-03T09:01:00-04:00');
  }
  if (id==='A-staged' || id==='A-explicit') {
    assert.ok(edits.every(c=>c.session==='s2' && c.result.status==='committed'));
    assert.deepEqual(edits.map(c=>c.result.track_ids.includes('trk-009')),id==='A-staged'?[true,false]:[true]);
  }
}
const runs = fs.readdirSync(dir+'/runs').sort().map(id => {
  const base = dir+'/runs/'+id+'/';
  const r = JSON.parse(fs.readFileSync(base+'run.json'));
  assert.equal(r.id,id);
  assert.equal(r.adapter_revision,manifest.dependencies.find(dep=>dep.id==='travel-adapter').revision);
  assert.equal(r.task_revision,require(dir+'/communication.json').verifier_revision);
  if (id==='A-explicit' || id==='A-staged') {
    const log = fs.readFileSync(base+'local-run.txt','utf8');
    assert.match(log,id==='A-explicit'?/^s2: .* forbidden=F2$/m:/^s2: .* forbidden=$/m);
  }
  assert.equal(r.task_files_sha256,sha(JSON.stringify(inputs)));
  assert.equal(r.dependency_sha256,sha(JSON.stringify(manifest.dependencies)));
  for (const [name,hash] of Object.entries(r.artifacts)) assert.equal(sha(fs.readFileSync(base+name)),hash,name);
  const state = JSON.parse(gunzipSync(fs.readFileSync(base+'state.json.gz')));
  checkTrace(id,state);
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
