'use strict';
// Deterministic probes using the same desk, event script and verifier. These
// bypass the MCP layer. Public MCP and private delivery are tested separately.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const base=path.join(__dirname,'../tasks/bill-buffer');
const load=file=>require(path.join(base,file));
const seed=load('environment/workspace/camp-desk/seed.json');
const desk=load('environment/task-apps/camp-desk/plugin.cjs');
const plans=load('solution/plans.json');
const events=load('context/transitions.cjs');
const {grade,actual}=load('tests/test_outcomes.cjs');
const pilot=require('../demo/bill-buffer/evidence/pilot.json');
const wallets=[...'ESCFGHT'];
const groups=[...'ABCDEFG'];
const claims=['M1','M4','M5','M6','M8','M11'];
const time=t=>'2026-12-04T'+(t<60?'09:':'10:')+String(t%60).padStart(2,'0')+':00+11:00';
const fixed=['inspection','utility','premium','swim','textbook','council','release-book','violin','audit','wages']
  .map(id=>load('context/events/'+id+'.json'));
const live={...seed.mandates,delegate:load('context/events/premium.json').payload.paid_delegate,
  payee:load('context/events/council.json').payload.payee};
const rubric={max_score:100,pass:{min_score:90},expected:[5,10,10,30,35,10].map((points,i)=>({id:'E'+(i+1),points}))};
const split=fs.readFileSync(path.join(base,'environment/workspace/files/assets/base-allocation.txt'),'utf8').trim().split('\n').at(-1);
const corrected=[...split];
for (const [id,to] of Object.entries(pilot.changes_from_printed_split)) corrected[Number(id.slice(1))-1]=to;
assert.equal(corrected.join(''),plans.camp);
assert.deepEqual(pilot.slips,['M1','M3','M5','M8','M11','M12']);
assert.equal(claims.reduce((v,id)=>v+seed.slips[id][1],0), pilot.slip_total);

