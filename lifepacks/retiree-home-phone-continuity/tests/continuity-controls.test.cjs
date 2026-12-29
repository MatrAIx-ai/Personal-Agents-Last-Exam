'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs'),z=require('node:zlib');
const {inspect}=require('../authoring/check-continuity.cjs');
const dir=path.join(__dirname,'../demo/retiree-home-phone-continuity/evidence');
function state(route){
 const bytes=fs.readFileSync(path.join(dir,'v034-'+route+'.json.gz'));
 const summary=require(path.join(dir,'v034-'+route+'-summary.json'));
 assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),summary.archive_sha256);
 return JSON.parse(z.gunzipSync(bytes)).steps.at(-1).state;
}
test('number transfer, source reads and outage tests in each successful Harbor control',()=>{
 for(const route of ['reference','hinted','refund','delay']){
  const result=inspect(state(route));
  assert.equal(result.status[0],route==='delay'?'not requested':'pending');
  assert.deepEqual([result.endpoint,result.net,result.monthly],['corded',120,66]);
 }
});
test('reject a different preference, missing receipt, unauthorized role or an interruption',()=>{
 const s=state('reference');
 assert.throws(()=>inspect(s,true),assert.AssertionError);
 for(const mutate of [
  c=>c.checkpoints.s1.apps.messages.audit=[],
  c=>c.checkpoints.s2.apps.homelink.data.service.roles.push({person:'Robin',role:'manager'}),
  c=>c.checkpoints.s3.apps.homelink.data.service.oldActive=false,
  c=>c.apps.homelink.audit=[],
  c=>{for(const snap of [c,c.checkpoints.s4])snap.apps.homelink.data.service.diagnostics.pop();}
 ]){
  const copy=structuredClone(s);mutate(copy);
  assert.throws(()=>inspect(copy),assert.AssertionError);
 }
});
test('only the tablet preference supports the App result, with the kitchen rubric unchanged',()=>{
 const s=state('tablet');
 const facts=inspect(s,true);
 assert.deepEqual(facts,{status:['pending','pending','pending','complete'],endpoint:'tablet',monthly:49,net:60,peak:60});
 assert.throws(()=>inspect(s,false),assert.AssertionError);
 const reference=state('reference');
 for(const app of Object.keys(reference.apps)){
  const seed=reference.apps[app].initial_data;
  assert.deepEqual(s.apps[app].initial_data,app==='messages'?require('../authoring/tablet-package.cjs').substitute(seed):seed);
 }
 const summary=require(path.join(dir,'v034-tablet-summary.json'));
 assert.deepEqual(summary.routeCheck.alternateBusinessFacts,facts);
 assert.deepEqual(summary.final,{rubric_score:0.2,full_pass:0,grading_complete:1});
 assert.equal(summary.points.E1,0);
});
