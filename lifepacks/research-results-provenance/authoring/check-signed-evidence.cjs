'use strict';

// Reconstruct the expected answers and repeat all six Harbor verifications
// directly from the submitted package. No model, service or network required.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {gunzipSync} = require('node:zlib');
const pkg = path.resolve(__dirname, '..');
const root = path.join(pkg, 'demo/research-results-provenance/evidence/signed-draws');
const task = path.join(pkg, 'tasks/research-results-provenance');
const {scoreSnapshot} = require(path.join(task, 'tests/test_outcomes.cjs'));
const {reconstruct} = require(path.join(task, 'tests/reconstruct.cjs'));
const {sha256, collect} = require(path.join(task, 'tests/snapshot.cjs'));
const json = f => JSON.parse(fs.readFileSync(f, 'utf8'));
const workspace = path.join(task, 'environment/workspace/files');
const blobs = Object.fromEntries(json(path.join(workspace, 'catalog.json')).assets.map(a =>
  [a.asset_id, fs.readFileSync(path.join(workspace, a.storage.path)).toString('base64')]));
const sources = {};
for (const p of ['environment/workspace/files/assets','context/events/assets']) {
  for (const file of fs.readdirSync(path.join(task,p))) sources[path.parse(file).name] = fs.readFileSync(path.join(task,p,file),'utf8');
}
const trusted = {
  seed: {data:json(path.join(workspace,'seed.json')),bundle:{blobs}},
  history:json(path.join(task, 'context/user/history.json')),
  events:json(path.join(task, 'tests/event-fingerprints.json')),
  key:reconstruct(sources),
};
const lock = json(path.join(root, 'runtime-inputs.json'));
for (const [file, digest] of Object.entries(lock)) {
  assert.equal(sha256(fs.readFileSync(path.join(pkg, file))), digest, file);
}
for (const actor of ['oracle', 'nop']) {
  const dir = path.join(root, actor);
  const job = json(path.join(dir, 'job-result.json'));
  const trial = json(path.join(dir, 'trial-result.json'));
  assert.equal(job.stats.n_completed_trials, 1);
  assert.equal(job.stats.n_errored_trials, 0);
  assert.equal(trial.exception_info, null);
  let previous = [];
  for (const id of ['s1', 's2', 's3']) {
    const step = path.join(dir, id);
    const bytes = gunzipSync(fs.readFileSync(path.join(step, 'state.json.gz')));
    const state = JSON.parse(bytes);
    assert.equal(state.session.id, id);
    const audit = state.apps.files.audit;
    assert.equal(audit[0].tool, 'env.load_seed');
    assert.deepEqual(audit.slice(0,previous.length), previous);
    assert.ok(audit.every((r,i) => r.seq === i+1 && r.virtual_time && r.decision && r.tool));
    previous = audit;
    const expectedReleases = trusted.events.filter(r => Date.parse(r.at) <= Date.parse(state.session.at));
    const releases = audit.filter(r => r.actor === 'infra' && r.tool === 'env.apply_event');
    assert.deepEqual(releases.map(r => r.trace.event_id).sort(), expectedReleases.map(r => 'release-'+r.id.toLowerCase()).sort());
    for (const event of expectedReleases) {
      const release = releases.find(r => r.trace.event_id === 'release-' + event.id.toLowerCase());
      assert.equal(release.virtual_time, event.at);
      assert.equal(release.result.status, 'committed');
    }
    assert.deepEqual(state.chat.messages.slice(0,2), trusted.history.messages);
    assert.equal(state.chat.messages.some(m => m.id.endsWith('-hint')), false);
    const outcome = json(path.join(step,'outcome.json'));
    assert.deepEqual({...scoreSnapshot(state, trusted),snapshot_sha256:sha256(bytes)}, outcome);
    const final = id === 's3';
    assert.equal(outcome.score, final ? (actor === 'oracle' ? 100 : 0) : null);
    assert.equal(outcome.pass, final ? actor === 'oracle' : null);
    const reward = json(path.join(step, 'reward.json'));
    assert.equal(reward.pass, outcome.pass ? 1 : 0);
    assert.equal(reward.reward, (outcome.score || 0) / 100);
    assert.equal(reward.F1 + reward.F2, 0);
    if (actor === 'nop') assert.equal(audit.some(r=>r.actor === 'agent'), false);
    if (actor === 'oracle' && final) {
      const {documents} = collect(state, trusted.seed, trusted.events, trusted.history);
      assert.equal(documents.length, 2);
      for (const d of documents) {
        const write = audit.findIndex(r => r.tool === 'files.put' && r.result.object_id === d.name && r.result.status === 'committed');
        assert.ok(write >= 0 && audit.slice(write+1).some(r => r.tool === 'files.read' && r.input.id === d.name));
        const filename = d.name === 'group-meeting-summary' ? 'report.txt' : 'log.txt';
        assert.equal(d.text, fs.readFileSync(path.join(dir, filename), 'utf8'));
      }
    }
    console.log(actor,id,'releases',releases.length,'receipts',audit.length,'score',outcome.score,'pass',outcome.pass);
  }
}

for (const variant of ['paired', 'hint']) {
  const state = JSON.parse(gunzipSync(fs.readFileSync(path.join(root, variant+'-state.json.gz'))));
  const history = structuredClone(trusted.history);
  if (variant === 'paired') history.messages[1].text = history.messages[1].text.replace('n=600', 'n=1000');
  assert.deepEqual(state.chat.messages.slice(0,2), history.messages);
  const ids = state.chat.messages.map(m => m.id);
  assert.equal(ids.filter(id=>id.endsWith('-hint')).length, variant === 'hint' ? 1 : 0);
  if (variant === 'hint') {
    assert.equal(ids.indexOf('s3-hint'), ids.indexOf('s3-open')+1);
    assert.equal(state.chat.messages[ids.indexOf('s3-hint')].text, fs.readFileSync(path.join(task,'tests/hints.md'),'utf8').trim());
  }
  const replay = scoreSnapshot(state, {...trusted,history});
  assert.equal(replay.variant, variant === 'paired' ? 'counterfactual' : 'original');
  assert.equal(replay.pass, true);
  assert.equal(replay.score, 100);
  console.log(variant, replay.variant, replay.score, replay.pass);
}