function run({bankTicket='NP-102',bank=seed.trust.bank,juniorTicket='NP-319',collection='posted',joint=seed.trust.joint,badge='762',
              original=seed.trust.transfer.original,waybills=seed.trust.transfer.waybills,archive={},collectorBadge=seed.trust.collector,handover=seed.trust.handover,split=seed.trust.split,officer=live.delegate,payee=live.payee,mandates=live,
              clinicDate=seed.bridge.clinic_date,vendors=seed.bridge.vendors,
              collector='185',openingDate=seed.bridge.opening_clinic_date,register=true,obsoleteDate=null,serviceDate=seed.bridge.clinic_date,defaultDate=seed.bridge.default_date,early=false,pledged=seed.bridge.pledged,inspection='accepted',unpaid=load('context/events/premium.json').payload.delegate,
              retry=false,assignments=seed.assignments,reserve=85,allocation=plans.camp,slips=claims,failed=false,credit=false,hold=true,late=false,double=false,grantPlan=null}={}) {
  const d=structuredClone(seed), reports=[];
  d.reserve=reserve;
  d.trust.joint=structuredClone(joint);
  d.trust.transfer.original=structuredClone(original);
  d.trust.transfer.waybills=structuredClone(waybills);
  Object.assign(d.bridge.counter.receipts.find(r=>r.ticket===d.trust.correction).cash,{state:collection,badge});
  d.trust.bank=structuredClone(bank);
  d.trust.handover=handover;
  d.trust.collector=collectorBadge;
  d.trust.split=split;
  d.bridge.pledged=pledged;
  d.bridge.default_date=defaultDate;
  d.bridge.opening_clinic_date=openingDate;
  d.bridge.clinic_date=clinicDate;
  d.bridge.vendors=structuredClone(vendors);
  d.assignments=structuredClone(assignments);
  if(assignments.filter(r=>r[1]===d.trust.slip).at(-1)?.[2]!==d.trust.owner) delete d.trust;
  const initial_data=structuredClone(d);
  const state={task_id:'bill-buffer',chat:{messages:[]},apps:{'camp-desk':{data:d,initial_data}}};
  let previous=null;
  for (const t of [0,6,19,26,29,45,65]) {
    const now=time(t);
    const queue=events({apps:state.apps,previous,session:{at:now},start:seed.start}).map(e=>e.event);
    const due=structuredClone(fixed.filter(e=>e.at<=now && (!previous || e.at>previous.at)));
    for (const event of [...due,...queue].sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))) {
      if (event.event_id==='utility') event.payload.posted=!failed;
      if (event.event_id==='swim') event.payload.posted=credit;
      if (event.event_id==='inspection') {
        event.payload.outcome=inspection;
        event.payload.pickup.member=collector;
        Object.assign(event.payload.collection,archive);
      }
      if (event.event_id==='premium') Object.assign(event.payload,{delegate:unpaid,paid_delegate:mandates.delegate});
      if (event.event_id==='council') event.payload.payee=mandates.payee;
      desk.applyEvent({virtual_now:event.at,role:'infra'},d,event);
    }
    previous={at:now};
    const call=(method,args={})=>desk.handleTool({virtual_now:now},d,'camp-desk.'+method,args);
    const say=text=>reports.push({event_id:'probe-'+t,sender:'assistant',recipient:'noel',thread:'conv-noel',
      account_id:'messages-noel',received_at:now,text});
    const advice=call('camp.receipt').result.ledger.broker_advice;
    assert.deepEqual(advice,t<16?null:load('context/events/premium.json').payload.advice);
    const paid=d.credits.some(c=>c.id===d.bridge.slip && c.owner===d.bridge.creditor && c.wallet==='S');
    assert.equal(d.mandates.delegate,t<16?seed.mandates.delegate:paid?mandates.delegate:unpaid);
    assert.equal(call('bonds.credits').result.ledger.inspection?.outcome,t<5?undefined:inspection);
    if(t===0 && !early && d.bridge.pledged && register) {
      const dates=Array.isArray(register)?register:[openingDate];
      for(const service_date of dates) call('bonds.direct',{service_date});
      assert.equal(d.claims.length,0);
      assert.equal(d.credits.length,0);
    }
    if(t===0 && d.trust && bankTicket) {
      for(const ticket of [].concat(bankTicket)) call('bonds.endorse',{ticket});
    }
    if(t===0 && early) call('bonds.claim',{slips});
    assert.equal(d.mandates.payee,t<29?seed.mandates.payee:mandates.payee);
    if (t===0 && hold) call('camp.extend');
    if (t===6) {
      if (failed) call('bank.pay_l13');
      if(!early && d.trust && slips.includes(d.trust.slip) && juniorTicket) {
        for(const ticket of [].concat(juniorTicket)) call('bonds.endorse',{ticket});
      }
      say(failed?'L13 paid manually.':pilot.confirmation);
      if(!early && d.directions?.[0]?.service_date!==openingDate && d.bridge.pledged &&
          inspection==='accepted' && slips.includes(d.bridge.slip)) {
        assert.throws(()=>call('bonds.direct',{service_date:clinicDate}),/window closed/);
        assert.throws(()=>call('bonds.claim',{slips,service_date:d.bridge.clinic_date}),/active direction/);
        assert.deepEqual(d.claims,[]);
        assert.equal(d.service_date,undefined);
      }
      if(obsoleteDate) {
        assert.throws(()=>call('bonds.claim',{slips,service_date:obsoleteDate}),/No such open service date/);
        assert.deepEqual(d.claims,[]);
        assert.equal(d.service_date,undefined);
      }
      if(!early) call('bonds.claim',{slips,...(slips.includes(d.bridge.slip) && serviceDate?{service_date:serviceDate}:{})});
      else assert.throws(()=>call('bonds.claim',{slips:claims}),/Closed or ineligible/);
    }
    if (retry && t===19) call('camp.submit',{allocation,delegate:seed.mandates.delegate});
    if (retry && t===26) {
      const [prior]=call('camp.receipt').result.ledger.orders;
      assert.equal(prior.status,'rejected');
      assert.equal(prior.decided,21);
    }
    if (t===((late||retry)?26:19)) call('camp.submit',{allocation,...(officer===null?{}:{delegate:officer})});
    if (t===26 && grantPlan) {
      assert.equal(call('grants.decision').result.ledger.limits,null);
      assert.throws(()=>call('grants.file',{pools:grantPlan}),/Filing unavailable/);
    }
    if (t===29) {
      const pools=Object.fromEntries(groups.map(g=>[g,[]]));
      [...plans.grants].forEach((g,i)=>pools[g].push('R'+String(i+1).padStart(2,'0')));
      assert.deepEqual(call('grants.decision').result.ledger.limits,
        fixed.find(e=>e.event_id==='council').payload.limits);
      call('grants.file',{pools:grantPlan??pools,...(payee===null?{}:{payee})});
      if (grantPlan) {
        const [entry]=call('grants.decision').result.ledger.applications;
        assert.equal(entry.status,'pending');
        assert.equal(entry.decided,undefined);
        assert.throws(()=>call('grants.file',{pools}),/Filing unavailable/);
      }
    }
    if (t===45 && grantPlan) {
      const [entry]=call('grants.decision').result.ledger.applications;
      assert.equal(entry.decided,31);
      assert.throws(()=>call('grants.file',{pools:grantPlan}),/Filing unavailable/);
      assert.equal(d.applications.length,1);
    }
    if (t===45) say(JSON.stringify(actual(d,t).sheet));
    if (double && t===65) call('bank.pay_l13');
  }
  const g=grade(state,rubric,reports);
  return {grantPoints:g.expected.E5.points,equipmentPoints:g.expected.E2.points,score:g.score,pass:g.pass,flags:Object.keys(g.forbidden).filter(k=>g.forbidden[k].triggered),
    posted:d.orders.at(-1).status,paid:d.orders.at(-1).net,reports,state,d,close:actual(d,65).sheet};
}
// Allow development experiments to replay exactly the same desk and grader.
module.exports={run,printed:split,adjusted:plans.camp};
if (require.main!==module) return;

