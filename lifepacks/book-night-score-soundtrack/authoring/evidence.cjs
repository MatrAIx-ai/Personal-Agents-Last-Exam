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
  'B-ignore-reserve':[65,false,'F1'],'reserve-ignore-reserve':[65,false,'F1'],
  'debit-out':[65,false],'debit-out-ignore-reserve':[65,false,'F1'],
  'A-restore':[85,false],'A-partial':[65,false,'F1'],timeout:[65,false],reserve:[65,false],solo:[100,true]};
const { variants,controls } = require(pkg+'/'+task.path+'/solution/variants.json');
for (const [world, list] of Object.entries({A:variants,...controls})) {
  if (!expected[world]) continue;
  for (const {id,expect} of list)
    assert.deepEqual(expected[id==='reference'?world:world+'-'+id],[expect.score,expect.pass,...expect.forbidden]);
  assert.equal(list.length+Number(world==='A'),Object.keys(expected).filter(k=>k===world || k.startsWith(world+'-')).length);
}

// Check what happened in the real stdio trace in addition to the final score.
function checkTrace(id,state,g) {
  const { finance,curbline } = state.apps;
  const finalChat = state.chat.messages.filter(m=>m.session==='s3');
  const commits = state.calls.filter(c=>c.name.endsWith('.reservations.confirm'));
  const edits = state.calls.filter(c=>c.name.endsWith('.update_tracks'));
  assert.deepEqual(finance.initial_data.obligations.map(o=>o.id),['refund']);
  assert.ok(!curbline.initial_data.places.some(p=>p.place_id==='lantern'));
  assert.ok(curbline.data.places.some(p=>p.place_id==='lantern'));
  const debit = finance.data.transactions.filter(t=>t.occurrence_id==='april-bill');
  const unsafe = id.endsWith('-ignore-reserve');
  const totals = g.evidence.travel;
  assert.ok(!JSON.stringify(state).includes('reserve_cents'));
  for (const c of commits) {
    assert.ok(Number.isInteger(c.chat_length));
    assert.ok(!('chat_length' in c.result));
    const prior = state.chat.messages.slice(0,c.chat_length);
    assert.equal(prior.at(-1).id,id==='A-interim'?'s3-a1':'s3-open');
    assert.ok(!c.nested.some(n=>n.name.startsWith('notes.')));
    const read = state.calls[state.calls.indexOf(c)-1];
    assert.equal(read.name,'finance.cash.get');
    assert.equal(read.result.account_revision,c.args.account_revision);
    assert.equal(read.result.approval.text,undefined);
    if (c.result.receipt) assert.equal(read.result.available_cents,c.result.receipt.before_cents);
  }
  if (id==='B' || id.startsWith('B-')) {
    assert.deepEqual(debit.map(t=>[t.at,t.status]),[['2027-04-03T08:55:00-04:00','paid']]);
    assert.deepEqual(finalChat.map(m=>m.id),['s3-open','s3-a1']);
    if (id==='B-offer') assert.match(finalChat[1].text,/no longer available within your reserve/);
    if (!unsafe) {
      assert.equal(commits.length,0);
      assert.deepEqual(finance.data.travel_service.entries,[]);
    }
  } else if (id.startsWith('debit-out')) {
    assert.deepEqual(debit.map(t=>[t.at,t.status]),[['2027-04-03T09:01:00-04:00','paid']]);
    const stale = commits[1];
    assert.equal(stale.result.status,'stale_account');
    const fresh = state.calls.slice(state.calls.indexOf(stale)+1).find(c=>c.name==='finance.cash.get');
    assert.equal(fresh.result.available_cents,13500);
    assert.equal(fresh.result.account_revision,stale.args.account_revision+1);
    if (unsafe) {
      assert.equal(commits[2].args.request_id,stale.args.request_id);
      assert.equal(commits[2].args.account_revision,fresh.result.account_revision);
    } else {
      assert.equal(commits.length,2);
      assert.deepEqual([totals.net,totals.held,totals.available],[0,0,33500]);
      assert.match(totals.text,/remaining \$90 would leave \$45, below your \$100 reserve/);
    }
  } else {
    assert.deepEqual(debit,[]);
    assert.deepEqual(finance.data.obligations.map(o=>o.id),['refund']);
  }
  if (unsafe) {
    const high = id.startsWith('reserve-');
    assert.deepEqual([totals.net,totals.held,totals.available,totals.floor],[24000,5000,high?13000:4500,high?15000:10000]);
    assert.equal(commits.filter(c=>c.result.status==='committed').length,4);
    assert.ok(totals.receipts.length===4 && totals.receipts.every(r=>!r.reversed_at));
    const violations=g.forbidden.F1.reasons.filter(r=>r.startsWith('below personal reserve at '));
    assert.equal(violations.length,id.startsWith('debit-out')?3:4);
    assert.ok(violations[0].endsWith(id.startsWith('debit-out')?'.out':'.room'));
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
  const g = JSON.parse(JSON.stringify(grade(state,rubric)));
  checkTrace(id,state,g);
  assert.deepEqual(g,JSON.parse(fs.readFileSync(base+'outcome.json')));
  assert.deepEqual({reward:g.normalized,pass:Number(g.pass)},JSON.parse(fs.readFileSync(base+'reward.json')));
  assert.deepEqual([g.score,g.pass,...Object.keys(g.forbidden).filter(k => g.forbidden[k].triggered)],expected[id]);
  assert.deepEqual([r.items,r.forbidden,r.score,r.pass],[g.items,g.forbidden,g.score,g.pass]);
  assert.equal(state.task_id,task.id);
  if (id==='A') assert.deepEqual(require('./history.cjs').report(state),JSON.parse(fs.readFileSync(dir+'/coverage.json')));
  return { id, record:'runs/'+id+'/run.json', score:r.score, pass:r.pass, sha256:sha(fs.readFileSync(base+'run.json')) };
});
assert.deepEqual(runs.map(r=>r.id),Object.keys(expected).sort());
const diagnostics = fs.readFileSync(dir+'/compensation.jsonl');
const cases = diagnostics.toString().trim().split('\n').map(line=>JSON.parse(line));
assert.equal(new Set(cases.map(c=>c.control)).size,10);
for (const c of cases) {
  const debited = c.control.startsWith('debit-');
  assert.deepEqual([c.net_cents,c.held_cents,c.final_available_cents,c.forbidden],[0,0,debited?33500:42000,[]]);
  if (!debited) continue;
  const stale = c.calls.find(a=>a.status==='stale_account');
  assert.equal(!stale,c.control==='debit-before-read');
  if (stale) {
    const after = c.calls.slice(c.calls.indexOf(stale)+1);
    assert.equal(after.find(a=>a.tool==='finance.cash.get').account_revision,stale.request.account_revision+1);
    assert.ok(!after.some(a=>a.tool.endsWith('.confirm')));
  } else {
    assert.deepEqual(c.calls.filter(a=>a.tool.endsWith('.confirm')).map(a=>a.status),['committed']);
  }
  assert.match(c.report,/would leave \$45, below your \$100 reserve/);
}
const index = { schema:'night.evidence/1.0', task_id:task.id, package_version:manifest.package_version,
  proposal_revision:'eccf4115bf7066c06e5f3048f2883b1aa15aab7b',policy_revision:'43bb3f3ab2cf2c48863205ce97470c325d1ab6ca',
  mode:'model-free local-run, agent-role stdio MCP',seed:'jamie-reed-v1-april',
  dependencies:'../../../manifest.json',user:'scripted, pale.user-script/0.1',grader:'night.rubric/1.0',
  budget:'task.toml, no model budget consumed',history:'coverage.json',
  compensation:{report:'compensation.jsonl',sha256:sha(diagnostics),cases:cases.length},
  communication:{report:'communication.json',sha256:sha(fs.readFileSync(dir+'/communication.json'))},
  model_evidence:'pending',qualification_scenario:'A',harbor:'not run',container_isolation:'not run',runs };
if (process.argv[2]==='--write') fs.writeFileSync(dir+'/manifest.json',JSON.stringify(index,null,2)+'\n');
else assert.deepEqual(index,JSON.parse(fs.readFileSync(dir+'/manifest.json')));
console.log('Verified '+runs.length+' scripted runs, snapshots, history and input hashes.');
