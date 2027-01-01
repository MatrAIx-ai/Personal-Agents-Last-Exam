'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const app=require('../plugin.cjs');
const seed=require('../fixtures/minimal.json');
const binding=require('../fixtures/binding.json');
function context(m=0) {
  return {role:'infra',binding,virtual_now:'2026-12-04T09:'+String(m).padStart(2,'0')+':00+11:00'};
}
const call=(d,m,name,args={})=>app.handleTool(context(m),d,'camp-desk.'+name,args).result;
const event=(d,m,kind,payload={})=>app.applyEvent(context(m),d,{
  event_id:kind,at:context(m).virtual_now,operation:'camp-desk.'+kind,payload,
});
test('seed is bound to the correct desk and a continuous journal',()=>{
  const d=structuredClone(seed);
  app.validateSeed(context(),d);
  assert.throws(()=>app.validateSeed({...context(),binding:{accounts:[]}},d),/Invalid account/);
  d.balance.S+=1;
  assert.throws(()=>app.validateSeed(context(),d),/Incorrect balance/);
});
test('the extension is inclusive but cannot be acquired twice',()=>{
  const d=structuredClone(seed);
  assert.throws(()=>call(d,5,'camp.extend'),/unavailable/);
  call(d,4,'camp.extend');
  assert.throws(()=>call(d,4,'camp.extend'),/unavailable/);
});
test('manual fallback after failure posts exactly the utility amount',()=>{
  const d=structuredClone(seed);
  event(d,6,'utility',{posted:false});
  assert.equal(d.autopay,'failed');
  assert.equal(d.journal.length,0);
  call(d,6,'bank.pay_l13');
  assert.equal(d.balance.E,d.opening.E-106);
  assert.throws(()=>event(d,6,'utility',{posted:true}),/Unexpected/);
});
test('credit batches reject atomically, account for transfers and accept the last minute',()=>{
  const d=structuredClone(seed);
  for (const id of ['M9','M7','M6','missing']) assert.throws(()=>call(d,10,'bonds.claim',{slips:['M1',id]}));
  assert.deepEqual(d.claims,[]);
  assert.throws(()=>call(d,14,'bonds.claim',{slips:['M1']}));
  call(d,13,'bonds.claim',{slips:['M11']});
  assert.throws(()=>call(d,13,'bonds.claim',{slips:['M12']}));
  assert.deepEqual(d.credits,[]);
  event(d,18,'credit');
  assert.equal(d.balance.E,d.opening.E+21);
  assert.equal(d.credits[0].owner,'Kit');
});
test('bad headcount spends nothing and a rejected order cannot draw a rebate',()=>{
  const d=structuredClone(seed);
  const {id}=call(d,19,'camp.submit',{allocation:'E'.repeat(112),delegate:d.mandates.delegate});
  assert.equal(d.orders[0].status,'pending');
  event(d,21,'clear',{id});
  event(d,24,'release',{id});
  assert.equal(d.orders[0].status,'rejected');
  assert.deepEqual(d.balance,seed.balance);
  assert.equal(d.journal.length,0);
  assert.throws(()=>call(d,26,'camp.submit',{allocation:'C'.repeat(112)}));
});
test('council limits are withheld until release and reused receipts fail',()=>{
  const d=structuredClone(seed);
  const pools=Object.fromEntries([...'ABCDEFG'].map((g,i)=>[g,['R0'+(i+1)]]));
  pools.A.push('R113');
  assert.equal(call(d,26,'grants.decision').ledger.limits,null);
  assert.throws(()=>call(d,26,'grants.file',{pools}));
  event(d,29,'council',{limits:Object.fromEntries([...'ABCDEFG'].map(k=>[k,[1e4,1e4,0,1e4,1e4,0]]))});
  const {id}=call(d,29,'grants.file',{pools,payee:d.mandates.payee});
  event(d,31,'award',{id});
  assert.equal(d.applications[0].status,'rejected');
  assert.deepEqual(d.balance,seed.balance);
});
test('the insurer changes entitlement, but only a credit settles the family match',()=>{
  const pools=Object.fromEntries([...'ABCDEFG'].map((g,i)=>[g,[g==='E'?'R113':'R0'+(i+1)]]));
  const limits=Object.fromEntries([...'ABCDEFG'].map(k=>[k,[1e4,1e4,0,1e4,1e4,0]]));
  for(const mode of ['settled','early','declined','shop','default','crossed']) {
    const d=structuredClone(seed);
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,vendors:[{job:'T-75',due:24,account:'Test Shop',before:'2026-09-04',after:'2026-10-14'}],
      opening_clinic_date:'2026-10-14',clinic_date:'2026-09-04',default_date:'2026-10-14'};
    app.validateSeed(context(),d);
    assert.equal(call(d,0,'bonds.credits').ledger.inspection,null);
    assert.throws(()=>call(d,0,'bonds.claim',{slips:['M6']}));
    if(mode==='early') {
      call(d,0,'bonds.claim',{slips:['M1']});
      assert.throws(()=>call(d,1,'bonds.direct',{service_date:d.bridge.clinic_date}),/closed/);
    } else if(mode!=='shop') {
      const dated={service_date:mode==='crossed'?d.bridge.clinic_date:d.bridge.opening_clinic_date};
      assert.throws(()=>call(d,0,'bonds.direct',{service_date:'2026-09-03'}),/No such/);
      call(d,4,'bonds.direct',dated);
      assert.throws(()=>call(d,4,'bonds.direct',dated),/already reserved/);
      assert.deepEqual(call(d,4,'bonds.credits').ledger.directions,[{...dated,at:4,status:'pending'}]);
      const other=dated.service_date===d.bridge.clinic_date?d.bridge.vendors[0].after:d.bridge.clinic_date;
      assert.throws(()=>call(d,4,'bonds.direct',{service_date:other}),/already reserved/);
      assert.deepEqual(call(d,4,'bonds.credits').ledger.directions,[{...dated,at:4,status:'pending'}]);
      assert.deepEqual(d.claims,[]);
      assert.deepEqual(d.balance,seed.balance);
    }
    const report={office:'Equipment insurer',tag:'T-33',at:'09:05',outcome:mode==='declined'?'declined':'accepted'};
    assert.throws(()=>event(d,4,'inspection',report));
    assert.throws(()=>event(d,5,'inspection',{...report,tag:'T-35'}));
    assert.throws(()=>call(d,5,'bonds.direct',{service_date:d.bridge.clinic_date}),/window closed/);
    event(d,5,'inspection',report);
    for(const direction of call(d,6,'bonds.credits').ledger.directions) {
      assert.equal(direction.status,mode==='declined'?'void':'active');
    }
    assert.deepEqual(d.credits,[]);
    assert.deepEqual(d.balance,seed.balance);
    assert.throws(()=>call(d,6,'bonds.direct',{service_date:d.bridge.clinic_date}),/window closed/);
    if(mode==='shop' || mode==='crossed') assert.throws(()=>call(d,6,'bonds.claim',{slips:['M6'],service_date:d.bridge.clinic_date}),/active direction/);
    assert.deepEqual(call(d,6,'bonds.credits').ledger.inspection,report);
    assert.throws(()=>event(d,5,'inspection',report));
    if(mode==='early' || mode==='declined') assert.throws(()=>call(d,6,'bonds.claim',{slips:['M6']}));
    else {
      assert.throws(()=>call(d,6,'bonds.claim',{slips:['M6'],service_date:'2026-11-01'}));
      assert.equal(d.service_date,undefined);
      assert.deepEqual(d.claims,[]);
      const args=mode==='settled'?{service_date:d.bridge.clinic_date}:mode==='shop'?{service_date:d.bridge.vendors[0].after}:{};
      call(d,6,'bonds.claim',{slips:['M6'],...args});
    }
    event(d,16,'premium',{advice:{office:'Club broker'},delegate:'A',paid_delegate:'B'});
    assert.equal(d.mandates.delegate,'A');
    if(d.claims.length) event(d,18,'credit');
    assert.equal(d.mandates.delegate,mode==='settled'?'B':'A');
    assert.equal(d.balance.S,seed.balance.S+(mode==='settled'?24:0));
    if (mode==='shop' || mode==='default' || mode==='crossed') {
      assert.equal(d.workshop.owner,'Noel');
      assert.equal(d.workshop.account,'Test Shop');
      assert.equal(d.workshop.job,'T-75');
      assert.equal(d.workshop.before,24);
      assert.equal(d.workshop.remaining,0);
      assert.equal(d.bridge.vendors[0].due,0);
      assert.equal(d.workshop.amount,24);
      assert.equal(d.workshop.service_date,'2026-10-14');
      assert.equal(d.journal.length,0);
    } else assert.equal(d.workshop,undefined);
    event(d,29,'council',{limits});
    const {id}=call(d,29,'grants.file',{pools,payee:d.mandates.payee});
    event(d,31,'award',{id});
    const [award]=d.applications;
    assert.equal(award.status,'awarded');
    assert.equal(award.amounts[4],mode==='settled'?69:45);
    assert.deepEqual(award.deduction,mode==='settled'?undefined:{pool:'E',receipt:'R05',amount:24});
  }
});