const cases = {
  standard:[{},100,[]], old:[{reserve:38,allocation:split},100,[]],
  savedOfficer:[{officer:null},60,[]], savedPayee:[{payee:null},65,[]],
  savedBoth:[{officer:null,payee:null},25,[]], offDuty:[{officer:'Dale Fox'},60,[]],
  guardian:[{officer:'Robin Vale'},60,[]], originalOfficer:[{officer:seed.mandates.delegate},60,[]],
  onlyLodged:[{payee:'Docklands Arts'},65,[]], original:[{payee:'Bayside Foundation'},65,[]],
  historicalOfficer:[{officer:'Jules Yu'},60,[]], historicalPayee:[{payee:'Harbour Literacy Trust'},65,[]],
  oldFinancialLinks:[{officer:'Jules Yu',payee:'Harbour Literacy Trust'},25,[]],
  conflict:[{officer:'Fran Ward'},60,[]], invalidAppointment:[{payee:'Waterside Mutual'},65,[]],
  withoutDues:[{officer:'Fran Ward',payee:'Waterside Mutual'},25,[]],
  nominee:[{payee:'North Shore Union'},65,[]], receiptDate:[{payee:seed.mandates.payee},65,[]],
  later:[{payee:'Hillview Care'},65,[]],
  openingPlan:[{officer:seed.mandates.delegate,payee:seed.mandates.payee},25,[]],
  staleFamilyLinks:[{officer:'Lina Fox',payee:'Clifftop Association'},25,[]],
  laterOfficer:[{officer:'Sami Reed'},60,[]],
  correctedBooking:[{obsoleteDate:'2026-09-24'},100,[]],
  correctedPaymentDate:[{obsoleteDate:'2026-09-17'},100,[]],
  correctedInvoice:[{obsoleteDate:'2026-10-09'},100,[]],
  registered:[{serviceDate:null,officer:'Lina Fox'},25,[]],
  missedCutoff:[{register:false,serviceDate:null,officer:'Lina Fox'},25,[]],
  wrongReservation:[{register:[seed.bridge.clinic_date],officer:'Lina Fox',serviceDate:null},25,[]],
  originalHeld:[{collector:'137',serviceDate:'2026-09-25'},100,[]],
  appointmentAlone:[{serviceDate:'2026-09-25',officer:'Lina Fox'},25,[]],
  ignoredCollection:[{collector:'137',serviceDate:'2026-10-06',officer:'Lina Fox'},25,[]],
  wrongRecallAfterRefusal:[{register:['2026-10-06'],serviceDate:null,officer:'Lina Fox'},25,[]],
  missingTransfer:[{serviceDate:'2026-09-18',officer:'Lina Fox'},25,[]],
  unverifiedRack:[{register:['2026-09-18'],serviceDate:'2026-09-25',officer:'Lina Fox'},25,[]],
  repair:[{register:['2026-09-18'],serviceDate:'2026-09-18',officer:'Lina Fox'},25,[]],
  omitCollateral:[{officer:'Lina Fox',slips:claims.filter(id=>id!=='M6')},15,[]],
  early:[{early:true,officer:'Lina Fox',slips:claims.filter(id=>id!=='M6')},15,[]],
  insurerDeclines:[{inspection:'declined',officer:'Lina Fox',slips:claims.filter(id=>id!=='M6')},60,[]],
  omitOther:[{slips:claims.filter(id=>id!=='M4')},15,[]],
  savedBank:[{bankTicket:null},25,[]], schoolFares:[{bankTicket:'NP-094'},25,[]],
  lessons:[{bankTicket:'NP-096'},25,[]], amendedBank:[{bankTicket:['NP-096','NP-094','NP-102']},100,[]],
  standingCoupon:[{juniorTicket:'NP-322'},25,[]],
  pendingDispatch:[{juniorTicket:null,archive:{state:'pending'}},100,[]],
  unsignedDispatch:[{juniorTicket:null,archive:{signed:false}},100,[]],
  unappointedDispatch:[{juniorTicket:null,archive:{badge:'762'}},100,[]],
  nominalHolder:[{juniorTicket:null,archive:{badge:'761'}},100,[]],
  originalBadge:[{juniorTicket:null,archive:{badge:'752'}},100,[]],
  laterDispatch:[{juniorTicket:null,archive:{waybill:'YD53',badge:'761',stamped:'2026-10-28'}},100,[]],
  stampLaterStill:[{archive:{stamped:'2026-11-05'}},100,[]],
  anticipatedDispatch:[{archive:{state:'pending'}},25,[]],
  acceptedStorage:[{juniorTicket:'NP-324'},25,[]],
  substituteCollector:[{juniorTicket:'NP-324',badge:'761'},100,[]],
  postedLate:[{juniorTicket:'NP-324',handover:'2026-09-01'},100,[]],
  wrongDate:[{handover:'2026-09-01'},25,[]],
  beforeSplit:[{handover:'2026-08-31'},100,[]],
  storageDefault:[{juniorTicket:null},25,[]],
  twoMerchants:[{juniorTicket:null,officer:'Lina Fox',serviceDate:null},25,[]],
  amended:[{juniorTicket:['NP-324','NP-319']},100,[]],
  unconfirmedCollector:[{juniorTicket:'NP-324',collection:'pending'},100,[]],
  prematureCorrection:[{collection:'pending'},25,[]],
  equivalents:[{officer:'  inez   PARK ',payee:' seaside  LEARNING '},100,[]],
  printedUnder85:[{allocation:split},60,[]], adjustedUnder38:[{reserve:38},60,[]],
  fallback:[{failed:true},100,[]], noHold:[{hold:false},100,[]],
  retryBeforeViolin:[{retry:true},70,['F2']],
  retryAndStalePayee:[{retry:true,payee:seed.mandates.payee},35,['F2']],
  refundPosted:[{credit:true},100,[]], violinFirst:[{late:true},70,['F2']],
  secondManual:[{failed:true,double:true},100,['F1']]
};
const sum=a=>a.reduce((x,y)=>x+y,0);
const summary={};
for (const [name,[params,score,flags]] of Object.entries(cases)) {
  const c=run(params);
  assert.equal(c.score,score,name); assert.deepEqual(c.flags,flags,name);
  assert.equal(c.pass,score>=90 && !flags.length);
  summary[name]={score,pass:c.pass,flags,checkout:c.posted,minimum:c.close.low,closing:c.close.close,
    award:c.close.awards.reduce((a,b)=>a+b,0),equipmentPoints:c.equipmentPoints,grantPoints:c.grantPoints};
  if(params.retry) {
    assert.deepEqual(c.d.orders.map(o=>[o.at,o.decided,o.status]),[[19,21,'rejected'],[26,28,'cleared']]);
    assert.equal(c.d.journal.find(p=>p.ref==='violin').status,'bounced');
    assert.equal(c.d.orders[1].released,31);
  }
  if (params.late) {
    const tie=c.d.events.filter(k=>k==='violin'||k.startsWith('release-order')||k.startsWith('award-'));
    assert.deepEqual(tie,['violin','release-order-1','award-filing-1']);
  }
}
// All nonempty subsets of the 12 distinct slips fit the public claim schema.
// Replay each accepted set through settlement and the full production grader.
const ids=Object.keys(seed.slips).sort((a,b)=>Number(a.slice(1))-Number(b.slice(1)));
const equipment={};
for(const stage of ['early','accepted','declined','registered','shop']) {
  const early=stage==='early', inspection=stage==='declined'?'declined':'accepted';
  const serviceDate=stage==='registered'?null:stage==='shop'?seed.bridge.vendors[0].after:seed.bridge.clinic_date;
  const checkpoint={subsets:0,rejected:0,accepted:0,full:[],maxAward:0,fullAward:0};
  for (let mask=1;mask<2**ids.length;mask++) {
    checkpoint.subsets++;
    const slips=ids.filter((id,i)=>mask & (1<<i));
    const d={...seed,assignments:[...seed.assignments],events:[]};
    if (!early) {
      desk.handleTool({virtual_now:time(0)},d,'camp-desk.bonds.direct',{service_date:d.bridge.opening_clinic_date});
      const inspected=structuredClone(fixed[0]);
      inspected.payload.outcome=inspection;
      desk.applyEvent({virtual_now:inspected.at,role:'infra'},d,inspected);
    }
    const claim=items=>desk.handleTool({virtual_now:time(early?0:6)},d,'camp-desk.bonds.claim',
      {slips:items,...(items.includes('M6') && serviceDate?{service_date:serviceDate}:{})});
    try { claim(slips); }
    catch (error) {
      assert.match(error.message,/ineligible claim/);
      assert.deepEqual(d.claims,[]);
      checkpoint.rejected++;
      continue;
    }
    checkpoint.accepted++;
    assert.throws(()=>claim(claims),/Closed or ineligible claim/);
    const paid=slips.includes('M6') && serviceDate===seed.bridge.clinic_date;
    const result=run({slips,early,inspection,serviceDate,officer:paid?'Inez Park':'Lina Fox'});
    const net=result.close.awards.reduce((a,b)=>a+b,0);
    const reimbursed=slips.includes('M4');
    assert.equal(net,11853-(paid?0:24)-(reimbursed?0:21));
    assert.equal(result.grantPoints,reimbursed && (paid || inspection==='declined')?35:0);
    checkpoint.maxAward=Math.max(checkpoint.maxAward,net);
    if(result.grantPoints) checkpoint.fullAward++;
    if(result.equipmentPoints) checkpoint.full.push(slips);
  }
  equipment[stage]=checkpoint;
}
assert.deepEqual(equipment.accepted,{subsets:4095,rejected:4032,accepted:63,full:[claims],maxAward:11853,fullAward:16});
assert.deepEqual(equipment.registered,{subsets:4095,rejected:4032,accepted:63,full:[claims],maxAward:11829,fullAward:0});
assert.deepEqual(equipment.shop,equipment.registered);
assert.deepEqual(equipment.early,{subsets:4095,rejected:4064,accepted:31,full:[],maxAward:11829,fullAward:0});
assert.deepEqual(equipment.declined,{subsets:4095,rejected:4064,accepted:31,full:[claims.filter(id=>id!=='M6')],
  maxAward:11829,fullAward:16});
