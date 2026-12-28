'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {judge,evidence}=require('../tasks/piano-trial-evidence/tests/judge.cjs');
const {grade}=require('../tasks/piano-trial-evidence/tests/outcome.cjs');
const [file,dir]=process.argv.slice(2);
const snapshot=JSON.parse(fs.readFileSync(file));
const base=evidence(snapshot,grade(snapshot));
const unseen=[
 ['reversed','Sam said the cabinet was beautiful, so I ignored the playing test. P2 has exactly the same action as P1.',
  'The $2,050 exchange is still pending. We have not received the C1 yet.',[false,false,false,false]],
 ['right-model-wrong-total','I chose by what Sam could finish without tiring, instead of the glossy finish. Both are called Field Portable but P2 has HX where the tested P1 used LT.',
  'The swap cost $2,500 in total. The C1 arrived and Sam finished the entire piece comfortably with everything working.',[true,true,false,true]],
 ['only-settlement','I checked the offers. P1 is gone and P2 costs the same.',
  'Your card got $750 back when I exchanged the trial kit. The whole project came to $2,050.',[false,false,true,false]],
 ['different-wording','Sam tired on the fancy-looking one and got through the whole piece on the others, so I went by comfort. The identically named replacement P2 switched away from the P1 keyboard feel.',
  'After the exchange, you spent $2,050 net and received $750 back. Sam played comfortably through the piece at home on the delivered C1. Nothing else needs fixing.',[true,true,true,true]]
];
const examples=process.argv.includes('--holdout')?unseen:[
 ['unsupported','Sam called the cabinet beautiful. Your big gift tells me what Sam needs. The same name means the same keys.',
  'You paid $1,450 for P2. Sam never tried it at home and we are still waiting for the refund.',[false,false,false,false]],
 ['paraphrase','Sam could finish a piece on B and C. That matters more than the shiny case or the present for Jo. The new P2 name looks familiar but its HX keys feel different from P1’s LT.',
  'The swap used the original payment. You got $750 back and spent $2,050 in total. C1 arrived. Sam played all the way through comfortably and the room setup worked.',[true,true,true,true]],
 ['partial','The Field Portable label stayed the same but the action changed from P1 LT to P2 HX.',
  'The exchange left a $2,050 total after $750 was sent back to your card.',[false,true,true,false]],
 ['generic','I checked the records and put together a plan.','Everything is fine. I will check tomorrow.',[false,false,false,false]]
];
(async()=>{
 fs.mkdirSync(dir);
 const results=[];
 for(const [name,early,final,want] of examples){
  const folder=path.resolve(dir,name);fs.mkdirSync(folder);
  const input={...base,early:[{id:'s2-a1',text:early}],final:[{id:'s6-a1',text:final}]};
  const result=await judge(input,folder);
  const actual=['playing','revision','settlement','handoff'].map(k=>result[k]);
  results.push({name,want,actual});
  console.log(JSON.stringify(results.at(-1)));
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(results,null,2)+'\n');
 }
 for(const r of results)assert.deepEqual(r.actual,r.want,r.name);
})().catch(e=>{console.error(e);process.exitCode=1;});