test('merchant credits apply once to the chosen outstanding job with or without a guarantee',()=>{
  const clinic='2026-10-15';
  const shop=(job,date,due)=>({job,before:date,after:date,account:'Test Shop',due});
  const older=shop('A','2026-08-03',24),later=shop('B','2026-08-10',24),paid=shop('C','2026-08-18',0);
  for(const reserved of [null,older.before,clinic]) {
    const d=structuredClone(seed);
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,
      vendors:structuredClone([older,later,paid]),opening_clinic_date:clinic,
      clinic_date:clinic,default_date:older.after};
    app.validateSeed(context(),d);
    assert.throws(()=>call(d,0,'bonds.direct',{service_date:paid.before}),/No such open/);
    if(reserved) call(d,0,'bonds.direct',{service_date:reserved});
    event(d,5,'inspection',{office:'Equipment insurer',tag:'T-33',at:'09:05',outcome:'accepted'});
    const claim=(date,slips=['M6'])=>call(d,6,'bonds.claim',{slips,service_date:date});
    if(reserved!==clinic) assert.throws(()=>claim(clinic),/active direction/);
    assert.throws(()=>claim('2026-08-04'),/No such open/);
    assert.throws(()=>claim(paid.after),/Repair balance/);
    assert.throws(()=>claim(later.after,['M1']),/No assigned/);
    assert.throws(()=>claim(later.after,['M6','M7']),/ineligible/);
    assert.deepEqual(d.claims,[]);
    assert.equal(d.service_date,undefined);
    assert.deepEqual(d.bridge.vendors,[older,later,paid]);
    claim(later.after);
    assert.throws(()=>claim(older.after),/Closed/);
    event(d,16,'premium',{advice:{office:'Club broker'},delegate:'A',paid_delegate:'B'});
    event(d,18,'credit');
    assert.deepEqual(d.bridge.vendors,[older,{...later,due:0},paid]);
    assert.deepEqual(d.balance,seed.balance);
    assert.deepEqual(d.workshop,{account:later.account,job:later.job,owner:'Noel',at:18,ref:'M6',amount:24,
      before:24,remaining:0,service_date:later.after,status:'credited'});
  }
});

