'use strict';
// Export only task identity, state digests and rewards, excluding runner configuration.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {grade,material,digest}=require('../tasks/apprentice-shift-bridge/tests/test_outcomes.cjs');
const read=file=>JSON.parse(fs.readFileSync(file));
const sha=file=>require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const args=process.argv.slice(2);
const revised=args[0]==='--revised';
if(revised)args.shift();
assert([0,2].includes(args.length));
const [auditFile,trial]=args;
const folder=path.resolve(__dirname,'../demo/apprentice-shift-bridge/evidence');
const evidence=path.join(folder,revised?'cpu-revised-silent.json':'silent-control.json');
const setup=revised?read(auditFile||path.join(folder,'cpu-preflight.json')):null;
if(revised)require('./cpu/preflight.cjs').check(setup);
function extract(){
  const audit=revised?setup.pair:read(auditFile);
  assert(audit.passed);
  const result=read(path.join(trial,'result.json'));
  assert.equal(result.trial_name,path.basename(trial));
  assert.equal(result.task_name,'pale/apprentice-shift-bridge');
  assert.equal(result.agent_info.name,'nop');
  assert.equal(result.exception_info,null);
  assert.equal(result.reward_valid,true);
  assert.equal(result.step_results.length,4);
  const rows=[];
  for(const session of ['s1','s2','s3','s4']){
    const dir=path.join(trial,'steps',session);
    const s=read(path.join(dir,'artifacts/pale-state.json'));
    const verifier=f=>read(path.join(dir,'verifier',f+'.json'));
    assert.equal(s.session.id,session);
    assert.deepEqual(verifier('state'),s);
    const r=grade(s);
    assert.equal(r.score,0);
    assert.equal(r.forbidden.F2.status,'no_communication');
    const reward=verifier('reward');
    assert.deepEqual(verifier('judge-execution'),session==='s4'?
      {status:'not_needed'}:{status:'deferred_until_final_session',session});
    assert.deepEqual(reward,{rubric_score:r.normalized_score,full_pass:0,grading_complete:Number(r.complete)});
    assert.deepEqual(verifier('semantic-input'),material(s));
    rows.push({session,at:s.session.at,evidence_sha256:digest(material(s)),reward});
  }
  assert.deepEqual(result.verifier_result.rewards,rows.at(-1).reward);
  return {scope:'Four-step Harbor no-op, no inference',trial:result.trial_name,started_at:result.started_at,
    finished_at:result.finished_at,task_checksum:result.task_checksum,rows,
    paired_files:audit.shared_file_count,shared_files_sha256:audit.shared_files_sha256};
}
const report=trial?extract():read(evidence);
assert.deepEqual(report.rows.map(r=>r.session),['s1','s2','s3','s4']);
for(const [i,row] of report.rows.entries()){
  assert.deepEqual(row.reward,{rubric_score:0,full_pass:0,grading_complete:Number(i===3)});
}
if(revised){
  assert.equal(report.task_checksum,setup.install.checksum);
  assert.notEqual(report.trial,setup.install.trial);
  assert.equal(report.paired_files,setup.pair.shared_file_count);
  assert.deepEqual(report.rows,read(path.join(folder,'silent-control.json')).rows);
  for(const file of ['cpu-judge.cjs','test_outcomes.cjs','schedule.cjs','semantic-judge.cjs']){
    const key='tests/'+file;
    assert.equal(report.shared_files_sha256[key],setup.pair.shared_files_sha256[key],key);
  }
}
for(const file of ['schedule.cjs','test_outcomes.cjs','semantic-judge.cjs']){
  if(revised&&file==='test_outcomes.cjs')continue;
  assert.equal(report.shared_files_sha256['tests/'+file],sha(path.resolve(__dirname,'../tasks/apprentice-shift-bridge/tests',file)));
}
if(trial){
  const {shared_files_sha256,...info}=report;
  info.shared_files_sha256=Object.fromEntries([...(revised?['cpu-judge.cjs']:[]),'schedule.cjs','test_outcomes.cjs','semantic-judge.cjs'].map(f=>['tests/'+f,shared_files_sha256['tests/'+f]]));
  console.log(JSON.stringify(info,null,2));
}else console.log('Archived rewards and grading file hashes match.');
