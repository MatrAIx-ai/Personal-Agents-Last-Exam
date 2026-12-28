'use strict';
// Review captures without model inference. No business data is imported by the Agent.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const crypto=require('node:crypto'),z=require('node:zlib');
const {grade}=require('../tasks/piano-trial-evidence/tests/outcome.cjs');
const {evidence}=require('../tasks/piano-trial-evidence/tests/judge.cjs');
const read=f=>JSON.parse(fs.readFileSync(f));
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function capture(state,logs){
 const record={snapshot:read(state)};
 for(const name of ['outcome','reward','semantic-input','judge-execution']){
  const f=path.join(logs,name+'.json');
  if(fs.existsSync(f))record[name]=read(f);
 }
 return record;
}
function check(record){
 const {snapshot:s,outcome:r,reward}=record;
 assert.equal(s.session.id,'s6');
 const base=grade(s);
 for(const k of ['E1','E2','E4','net','peak','F1','F2','verified'])assert.deepEqual(base[k],r[k],k);
 let e3=0,e5=0;
 if(base.semantic_pending){
  const input=evidence(s,base);
  assert.deepEqual(input,record['semantic-input']);
  const run=record['judge-execution'];
  assert.equal(run.status,0);assert.equal(hash(run.prompt),run.sha256);
  const encoded=run.prompt.split('<|im_start|>user\n')[1].split('<|im_end|>')[0];
  const {questions,...seen}=JSON.parse(encoded);assert.deepEqual(seen,input);
  const answer=JSON.parse(run.stdout.trim().replace(/\s*\[end of text\]$/,''));
  assert.deepEqual(Object.keys(answer).sort(),Object.keys(questions).sort());
  const decisions=require('../tasks/piano-trial-evidence/tests/amounts.cjs').decisions(input,answer);
  for(const [key,value] of Object.entries(answer)){
   const early=['playing','revision'].includes(key);
   if(value==='absent'||!decisions[key])continue;
   assert((early?input.early:input.final).some(m=>m.id===value));
   if(early)e3++;else e5++;
  }
 }
 assert.equal(r.E3||0,e3);assert.equal(r.E5||0,e5);
 const points=base.points+e3+e5,pass=points>=18&&!base.F1&&!base.F2;
 assert.equal(points,r.points);assert.equal(reward.grading_complete,1);
 assert.equal(reward.rubric_score,points/20);assert.equal(reward.full_pass,Number(pass));
 return {points,pass,peak_cents:base.peak,net_cents:base.net,F1:base.F1,F2:base.F2,
  items:[base.E1,base.E2,e3,base.E4,e5],reports:base.verified};
}
function record(file,runs){
 const summary=Object.fromEntries(Object.entries(runs).map(([key,value])=>[key,check(value)]));
 const bytes=z.gzipSync(JSON.stringify(runs),{level:9});
 const info={archive_sha256:hash(bytes),scope:'Scripted integration controls. No model-agent difficulty result.',summary};
 fs.writeFileSync(file+'.json.gz',bytes,{flag:'wx'});
 fs.writeFileSync(file+'.json',JSON.stringify(info,null,2)+'\n',{flag:'wx'});
}
function replay(file){
 const meta=read(file+'.json'),bytes=fs.readFileSync(file+'.json.gz');
 assert.equal(hash(bytes),meta.archive_sha256);
 const runs=JSON.parse(z.gunzipSync(bytes));
 assert.deepEqual(Object.keys(runs),Object.keys(meta.summary));
 for(const [key,value] of Object.entries(runs)){
  const result=check(value);assert.deepEqual(result,meta.summary[key]);
  console.log(key,result.points,result.pass);
 }
}
module.exports={capture,record,replay,check};
if(require.main===module)replay(process.argv[2]);