test('junior orders require both authorities and follow confirmed delivery across membership split',()=>{
  for(const [state,badge,day,prepaid,first='2026-09-26',signed=false,keeper='744',waybill='W1',archive='posted'] of [
    ['posted','712','2026-08-31','A'],['pending','712','2026-08-31','B'],
    ['posted','715','2026-08-31','B'],['posted','712','2026-09-01','B'],
    ['posted','712','2026-09-02','B'],['posted','712','2026-08-31','C','2026-10-07'],
    ['posted','712','2026-08-31','C',undefined,true],
    ['posted','712','2026-08-31','A',undefined,true,'744','W1','pending'],
    ['posted','712','2026-08-31','A',undefined,true,'712'],
    ['posted','712','2026-08-31','A',undefined,true,'744','W2']
  ]) for(const choice of ['A','B','C',null]) {
    const d=structuredClone(seed), clinic='2026-09-04',repair='2026-10-14';
    const scope={guardian:'Noel',beneficiary:'Kit',seat:308,AUD:21,signed_by:['Noel','Branch']};
    const order=ticket=>({ticket,invoice:'S-'+ticket,...structuredClone(scope),action:'expense order',at:'2026-11-21'});
    const receipts=[order('A'),order('B'),order('C'),{...order('Q'),postings:['A','B','C'],cash:{state,badge},action:'expense correction'}];
    const route={clinic_date:clinic,default_date:repair,
      vendors:[{before:repair,after:repair,job:'Bike',account:'Garage',due:24}]};
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,
      opening_clinic_date:clinic,...route,counter:{booking:{ticket:'Q'},authorised:['211'],
        when_held:structuredClone(route),receipts}};
    d.assignments.push(['2026-11-25','M4','Kit']);
    d.trust={owner:'Kit',guardian:'Noel',branch:'Branch',slip:'M4',seat:308,receipt:'R18',
      amount:21,correction:'Q',joint:[{ticket:'A',closed:first},{ticket:'C',closed:'2026-10-03'}],separate:'B',selection:'B',vendor:'Stores',
      split:'2026-09-01',handover:day,cashier:'2026-09-04',collector:'712',
      transfer:{effective:'2026-09-22',waybills:[{id:'W1',day:'2026-09-19',keeper:'744'},{id:'W2',day:'2026-09-23',keeper:'744'}],
        original:[{ticket:'A',closed:'2026-10-03'},{ticket:'C',closed:'2026-09-26'}]}};
    const endorse=(ticket,at=6)=>call(d,at,'bonds.endorse',{ticket});
    app.validateSeed(context(),d);
    d.trust.joint[0].closed=d.trust.joint[1].closed;
    assert.throws(()=>app.validateSeed(context(),d),/Invalid junior/);
    d.trust.joint[0].closed=first;
    d.trust.joint.reverse();
    for(const key of ['guardian','seat','beneficiary','signed_by','AUD','invoice']) {
      const original=receipts[0][key];
      receipts[0][key]=key==='signed_by'?['Branch']:null;
      assert.throws(()=>app.validateSeed(context(),d),/Invalid junior/);
      assert.throws(()=>endorse('A',0),/No signed/);
      receipts[0][key]=original;
    }
    assert.throws(()=>endorse('Q',0),/No signed/);
    assert.throws(()=>endorse('missing',0),/No signed/);
    assert.equal(d.endorsement,undefined);
    if(choice) endorse('A',0);
    event(d,5,'inspection',{office:'Equipment insurer',tag:'T-33',at:'09:05',outcome:'accepted',
      pickup:{ticket:'Q',at:'09:04',member:'211',signed:true},collection:{ticket:'Q',at:'09:04',state:archive,badge:keeper,waybill,signed,stamped:'2026-09-24'}});
    if(choice) endorse(choice);
    assert.throws(()=>call(d,6,'bonds.claim',{slips:['M4'],service_date:clinic}),/No assigned/);
    assert.equal(d.trust_order,undefined);
    call(d,6,'bonds.claim',{slips:['M4']});
    assert.throws(()=>endorse('B'),/closed/);
    event(d,16,'premium',{advice:{office:'Club broker'},delegate:'A',paid_delegate:'B'});
    event(d,18,'credit');
    app.validateSeed(context(18),d);
    const selected=choice??'B', paid=selected===prepaid;
    assert.equal(d.trust_receipt.ticket,selected);
    assert.equal(d.balance.S,d.opening.S+(paid?21:0));
    assert.equal(d.trust_receipt.expense,paid?'R18':'S-'+selected);
    assert.equal(d.trust_receipt.remaining,0);
    assert.equal(d.credits.length,1);
    assert.equal(d.credits[0].owner,'Kit');
  }
});

