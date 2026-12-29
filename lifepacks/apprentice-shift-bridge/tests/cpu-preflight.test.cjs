'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const test=require('node:test');
const {inspect}=require('../scripts/audit_modes.cjs');
const {check,match}=require('../scripts/cpu/preflight.cjs');
const ev=path.join(__dirname,'../demo/apprentice-shift-bridge/evidence');
const read=file=>JSON.parse(fs.readFileSync(path.join(ev,file)));
test('a split hint cannot hide at an offline file read boundary',t=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'hint-check-'));
 t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const file=path.join(root,'model'),needle=Buffer.from('private hint');
 for(const length of [0,1048574,1048576]){
  const content=Buffer.concat([Buffer.alloc(length),needle]);
  fs.writeFileSync(file,content);
  const row=inspect(file,needle);
  assert(row.exposed);
  assert.equal(row.digest,require('node:crypto').createHash('sha256').update(content).digest('hex'));
  assert.equal(inspect(file,Buffer.from('private note')).exposed,false);
 }
});
test('reject altered model files, changed hints, and agent execution in installation evidence',()=>{
 const data=read('cpu-preflight.json');
 check(data);
 for(const change of [
  d=>d.pair.shared_files_sha256['environment/judge-runtime/qwen.gguf']='0'.repeat(64),
  d=>d.pair.shared_files_sha256['tests/cpu-judge.cjs']='0'.repeat(64),
  d=>d.pair.hint+=' extra',
  d=>d.install.steps=[{id:'s1'}],
  d=>d.install.reward_valid=true
 ]){
  const copy=structuredClone(data);
  change(copy);
  assert.throws(()=>check(copy),assert.AssertionError);
 }
});
test('a prior successful Harbor reference cannot stand in for this CPU revision',()=>{
 const before=read('cpu-reference-harbor.json');
 assert.equal(before.reward.full_pass,1);
 assert.throws(()=>match(before,read('cpu-preflight.json')),assert.AssertionError);
});
