#!/usr/bin/env node
'use strict';
// Index only complete scripted runs that we can re-grade against this checkout.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),zlib=require('node:zlib');
const assert=require('node:assert/strict');
const pkg=path.resolve(__dirname,'..'),manifest=require('../manifest.json'),task=manifest.tasks[0];
const evidence=path.join(pkg,'demo',task.id,'evidence');
const base=path.resolve('.artifacts/travel');
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const read=f=>JSON.parse(fs.readFileSync(f));
const {grade}=require(path.join(pkg,task.path,'tests/test_outcomes.cjs'));
const rubric=read(path.join(base,'tests/rubrics.json'));
const inputs=Object.fromEntries(Object.entries(manifest.files).filter(([p])=>/^(?:tasks\/|adapter\/|build.cjs)/.test(p)));
for(const [p,sum] of Object.entries(inputs)) assert.equal(hash(fs.readFileSync(path.join(pkg,p))),sum,p);
const report={schema:'trip-evidence/1',task_id:task.id,package_version:manifest.package_version,
  model_evidence:{status:'pending',attempts:0,qualification_batch:'not started',hinted:'not run'},
  harbor:'not run',container_isolation_probe:'not run',scope:'Scripted checks only. No model, API, tokens or inference cost.',
  inputs:{sha256:hash(JSON.stringify(inputs)),selection:'Ordered manifest.files entries under tasks/ and adapter/ plus build.cjs',
    dependencies:manifest.dependencies.map(({id,revision,version})=>({id,revision,version}))},
  settings:{node:process.version,adapter:'trip/1 + harbor-steps 0.2.1',user:'context/user/script.json',grader:'tests/test_outcomes.cjs',budget:'task.toml',seed:'river-v1 deterministic, no random policy'},
  runs:[]};
function collect(control,id) {
  const dir=control==='qualification'?base:base+'-'+control;
  const build=read(path.join(dir,'lifepack-build.json'));
  assert.equal(build.control,control);
  assert.equal(build.hinted,false);
  const data=fs.readFileSync(path.join(dir,'checks',id+'.json.gz'));
  const {state,verdict,start,elapsed_ms}=JSON.parse(zlib.gunzipSync(data));
  assert.deepEqual(grade(state,rubric),verdict);
  const run_id=control+'-'+id,artifact='runs/'+run_id+'/replay.json.gz';
  const output=path.join(evidence,artifact);
  fs.mkdirSync(path.dirname(output),{recursive:true});
  fs.writeFileSync(output,data);
  const inboxes=state.checkpoints.map(c=>c.inboxes.flatMap(b=>b.records.filter(r=>r.received_at.slice(0,10)===c.at.slice(0,10)).map(()=>b.owner)));
  report.runs.push({run_id,kind:id.startsWith('local-')?'local-run.cjs':'scripted integration',control,variant:id.replace(/^local-/,''),revision:build.checkout_revision,
    build_manifest_sha256:build.integrity.manifest_sha256,started_utc:start,duration_ms:elapsed_ms,
    session_count:state.opened.length,simulated_start:state.chat[0].at,simulated_end:state.now,tool_calls:state.calls.length,
    deliveries_by_night:inboxes,hint:false,verdict,artifact,sha256:hash(data)});
}
for(const id of ['local-reference','local-nop','local-reverse','reference','retry','questions','stale','link','duplicate','wrong-map','always-send','always-hold','twice'])
  collect('qualification',id);
for(const control of ['history-b','no-withdrawal','museum','pending','reply']) collect(control,control==='reply'?'questions':'reference');
fs.writeFileSync(path.join(evidence,'manifest.json'),JSON.stringify(report,null,2)+'\n');
console.log('Indexed '+report.runs.length+' scripted runs');