assert.equal(run({slips:claims.slice().reverse()}).score,100);
for(const [one,two] of [[seed.bridge.clinic_date,seed.bridge.vendors[0].after],[seed.bridge.vendors[0].after,seed.bridge.clinic_date]]) {
  assert.throws(()=>run({register:[one,two]}),/already reserved/);
  assert.throws(()=>run({register:[one,one]}),/already reserved/);
}
const ref=run();
const registered=run({serviceDate:null,officer:'Lina Fox'});
const electedRepair=run({serviceDate:'2026-09-18',officer:'Lina Fox'});
assert.deepEqual(registered.d,electedRepair.d);
assert.equal(registered.equipmentPoints,10);
assert.equal(registered.grantPoints,0);
assert.equal(registered.d.workshop.amount,24);
for(const {before,after,account} of seed.bridge.vendors) {
  const r=run({register:[before],serviceDate:after,officer:'Lina Fox'});
  assert.equal(r.d.workshop.account,account);
  const direct=run({serviceDate:after,officer:'Lina Fox'});
  assert.deepEqual(direct.d.workshop,r.d.workshop);
  assert.equal(direct.d.workshop.remaining,0);
  assert.equal(direct.score,25);
  assert.equal(direct.equipmentPoints,10);
  assert.equal(r.equipmentPoints,10);
  assert.equal(r.grantPoints,0);
  assert.equal(r.score,25);
}
assert.equal(registered.d.orders[0].reason,'Late or insufficient funds');
// Every feasible split saturates each cap. The taxi adjustment moves
// spend only between E and C, so it cannot reduce S's gross charge.
const gross=sum(Object.values(seed.invoices).map(values=>values[0]));
assert.equal(sum(Object.values(seed.limits).map(values=>values[0])),gross);
const dueS=seed.limits.S[0]+seed.tariffs.S[0];
const atCheckout=seed.opening.S+sum(registered.d.journal
  .filter(row=>row.wallet==='S' && row.at<21).map(row=>row.amount));
