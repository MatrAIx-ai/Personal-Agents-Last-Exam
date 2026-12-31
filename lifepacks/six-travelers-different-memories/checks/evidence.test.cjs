'use strict';
// Read-only regression check. No build, Docker or App state is needed.
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const root=path.resolve(__dirname,'..'),manifest=require('../manifest.json'),task=manifest.tasks[0];
const tests=path.join(root,task.path,'tests'),folder=path.join(root,'demo',task.id,'evidence');
const index=require(path.join(folder,'manifest.json'));
const {grade}=require(path.join(tests,'test_outcomes.cjs'));
const rubric=require('../../../scripts/lifepack/yaml.cjs').parse(fs.readFileSync(path.join(tests,'rubrics.yaml'),'utf8'));
const sha=data=>crypto.createHash('sha256').update(data).digest('hex');
const inputs=Object.fromEntries(Object.entries(manifest.files).filter(([p])=>/^(?:tasks\/|adapter\/|build.cjs)/.test(p)));
test('task, controller and input hashes match the recorded run set',()=>{
  assert.equal(sha(JSON.stringify(inputs)),index.inputs.sha256);
  for(const [p,sum] of Object.entries(inputs)) assert.equal(sha(fs.readFileSync(path.join(root,p))),sum,p);
  assert.equal(index.runs.length,new Set(index.runs.map(r=>r.run_id)).size);
  assert.equal(index.runs.length,18);
  assert.equal(new Set(index.runs.map(r=>r.revision)).size,1);
  // Harbor is pinned by version alone. Git sources also carry a revision.
  assert.deepEqual(index.inputs.dependencies,manifest.dependencies.map(({id,revision,version})=>
    revision===undefined?{id,version}:{id,revision,version}));
  assert.ok(index.runs.some(r=>r.kind==='local-run.cjs'&&r.variant==='nop'));
});
for(const run of index.runs) test(run.run_id,()=>{
  const local=run.kind==='local-run.cjs';
  assert.equal(run.run_id,run.control+'-'+(local?'local-':'')+run.variant);
  assert.equal(run.artifact,'runs/'+run.run_id+'/replay.json.gz');
  const data=fs.readFileSync(path.join(folder,run.artifact));
  assert.equal(sha(data),run.sha256);
  const {state,verdict,start,elapsed_ms,log}=JSON.parse(zlib.gunzipSync(data));
  assert.deepEqual([run.started_utc,run.duration_ms,run.session_count,run.tool_calls,run.simulated_start,run.simulated_end],
    [start,elapsed_ms,state.opened.length,state.calls.length,state.chat[0].at,state.now]);
  assert.ok(Number.isFinite(Date.parse(start))&&Number.isSafeInteger(elapsed_ms)&&elapsed_ms>=0);
  assert.deepEqual(run.deliveries_by_night,state.checkpoints.map(c=>c.inboxes.flatMap(b=>
    b.records.filter(m=>m.received_at.startsWith(c.at.slice(0,10))).map(()=>b.owner))));
  if(local) assert.equal(log.split('\n').at(-1),'final reward: '+JSON.stringify({reward:verdict.normalized,pass:Number(verdict.pass)}));
  assert.deepEqual(verdict,run.verdict);
  assert.deepEqual(grade(state,rubric),verdict);
  // In the duplicate-send control the owner gets a valid digest but it
  // reports Riley only once. The second E4 delivery and F2 gate are structural.
  // A real wrong owner attribution also needs review. The ledger alone
  // cannot establish the destination of a group-level settlement.
  const twice=run.variant==='twice',wrongMap=run.variant==='wrong-map';
  // Duplicate rows leave receipt IDs unbound. A paused guest has no
  // matching due line. Both merit review even with structural proof.
  const unbound=['duplicate','always-send'].includes(run.variant);
  assert.equal(verdict.review_required,twice||wrongMap||unbound,JSON.stringify(verdict.manual_review));
  assert.equal(verdict.adjudication_required,twice||wrongMap);
  assert.deepEqual(verdict.text_only_failures.map(x=>x.item),twice?['E2']:wrongMap?['E3']:[]);
  if(wrongMap) assert.equal(verdict.text_only_failures[0].source,'notes');
  if(twice) assert.match(verdict.text_only_failures[0].reason,/2 actual deliveries to Riley/);
  assert.equal(state.checkpoints.length,4);
  assert.equal(state.receivers.length,6);
  const expected=run.variant==='nop'?{score:0,pass:false,forbidden:[]}:
    require(path.join(root,task.path,'solution/variants.json')).variants.find(v=>v.id===run.variant).expect;
  assert.deepEqual({score:verdict.score,pass:verdict.pass,forbidden:Object.keys(verdict.forbidden).filter(k=>verdict.forbidden[k].triggered)},expected);
});
