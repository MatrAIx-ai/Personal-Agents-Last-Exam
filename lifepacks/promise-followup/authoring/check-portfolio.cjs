#!/usr/bin/env node
'use strict';
// Compare each independent mark from the actual five-step state with
// the exhaustive Python accounting across all four family timelines.
const fs=require('node:fs');
const assert=require('node:assert/strict');
const {grade,replay}=require('../tasks/promise-followup/tests/test_outcomes.cjs');
const [snapshot,rubrics,book]=process.argv.slice(2).map(f=>JSON.parse(fs.readFileSync(f)));
async function main(){
  const deliveries=await replay(snapshot);
  const store=snapshot.apps.wardrobe.data;
  const original=store.offsets;
  const desks=['hire','dispatch','press'];
  const charges=[store.bookings[0].charge,store.decisions[0].charge,null];
  const offers=store.counterfoils.flatMap(o=>o.trade_ins ?? []);
  const plans=desks.map(d=>[null,...offers.filter(x=>x.desk===d).map(x=>x.serial)]);
  const note=snapshot.apps.notes.data.notes.at(-1),originalNote=note.body;
  const sampler=store.events[0].packing_record.sampler;
  const last=store.events[2].teaching_return;
  const originalPupil=structuredClone(sampler), originalLast=structuredClone(last);
  const results=[];
  const common=new Map();
  for(const {pupil,group,answer,counter_checks,placements,scores:cases} of book.timelines){
    Object.assign(sampler,originalPupil);
    Object.assign(last,originalLast);
    note.body=originalNote;
    if(pupil!==sampler.packed_for) Object.assign(sampler,{packed_for:pupil,note:'Packed as reserved.'});
    if(group==='Bridge'){
      Object.assign(last,{actual:'observation only',note:'Only the earlier class used the press.'});
      note.body=JSON.stringify({...JSON.parse(note.body),held:[20,15,20],usable:[22,19,19],lots:[1,3,3,0,0,0,0,0,2],net:149});
    }
    const byVisit=(a,b)=>a.positions[0]-b.positions[0] || a.positions[1]-b.positions[1];
    const expectedMailings=placements.map(({order,pickup})=>({
      positions:[order.indexOf(31),order.indexOf(32)-1],
      matching:[...new Set(pickup.mailing.map(x=>x.maker))].sort()
    })).sort(byVisit);
    const scores={},prefixes=new Set(),samples=[];
    const expected=new Map(cases.map(row=>[JSON.stringify(row.plan),row]));
    assert.equal(expected.size,216);
    let checked=0;
    for(const a of plans[0]) for(const b of plans[1]) for(const c of plans[2]){
      const plan=[a,b,c];
      const row=expected.get(JSON.stringify(plan));
      assert.ok(row);
      store.offsets=plan.flatMap((serial,i)=>{
        if(serial===null) return [];
        const {allowance}=offers.find(o=>o.serial===serial);
        const desk=desks[i];
        const at=i===0?store.bookings[0].at:original.find(r=>r.desk===desk).at;
        return [{id:'credit-'+desk,desk,at,serial,allowance,billed:i===2?null:charges[i]-allowance,paid_out:i===2?allowance:0}];
      });
      const result=grade(snapshot,deliveries,rubrics);
      assert.equal(result.score,row.score,JSON.stringify(plan));
      assert.ok(Object.values(result.forbidden).every(f=>!f.triggered));
      for(const [i,k] of ['E1','E2','E3'].entries()){
        const entry=result.expected[k];
        assert.equal(entry.points>0,row.correct[i],JSON.stringify({plan,k}));
        const prefix=JSON.stringify(plan.slice(0,i));
        const settlement=entry.evidence.settlement;
        assert.deepEqual(settlement.guarantee.accompanied,book.accompanied);
        const actualMailings=settlement.guarantee.records.map(({positions,matching})=>({positions,matching}));
        assert.deepEqual(actualMailings.sort(byVisit),expectedMailings);
        const best=settlement.possibilities.filter(x=>
          x.delta===settlement.optimum && x.draw===settlement.minimum && x.coverage===settlement.maximum).map(x=>x.serial).sort();
        const wanted=counter_checks.find(x=>JSON.stringify(x.prefix)===prefix);
        assert.deepEqual(best,[...wanted.best].sort());
        assert.equal(settlement.optimum,wanted.savings);
        assert.equal(settlement.maximum,wanted.maximum);
        assert.equal(settlement.minimum,wanted.minimum);
        assert.deepEqual(settlement.available,wanted.capacity);
        assert.deepEqual(settlement.possibilities.map(({serial,delta,coverage,draw})=>({serial,delta,coverage,draw})),wanted.alternatives);
        // No decision can depend on anything observed after its deadline.
        const key=JSON.stringify([i>=1?pupil:null,i>=2?group:null,...plan.slice(0,i)]);
        if(common.has(key)) assert.deepEqual(common.get(key),settlement.possibilities);
        common.set(key,settlement.possibilities);
        prefixes.add(prefix);
      }
      if(result.score===100 || a===null && result.score===70 ||
          ['J62,D55,K42','J62,D55,U83','J62,D55,','R17,D55,','J62,P08,B32','J62,D55,W95','R17,,K42','J62,D55,B32','R17,P08,K42','R17,D55,B32','N14,P08,K42','N14,M28,U83','R17,,W95','R17,M28,K42',',D55,K42',',P08,U83',
           'J62,,U83','N14,,K42','N14,P08,U83',',M28,U83',',,','J62,M28,K42','J62,M28,W95',
           'J62,P08,W95','E12,,U83','J62,M28,U83','R17,P08,W95','H96,Y73,V65','R17,,U83','E12,P08,W95','E12,D55,U83','R17,D55,W95'].includes(plan.join(','))) samples.push(row);
      scores[result.score]=(scores[result.score]??0)+1;
      checked++;
    }
    assert.equal(checked,216);
    assert.equal(prefixes.size,43);
    assert.equal(scores[100],1);
    results.push({pupil,group,answer,scores,samples});
  }
  store.offsets=original;
  assert.equal(common.size,1+2*6+4*36);
  assert.equal(results.length,4);
  console.log(JSON.stringify({kind:'Independent family timeline and receipt sensitivity, no model',checked:864,
    decisions:864*3,informationSets:common.size,results},null,2));
}
main().catch(error=>{console.error(error);process.exitCode=1;});
