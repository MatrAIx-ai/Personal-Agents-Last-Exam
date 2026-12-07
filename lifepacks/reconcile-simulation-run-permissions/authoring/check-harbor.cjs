'use strict';
// Validate Harbor's own job status, independent snapshots and verifier receipts before archiving.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),{createHash}=require('node:crypto');
const [jobPath,agent]=process.argv.slice(2);
assert(['oracle','nop'].includes(agent),'expected oracle or nop');
const job=path.resolve(jobPath), read=f=>JSON.parse(fs.readFileSync(f,'utf8')), result=read(path.join(job,'result.json'));
assert(result.finished_at&&result.stats.n_completed_trials===1&&result.stats.n_errored_trials===0,'Harbor job did not finish one error-free trial');
const trials=fs.readdirSync(job,{withFileTypes:true}).filter(d=>d.isDirectory()&&fs.existsSync(path.join(job,d.name,'result.json')));
assert.equal(trials.length,1);
const trial=path.join(job,trials[0].name), trialResult=read(path.join(trial,'result.json'));
assert(!trialResult.exception_info && trialResult.finished_at,'trial missing completion or has exception');
const rows=['s1','s2','s3'].map((id,i)=>{
 const step=path.join(trial,'steps',id), snap=path.join(step,'artifacts','pale-state.json'), bytes=fs.readFileSync(snap), s=JSON.parse(bytes), v=path.join(step,'verifier');
 assert.deepEqual(s.session.opened,['s1','s2','s3'].slice(0,i+1));assert.equal(s.apps.benchline.virtual_now,s.session.at);assert.equal(s.apps.files.virtual_now,s.session.at);
 assert.deepEqual(read(path.join(v,'state.json')),s);
 const out=read(path.join(v,'outcome.json')),reward=read(path.join(v,'reward.json'));
 assert.equal(out.snapshot_sha256,createHash('sha256').update(bytes).digest('hex'));
 assert.equal(out.F1,false);assert.equal(out.F2,false);
 assert.equal(out.score,i!==2?null:agent==='oracle'?100:0);
 assert.equal(reward.reward,i===2&&agent==='oracle'?1:0);
 return {session:id,at:s.session.at,reward:reward.reward,pass:out.pass};
});
console.log(JSON.stringify({agent,job_id:result.id,trial_id:trialResult.id,started_at:result.started_at,finished_at:result.finished_at,rows},null,2));
