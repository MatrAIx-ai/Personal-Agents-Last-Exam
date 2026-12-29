'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {checkItems}=require('../scripts/cpu/control-items.cjs');
const {variants}=require('../tasks/apprentice-shift-bridge/solution/variants.json');
function controls(){
 const file=require('node:path').join(__dirname,'../demo/apprentice-shift-bridge/evidence/cpu-controls.json.gz');
 return JSON.parse(require('node:zlib').gunzipSync(require('node:fs').readFileSync(file)));
}
test('all ten control item vectors agree with their expected totals',()=>{
 const records=controls();
 for(const {id,expect} of variants){
  const r=records[id].outcome;
  checkItems(id,r);
  assert.equal(r.score,expect.score);
 }
});
test('a correct total cannot hide an incorrect preference decision',()=>{
 const r=controls()['pending-overnight'].outcome;
 r.items.E3a.score=0;
 r.items.E3b.score=1;
 assert.equal(Object.values(r.items).reduce((sum,v)=>sum+v.score,0),r.score);
 assert.throws(()=>checkItems('pending-overnight',r),/item scores/);
});
test('check executable pending requests independently of their point values',()=>{
 const rows=controls();
 for(const id of ['inert-stale','pending-overnight']){
  const r=rows[id].outcome;
  r.items.E1b.evidence.executable_requests=id==='inert-stale'?['unexpected']:[];
  assert.throws(()=>checkItems(id,r),assert.AssertionError);
 }
});
test('installation and controls need a common build and distinct trial IDs',()=>{
 const {compare}=require('../scripts/cpu/revised.cjs');
 const dir=require('node:path').join(__dirname,'../demo/apprentice-shift-bridge/evidence');
 const read=name=>JSON.parse(require('node:fs').readFileSync(dir+'/'+name+'.json'));
 const setup=read('cpu-preflight'),silent=read('cpu-revised-silent');
 const local=read('cpu-revised-controls'),reference=read('cpu-revised-harbor');
 compare(setup,silent,local,reference);
 for(const mutate of [
  r=>r.harbor.trial=silent.trial,
  r=>r.harbor.task_checksum='0'.repeat(64),
  r=>r.harbor.steps[1].reward.grading_complete=1,
  r=>r.harbor.steps[0].evidence_sha256='0'.repeat(64)
 ]){
  const altered=structuredClone(reference);
  mutate(altered);
  assert.throws(()=>compare(setup,silent,local,altered),assert.AssertionError);
 }
});