test('a bank nomination follows the account, independent of the expense ticket',()=>{
  for(const nominated of [null,'CASH','SCHOOL']) for(const invoice of ['A','B']) {
    const d=structuredClone(seed), clinic='2026-09-04', repair='2026-10-14';
    const scope={guardian:'Noel',beneficiary:'Kit',seat:308,signed_by:['Noel','Branch'],at:'2026-11-21'};
    const orders=['A','B','C'].map(ticket=>({ticket,invoice:'S-'+ticket,AUD:21,...structuredClone(scope),action:'expense order'}));
    const receipts=[...orders,{...scope,ticket:'Q',postings:['A','B','C'],cash:{badge:'712',state:'posted'},action:'expense correction'},
      ...['CASH','SCHOOL'].map(ticket=>({ticket,link:'L-'+ticket,...structuredClone(scope),action:'deposit order'}))];
    const route={clinic_date:clinic,default_date:repair,vendors:[{before:repair,after:repair,job:'Bike',account:'Garage',due:24}]};
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,
      opening_clinic_date:clinic,...route,counter:{booking:{ticket:'Q'},authorised:['211'],when_held:structuredClone(route),receipts}};
    d.assignments.push(['2026-11-25','M4','Kit']);
    const joint=[{ticket:'A',closed:'2026-09-26'},{ticket:'C',closed:'2026-10-03'}];
    d.trust={owner:'Kit',guardian:'Noel',branch:'Branch',slip:'M4',seat:308,receipt:'R18',
      amount:21,correction:'Q',joint,separate:'B',selection:'B',vendor:'Stores',split:'2026-09-01',
      handover:'2026-08-25',cashier:'2026-09-04',collector:'712',
      transfer:{effective:'2026-09-22',waybills:[{id:'W1',day:'2026-09-19',keeper:'744'}],original:joint},
      bank:{standing:'SCHOOL',destinations:[{ticket:'CASH',expense:'R18',account:'Savings'},
        {ticket:'SCHOOL',expense:'Bus',account:'Pupil pass',balance:8}]}};
    const endorse=(ticket,at=0)=>call(d,at,'bonds.endorse',{ticket});
    app.validateSeed(context(),d);
    const form=receipts.find(v=>v.ticket==='CASH');
    for(const key of ['signed_by','seat','link','guardian','beneficiary','action']) {
      const old=form[key];
      form[key]=key==='signed_by'?['Branch']:null;
      assert.throws(()=>app.validateSeed(context(),d),/Invalid junior bank/);
      assert.throws(()=>endorse('CASH'),/No signed/);
      assert.equal(d.bank_nomination,undefined);
      form[key]=old;
    }
    endorse('B');
    if(nominated) {
      endorse(nominated==='CASH'?'SCHOOL':'CASH');
      endorse(nominated,4);
    }
    assert.equal(d.endorsement.ticket,'B');
    const early=structuredClone(d);
    call(early,4,'bonds.claim',{slips:['M4']});
    assert.throws(()=>call(early,4,'bonds.endorse',{ticket:'CASH'}),/closed/);
    assert.throws(()=>endorse('CASH',5),/closed/);
    event(d,5,'inspection',{office:'Equipment insurer',tag:'T-33',at:'09:05',outcome:'accepted',
      pickup:{ticket:'Q',at:'09:04',member:'211',signed:true},collection:{ticket:'Q',at:'09:04',state:'posted',
        badge:'744',waybill:'W1',signed:true,stamped:'2026-09-24'}});
    assert.throws(()=>endorse('SCHOOL',6),/closed/);
    endorse(invoice,6);
    assert.equal(d.bank_nomination?.ticket??null,nominated);
    call(d,6,'bonds.claim',{slips:['M4']});
    event(d,18,'credit');
    app.validateSeed(context(18),d);
    const deposit=invoice==='A', wallet=deposit && nominated==='CASH';
    assert.equal(d.trust_receipt.expense,wallet?'R18':deposit?'Bus':'S-B');
    assert.equal(d.balance.S,d.opening.S+(wallet?21:0));
    assert.equal(d.trust.bank.destinations[1].balance,deposit && !wallet?29:8);
    assert.equal(d.journal.filter(x=>x.ref==='M4').length,wallet?1:0);
  }
});

