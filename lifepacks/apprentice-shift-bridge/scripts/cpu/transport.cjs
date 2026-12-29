'use strict';
// Summarize only fixed-reply transport runs. No tools or inference are triggered here.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {advertised,checkTrace,classify}=require('./pilot-audit.cjs');
const {install}=require('../../demo/apprentice-shift-bridge/evidence/cpu-preflight.json');
const read=f=>JSON.parse(fs.readFileSync(f));
const hash=f=>require('node:crypto').createHash('sha256').update(fs.readFileSync(f)).digest('hex');
function summarize(job){
 const dirs=fs.readdirSync(job).filter(d=>fs.existsSync(path.join(job,d,'result.json')));
 assert.equal(dirs.length,1);
 const root=path.join(job,dirs[0]);
 const r=read(path.join(root,'result.json')),cfg=read(path.join(job,'config.json'));
 assert(r.finished_at);
 assert.equal(r.trial_name,dirs[0]);
 assert.equal(r.task_checksum,install.checksum);
 assert.equal(r.config.agent.model_api_key_name,'PALE_FIXTURE_KEY');
 assert.match(r.config.agent.base_url,/^http:\/\/172\.17\.0\.1:\d+\/v1$/);
 const steps=(r.step_results||[]).map((s,i)=>{
  assert.equal(s.step_name,'s'+(i+1));
  let file=path.join(root,'steps',s.step_name,'agent/trajectory.json');
  if(!fs.existsSync(file)&&r.exception_info&&r.step_results.length===1)
   file=path.join(root,'agent/trajectory.json');
  const t=read(file);
  checkTrace(t,s.agent_result);
  const answers=t.steps.filter(x=>x.source==='agent');
  assert.equal(answers.length,1);
  assert.match(answers[0].message,/^Offline transport check [a-f0-9]{32}\. No action taken\.$/);
  assert.deepEqual([s.agent_result.n_input_tokens,s.agent_result.n_output_tokens],[11,7]);
  return {id:s.step_name,trajectory_sha256:hash(file),advertised:advertised(t)};
 });
 const status=classify(cfg,r);
 if(!r.exception_info){
  assert.equal(status,'endpoint-override');
  assert.equal(steps.length,4);
  assert.equal(new Set(steps.map(s=>s.trajectory_sha256)).size,4);
 }
 return {trial:r.trial_name,checksum:r.task_checksum,adapter:r.config.agent.name,
  exception:r.exception_info?.exception_type||null,classification:status,steps};
}
module.exports={summarize};
if(require.main===module){
 const attempts=process.argv.slice(2).map(summarize);
 assert(attempts.length&&new Set(attempts.map(x=>x.trial)).size===attempts.length);
 console.log(JSON.stringify({scope:'Fixed HTTP replies with synthetic usage. No evaluated Agent model, provider billing or difficulty evidence.',attempts},null,2));
}
