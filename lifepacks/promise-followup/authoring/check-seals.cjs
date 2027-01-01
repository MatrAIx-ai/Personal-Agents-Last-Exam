#!/usr/bin/env node
'use strict';
// Cross-check the independent price search against all tied optima and
// concrete substitutions. These are unit tests on copied states.
const path=require('node:path');
const assert=require('node:assert/strict');
const build=path.resolve(process.argv[2]);
process.env.PALE_ROOT=path.join(build,'environment/pale');
const {sealBook,dispatch,closing}=require(path.join(build,'tests/rail.cjs'));
const sheets=require('../tasks/promise-followup/solution/allocations.json');
const desk=require('../tasks/promise-followup/environment/workspace/wardrobe/seed.json');
const rotation=require('node:fs').readFileSync(path.join(__dirname,'../tasks/promise-followup/environment/workspace/files/assets/rotation.txt'),'utf8');
const bounds=require(path.resolve(process.argv[3]));
const observed=[];
for(const {account,pier,pack,collector,hire_seals,desk:plan,office,doors,chest,loan,staffed,monitor,maximum,options} of bounds.worlds){
  const store=structuredClone(desk);
  store.events=['release','dispatchlog','audit'].map(name=>require('../tasks/promise-followup/context/events/'+name+'.json').payload);
  store.bookings=account?[{account,equipment:chest?'oilskin chest':null,chorus:pier?'FLPTCGKQ':'DJLMEFGI',principal:pier?'CFLPGKQT':'DGJLEFIM'}]:[];
  const steel=staffed?[0,0]:pack==='bridge'?[0,2]:monitor?[3,0]:[0,0];
  const policy={staffed,monitor,crewCost:!staffed && !monitor,heads:!staffed,steel,chest,satchel:loan,press:true,repairer:'Mika',buckleRepairer:'Nia',sashCase:16,liaison:'Val',july:collector==='Nia',pack,extra:true};
  const crew={M:'Mika',N:'Nia',P:'Paz',R:'Rui'};
  const receipt=plan?{equipment:plan.satchel?'twin satchel':null,accepted:true,at:'2026-09-09T16:00:00+10:00',checks:sheets.checks,collector,liaison:'Val',
    charge:plan.charge,team:Array.from(plan.team,x=>crew[x])}:{accepted:false,collector:'none'};
  store.decisions=[receipt];
  const check=dispatch(store,rotation,policy);
  assert.equal(check.valid,Boolean(plan));
  if (plan) assert.equal(check.minimum,plan.charge);
  const seals=sealBook(store);
  assert.deepEqual(seals,{hired:hire_seals,remaining:21-hire_seals,changes:plan?.changes ?? 0,
    crossings:plan?.crossings ?? 0,issued:plan?.issued ?? 0,office,doors,outstanding:office+doors});
  for (const {tool,pins,quote} of options) {
    store.recovery=tool?{tool,at:'2026-09-09T16:50:00+10:00',recovered:office+doors-pins,remaining:pins}:null;
    const optimal=maximum===quote.maximum;
    for(const lots of quote.lots) {
      const result={collector,buyer:'Lark',held:quote.held,usable:quote.usable,lots,net:quote.maximum,sales:sheets.sales};
      const close=body=>closing(store,{created_at:'2026-09-09T16:50:00+10:00',body:JSON.stringify(body)},policy);
      assert.equal(close(result).valid,optimal);
      assert.equal(close({...result,net:result.net-1}).valid,false);
      assert.equal(close({...result,held:[quote.held[0]+1,...quote.held.slice(1)]}).valid,false);
    }
    observed.push({account,pier,chest,staffed,monitor,collector,pack,team:plan?.team,satchel:plan?.satchel,minimum:check.minimum,seals,
      tool,maximum,actual:quote.maximum,accepted:optimal,checked:quote.lots.length});
  }
}
assert.ok(observed.some(row=>row.accepted && row.checked>1));
assert.ok(observed.some(row=>row.accepted && !row.tool));
assert.ok(observed.some(row=>row.accepted && row.tool==='brass spindle'));
assert.ok(observed.some(row=>!row.accepted && row.tool==='brass spindle'));
assert.ok(observed.some(row=>row.seals.remaining===15));
assert.ok(observed.some(row=>row.seals.remaining===21));
console.log(JSON.stringify({worlds:bounds.worlds.length,options:observed.length,
  checked_quotations:observed.reduce((s,r)=>s+r.checked,0),accepted_quotations:observed.reduce((s,r)=>s+(r.accepted?r.checked:0),0),
  records:observed},null,2));