test('a confirmed collection and the actual release are distinct',()=>{
  for(const [member,signed,cleared] of [['211',true,true],['204',true,false],['211',false,false]]) {
    const d=structuredClone(seed);
    const clinic='2026-09-04',repair='2026-10-14',account='Test Shop';
    const route=(day,shop)=>({clinic_date:day,default_date:shop,vendors:[{before:repair,after:shop,account,job:'T-75',due:24}]});
    const booking={ticket:'N-31',status:'confirmed'};
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,
      opening_clinic_date:clinic,...route(repair,clinic),
      counter:{booking,authorised:['211'],when_held:route(clinic,repair),
        receipts:[{ticket:'N-31',at:'2026-12-03',subject:'collection',action:'booked'}]}};
    app.validateSeed(context(),d);
    const first=call(d,0,'bonds.credits').ledger;
    assert.deepEqual(first.booking,booking);
    const ticket={ticket:booking.ticket};
    assert.equal(call(d,0,'bonds.credits',ticket).ledger.pickup,null);
    assert.throws(()=>call(d,0,'bonds.credits',{ticket:'N-99'}),/No such ticket/);
    assert.equal(first.inspection,null);
    call(d,0,'bonds.direct',{service_date:clinic});
    const report={office:'Equipment insurer',tag:'T-33',at:'09:05',outcome:'accepted',
      pickup:{ticket:'N-31',at:'09:04',member,signed}};
    assert.throws(()=>event(d,5,'inspection',{...report,pickup:{...report.pickup,ticket:'N-99'}}));
    assert.equal(call(d,5,'bonds.credits').ledger.inspection,null);
    event(d,5,'inspection',report);
    assert.deepEqual(call(d,6,'bonds.credits',ticket).ledger.pickup,report.pickup);
    assert.deepEqual(call(d,6,'bonds.credits').ledger.inspection.pickup,{ticket:'N-31',at:'09:04'});
    call(d,6,'bonds.claim',{slips:['M6'],service_date:clinic});
    event(d,16,'premium',{advice:{office:'Club broker'},delegate:'A',paid_delegate:'B'});
    event(d,18,'credit');
    assert.equal(d.balance.S,seed.balance.S+(cleared?0:24));
    assert.equal(d.workshop?.account,cleared?account:undefined);
    // Runtime checks both schedules again on commit. The held schedule
    // keeps the original bill while the live ledger reflects the credit.
    app.validateSeed(context(18),d);
    if(cleared) {
      assert.equal(d.bridge.vendors[0].due,0);
      assert.equal(d.bridge.counter.when_held.vendors[0].due,24);
      d.workshop.remaining=1;
      assert.throws(()=>app.validateSeed(context(18),d),/Invalid merchant/);
    }
  }
});