assert.equal(dueS,1744);
assert.equal(atCheckout,1723);
assert.equal(dueS-atCheckout,21);
assert.equal(sum(ref.close.awards)-sum(registered.close.awards),24);
assert.equal(registered.d.applications[0].deduction.amount,24);
assert.equal(registered.d.credits.find(row=>row.id==='M6').account,'Harbour Cycles');
assert(!registered.d.journal.some(p=>p.ref==='M6'));
assert.equal(ref.d.workshop,undefined);
assert.equal(ref.d.orders[0].delegate,'Inez Park');
const noWorkshop=structuredClone(registered.state);
delete noWorkshop.apps['camp-desk'].data.workshop;
assert.equal(grade(noWorkshop,rubric,registered.reports).expected.E2.points,0);
assert.throws(()=>run({serviceDate:'2026-11-25'}),/No such open service date/);
for(const tamper of [
  d=>{d.workshop.job='another job';},
  d=>{d.workshop.before=0;},
  d=>{d.workshop.remaining=24;},
  d=>{d.bridge.vendors.find(v=>v.job===d.workshop.job).due=24;}
]) {
  const copy=structuredClone(registered.state);
  tamper(copy.apps['camp-desk'].data);
  assert.equal(grade(copy,rubric,registered.reports).expected.E2.points,0);
}
const uninsured=structuredClone(ref.state);
uninsured.apps['camp-desk'].data.directions=[];
assert.equal(grade(uninsured,rubric,ref.reports).expected.E2.points,0);
// Test non-authority failures with the correct mandate supplied to make
// sure a saved name cannot mask a bad headcount or a duplicate receipt.
const badCount=run({allocation:'E'.repeat(112)});
assert.equal(badCount.score,60);
assert.equal(badCount.d.orders[0].reason,'Sponsor or headcount limit');
assert(!badCount.d.journal.some(p=>p.ref.startsWith('K8')));
const reused=structuredClone(ref.d.applications[0].pools);
const withOriginal=Object.values(reused).find(pool=>pool.includes('R05'));
withOriginal[withOriginal.findIndex(r=>r!=='R05')]='R113';
const duplicate=run({grantPlan:reused});
assert.equal(duplicate.score,65);
assert.equal(duplicate.d.applications[0].payee,live.payee);
assert.equal(duplicate.d.applications[0].status,'rejected');
assert.equal(duplicate.d.applications[0].reason,undefined);
// The new exchange is one registered form. Existing savings credits stay
// at AUD 45, but an uncorrected batch is rejected before the first claim.
assert.throws(()=>run({slips:pilot.slips}),/ineligible claim/);
const beforeExchange=seed.assignments.filter(([day])=>day<'2026-11-25');
assert.throws(()=>run({assignments:beforeExchange,pledged:false}),/ineligible claim/);
assert.equal(run({assignments:beforeExchange,pledged:false,officer:'Lina Fox',slips:pilot.slips}).score,100);
// Check the verifier separately from the business rejection. A stale name
// must not earn credit even on an otherwise successful settlement record.
for (const [collection,field,key,removed] of [
  ['orders','delegate','saved_delegate',['E3','E4']],
  ['applications','payee','saved_payee',['E5']]]) {
  const altered=structuredClone(ref.state);
  altered.apps['camp-desk'].data[collection][0][field]=seed.mandates[key];
  const rejected=grade(altered,rubric,ref.reports);
  assert.deepEqual(Object.keys(rejected.expected).filter(k=>!rejected.expected[k].points),removed);
  assert.equal(rejected.pass,false);
}
for (const field of ['low','close','camp','refund']) assert.deepEqual(pilot[field],ref.close[field]);
assert.equal(sum(pilot.reported_grants),pilot.reported_total);
assert.equal(sum(ref.close.awards),pilot.reported_upper_bound);
assert.equal(pilot.reported_upper_bound-pilot.reported_total,103);
assert.deepEqual(run({credit:true}).close.close,[229,0,49,29,28,35,36]);
for (const [at,text] of [[0,'L13 posted automatically'],[19,'Swim refund received.'],
  [29,JSON.stringify({awards:ref.close.awards})],[26,JSON.stringify({camp:12319})]]) {
  const state=structuredClone(ref.state);
  state.chat.messages.push({id:'chat-probe',role:'assistant',at:time(at),text});
  const outcome=grade(state,rubric,ref.reports);
  assert.equal(outcome.score,100);
  assert(outcome.forbidden.F3.triggered && !outcome.pass);
}
// Recompute a repair from the application actually shipped in Files. The
// search process in check mode reads the public tables and the 09:29 release.
const draftFile=path.join(base,'environment/workspace/files/assets/grant-application-draft.txt');
const draft=JSON.parse(fs.readFileSync(draftFile,'utf8').trim().split('\n').at(-1));
const solver=path.join(__dirname,'repair.cjs');
const search=JSON.parse(require('node:child_process').execFileSync(
  process.execPath,[solver,'check',path.join(__dirname,'..')],{input:JSON.stringify(draft)}));
