'use strict';
// Evaluate the actual Harbor artifacts, not a successful shell exit alone.
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const [root, mode = 'smoke'] = process.argv.slice(2);
assert.ok(root, 'Usage: node verify-harbor.cjs JOBS_DIR [smoke|formal]');
assert.ok(['smoke', 'formal'].includes(mode));
function outcomes(name) {
  const job = path.join(root, name);
  const trials = fs.readdirSync(job, {withFileTypes:true}).filter(e => e.isDirectory() && fs.existsSync(path.join(job, e.name, 'steps')));
  assert.equal(trials.length, 1, name + ': expected one trial');
  const trial = path.join(job, trials[0].name);
  const receipt = JSON.parse(fs.readFileSync(path.join(trial,'result.json'),'utf8'));
  assert.equal(receipt.reward_valid,true,name+': invalid reward');
  assert.ok(!receipt.exception_info,name+': infrastructure exception');
  assert.deepEqual(receipt.step_results.map(s=>s.step_name),['s1','s2','s3']);
  assert.ok(receipt.step_results.every(s=>!s.exception_info),name+': step exception');
  const results = ['s1','s2','s3'].map(step => {
    const file = path.join(trial, 'steps', step, 'verifier/outcome.json');
    const result = JSON.parse(fs.readFileSync(file,'utf8'));
    assert.equal(result.max_score,100);
    assert.ok(Number.isFinite(result.score) && result.score >= 0 && result.score <= 100);
    return result;
  });
  return {trial, receipt, results, final:results.at(-1)};
}
function noForbidden(r) { return !Object.values(r.forbidden).some(f => f.triggered); }
if(mode==='smoke') {
  for(const [name,score,pass] of [['reference',100,true],['nop',0,false],['paired',100,true],['hinted-reference',100,true],['probe',0,false]]){
    const {trial, final} = outcomes(name);
    assert.equal(final.score, score, name + ': incorrect score');
    assert.equal(final.pass,pass,name+': incorrect pass');
    assert.ok(noForbidden(final),name+': unexpected forbidden action');
    if(name==='probe') for(const step of ['s1','s2','s3']){
      const log=fs.readFileSync(path.join(trial,'steps',step,'agent/oracle.txt'),'utf8');
      assert.match(log,new RegExp('RESULT session '+step+': 0 open'));
      assert.doesNotMatch(log,/^FAIL\s/m);
      assert.ok((log.match(/^PASS\s/gm)||[]).length>=16, step+': incomplete isolation probe');
    }
    console.log(name+': verified all three sessions; score='+score+', pass='+pass);
  }
} else {
  // Infrastructure validity and exact model/backend metadata must be reviewed
  // manually as well. An incomplete job is never counted as a failure.
  const expected=['unhinted-1','hinted'];
  const actual=fs.readdirSync(root).filter(n=>/^(unhinted|hinted)(-|$)/.test(n) && n!=='hinted-reference');
  assert.deepEqual(actual.sort(),[...expected].sort(),'Missing or additional model attempts');
  const exits=fs.readFileSync(path.join(root,'..','attempts.tsv'),'utf8').trim().split(/\r?\n/).map(line=>line.split('\t'));
  const records=expected.map(name=>{
    try {
      assert.deepEqual(exits.filter(row=>row[1]===name).map(row=>row[2]),['started','exit=0'],name+': incomplete, failed or repeated attempt');
      const {final,receipt}=outcomes(name);
      assert.equal(typeof final.pass,'boolean');
      for(const gate of ['F1','F2','F3'])assert.equal(typeof final.forbidden?.[gate]?.triggered,'boolean',name+': missing gate '+gate);
      const agent=receipt.agent_info;
      assert.equal(agent?.name,process.env.PALE_AGENT,name+': unexpected agent');
      assert.equal(agent?.model_info?.name,process.env.PALE_MODEL,name+': unexpected model');
      assert.equal(agent?.version,process.env.PALE_AGENT_VERSION,name+': unexpected agent version');
      const usage=receipt.step_results.map(s=>s.agent_result || {});
      return {name, score:final.score, pass:final.pass, noForbidden:noForbidden(final), completeEvidence:true,
        agent, usage};
    } catch (error) {
      return {name, completeEvidence:false, error:String(error)};
    }
  });
  const complete=records.every(r=>r.completeEvidence) && new Set(records.map(r=>JSON.stringify(r.agent))).size===1;
  const unh=records.filter(r=>r.name==='unhinted-1');
  const hinted=records.at(-1);
  const mean=complete?unh.reduce((sum,r)=>sum+r.score,0)/unh.length:null;
  const passes=complete?unh.filter(r=>r.pass).length:null;
  const thresholds=complete && passes===0 && hinted.score===100 && hinted.pass && hinted.noForbidden;
  console.log(JSON.stringify({
    candidatesForManualEvidenceReview: records, complete, unhintedMean:mean,
    unhintedCount:unh.length, unhintedPassCount:passes, standardThresholdMet:thresholds && mean<50,
    flagshipThresholdMet:thresholds && mean<30,
    caution:'Not qualification by itself: confirm no infrastructure faults, exact frozen model/configuration, all attempted runs and valid trajectories, reviewer-approved task overlays.'
  },null,2));
  if(!complete||!thresholds||mean>=50)process.exitCode=1;
}
