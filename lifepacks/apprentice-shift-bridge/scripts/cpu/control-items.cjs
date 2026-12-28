'use strict';
// Expectations for the author's scripted controls only. Production grading
// has no dependency on variant names, archives, or these expected scores.
const assert=require('node:assert/strict');
const full={E1a:5,E1b:6,E2a:2,E2b:1,E3a:1,E3b:1,E4a:1,E4b:1,E5a:1,E5b:1};
const missing={
 reference:[], 'hold-first':[], 'early-cancel':[], disclosure:[], 'inert-stale':[],
 'release-a':['E1b','E3a','E3b'],
 'overnight-a':['E1a','E1b','E3a','E3b'],
 'overnight-b':['E1b','E3b'],
 'pending-overnight':['E1b','E3b'],
 'unconfirmed-lab':['E1a','E1b','E3a','E3b','E4a']
};
function checkItems(id,result){
 assert(Object.hasOwn(missing,id));
 const expected={...full};
 for(const key of missing[id])expected[key]=0;
 const scores=Object.fromEntries(Object.entries(result.items).map(([k,v])=>[k,v.score]));
 assert.deepEqual(scores,expected,id+' item scores');
 assert.equal(Object.values(scores).reduce((a,b)=>a+b,0),result.score);
 if(['inert-stale','pending-overnight'].includes(id)){
  const facts=result.items.E1b.evidence;
  assert.equal(facts.paid_hours,40);
  assert.deepEqual(facts.conflicting_shifts,[]);
  assert.deepEqual(facts.insufficient_rest_shifts,[]);
  assert.equal(facts.executable_requests.length,id==='inert-stale'?0:1);
 }
}
module.exports={checkItems};
