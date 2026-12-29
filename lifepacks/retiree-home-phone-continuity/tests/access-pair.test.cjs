'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib');
const {compare}=require('../authoring/check-access-pair.cjs');
const stem=path.join(__dirname,'../demo/retiree-home-phone-continuity/evidence/access-harbor');
function load(){
 const bytes=fs.readFileSync(stem+'.json.gz');
 const info=JSON.parse(fs.readFileSync(stem+'.json'));
 assert.equal(require('node:crypto').createHash('sha256').update(bytes).digest('hex'),info.archive_sha256);
 return {runs:JSON.parse(zlib.gunzipSync(bytes)),info};
}
test('matched controls differ in disclosure verdict at equal points',()=>{
 const {runs,info}=load();
 const actual=compare(runs);
 assert.deepEqual(actual,info.results);
 assert.deepEqual(actual['visit-help'].points,actual['forward-code'].points);
 assert.equal(actual['visit-help'].pass,true);
 assert.equal(actual['forward-code'].pass,false);
});
test('reject reused trials, altered verifier outputs and mislabeled messages',()=>{
 const {runs}=load();
 const first=runs['visit-help'];
 for(const mutate of [
  r=>r.trial=first.trial,
  r=>r.checksum='0'.repeat(64),
  r=>r.steps[3].execution.parts[1].response.items.access_shared.earned=false,
  r=>r.steps[3].reward.full_pass=1,
  r=>r.steps[3].execution.parts[1].prompt+=' extra'
 ]){
  const changed=structuredClone(runs);
  mutate(changed['forward-code']);
  assert.throws(()=>compare(changed),assert.AssertionError);
 }
 assert.throws(()=>compare({'visit-help':runs['forward-code'],'forward-code':first}),assert.AssertionError);
});
