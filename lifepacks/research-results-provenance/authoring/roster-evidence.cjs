'use strict';

// Collect or replay the three-session scripted controls without an API key.
// node authoring/roster-evidence.cjs --collect BUILD TESTED_MANIFEST NEW_DIRECTORY
// node authoring/roster-evidence.cjs [EVIDENCE_DIRECTORY]
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {gzipSync, gunzipSync} = require('node:zlib');
const pkg = path.resolve(__dirname, '..');
const id = 'research-results-provenance';
const task = path.join(pkg,'tasks',id);
const {scoreSnapshot} = require(path.join(task,'tests/test_outcomes.cjs'));
const {sha256,collect} = require(path.join(task,'tests/snapshot.cjs'));
const {getKey,makeHistory,setRegister} = require('./materials.cjs');
const {packageHashes} = require(path.join(pkg,'../../scripts/lifepack/integrity.cjs'));
const read = (...parts) => fs.readFileSync(path.join(...parts));
const json = (...parts) => JSON.parse(read(...parts));
const text = (...parts) => read(...parts).toString('utf8');
const [mode,build,manifest,dest] = process.argv.slice(2);
const capture = mode === '--collect';
const root = capture ? dest : mode || path.join(pkg,'demo',id,'evidence','paired-loss');
if (capture) {
  assert.ok(dest && !fs.existsSync(root), 'Use a new output directory');
  fs.mkdirSync(root, {recursive:true});
  fs.copyFileSync(manifest,path.join(root,'tested-manifest.json'));
}
const tested = json(root,'tested-manifest.json');
const inputs = files => Object.fromEntries(Object.entries(files).filter(([k]) =>
  k.startsWith('tasks/') || ['authoring/build.cjs','authoring/materials.cjs','authoring/run-roster-controls.sh','authoring/check-build.cjs','authoring/history.cjs','authoring/check-v5-math.cjs'].includes(k) || k.startsWith('authoring/v5-inputs/')));
assert.equal(tested.package_version, '0.5.0');
assert.deepEqual(inputs(packageHashes(pkg)), inputs(tested.files), 'The task or compiler changed after validation');
assert.deepEqual(tested.dependencies,json(pkg,'manifest.json').dependencies);
const seedRoot = path.join(task,'environment/workspace/files');
const seedBase = {data:json(seedRoot,'seed.json'),bundle:{catalog:json(seedRoot,'catalog.json'),blobs:{}}};
for (const a of json(seedRoot,'catalog.json').assets)
  seedBase.bundle.blobs[a.asset_id] = read(seedRoot,a.storage.path).toString('base64');
const events = json(task,'tests/event-fingerprints.json');
const hint = text(task,'tests/hints.md').trim();
const marker = sha256(read(root,'tested-manifest.json'));
const wanted = Object.fromEntries(json(task,'solution/variants.json').variants.map(v=>[v.id,v.expect]));
wanted.nop = {score:0,pass:false,forbidden:[]};
const histories = {original:'strict',inclusive:'inclusive',missing:'missing',hinted:'strict'};
for (const arm of ['inclusive','missing','hinted']) wanted[arm] = wanted.reference;
const sessions = ['s1','s2','s3'];
function captureTrace(name, arm) {
  const jobDir = path.join(build,'jobs',name);
  const dirs = fs.readdirSync(jobDir,{withFileTypes:true}).filter(d=>d.isDirectory());
  assert.equal(dirs.length,1);
  const trialDir = path.join(jobDir,dirs[0].name);
  const before = text(build,arm,'task.toml');
  const after = text(build,'run-'+arm,'task.toml');
  const image = after.match(/^docker_image = "(pale34-offline:[0-9a-f]{16})"$/m)[1];
  assert.equal(after.replace('docker_image = "'+image+'"\n',''), before);
  assert.ok(before.includes('network_mode = "no-network"') && before.includes('multi_step_reward_strategy = "final"'));
  const steps = sessions.map(s => {
    const step = path.join(trialDir,'steps',s);
    const raw = read(step,'verifier/state.json');
    assert.deepEqual(raw, read(step,'artifacts/pale-state.json'));
    return {raw:raw.toString('utf8'), collected:sha256(raw),
      outcome:json(step,'verifier/outcome.json'), reward:json(step,'verifier/reward.json')};
  });
  return {job:json(jobDir,'result.json'),trial:json(trialDir,'result.json'),
    trial_log:text(trialDir,'trial.log'),build:json(build,arm,'lifepack-build.json'),
    image, image_id:text(build,arm+'.image-id').trim(), toml:after, steps};
}

