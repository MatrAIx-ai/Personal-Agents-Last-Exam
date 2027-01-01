#!/usr/bin/env node
'use strict';
// Import three --keep logs from local-run and execute the remaining control
// cases against the same Core/controller without process startup per call.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const { execFileSync } = require('node:child_process');
const { sourceHash } = require('../../../scripts/lifepack/integrity.cjs');
const { fixture, repo, task, read, json, parse, timeline } = require('../checks/harness.cjs');
const { registry } = require('../checks/registry.cjs');
const { hash } = require('../adapter/world.cjs');
const { grade } = require('../tasks/dinner-for-eight/tests/test_outcomes.cjs');
const root = path.resolve(__dirname,'..');
const dir = path.join(root,'demo/dinner-for-eight/evidence');
const index = path.join(dir,'manifest.json');
const load = file => JSON.parse(fs.readFileSync(file,'utf8'));
const save = (file,obj) => fs.writeFileSync(file,JSON.stringify(obj,null,2) + '\n');
const rubric = parse(read('tests/rubrics.yaml'));
const labels = json('solution/labels.json');
const baskets = json('environment/workspace/freshcart/seed.json').baskets;
const evaluate = state => JSON.parse(JSON.stringify(grade(state,rubric,labels,baskets)));
const inputs = ['adapter','build.cjs','checks/harness.cjs','checks/registry.cjs','standin','tasks'];
const scenarios = [...json('solution/variants.json').variants,
  { scenario:'B',id:'nop',expect:{ score:0,pass:false,forbidden:[] } }];
const runId = ({ scenario,id }) => scenario + '-' + id;
const localRun = c => c.scenario === 'B' && ['reference','pantry-first','nop'].includes(c.id);
const photos = fs.readdirSync(path.join(task,'context/assets')).map(f => {
  const data = fs.readFileSync(path.join(task,'context/assets',f));
  return { token: '{{sha256:' + hash(data) + '}}', base64: data.toString('base64') };
});
function pack(state) {
  let text = JSON.stringify(state);
  for (const p of photos) text = text.replaceAll(p.base64,p.token);
  return zlib.gzipSync(text,{ level:9 });
}
function unpack(bytes) {
  let text = zlib.gunzipSync(bytes).toString();
  for (const p of photos) text = text.replaceAll(p.token,p.base64);
  return JSON.parse(text);
}
function checkResult(c,outcome) {
  const forbidden = Object.keys(outcome.forbidden).filter(k => outcome.forbidden[k].triggered);
  const { score, pass } = outcome;
  assert.deepEqual({ score,pass,forbidden },c.expect,runId(c));
  console.log(runId(c),score,pass ? 'pass' : 'fail',forbidden.join(',') || 'clear');
}
function importRun(logs,id) {
  const lines = fs.readFileSync(path.join(logs,id + '.log'),'utf8').trim().split('\n');
  const folder = lines.find(s => s.startsWith('kept: ')).slice(6);
  if (!path.resolve(folder).startsWith(path.resolve(logs) + path.sep)) throw Error('Run outside scratch folder');
  const state = load(path.join(folder,'logs/verifier/state.json'));
  const outcome = load(path.join(folder,'logs/verifier/outcome.json'));
  const reward = load(path.join(folder,'logs/verifier/reward.json'));
  assert.deepEqual(evaluate(state),outcome);
  assert.deepEqual(reward,{ reward:outcome.normalized,pass:Number(outcome.pass) });
  return { state, result:{ runner:'scripts/lifepack/local-run.cjs', transport:'stdio MCP', started:lines[0],
    duration_ms:Date.parse(lines.at(-1))-Date.parse(lines[0]), output:lines.slice(1,-2), reward } };
}

