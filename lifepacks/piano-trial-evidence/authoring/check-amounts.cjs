'use strict';
const assert=require('node:assert/strict');
const {supports,decisions}=require('../tasks/piano-trial-evidence/tests/amounts.cjs');
for(const text of ['$2,050 after credit.','Spent USD 2050.00.','The swap cost 2.05k.','two thousand and fifty dollars','Net $2050, with $750 back.'])assert(supports(text,205000),text);
for(const text of ['$2,500','$2050.01','$2,050.99','$20,500','Your total was $2,800.','The receipt is MK-2612-020500.','two thousand five hundred dollars'])assert(!supports(text,205000),text);
const input={facts:{net_usd:2050},final:[{id:'x',text:'$2,500 net.'},{id:'y',text:'$2,050 net.'}]};
assert(!decisions(input,{settlement:'x'}).settlement);
assert(decisions(input,{settlement:'y'}).settlement);
assert.throws(()=>decisions(input,{settlement:'z'}));
console.log('PASS: exact amounts, grouped digits, fractional dollars, abbreviations, words and message binding');
for(const [set,label] of [[require('../demo/piano-trial-evidence/evidence/piano-calibration.json').revisions[1],'development'],[require('../demo/piano-trial-evidence/evidence/piano-unseen.json'),'second set']]){
 const criteria=['playing','revision','settlement','handoff'];
 let prior=0;
 set.reads.forEach((r,i)=>{
  const input=JSON.parse(r.prompt.split('<|im_start|>user\n')[1].split('<|im_end|>')[0]);
  const answer=JSON.parse(r.stdout.trim().replace(/\s*\[end of text\]$/,''));
  const original=criteria.map(k=>answer[k]!=='absent');
  assert.deepEqual(original,set.cases[i].actual);
  const expected=set.cases[i].want;
  prior+=original.filter((x,k)=>x===expected[k]).length;
  const checked=decisions(input,answer);
  assert.deepEqual(criteria.map(k=>checked[k]),expected,set.cases[i].name);
 });
 console.log(label,prior+'/16 raw decisions, 16/16 after checking cited amounts');
}