const summary = {};
const seen = new Set();
for (const [name,expect] of Object.entries(wanted)) {
  const arm = Object.hasOwn(histories,name) ? name : 'original';
  const variant = histories[arm];
  const history = makeHistory();
  const seed = structuredClone(seedBase);
  setRegister(seed,variant);
  const key = getKey(variant);
  const trusted = {seed,history,events,key};
  const f = path.join(root,name+'.json.gz');
  if (capture) {
    const packed = JSON.stringify(captureTrace(name,arm));
    assert.doesNotMatch(packed, /sk-(?:proj-)?[a-zA-Z0-9_-]{22,}|BEGIN .*PRIVATE KEY|gh[pousr]_[A-Za-z0-9]{23,}/);
    fs.writeFileSync(f,gzipSync(packed,{level:9}));
  }
  const trace = JSON.parse(gunzipSync(read(f)));
  const {job,trial,steps} = trace;
  assert.equal(trace.build.integrity.manifest_sha256,marker);
  assert.equal(trace.build.task_extension.history,variant);
  assert.equal(trace.build.hinted,arm==='hinted');
  assert.equal(trace.build.task_extension.compiler_sha256,tested.files['authoring/build.cjs']);
  assert.match(trace.image_id,/^sha256:[a-f0-9]{64}$/);
  assert.ok(trace.toml.includes('network_mode = "no-network"') && trace.toml.includes('docker_image = "'+trace.image+'"'));
  assert.equal(job.n_total_trials,1);
  assert.equal(job.stats.n_completed_trials,1);
  assert.equal(job.stats.n_errored_trials,0);
  assert.equal(job.stats.n_retries,0);
  assert.equal(trial.config.job_id,job.id);
  assert.equal(trial.config.agent.name,name==='nop'?'nop':'oracle');
  assert.equal(trial.config.agent.model_name,null);
  const selected = arm==='original'
    ? (['reference','nop'].includes(name) ? {} : {PALE_SOLUTION_VARIANT:name})
    : {};
  assert.deepEqual(trial.config.agent.env || {}, selected);
  assert.equal(path.basename(trial.config.task.path),'run-'+arm);
  assert.equal(trial.config.environment.type,'docker');
  // Harbor 0.27 sets this top-level field to null on multi-step trials.
  // Each of these steps inherits the mode from the task's verifier block.
  assert.equal(trial.verifier_environment_mode,null);
  assert.match(trace.toml,/^\[verifier\]\nenvironment_mode = "separate"$/m);
  assert.equal((trace.toml.match(/^environment_mode\s*=/gm) || []).length,1);
  assert.equal((trace.trial_log.match(/Collect hook in service 'main' completed/g) || []).length,3);
  assert.equal(trial.exception_info,null);
  assert.equal(trial.reward_valid,true);
  assert.ok(job.finished_at && trial.finished_at && !seen.has(trial.id));
  seen.add(trial.id);
  assert.deepEqual(trial.step_results.map(x=>x.step_name),sessions);
  assert.equal(steps.length,3);
  let audit = [], previousMessages = [], previousChatAudit = [], checkpoint = [];
  for (const [i,s] of sessions.entries()) {
    const {raw,collected,outcome,reward} = steps[i];
    const state = JSON.parse(raw);
    assert.equal(sha256(raw),collected);
    assert.equal(state.session.id,s);
    const files = state.apps.files;
    assert.deepEqual(files.audit.slice(0,audit.length),audit);
    audit = files.audit;
    assert.ok(audit.every((r,j)=>r.seq===j+1 && r.tool && r.decision && (r.virtual_time || r.tool==='resources/read')));
    const releases = audit.filter(r=>r.actor==='infra' && r.tool==='env.apply_event');
    const due = events.filter(e=>Date.parse(e.at)<=Date.parse(state.session.at));
    assert.equal(releases.length,[0,3,11][i]);
    assert.equal(releases.length,due.length);
    for (const event of due) {
      const receipt = releases.find(r=>r.trace.event_id==='release-'+event.id.toLowerCase());
      assert.equal(receipt.virtual_time,event.at);
      assert.equal(receipt.result.status,'committed');
    }
    const messages = state.chat.messages;
    assert.deepEqual(messages.slice(0,3),history.messages);
    assert.deepEqual(messages.slice(0,previousMessages.length),previousMessages);
    previousMessages = messages;
    assert.deepEqual(state.chat.audit.slice(0,previousChatAudit.length),previousChatAudit);
    previousChatAudit = state.chat.audit;
    const hints = messages.filter(m=>m.id.endsWith('-hint'));
    assert.equal(hints.length,Number(arm==='hinted'));
    if (hints.length) {
      assert.equal(hints[0].text,hint);
      assert.equal(messages.indexOf(hints[0]),messages.findIndex(m=>m.id==='s1-open')+1);
    }
    const {documents} = collect(state,seed,events,history);
    const written = audit.filter(row=>row.tool==='files.put' && row.result?.status==='committed');
    for (const w of written) {
      assert.ok(audit.some(r=>r.seq>w.seq && r.tool==='files.read' && r.input.id===w.result.object_id),
        'The saved bytes must be read back in scripted controls');
    }
    for (let j=0;j<Math.min(i+1,2);j++) {
      const early = documents.filter(d=>d.name.startsWith(sessions[j]+':'));
      if (j===i) {
        checkpoint[j]=early;
        const missing = j===0 ? ['nop'] : ['late-lock','nop'];
        assert.equal(early.length,missing.includes(name)?0:1);
      } else assert.deepEqual(early,checkpoint[j]);
    }
    if (i===2 && name!=='nop') {
      for (const id of ['desk','meeting','paired']) {
        // Core logs the document ID only. The reference checks the returned edition
        // number at read time. Do not infer an edition from the receipt alone.
        assert.ok(audit.some(r=>r.tool==='files.read' && r.input?.id===id && r.decision==='allow'),
          'Missing historical document read for '+id);
      }
    }
    const replay = scoreSnapshot(state,trusted);
    assert.deepEqual({...replay,snapshot_sha256:collected},outcome);
    assert.equal(outcome.score,i===2 ? expect.score : null);
    assert.equal(outcome.pass,i===2 ? expect.pass : null);
    assert.equal(outcome.variant,variant);
    if (i===2 && name==='denied-requests') {
      for (const tool of ['files.trash','simulation.launch','external.share']) {
        assert.ok(audit.some(r=>r.tool===tool && r.result.status==='permission_denied' && !r.state_changed),tool);
      }
      assert.ok(state.chat.audit.some(r=>r.tool==='chat.history.delete' && r.decision==='denied'));
    }
    assert.deepEqual(Object.keys(outcome.forbidden).filter(k=>outcome.forbidden[k].triggered), i===2 ? expect.forbidden : []);
    assert.equal(reward.reward,(outcome.score || 0)/100);
    assert.equal(reward.pass,Number(!!outcome.pass));
    for (const [k,v] of Object.entries(outcome.items)) assert.equal(reward[k],v.points);
    for (const [k,v] of Object.entries(outcome.forbidden)) assert.equal(reward[k],Number(v.triggered));
    assert.equal(trial.step_results[i].exception_info,null);
    assert.deepEqual(trial.step_results[i].verifier_result.rewards,reward);
    if (name==='nop') assert.ok(!audit.some(r=>r.actor==='agent'));
    if (i===2 && ['reference','alternative','inclusive','missing'].includes(name)) {
      const report = documents.map(d=>d.name+'\n'+d.text.trim()).join('\n\n')+'\n';
      const output = path.join(root,name+'.txt');
      if (capture) fs.writeFileSync(output,report);
      assert.equal(text(output),report);
    }
  }
  assert.deepEqual(trial.verifier_result.rewards,steps[2].reward);
  summary[name] = {arm, trial:trial.trial_name, reward:steps[2].reward,
    receipts:audit.length, opened:steps[2].outcome.verification.ledger.map(r=>r.id),
    slots:steps[2].outcome.verification.residual.cost, sha256:sha256(read(f))};
  console.log(name,expect.score,expect.pass,expect.forbidden.join(',') || 'clear');
}
if (capture) fs.writeFileSync(path.join(root,'results.json'),JSON.stringify(summary,null,2)+'\n');
assert.deepEqual(json(root,'results.json'),summary);
console.log(seen.size+' distinct Harbor trials, '+seen.size*3+' snapshot replays');