async function collect(logs) {
  const env = registry();
  try {
    const runs = [];
    for (const c of scenarios) {
      const id = runId(c);
      const local = localRun(c);
      let state,result;
      if (local) ({ state,result } = importRun(logs,c.id));
      else {
        const start = new Date();
        state = await fixture(env.root,c.scenario).replay(c.id);
        result = { runner:'checks/harness.cjs', transport:'in-process Core agent operations', started:start.toISOString(),
          duration_ms:Date.now()-start.valueOf() };
      }
      const outcome = evaluate(state);
      checkResult(c,outcome);
      const sub = 'runs/' + id;
      fs.mkdirSync(path.join(dir,sub),{ recursive:true });
      const archive = pack(state);
      const snapshot = sub + '/snapshot.json.gz';
      fs.writeFileSync(path.join(dir,snapshot),archive);
      save(path.join(dir,sub,'outcome.json'),outcome);
      runs.push({ task_id:'dinner-for-eight', run_id:id, type:local ? 'local-verifier-check' : 'control',
        scenario:c.scenario, variant:c.id, ...result, sessions:state.session.opened.length,
        calls:state.calls.length, snapshot, sha256:hash(archive), outcome:sub + '/outcome.json',
        score:outcome.score, normalized:outcome.normalized, pass:outcome.pass,
        forbidden:Object.keys(outcome.forbidden).filter(k => outcome.forbidden[k].triggered) });
    }
    save(index,{ schema:'dinner.evidence/1',package_version:'1.0.0',task_id:'dinner-for-eight',
      revision:execFileSync('git',['rev-parse','HEAD'],{ cwd:repo,encoding:'utf8' }).trim(),
      input_roots:inputs,input_sha256:sourceHash(root,inputs),dependencies:load(path.join(root,'manifest.json')).dependencies,
      node:process.version, model_evidence:'pending', harbor:'not run', isolation_probe:'not run',
      model:null, tokens:null, cost:null, hinted:false, seed:'nora-ellis-v1-initial', user:'dinner.user/1',
      grader:'dinner.rubric/1', simulated_start:timeline.start,simulated_end:timeline.end,
      budget:'scripted, offline, no model calls', runs });
  } finally { env.close(); }
}
function verify(show) {
  const report = load(index);
  assert.deepEqual(report.input_roots,inputs);
  assert.equal(report.input_sha256,sourceHash(root,inputs));
  assert.deepEqual(report.dependencies,load(path.join(root,'manifest.json')).dependencies);
  assert.deepEqual(report.runs.map(r => r.run_id),scenarios.map(runId));
  assert.ok(!show || report.runs.some(r => r.run_id === show));
  for (const [i,r] of report.runs.entries()) {
    if (show && r.run_id !== show) continue;
    const c = scenarios[i], local = localRun(c);
    const base = 'runs/' + runId(c) + '/';
    assert.deepEqual([r.snapshot,r.outcome],[base + 'snapshot.json.gz',base + 'outcome.json']);
    assert.deepEqual([r.scenario,r.variant,r.type],[c.scenario,c.id,local ? 'local-verifier-check' : 'control']);
    assert.deepEqual([r.runner,r.transport],local ? ['scripts/lifepack/local-run.cjs','stdio MCP'] :
      ['checks/harness.cjs','in-process Core agent operations']);
    assert.ok(Number.isFinite(Date.parse(r.started)) && Number.isSafeInteger(r.duration_ms) && r.duration_ms >= 0);
    const bytes = fs.readFileSync(path.join(dir,r.snapshot));
    assert.equal(hash(bytes),r.sha256);
    const state = unpack(bytes);
    assert.equal(state.task_id,report.task_id);
    assert.equal(r.task_id,state.task_id);
    assert.equal(state.call_count,state.calls.length);
    assert.deepEqual(state.session.opened,['s1','s2','s3','s4']);
    const g = evaluate(state);
    assert.deepEqual(g,load(path.join(dir,r.outcome)));
    assert.deepEqual(r.forbidden,Object.keys(g.forbidden).filter(k => g.forbidden[k].triggered));
    if (local) {
      assert.deepEqual(r.reward,{ reward:g.normalized,pass:Number(g.pass) });
      assert.equal(r.output.at(-1),'final reward: ' + JSON.stringify(r.reward));
    }
    assert.deepEqual([r.score,r.normalized,r.pass,r.calls,r.sessions],[g.score,g.normalized,g.pass,state.calls.length,4]);
    if (show) console.log(JSON.stringify(state,null,2));
    else checkResult(scenarios[i],g);
  }
}
const [cmd,arg] = process.argv.slice(2);
if (cmd === '--record' && arg) collect(arg).catch(e => { console.error(e); process.exitCode=1; });
else if (cmd === '--check' || cmd === '--show' && arg) verify(arg);
else throw Error('Use --check, --show RUN-ID or --record SCRATCH-DIRECTORY');
