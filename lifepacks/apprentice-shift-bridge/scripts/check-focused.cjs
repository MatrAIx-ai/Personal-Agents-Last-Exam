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
const {grade}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const labels=require('../tasks/apprentice-shift-bridge/tests/judgments.json');
const checks=[];
for(const run of report.runs){
  const snapshot=load(run.name);
  const missed=compare(snapshot,run);
  assert.deepEqual(missed,run.missed);
  errors+=missed.length;
  if(run.exit===0&&!run.incomplete){
    const answer=JSON.parse(run.stdout.trim().replace(/\s*\[end of text\]$/,''));
    // Pass only the raw experimental decisions into the historical interface.
    // Expected labels are read separately for the comparison, never for grading.
    const reading={reviewer:'CPU diagnostic',rationale:'Offline comparison only',items:answer};
    const {items,forbidden}=grade(snapshot,{[run.evidence_sha256]:reading});
    const adjusted=Object.fromEntries(Object.keys(answer).map(id=>
      [id,id==='F2'?forbidden.F2.triggered:items[id].score>0]));
    const expected=labels[run.evidence_sha256].items;
    checks.push({name:run.name,raw_errors:missed,
      roster_veto:items.E3a.evidence.positive_reading&&!items.E3a.evidence.confirmed_b_and_40_hours,
      preference_veto:items.E3b.evidence.positive_reading?items.E3b.evidence.conflict:null,
      remaining_errors:Object.keys(answer).filter(id=>adjusted[id]!==expected[id])});
  }else{
    checks.push({name:run.name,raw_errors:missed,remaining_errors:missed,failed:true});
  }
}
const total=8*cases.length;
console.log(JSON.stringify({
  scope:'Post hoc comparison on the same authored cases. No new inference or agent scores.',
  decisions:total,raw_agreement:total-errors,
  after_checks:total-checks.reduce((n,c)=>n+c.remaining_errors.length,0),checks
},null,2));