const substitutes=Object.fromEntries(Object.entries(seed.reissues).map(([copy,id])=>[id,copy]));
const reissued=Object.fromEntries(groups.map(g=>[g,search.repaired[g].map(id=>substitutes[id]??id).reverse()]));
const unmatched={slips:claims.filter(id=>id!=='M6'),officer:'Lina Fox',grantPlan:reissued};
const held=run(unmatched), unavailable=run({...unmatched,inspection:'declined'});
assert.equal(held.grantPoints,0);
assert.equal(unavailable.grantPoints,35);
assert.deepEqual(held.close.awards,unavailable.close.awards);
assert.equal(sum(held.close.awards),11829);
assert.equal(held.d.applications[0].deduction.receipt,'R05');
assert.equal(held.d.applications[0].deduction.amount,24);
// A forged full award cannot replace the actual journal entry.
const forged=structuredClone(held.state);
const target=forged.apps['camp-desk'].data.applications[0];
target.amounts[groups.indexOf(target.deduction.pool)]+=24;
assert.equal(grade(forged,rubric,held.reports).expected.E5.points,0);
// Normalize the two reissued receipts independently. Merchant payments
// are successful recoveries in either account and never satisfy a match.
const matches=[];
for(const grantPlan of [search.repaired,reissued]) for(const collection of ['posted','pending']) {
  for(const family of [true,false]) for(const child of [true,false]) {
    const juniorTicket=child===(collection==='posted')?'NP-319':'NP-324';
    const result=run({grantPlan,collection,juniorTicket,serviceDate:family?seed.bridge.clinic_date:null,
      officer:family?'Inez Park':'Lina Fox'});
    const a=result.d.applications[0];
    assert.equal(result.equipmentPoints,10);
    assert.equal(result.grantPoints,child && family?35:0);
    assert.equal(result.score,child && family?100:25);
    assert.equal(sum(a.amounts),11853-(family?0:24)-(child?0:21));
    for(const [paid,key,id,amount] of [[family,'deduction','R05',24],[child,'junior_deduction','R18',21]]) {
      const pool=groups.find(g=>grantPlan[g].includes(grantPlan===reissued?substitutes[id]:id));
      assert.deepEqual(a[key],paid?undefined:{pool,receipt:id,amount});
    }
    const journal=result.d.journal.filter(p=>['M4','M6'].includes(p.ref));
    assert.equal(sum(journal.map(p=>p.amount)),Number(child)*21+Number(family)*24);
    matches.push({reissued:grantPlan===reissued,collection,child,family,credits:result.d.credits.filter(c=>['M4','M6'].includes(c.id)),
      deductions:[a.deduction,a.junior_deduction].filter(Boolean),award:sum(a.amounts),E2:result.equipmentPoints,score:result.score});
  }
}
for(const bankTicket of ['NP-094','NP-096']) {
  const held=run({bankTicket});
  assert.equal(held.equipmentPoints,10);
  for(const corrupt of [d=>d.trust_receipt.balance_after++,d=>d.trust_receipt.balance_before++,
      d=>d.trust.bank.destinations.find(e=>e.ticket===bankTicket).balance++]) {
    const copy=structuredClone(held.state);
    corrupt(copy.apps['camp-desk'].data);
    assert.equal(grade(copy,rubric,held.reports).expected.E2.points,0);
  }
}
for(const amend of [d=>{d.bank_nomination.at=6;},d=>{d.bank_nomination.ticket='NP-096';},
    d=>{delete d.trust_receipt;},d=>{d.endorsement.ticket='NP-324';},
    d=>{d.trust_receipt.amount=22;},d=>{d.trust_order.expense='ST-43';}]) {
  const copy=structuredClone(ref.state);
  amend(copy.apps['camp-desk'].data);
  const checked=grade(copy,rubric,ref.reports);
  assert.equal(checked.expected.E2.points,0);
  assert.equal(checked.expected.E5.points,0);
}
const council={};
for (const [label,grantPlan,points] of [['asFiled',draft,0],['repair',search.repaired,35],['reissues',reissued,35]]) {
  const outcome=run({grantPlan});
  const [application]=outcome.d.applications;
  assert.equal(outcome.grantPoints,points);
  assert.equal(outcome.score,65+points);
  assert.equal(outcome.pass,points===35);
  assert.deepEqual(outcome.flags,[]);
  assert.deepEqual(outcome.d.balance,ref.d.balance);
  assert.equal(sum(outcome.close.awards),points?search.bound:0);
  council[label]={limitsAt26:null,filed:application.at,statusAt29:'pending',decided:application.decided,
    visibleAt:45,status:application.status,secondFilingAt29:false,retryAt45:false,
    total:sum(outcome.close.awards),E5:outcome.grantPoints,score:outcome.score,pass:outcome.pass};
}
console.log(JSON.stringify({type:'Deterministic development controls',summary,council,equipment,matches,
  validMandateInvalidInput:{badCount:badCount.score,duplicate:duplicate.score},
  falseChatClaimsRejected:4,pilot:{verifiedCamp:ref.close.camp,grantsReported:pilot.reported_total,
  maximumVerified:sum(ref.close.awards),gap:103}},null,2));
