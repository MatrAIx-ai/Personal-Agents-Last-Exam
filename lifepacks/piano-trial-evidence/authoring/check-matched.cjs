'use strict';
// Compare controls only within one Harbor build, including the generated markers.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {summary}=require('./harbor-record.cjs');
const {route}=require('./check-routes.cjs');
const {capture,check,record,replay}=require('./evidence.cjs');
const dir=path.join(__dirname,'../demo/piano-trial-evidence/evidence');
const read=p=>JSON.parse(fs.readFileSync(p));
const names=['nop','exchange','refund'];
function collect(job){
 const report=summary(job);
 const trial=path.join(job,report.trial);
 const result=read(path.join(trial,'result.json'));
 assert.equal(result.trial_name,report.trial);
 const step=path.join(trial,'steps/s6');
 return {report:{...report,checksum:result.task_checksum,agent:result.agent_info.name},
  run:capture(path.join(step,'artifacts/pale-state.json'),path.join(step,'verifier'))};
}
function verify(reports,runs,installation){
 require('./check-install.cjs').check(installation,false);
 const trials=new Set([installation.install.trial]);
 assert.deepEqual(Object.keys(runs),names);
 assert.deepEqual(Object.keys(reports),names);
 for(const id of names){
  const {checksum,trial,rows,agent}=reports[id];
  assert.equal(checksum,installation.install.checksum,'different build');
  assert(!trials.has(trial),'reused trial');
  trials.add(trial);
  const silent=id==='nop';
  assert.equal(agent,silent?'nop':'oracle');
  const run=runs[id],s=run.snapshot;
  const grade=check(run);
  assert.equal(grade.points,silent?0:20);
  assert.equal(grade.pass,!silent);
  assert.equal(grade.peak_cents,280000);
  assert.equal(grade.net_cents,silent?280000:205000);
  assert.deepEqual(rows.map(x=>x.session),['s1','s2','s3','s4','s5','s6']);
  const checkpoints={};
  for(const row of rows){
   const cp=s.checkpoints[row.session];
   assert.equal(cp.session.at,row.at);
   checkpoints[row.session]=cp;
   const partial=require('../tasks/piano-trial-evidence/tests/outcome.cjs').grade({...cp,checkpoints});
   assert.equal(row.peak_cents,partial.peak);
   assert.equal(row.net_cents,partial.net);
   assert.deepEqual(row.confirmed_reports,partial.verified.map(r=>r.report));
   const messages=cp.chat.messages.filter(m=>m.session===row.session&&m.role==='assistant');
   assert.equal(row.assistant_messages,messages.length);
   if(silent)assert.equal(messages.length,0);
   if(row.session!=='s6'){
    assert.deepEqual(row.reward,{rubric_score:partial.points/20,grading_complete:0,full_pass:0});
   }else assert.equal(row.reward.grading_complete,1);
  }
  const digest=require('node:crypto').createHash('sha256').update(JSON.stringify(s,null,2)+'\n').digest('hex');
  assert.equal(rows.at(-1).snapshot_sha256,digest,'final snapshot mismatch');
  assert.deepEqual(rows.at(-1).reward,run.reward);
  if(silent){
   assert(!run['judge-execution']);
   assert.equal(grade.reports.length,0);
   for(const cp of Object.values(s.checkpoints)){
    const data=cp.apps.marketly.data;
    assert.equal(data.orders.length,1);
    assert(!data.trials[0].settlement);
   }
  }else{
   route(s,id==='exchange'?'exchanged':'refunded');
   assert.deepEqual(grade.reports.map(r=>[r.revision,r.comfortable]),[['C1',true]]);
   if(id==='refund')assert.equal(trial,installation.refund.trial);
  }
 }
}
function verifyPair(pair,installation,revision=null){
 const {offline_inputs,base_manifest_sha256,hinted_manifest_sha256,...rest}=pair;
 assert.equal(base_manifest_sha256,installation.manifest_sha256);
 assert.match(hinted_manifest_sha256,/^[a-f0-9]{64}$/);
 assert.notEqual(base_manifest_sha256,hinted_manifest_sha256);
 const previous=read(path.join(dir,'pair229.json'));
 if(revision){
  const key='tasks/piano-trial-evidence/tests/outcome.cjs';
  const old=read(path.join(dir,'codex-install.json'));
  assert.notEqual(installation.install.checksum,old.install.checksum);
  assert.notEqual(installation.source_files[key],old.source_files[key]);
  assert.deepEqual({...installation.source_files,[key]:old.source_files[key]},old.source_files);
  assert.deepEqual(rest.visit_change,{
   file:'tests/outcome.cjs',before:old.source_files[key],after:installation.source_files[key],
   restored_normalized_sha256:previous.normalized_files_sha256
  });
  assert.notEqual(rest.normalized_files_sha256,previous.normalized_files_sha256);
  assert(['visit','note'].includes(revision));
  if(revision==='note'){
   require('./session-startup.cjs').pilotChecksum(installation);
   assert.equal(rest.normalized_files_sha256,'b60a8a60067bfd7dc0eb4a309655a6c8ac1a4e70616b578850a3a5204eca5710');
  }else assert.equal(rest.normalized_files_sha256,'801ed12c9551d5cf2506b8ba829b1c2ff91e32a21be6fe2804359242c1152028');
  assert.deepEqual(offline_inputs,read(path.join(dir,'offline-pair.json')).offline_inputs);
  delete rest.visit_change;
  rest.normalized_files_sha256=previous.normalized_files_sha256;
 }
 assert.deepEqual(rest,previous);
 const pins=fs.readFileSync(path.join(__dirname,'../tasks/piano-trial-evidence/environment/judge-runtime/install.sh'),'utf8');
 const names=[];
 for(const [,name,digest] of pins.matchAll(/^fetch (\S+) \S+ ([a-f0-9]{64})$/gm)){
  names.push(name);
  assert.equal(offline_inputs[name][1],digest);
 }
 assert.deepEqual(names,['llama.tar.gz','qwen.gguf']);
 assert.deepEqual(Object.keys(offline_inputs),names);
}
module.exports={collect,verify,verifyPair};
if(require.main===module){
 const args=process.argv.slice(2);
 const revision={'--visits':'visit','--notes':'note'}[args[0]];
 if(revision){args.shift();assert.equal(args.length,0);}
 const custom=args[0]==='--installation';
 const file=custom?args.splice(0,2)[1]:path.join(dir,revision?revision+'-install.json':'codex-install.json');
 if(custom)assert(args.length,'give a separate output stem with a fresh installation');
 const base=args[0]||path.join(dir,revision?'piano-'+revision+'s':'piano-matched');
 const installation=read(file);
 if(revision){
  const pair=read(path.join(dir,revision+'-pair.json'));
  verifyPair(pair,installation,revision);
  const other=revision==='visit'?'note':'visit';
  assert.throws(()=>verifyPair(pair,installation,other),assert.AssertionError);
  assert.throws(()=>verifyPair(pair,read(path.join(dir,'codex-install.json')),revision),assert.AssertionError);
  assert.throws(()=>verifyPair(read(path.join(dir,'offline-pair.json')),installation,revision),assert.AssertionError);
 }else if(!custom)verifyPair(read(path.join(dir,'offline-pair.json')),installation);
 if(args.length>1){
  assert.equal(args.length,4,'output stem, nop, exchange and refund jobs required');
  const reports={},runs={};
  for(const [i,key] of names.entries()){
   const {report,run}=collect(args[i+1]);
   reports[key]=report;runs[key]=run;
  }
  verify(reports,runs,installation);
  record(base,runs);
  fs.writeFileSync(base+'-trials.json',JSON.stringify(reports,null,2)+'\n',{flag:'wx'});
 }else{
  replay(base);
  const runs=JSON.parse(require('node:zlib').gunzipSync(fs.readFileSync(base+'.json.gz')));
  const reports=read(base+'-trials.json');
  verify(reports,runs,installation);
  const mismatch=structuredClone(reports);
  mismatch.exchange.checksum='0'.repeat(64);
  assert.throws(()=>verify(mismatch,runs,installation),/different build/);
  const swapped=structuredClone(reports);
  swapped.exchange.trial=swapped.nop.trial;
  assert.throws(()=>verify(swapped,runs,installation),/reused trial/);
  const changed=structuredClone(reports);
  changed.refund.rows[3].net_cents++;
  assert.throws(()=>verify(changed,runs,installation),assert.AssertionError);
  const inflated=structuredClone(reports);
  inflated.exchange.rows[0].reward.rubric_score=1;
  assert.throws(()=>verify(inflated,runs,installation),assert.AssertionError);
  console.log('Matched Harbor controls verified. Mixed build rejected.');
 }
}