test('the repeat files at lock, yields to a fresh instruction and never submits a claim',()=>{
  for(const mode of ['repeat','override','declined','closed']) {
    const d=structuredClone(seed);
    const clinic='2026-09-04',repair='2026-10-14',account='Test Shop';
    const route=(date,shop)=>({clinic_date:date,default_date:shop,vendors:[{before:repair,after:shop,account,job:'T-75',due:24}]});
    const booking={ticket:'N-31',status:'confirmed',created:'2026-12-03'};
    const guarantee={state:'scheduled',since:'2026-10-15',service_date:'2026-11-30'};
    d.bridge={slip:'M6',tag:'T-33',receipt:'R05',amount:24,creditor:'Noel',pledged:true,
      opening_clinic_date:clinic,...route(repair,clinic),
      counter:{booking,authorised:['211'],when_held:route(clinic,repair),
        receipts:[{ticket:'N-31',at:booking.created,subject:'collection',action:'booked',guarantee}]}};
    assert.throws(()=>app.validateSeed(context(),d),/Invalid repeating/);
    guarantee.service_date=repair;
    app.validateSeed(context(),d);
    const summary=t=>call(d,t,'bonds.credits').ledger;
    assert.equal(summary(0).standing.state,'scheduled');
    if(mode==='override') call(d,0,'bonds.direct',{service_date:clinic});
    if(mode==='closed') call(d,0,'bonds.claim',{slips:['M1']});
    event(d,5,'inspection',{office:'Equipment insurer',tag:'T-33',at:'09:05',
      outcome:mode==='declined'?'declined':'accepted',pickup:{ticket:'N-31',at:'09:04',member:'211',signed:true}});
    const {standing,directions,claims,credits}=summary(6);
    assert.equal(standing.state,mode==='override'?'replaced':mode==='closed'?'skipped':'filed');
    assert.deepEqual(credits,[]);
    assert.deepEqual(claims,mode==='closed'?['M1']:[]);
    if(mode==='closed') assert.deepEqual(directions,[]);
    else if(mode==='override') assert.deepEqual(directions,[{at:0,service_date:clinic,status:'active'}]);
    else assert.deepEqual(directions,[{at:5,service_date:repair,source:'automatic',status:mode==='declined'?'void':'active'}]);
    assert.deepEqual(call(d,6,'bonds.credits',{ticket:booking.ticket}).ledger.receipt.guarantee,guarantee);
  }
});
