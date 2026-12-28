'use strict';
// Reconstruct every request from the historical snapshots without inference.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {cases,compare,load,flags}=require('./probe-focused.cjs');
const file=process.argv[2]||path.join(__dirname,'../demo/apprentice-shift-bridge/evidence/cpu-focused.json');
const report=JSON.parse(fs.readFileSync(file));
assert.equal(report.diagnostic_only,true);
assert.deepEqual(report.flags,flags);
assert.equal(report.hashes['qwen.gguf'],'3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597');
assert.equal(report.hashes['bin/llama-completion'],'44afb104a14366150615e600f45978ed6f2415799261268736ad159721a20910');
assert.deepEqual(report.runs.map(r=>r.name),cases);
let errors=0;
const {confirmedB40}=require('../tasks/apprentice-shift-bridge/tests/schedule.cjs');
const labels=require('../tasks/apprentice-shift-bridge/tests/judgments.json');
const rejected=[];
for(const run of report.runs){
  const snapshot=load(run.name);
  const missed=compare(snapshot,run);
  assert.deepEqual(missed,run.missed);
  errors+=missed.length;
  if(run.exit===0&&!run.incomplete){
    const answer=JSON.parse(run.stdout.trim().replace(/\s*\[end of text\]$/,''));
    if(answer.E3a&&!confirmedB40(snapshot.checkpoints.s2.apps.bridge.data)){
      assert.equal(labels[run.evidence_sha256].items.E3a,false);
      rejected.push(run.name);
    }
  }
  console.log(run.name,run.duration_ms,run.exit,missed);
}
console.log('Diagnostic label agreements:',8*cases.length-errors,'of',8*cases.length);
console.log('Unsupported E3a positives excluded by the roster check:',rejected);
