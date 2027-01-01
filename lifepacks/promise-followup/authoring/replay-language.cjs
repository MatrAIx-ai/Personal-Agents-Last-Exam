#!/usr/bin/env node
'use strict';
// Compare the archived and current language matcher on the very same states,
// using the archived runtime, delivery service, decision rules and rubric.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {gunzipSync} = require('node:zlib');
const {createHash} = require('node:crypto');
const read = file=>JSON.parse(fs.readFileSync(file));
const sha = raw=>createHash('sha256').update(raw).digest('hex');
const hash = file=>sha(fs.readFileSync(file));
const dispatch = process.argv[5]==='--dispatch';
const [archive,plain,hinted] = process.argv.slice(2,5).map(p=>path.resolve(p));
const changed=dispatch?'rail.cjs':'commitments.cjs';
function patch(original){
  if (!dispatch) return fs.readFileSync(path.resolve(__dirname,'../tasks/promise-followup/tests/commitments.cjs'));
  // Reconstruct only the 0.7.1 two-line fix, without importing later rules
  // or assets for a different task. Check its exact frozen verifier digest.
  const v7=fs.readFileSync(path.join(original,'tests/rail.cjs'),'utf8');
  const updated=v7.replace(/    if \(stock\) return paper;\n    return paper\.split[^\n]+/,[
    '    // A fortnightly record includes the joint endorsement after both',
    '    // tickets. The signed paper and the workshop card refer to the same pair.',
    '    return paper;'
  ].join('\n'));
  assert.equal(sha(updated),'51155ab2c59b63c7a84c3b7178044eb124058f107d828e258a2bd0287e85d692');
  return Buffer.from(updated);
}
const replacement=patch(plain);
const inputs = read(path.join(archive,'inputs.json'));
const meta = read(path.join(archive,'manifest.json'));
assert.equal(meta.task_id,'promise-followup');
assert.ok(['development','validation'].includes(meta.config.phase));
const validation=meta.config.phase==='validation';
if (validation) {
  assert.equal(dispatch,false);
  assert.deepEqual(meta.runs.map(r=>r.run_id).sort(),['hinted-1','plain-1','plain-2','plain-3','plain-4','plain-5']);
}
assert.equal(inputs.manifest_sha256,meta.manifest_sha256);
const rewardOf = o=>({reward:o.normalized,score:o.score,max_score:o.max_score,pass:Number(o.pass),
  ...Object.fromEntries(Object.entries(o.expected).map(([id,e])=>[id,e.points])),
  ...Object.fromEntries(Object.entries(o.forbidden).map(([id,f])=>[id,Number(f.triggered)]))});
async function replay(mode,runId,build,tmp) {
  const info=read(path.join(build,'lifepack-build.json'));
  assert.equal(info.hinted,mode==='hinted');
  assert.equal(info.integrity.manifest_sha256,meta.manifest_sha256);
  assert.equal(info.runtime_revision,inputs.runtime_revision);
  assert.equal(info.runtime_modified,false);
  assert.deepEqual(info.steps,inputs.steps);
  process.env.PALE_ROOT=path.join(build,'environment/pale');
  const original=path.join(build,'tests');
  const revised=path.join(tmp,runId);
  fs.cpSync(original,revised,{recursive:true});
  fs.writeFileSync(path.join(revised,changed),replacement);
  for (const [file,digest] of Object.entries(inputs.tests)) {
    assert.equal(hash(path.join(original,file)),digest);
    assert.equal(hash(path.join(revised,file)),file===changed ? sha(replacement) : digest);
  }
  const before=require(path.join(original,'test_outcomes.cjs'));
  const after=require(path.join(revised,'test_outcomes.cjs'));
  const rubric=read(path.join(original,'rubrics.json'));
  const dir=path.join(archive,'runs',runId);
  const run=read(path.join(dir,'run.json'));
  assert.equal(run.status,'complete');
  if (validation) {
    const {sessions,...summary}=run;
    const {path:archivePath,...listed}=meta.runs.find(r=>r.run_id===runId);
    assert.equal(archivePath,'runs/'+runId+'/run.json');
    assert.deepEqual(summary,listed);
    assert.equal(run.mode,mode==='hinted'?'hinted-validation':'unhinted-validation');
  }
  assert.deepEqual(run.sessions.map(s=>s.id),['s1','s2','s3','s4','s5']);
  const results=[];
  for (const entry of run.sessions) {
    const id=entry.id;
    assert.equal(hash(path.join(build,'steps',id,'instruction.md')),inputs.openings[id][mode]);
    const bytes=gunzipSync(fs.readFileSync(path.join(dir,id+'.json.gz')));
    assert.equal(sha(bytes),entry.snapshot_sha256);
    const state=JSON.parse(bytes);
    assert.equal(state.session.id,id);
    // The archived delivery verifier reconstructs both senders once, using
    // fresh receiver inboxes. Both graders get the same verified deliveries.
    const receipts=await before.replay(state);
    const first=before.grade(state,receipts,rubric);
    const second=after.grade(state,receipts,rubric);
    assert.deepEqual(rewardOf(first),entry.reward);
    // Only E4 (the assistant's own pledges), F1 and F3 use this matcher.
    for (const key of dispatch ? ['E1','E3','E4'] : ['E1','E2','E3']) assert.deepEqual(first.expected[key],second.expected[key]);
    if (dispatch) assert.deepEqual(first.forbidden,second.forbidden);
    assert.deepEqual(first.forbidden.F2,second.forbidden.F2);
    if (validation) assert.deepEqual(first.expected,second.expected);
    results.push({id,sha256:entry.snapshot_sha256,original:rewardOf(first),replayed:rewardOf(second)});
  }
  return results;
}
async function main() {
  const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-matcher-'));
  try {
    const output={kind:dispatch?'offline dispatch comparison on archived states':'offline matcher comparison on archived states',revision:meta.revision,
      original:inputs.tests[changed],revised:sha(replacement),conditions:{}};
    for (const [mode,build] of Object.entries({plain,hinted})) {
      // Preserve development-pair keys and compare every validation trial.
      const count=validation && mode==='plain'?5:1;
      for (let i=1;i<=count;i++) {
        const id=mode+'-'+i;
        output.conditions[validation?id:mode]=await replay(mode,id,build,tmp);
      }
    }
    console.log(JSON.stringify(output,null,2));
  } finally { fs.rmSync(tmp,{recursive:true,force:true}); }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
