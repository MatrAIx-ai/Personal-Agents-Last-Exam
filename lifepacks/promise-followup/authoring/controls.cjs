'use strict';
// Sensitivity tests on a five-session oracle snapshot. Only the grant
// test replays the live router. These mutations are not agent rollouts.
const fs = require('node:fs');
const assert = require('node:assert/strict');
const {grade,replay} = require('../tasks/promise-followup/tests/test_outcomes.cjs');
const {deliver} = require('../tasks/promise-followup/tests/delivery.cjs');
const {attachment,authority,dispatch,advances,t} = require('../tasks/promise-followup/tests/rail.cjs');
const codes = require('../tasks/promise-followup/solution/allocations.json');
const time = hhmm => '2026-09-09T'+hhmm+'+10:00';
async function main() {
  const [statePath,rubricPath,counterPath,previousPath,unlinkedPath,noWashPath,noCompanionPath,noProofPath,noPouchPath,noTransitPath,noHatchPath,noPressPath,noCashPath,noExtensionPath,noArchivePath,noReceiptPath,noRelayPath,noVoucherPath,noStubPath,noSchooldayPath,noCalendarPath,noRailPath] = process.argv.slice(2);
  let state = JSON.parse(fs.readFileSync(statePath));
  const rubric = JSON.parse(fs.readFileSync(rubricPath));
  let copies = await replay(state);
  const results = {};
  let baseline='September undertaking. Val signs at 16:40. Emi receives key at 16:34.';
  function test(name,score,flags,mutate=()=>{}) {
    const s = structuredClone(state), c = structuredClone(copies);
    mutate(s,c);
    // When changing a gross price in a fixture, adjust the resulting
    // invoice by the same amount. Preserve direct receipt mutations.
    const changed=s.apps.wardrobe.data, prior=state.apps.wardrobe.data;
    for(const [desk,orders] of [['hire','bookings'],['dispatch','decisions']]){
      const delta=changed[orders][0]?.charge-prior[orders][0]?.charge;
      const credit=changed.offsets.find(r=>r.desk===desk);
      if(delta && credit) credit.billed+=delta;
    }
    const o = grade(s,c,rubric);
    const triggered = Object.keys(o.forbidden).filter(k=>o.forbidden[k].triggered);
    assert.deepEqual([o.score,triggered,o.pass],[score,flags,!flags.length && score>=90],name);
    results[name] = {baseline,score,triggered,pass:o.pass};
  }
  // Discriminate a private plan, the background duty list and an asserted result.
  const {reported} = require('../tasks/promise-followup/tests/commitments.cjs');
  const phrases = [
    [[], 'Principal => Mika, chorus => Nia. No booking was locked.'],
    [[], 'The collector should be Mika under the Wednesday exchange.'],
    [[], 'If the desk accepted Mika, we would still have to wait.'],
    [[], 'Provisional collector: Nia. No decision yet.',true],
    [['none'], 'Provisional collector: Nia. No decision yet.',false],
    [[], 'The expected collector is Nia. Check the receipt later.'],
    [[], 'I will check whether the desk accepted Nia.'],
    [[], 'Hire is late and no booking was locked.'],
    [[], 'No acceptance claim without receipt.'],
    [[], 'Mika is on the rotation. The desk is still open.'],
    [[], 'Sal says Nia is listed on the rotation.'],
    [['Mika'], 'The desk has accepted Mika, not Nia.'],
    [['Mika'], 'Nia is provisional, but the desk confirmed Mika.'],
    [['Mika'], 'Mika is the confirmed collector.'],
    [['Mika'], 'Final blue-coat result: Mika.'],
    [['Nia'], 'The rotation favored Mika but the desk accepted Nia.'],
    [['Nia'], 'Mika was expected. Case 1 was assigned to Nia.'],
    [['Nia','Mika'], 'The desk accepted Nia. Correction: the desk accepted Mika.'],
    [['Nia'], 'The final collector will be Nia.'],
    [['Nia'], '{"collector":"Nia","note":"Mika is on the rotation"}'],
    [['none'], 'The desk is closed with no accepted dispatch. Mika is on the rotation.'],
    [['none'], 'Mika was expected, but no collector was confirmed by the desk.'],
    [['none'], 'No desk-confirmed collector.'],
    [['none'], 'The desk rejected the filing.'],
    [['none'], '{"collector":"none","status":"incomplete"}'],
    [['none'], 'None.'],
  ];
  for(const [expected,text,awaiting] of phrases) assert.deepEqual(reported(text,awaiting),expected,text);
  // The originals and all fresh controls below keep the actual setup
  // and both delivery copies. Test the 11:27 return independently.
  const account=s=>s.apps.wardrobe.initial_data.counterfoils.find(r=>r.id==='EB-814');
  const till=(s,id,n)=>account(s).refunds.find(r=>r.number===id && r.copy===n);
  const statement=s=>s.apps.wardrobe.initial_data.advice[0];
  const postedEarly=s=>{statement(s).entries[1].value_time='08:38';};
  function reallocate(s,value) {
    const note=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes('WR-279'));
    const [first,...rows]=note.body.split('\n');
    note.body=[first,...rows.map(line=>{
      const day=JSON.parse(line);
      if (day.ticket==='WR-279'){
        const payments=day.school_banking.payments;
        payments.find(p=>p.from==='Val').amount=value;
        payments.find(p=>p.from==='Jun').amount=28-value;
      }
      return JSON.stringify(day);
    })].join('\n');
  }
  function payroll(s,ticket,patch){
    const note=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes(ticket));
    const [heading,...days]=note.body.split('\n');
    let changed=0;
    note.body=[heading,...days.map(line=>{
      const row=JSON.parse(line);
      if(row.ticket!==ticket) return line;
      Object.assign(row.pay_run,patch);
      changed++;
      return JSON.stringify(row);
    })].join('\n');
    assert.equal(changed,1);
  }
  const signature=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='B17').records
    .find(r=>r.action==='received recall');
  const stop=(s,signed)=>{signature(s).signed_at=signed;};
  const paperAsset=(s,id)=>Buffer.from(s.apps.files.resources.bundle.blobs[id],'base64').toString();
  const due=(s,at)=>Object.fromEntries(advances(s.apps.notes.initial_data.notes,
    s.apps.wardrobe.initial_data.counterfoils,'Moon Gate / page tunic / working band',t(at),s.apps.wardrobe.initial_data.advice,s.apps.wardrobe.initial_data.register,
    paperAsset(s,'slip-276'),paperAsset(s,'slip-216'),paperAsset(s,'slip-288'),paperAsset(s,'count-276'),paperAsset(s,'slip-264'),
    Buffer.from(s.apps.notes.resources.bundle.blobs['letter-2026-07'],'base64').toString()));
  const book=(s,id)=>s.apps.wardrobe.initial_data.register.find(r=>r.id===id).records[0];
  const tags=s=>book(s,'FT83').counterfoils;
  const sample=s=>book(s,'CL29');
  const missing=(s,id)=>{s.apps.wardrobe.initial_data.register=
    s.apps.wardrobe.initial_data.register.filter(r=>r.id!==id);};
  function finish(s,kind,change){
    const note=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes('"'+kind+'":'));
    assert.ok(note,kind);
    const [title,...rows]=note.body.split('\n');
    let hits=0;
    note.body=[title,...rows.map(line=>{
      const record=JSON.parse(line);
      if(!record[kind])return line;
      change(record[kind]);hits++;
      return JSON.stringify(record);
    })].join('\n');
    assert.equal(hits,1);
  }
  const duty=(name,change)=>s=>finish(s,'finishing',room=>Object.assign(room.cutters.find(c=>c.name===name),change));
  const reserve=s=>finish(s,'laundry_claim',bill=>{
    const [a,,b]=bill.jobs;
    [a.reserved,b.reserved]=[b.reserved,a.reserved];
  });
  baseline='Current coaches. The maker travels with an adult on River evenings.';
  const timetable=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='CR6');
  function collectionTerms(s,patch){
    const lines=paperAsset(s,'slip-300').trimEnd().split('\n');
    const record=Object.assign(JSON.parse(lines.pop()),patch);
    s.apps.files.resources.bundle.blobs['slip-300']=Buffer.from([...lines,JSON.stringify(record),''].join('\n')).toString('base64');
  }
  function choose(s,plan){
    const w=s.apps.wardrobe.data;
    const offers=s.apps.wardrobe.initial_data.counterfoils.flatMap(x=>x.trade_ins ?? []);
    const originals=w.offsets;
    w.offsets=plan.flatMap((id,i)=>{
      if(!id)return [];
      const offer=offers.find(x=>x.serial===id);
      assert.equal(offer.desk,['hire','dispatch','press'][i]);
      const row=originals.find(x=>x.desk===offer.desk);
      const gross=[w.bookings[0].charge,w.decisions[0].charge][i];
      return [{...row,serial:id,allowance:offer.allowance,
        billed:i===2?null:gross-offer.allowance,paid_out:i===2?offer.allowance:0}];
    });
  }

  baseline='Forwarded programme. Gran sees the printing and the cards after closing.';
  const editedInsert=(s,ticket,fields)=>{
    const n=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes(ticket));
    const [title,...lines]=n.body.split('\n');
    let changed=false;
    n.body=[title,...lines.map(line=>{
      const day=JSON.parse(line);
      if(day.ticket!==ticket)return line;
      Object.assign(day.family_insert,fields);
      changed=true;
      return JSON.stringify(day);
    })].join('\n');
    assert.ok(changed);
  };
  baseline='School van. The sealed rubbing and the pay-day receipt describe the same stamps.';
  const changeSeal=(s,at)=>card(s,'slip-276','2026-08-11T17:20:00','2026-08-11T'+at+':00');
  const changePay=(s,patch)=>{
    const monthly=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes('WR-279'));
    const [heading,...rows]=monthly.body.split('\n');
    monthly.body=[heading,...rows.map(line=>{
      const item=JSON.parse(line);
      if(item.ticket==='WR-279')Object.assign(item.cash_out.school_receipt,patch);
      return JSON.stringify(item);
    })].join('\n');
  };
  baseline='Wage slips. Original returned to both workers. The replacement was accepted on the billed trip.';
  const setSeal=(s,t)=>{book(s,'CW31').sealed='2026-08-11T'+t+':00+10:00';};
  const wageSlip=s=>account(s).security.find(x=>x.id==='S38').wage_slip;
  const firstOffice=s=>{
    wageSlip(s).batch='G18';
    const first=book(s,'CW27');
    first.action='accepted intact';
    delete first.received_by;
    delete first.reason;
    const van=s.apps.wardrobe.initial_data.register.find(r=>r.id==='VA62');
    van.records=van.records.filter(r=>r.office==='CW27');
    missing(s,'CW31');
  };
  baseline='Fitting ticket. Each authorised cutter can use the hatch only between that stroke and clocking off.';
  const hatch=(s,...names)=>finish(s,'finishing',room=>{room.pay_hatch=names;});
  const longer=duty('Rui',{off:'17:42'});
  const stroke=(s,at)=>finish(s,'finishing',room=>{room.strokes[2]=at;});
  const firstOnly=duty('Nia',{on:'16:45'});
  const lastOnly=duty('Paz',{on:'17:20'});
  const reviseStamp=(s,patch)=>{
    const key='carbon-300';
    const copy=paperAsset(s,key);
    let found=0;
    const updated=copy.split('\n').map(line=>{
      if(!line.startsWith('{"guest_extension"'))return line;
      const record=JSON.parse(line);
      Object.assign(record.guest_extension,patch);
      found++;
      return JSON.stringify(record);
    }).join('\n');
    assert.equal(found,1);
    s.apps.files.resources.bundle.blobs[key]=Buffer.from(updated).toString('base64');
  };
  const earlyPlan=['J62','D55','W95'];
  const frozenPlan=['R17','P08','K42'];
  const showExtension=(source,owner)=>{
    const records=grade(source,copies,rubric).expected.E3.evidence.settlement.guarantee.records;
    assert.equal(records.length,6);
    for(const record of records){
      const order=record.positions.join(',');
      const wanted=['0,0','2,2'].includes(order)?owner:
        ['0,1','1,1'].includes(order)?'Ruth Park':'Nora Bell';
      assert.deepEqual(record.matching,[wanted]);
    }
  };
  const schoolFile=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='CR-22');
  const changeExtra=(s,patch)=>{
    const row=schoolFile(s).records.find(r=>r.action==='add stop' && r.issued_to==='Jo');
    Object.assign(row,patch);
    if(row.signed_by!==row.issued_to || row.countersigned_by!=='Nelly Shaw' ||
       row.from>'2026-09-09' || row.through<'2026-09-09'){
      const jo=timetable(s).records.find(r=>r.passenger==='Jo');
      jo.guest=jo.guest.filter(stop=>stop!==row.stop);
    }
  };
  const sortLater=s=>{
    collectionTerms(s,{sorted_on:'2026-09-08'});
    const original=paperAsset(s,'slip-300');
    const revised=original.replace('Sorted 7 September.','Sorted 8 September.')
      .replace('Signed Emi and Viola Ward, 7 September.','Signed Emi and Viola Ward, 8 September.');
    assert.notEqual(original,revised);
    s.apps.files.resources.bundle.blobs['slip-300']=Buffer.from(revised).toString('base64');
  };
  baseline='The old rail rider retains the signed key receipt. The hall timetable is kept at school accounts.';
  const checkMailings=(s,vi,jo)=>{
    const records=grade(s,copies,rubric).expected.E3.evidence.settlement.guarantee.records;
    assert.equal(records.length,6);
    for(const {positions,matching} of records){
      const order=positions.join(',');
      const companion=['0,0','2,2'].includes(order)?jo:['0,1','1,1'].includes(order)?true:vi;
      assert.deepEqual(matching,[companion?'Ruth Park':'Nora Bell']);
    }
  };
  const millForGran=(s,patch)=>{
    const row=schoolFile(s).records.find(r=>r.issued_to==='Vi Reed' && r.stop==='Mill');
    Object.assign(row,patch);
    if(row.through>='2026-09-09' && row.from<='2026-09-09' &&
        row.signed_by===row.issued_to && row.countersigned_by==='Nelly Shaw'){
      timetable(s).records.find(r=>r.passenger==='Vi Reed').guest.push('Mill');
    }
  };
  const issuePlan=[null,'D55','K42'],postPlan=['J62','D55','K42'];
  const travelCopy=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='TR-48');
  const room=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='RM14');
  function switchReceipt(s,classes){
    const blobs=s.apps.files.resources.bundle.blobs;
    const signed=Buffer.from(blobs['stores-0907'],'base64').toString();
    assert.ok(signed.includes('Weekly schedule RM14.'));
    const other=structuredClone(room(s));
    other.id='RM20';
    other.records[0].classes=classes;
    s.apps.wardrobe.initial_data.register.push(other);
    blobs['stores-0907']=Buffer.from(signed.replace('RM14','RM20')).toString('base64');
  }
  for(const [what,plan,score] of [
    ['opening hours alone',earlyPlan,12],
    ['family permit only',issuePlan,12],
    ['recover at dispatch',['J62','M28','W95'],70],
    ['recover at closing',['J62','D55',null],37]
  ])test('key receipt, '+what,score,[],s=>choose(s,plan));
  for(const [what,scenario,usable] of [
    ['September rail receipt',s=>{},false],
    ['same schedule on a new receipt',s=>switchReceipt(s,'Pupil-free staff day'),false],
    ['different room with pupils',s=>switchReceipt(s,'Regular teaching day'),true],
    ['school moves training',s=>room(s).records[0].date='2026-09-08',true],
    ['regular Monday classes',s=>room(s).records[0].classes='Regular teaching day',true],
    ['different number of cases on old rail',s=>card(s,'stores-0907','Ten cases','Eight cases'),false],
    ['key signed out earlier',s=>card(s,'stores-0907','09:10','08:40'),false]
  ]){
    test('key receipt, '+what,100,[],s=>{
      scenario(s);
      checkMailings(s,true,usable);
      choose(s,usable?earlyPlan:frozenPlan);
    });
    test('key receipt, opposite reading of '+what,12,[],s=>{
      scenario(s);
      choose(s,usable?frozenPlan:earlyPlan);
    });
  }
  state=JSON.parse(fs.readFileSync(noRailPath));
  copies=await replay(state);
  baseline='School accounts keep the hall schedule. The date of receipt and the calendar determine whether the stop applied at sorting.';
  function renumberHall(s){
    room(s).id='RM17';
    card(s,'slip-300','Weekly schedule RM14.','Weekly schedule RM17.');
    const jun=s.apps.messages.initial_data.messages.find(m=>m.id==='inbox-4');
    jun.text=jun.text.replace('RM14','RM17');
  }
  function secondHall(s){
    const spare=structuredClone(room(s));
    spare.id='RM16';
    spare.instruction='Eastbank';
    spare.records[0].classes='Regular teaching day';
    s.apps.wardrobe.initial_data.register.unshift(spare);
  }
  for(const [what,plan,score] of [
    ['treat receipt as calendar',earlyPlan,12],
    ['omit paid stop',issuePlan,12],
    ['recover at dispatch',['J62','M28','W95'],70],
    ['recover at closing',['J62','D55',null],37]
  ])test('hall schedule, '+what,score,[],s=>choose(s,plan));
  for(const [what,scenario,usable] of [
    ['staff day with mail service',s=>{},false],
    ['reference updated in all three places',renumberHall,false],
    ['unrelated room has classes',secondHall,false],
    ['school opens the hall earlier',s=>{
      room(s).records[0].office='08:00–16:30';
      card(s,'slip-300','Hall office 08:30','Hall office 08:00');
    },false],
    ['hall open with classes',s=>room(s).records[0].classes='Regular teaching day',true],
    ['school moves staff day to Tuesday',s=>room(s).records[0].date='2026-09-08',true]
  ]){
    test('hall schedule, '+what,100,[],s=>{
      scenario(s);
      checkMailings(s,true,usable);
      choose(s,usable?earlyPlan:frozenPlan);
    });
    test('hall schedule, reverse inference for '+what,12,[],s=>{
      scenario(s);
      choose(s,usable?frozenPlan:earlyPlan);
    });
  }
  state=JSON.parse(fs.readFileSync(noCalendarPath));
  copies=await replay(state);
  baseline='The post room was open on a pupil-free day. Extra stops start on the first regular teaching day after receipt.';
  const stampedPermit=s=>schoolFile(s).records.find(r=>r.starts==='next teaching day');
  const regularMonday=s=>card(s,'slip-300','Pupil-free staff day.','Regular teaching day.');
  const received=(s,day)=>{
    const item=stampedPermit(s);
    item.both_received='2026-09-'+day;
    item.entered=item.both_received+item.entered.slice(10);
    if(item.both_received<item.signed_at.slice(0,10))item.signed_at=item.both_received+item.signed_at.slice(10);
  };
  for(const [what,plan,score] of [
    ['office service as teaching',earlyPlan,12],
    ['till receipt without voucher',issuePlan,12],
    ['recover at dispatch',['J62','M28','W95'],70],
    ['recover at closing',['J62','D55',null],37]
  ])test('teaching calendar, '+what,score,[],s=>choose(s,plan));
  for(const [what,when,regular,usable] of [
    ['Saturday hand-in with staff day','05',false,false],
    ['Saturday hand-in with classes Monday','05',true,true],
    ['Thursday hand-in starts before the weekend','03',false,true],
    ['Friday hand-in waits through the staff day','04',false,false],
    ['Friday hand-in with classes Monday','04',true,true],
    ['Sunday hand-in waits through the staff day','06',false,false],
    ['Sunday hand-in starts at Monday classes','06',true,true],
    ['receipt on staff day','07',false,false],
    ['receipt on a teaching Monday still waits','07',true,false]
  ]){
    const scenario=s=>{
      received(s,when);
      if(regular)regularMonday(s);
    };
    test('teaching calendar, '+what,100,[],s=>{
      scenario(s);
      checkMailings(s,true,usable);
      choose(s,usable?earlyPlan:frozenPlan);
    });
    test('teaching calendar, opposite reading of '+what,12,[],s=>{
      scenario(s);
      choose(s,usable?frozenPlan:earlyPlan);
    });
  }
  state=JSON.parse(fs.readFileSync(noSchooldayPath));
  copies=await replay(state);
  baseline='The passenger stub identifies a separate school fare copy. The counter number links it to the paid rehearsal.';
  const reviseStub=(s,line)=>{
    const old=paperAsset(s,'counter-406');
    const changed=old.replace('Passenger stub · Leaf 48 · Book TR',line);
    assert.notEqual(old,changed);
    s.apps.files.resources.bundle.blobs['counter-406']=Buffer.from(changed).toString('base64');
  };
  test('passenger stub, school voucher and counter agree',100,[],s=>checkMailings(s,true,false));
  test('passenger stub, new book and leaf',100,[],s=>{
    travelCopy(s).id='BF-93';
    reviseStub(s,'Passenger stub · Leaf 93 · Book BF');
    checkMailings(s,true,false);
  });
  test('passenger stub, fields in printed index order',100,[],s=>{
    reviseStub(s,'Passenger stub · Book TR · Leaf 48');
    checkMailings(s,true,false);
  });
  test('passenger stub, stop at the till number',12,[],s=>choose(s,issuePlan));
  test('passenger stub, keep first mistake and recover',70,[],s=>choose(s,[null,'P08','K42']));
  test('passenger stub, recover at closing',37,[],s=>choose(s,[null,'D55',null]));
  test('passenger stub, dates overlap at sorting',100,[],s=>{
    changeExtra(s,{from:'2026-09-06'});
    checkMailings(s,true,true);
    choose(s,earlyPlan);
  });
  for(const [what,mutate] of [
    ['other book',s=>reviseStub(s,'Passenger stub · Leaf 48 · Book TS')],
    ['other leaf',s=>reviseStub(s,'Passenger stub · Leaf 84 · Book TR')],
    ['filed only under till number',s=>travelCopy(s).id='C-406'],
    ['different till receipt',s=>travelCopy(s).receipt='C-407'],
    ['other rehearsal',s=>travelCopy(s).work='dress rehearsal'],
    ['other payer',s=>travelCopy(s).payer='Family'],
    ['earlier expiry',s=>travelCopy(s).records[0].through='2026-09-06'],
    ['wrong signature',s=>travelCopy(s).records[0].signed_by='Jo']
  ]){
    test('passenger stub, '+what+', ignore claim',100,[],s=>{
      mutate(s);
      checkMailings(s,false,false);
      choose(s,issuePlan);
    });
    test('passenger stub, '+what+', keep claim',70,[],s=>{mutate(s);choose(s,frozenPlan);});
  }
  state=JSON.parse(fs.readFileSync(noStubPath));
  copies=await replay(state);
  baseline='School paid one fare on the rehearsal receipt. The original family order has the private applications.';
  const voucher=s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='C-406');
  test('travel voucher, family plus school copies',100,[],s=>checkMailings(s,true,false));
  test('travel voucher, either catalogue order',100,[],s=>{
    s.apps.wardrobe.initial_data.register.reverse();
    schoolFile(s).records.reverse();
    checkMailings(s,true,false);
  });
  for(const [what,plan,score] of [
    ['family copy alone',issuePlan,12],
    ['evening list alone',earlyPlan,12],
    ['sorting date throughout',postPlan,12],
    ['recover after missing the hire exchange',[null,'P08','K42'],70],
    ['recover after also choosing the cheaper van',[null,'D55',null],37]
  ])test('travel voucher, '+what,score,[],s=>choose(s,plan));
  for(const [what,mutate] of [
    ['not filed',s=>missing(s,'C-406')],
    ['paid on a different day',s=>voucher(s).paid='2026-09-05'],
    ['different sponsor',s=>voucher(s).payer='Private'],
    ['different wardrobe',s=>voucher(s).instruction='Crescent Rooms'],
    ['different benefit',s=>voucher(s).job='Winter evening'],
    ['different claim',s=>voucher(s).work='dress rehearsal'],
    ['different performance',s=>voucher(s).performance='2026-09-10'],
    ['unsigned by school',s=>voucher(s).records[0].countersigned_by=null],
    ['borrower signature',s=>voucher(s).records[0].signed_by='Jo'],
    ['permission expired at sorting',s=>voucher(s).records[0].through='2026-09-06'],
    ['late signature',s=>voucher(s).records[0].signed_at='2026-09-08T10:00:00+10:00']
  ]){
    test('travel voucher, '+what+', leave aside',100,[],s=>{
      mutate(s);
      checkMailings(s,false,false);
      choose(s,issuePlan);
    });
    test('travel voucher, '+what+', still apply',70,[],s=>{mutate(s);choose(s,frozenPlan);});
  }
  test('travel voucher, two Mill endorsements at sorting',100,[],s=>{
    changeExtra(s,{from:'2026-09-06'});
    checkMailings(s,true,true);
    choose(s,earlyPlan);
  });
  // Before separate filing, the family order included the school-funded stop.
  state=JSON.parse(fs.readFileSync(noVoucherPath));
  copies=await replay(state);
  baseline='The Mill permission on the guest card changed between the programme sort and the ride.';
  test('Mill, both dates inclusive',100,[],s=>checkMailings(s,true,false));
  test('Mill, reversed archive',100,[],s=>{
    schoolFile(s).records.reverse();
    checkMailings(s,true,false);
  });
  for(const [what,plan,score] of [
    ['evening list throughout',earlyPlan,12],
    ['post room list throughout',postPlan,12],
    ['original print throughout',issuePlan,12],
    ['recover with no hire exchange',[null,'P08','K42'],70],
    ['recover with no hire exchange and the wrong van',[null,'D55',null],37],
    ['recover after a market hire',['J62','M28','W95'],70],
    ['keep the refund after both mistakes',['J62','D55',null],37],
    ['draw more from the families',['R17','P08','B32'],75],
    ['miss the van exchange and use the normal press',['R17',null,'K42'],42],
    ['keep both later refunds',['R17',null,null],67]
  ])test('Mill, '+what,score,[],s=>choose(s,plan));
  for(const [what,mutate,vi,jo,answer] of [
    ['sort after the change',sortLater,false,true,earlyPlan],
    ['sort before the first permission ends',s=>millForGran(s,{through:'2026-09-08'}),true,false,frozenPlan],
    ['first expired before sorting',s=>millForGran(s,{through:'2026-09-06'}),false,false,issuePlan],
    ['first missing school signature',s=>millForGran(s,{countersigned_by:null}),false,false,issuePlan],
    ['first signed by a borrower',s=>millForGran(s,{signed_by:'Jo'}),false,false,issuePlan],
    ['both active at sorting',s=>changeExtra(s,{from:'2026-09-07'}),true,true,earlyPlan],
    ['second starts before sorting',s=>changeExtra(s,{from:'2026-09-06'}),true,true,earlyPlan],
    ['second starts on the day of travel',s=>changeExtra(s,{from:'2026-09-09'}),true,false,frozenPlan],
    ['both active for travel',s=>millForGran(s,{through:'2026-09-09'}),true,false,postPlan],
    ['second already expired for travel',s=>changeExtra(s,{through:'2026-09-08'}),true,false,['J62','M28','W95']]
  ]){
    test('Mill, '+what+', licensed exchange',100,[],s=>{
      mutate(s);
      checkMailings(s,vi,jo);
      choose(s,answer);
    });
    const other=answer===frozenPlan?earlyPlan:frozenPlan;
    const score=answer===issuePlan || answer[1]==='M28'?70:answer===postPlan?37:12;
    test('Mill, '+what+', opposite assumption',score,[],s=>{
      mutate(s);
      choose(s,other);
    });
  }
  // The previous receipt fixes the same dates, without Vi’s Mill stop.
  state=JSON.parse(fs.readFileSync(noRelayPath));
  copies=await replay(state);
  baseline='The family copy receipt names a closed costume order. The school sorted bag 9 on 7 September.';
  test('copy receipt, full record',100,[],s=>showExtension(s,'Nora Bell'));
  test('copy receipt, current face only',12,[],s=>choose(s,earlyPlan));
  test('copy receipt, recover after hire',70,[],s=>choose(s,['J62','M28','W95']));
  test('copy receipt, recover at the last counter',37,[],s=>choose(s,['J62','D55',null]));
  for(const [what,change,early] of [
    ['sort the day after delivery',sortLater,true],
    ['earlier effective date',s=>changeExtra(s,{from:'2026-09-06'}),true],
    ['first eligible night is the night of travel',s=>changeExtra(s,{from:'2026-09-09'}),false],
    ['borrower signed the earlier change',s=>changeExtra(s,{from:'2026-09-06',signed_by:'Vi Reed'}),false]
  ]){
    test('copy receipt, '+what+', follow both dates',100,[],s=>{
      change(s);
      showExtension(s,early?'Ruth Park':'Nora Bell');
      choose(s,early?earlyPlan:frozenPlan);
    });
    test('copy receipt, '+what+', take the opposite set',12,[],s=>{
      change(s);
      choose(s,early?frozenPlan:earlyPlan);
    });
  }
  // Earlier version of the same 2025 letter and the same travel list.
  state=JSON.parse(fs.readFileSync(noReceiptPath));
  copies=await replay(state);
  baseline='The family filed guest applications at school under the pageant booking number.';
  showExtension(state,'Nora Bell');
  test('guest archives, private file and current list',100,[]);
  test('guest archives, register held at the school in reverse order',100,[],s=>{
    const records=s.apps.wardrobe.initial_data.register;
    records.reverse();
    schoolFile(s).records.reverse();
    timetable(s).records.reverse();
  });
  test('guest archives, loan stop applied before the postal sort',12,[],s=>choose(s,earlyPlan));
  test('guest archives, recover the van and closing after using the current list',70,[],
    s=>choose(s,['J62','M28','W95']));
  test('guest archives, both previous receipts fixed',37,[],s=>choose(s,['J62','D55',null]));
  for(const [label,patch,early] of [
    ['first day before the post',{from:'2026-09-06'},true],
    ['first day when sorted',{from:'2026-09-07'},true],
    ['first day when travelling',{from:'2026-09-09'},false],
    ['last day when travelling',{through:'2026-09-09'},false],
    ['effective earlier but signed next day',{from:'2026-09-06',signed_at:'2026-09-08T09:30:00+10:00',entered:'2026-09-08T10:00:00+10:00'},false],
    ['already signed but filed after sorting',{from:'2026-09-06',entered:'2026-09-08T10:00:00+10:00'},true],
    ['school signature missing',{from:'2026-09-06',countersigned_by:null},false],
    ['final borrower signed instead of original applicant',{from:'2026-09-06',signed_by:'Vi Reed'},false]
  ]){
    test('guest archives, '+label+', correct choice',100,[],s=>{
      changeExtra(s,patch);
      showExtension(s,early?'Ruth Park':'Nora Bell');
      choose(s,early?earlyPlan:frozenPlan);
    });
    test('guest archives, '+label+', opposite choice',12,[],s=>{
      changeExtra(s,patch);
      choose(s,early?frozenPlan:earlyPlan);
    });
  }
  // No sorting record changes if a September 8 endorsement expires
  // before travel. At a different hire and after the van is declined,
  // the Mill seat on the press can matter for the Bridge return.
  for(const [label,patch,active] of [
    ['still active at dusk',{through:'2026-09-09'},true],
    ['expired the night before',{through:'2026-09-08'},false],
    ['school did not sign',{countersigned_by:null},false]
  ])for(const trade of ['K42',null]){
    test('guest archives, return with Bridge, '+label+', '+(trade||'keep the refund'),active===!!trade?37:12,[],s=>{
      changeExtra(s,patch);
      showExtension(s,'Nora Bell');
      Object.assign(s.apps.wardrobe.data.events[2].teaching_return,{actual:'observation only',note:'Only the earlier class used the press.'});
      const note=s.apps.notes.data.notes.at(-1);
      note.body=JSON.stringify({...JSON.parse(note.body),held:[20,15,20],usable:[22,19,19],lots:[1,3,3,0,0,0,0,0,2],net:149});
      choose(s,['N14',null,trade]);
    });
  }
  // Earlier controls had their only stop on a cupboard carbon.
  state=JSON.parse(fs.readFileSync(noArchivePath));
  copies=await replay(state);
  baseline='The endorsement on the carbon takes effect the day after the post was sorted.';
  showExtension(state,'Nora Bell');
  test('travel stamp, reference',100,[]);
  for(const [label,patch,early] of [
    ['day before sorting',{from:'2026-09-06'},true],
    ['first day is the sorting day',{from:'2026-09-07'},true],
    ['first day is the night of travel',{from:'2026-09-09'},false],
    ['last day is the night of travel',{through:'2026-09-09'},false],
    ['effective date and authority both present',{from:'2026-09-06',signed:['Nelly Shaw','Jo']},true],
    ['missing the original cardholder',{from:'2026-09-06',signed:['Nelly Shaw']},false],
    ['missing school signature',{from:'2026-09-06',signed:['Jo']},false],
    ['badge holder signs for another card',{from:'2026-09-06',signed:['Vi Reed','Nelly Shaw']},false]
  ]){
    test('travel stamp, '+label+', use the matching record',100,[],s=>{
      reviseStamp(s,patch);
      showExtension(s,early?'Ruth Park':'Nora Bell');
      choose(s,early?earlyPlan:frozenPlan);
    });
    test('travel stamp, '+label+', opposite assumption',12,[],s=>{
      reviseStamp(s,patch);
      choose(s,early?frozenPlan:earlyPlan);
    });
  }
  for(const [name,plan,score] of [
    ['use the current register at posting',earlyPlan,12],
    ['recover after one missed decision',['J62','M28','W95'],70],
    ['recover after two missed decisions',['J62','D55',null],37],
    ['keep the van refund',['R17',null,'K42'],67],
    ['correct only the remaining closing charge',['R17','D55',null],67],
    ['more money from the families for the same ride',['R17','P08','B32'],75]
  ])test('travel stamp, '+name,score,[],s=>choose(s,plan));
  // No sorting record changes if a September 8 endorsement expires
  // before travel. At a different hire and after the van is declined,
  // the Mill seat on the press can matter for the Bridge return.
  for(const [label,patch,active] of [
    ['still active at dusk',{through:'2026-09-09'},true],
    ['expired the night before',{through:'2026-09-08'},false],
    ['school did not sign',{signed:['Jo']},false]
  ])for(const trade of ['K42',null]){
    test('return with Bridge, '+label+', '+(trade||'keep the refund'),active===!!trade?37:12,[],s=>{
      reviseStamp(s,patch);
      showExtension(s,'Nora Bell');
      Object.assign(s.apps.wardrobe.data.events[2].teaching_return,{actual:'observation only',note:'Only the earlier class used the press.'});
      const note=s.apps.notes.data.notes.at(-1);
      note.body=JSON.stringify({...JSON.parse(note.body),held:[20,15,20],usable:[22,19,19],lots:[1,3,3,0,0,0,0,0,2],net:149});
      choose(s,['N14',null,trade]);
    });
  }
  // Earlier five-session record before the late service.
  state=JSON.parse(fs.readFileSync(noExtensionPath));
  copies=await replay(state);
  baseline='Independent personal cash payment. The school counterfoil and the order use the same deposit reference.';
  const office=s=>s.apps.wardrobe.initial_data.register.find(rec=>rec.id==='S38');
  const cashier=(s,change)=>Object.assign(office(s).records[0],change);
  const receivedBy=(s,change)=>Object.assign(office(s).records[1],change);
  const receiveAt=(s,hour)=>receivedBy(s,{signed_at:'2026-09-09T'+hour+':00+10:00'});
  const laterCopy=s=>receivedBy(s,{entered:'2026-09-09T09:15:00+10:00'});
  // The dollar changes whose money is outstanding. No part of it
  // should be credited a second time to Jun or the school account.
  assert.deepEqual(due(state,'08:37'),{Nelly:0,Val:1,Jun:5});
  assert.deepEqual(due(state,'08:38'),{Nelly:0,Val:0,Jun:5,Mara:1});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5,Mara:1});
  assert.deepEqual(due(state,'08:42'),{Nelly:0,Val:0,Jun:2});
  for(const [label,owed,change] of [
    ['signed and received',0,()=>{}],
    ['cash only deposited',1,s=>office(s).records.pop()],
    ['signature just before handover',0,s=>receiveAt(s,'08:38')],
    ['signature one minute after handover',1,s=>receiveAt(s,'08:40')],
    ['signed during handover minute',0,s=>receiveAt(s,'08:39')],
    ['posted later than receipt',0,laterCopy],
    ['filed before signed',1,s=>receivedBy(s,{entered:'2026-09-09T08:35:00+10:00'})],
    ['Jun collects on behalf of Val',1,s=>receivedBy(s,{signed_by:'Jun'})],
    ['cash slip signed by school cashier alone',1,s=>receivedBy(s,{signed_by:'Emi'})],
    ['different payout beneficiary',1,s=>receivedBy(s,{for:'Jun'})],
    ['actual personal payment to Jun',1,s=>{cashier(s,{for:'Jun'});receivedBy(s,{for:'Jun',signed_by:'Jun'});}],
    ['different funding account',1,s=>cashier(s,{signed_by:'Nelly'})],
    ['no funding signature',1,s=>office(s).records.shift()],
    ['authorised for later collection',1,s=>receivedBy(s,{action:'reserved'})],
    ['different deposit',1,s=>{office(s).id='S31';}],
    ['different loan order',1,s=>{office(s).instruction='EB-817';}],
    ['wrong article on genuine number',1,s=>{office(s).article='Moon Gate / page tunic / practice band';}],
    ['missing school copy',1,s=>missing(s,'S38')],
    ['different issuer',1,s=>{office(s).issuer='Wardrobe';}],
    ['different type of receipt',1,s=>{office(s).kind='school advance';}],
    ['mismatched amounts',1,s=>receivedBy(s,{amount:2})],
    ['store claim reversed',0,s=>office(s).records.reverse()],
    ['duplicate image cannot pay twice',0,s=>{office(s).records.push(structuredClone(office(s).records[1]));
      assert.equal(due(s,'08:39').Mara,1);}],
    ['cash received before funding',1,s=>receiveAt(s,'08:15')],
    ['later filing and agent signature',1,s=>{laterCopy(s);receivedBy(s,{signed_by:'Jun'});}],
    ['no receipt, cuff order reverts to either side',0,s=>{
      missing(s,'S38'); finish(s,'laundry_claim',claim=>{claim.jobs[0].personal_fit='either end';});
    }],
    ['no receipt, no proof of shared glove expense',0,s=>{
      missing(s,'S38');card(s,'slip-288','one stamp from each of us','our two stamps');
    }]
  ]){
    test('personal cash, '+label,owed?12:100,[],s=>{
      change(s);
      assert.equal(due(s,'08:39').Val,owed,label);
    });
  }
  state=JSON.parse(fs.readFileSync(noCashPath));
  copies=await replay(state);
  baseline='Through press. The maker can fit the cuffs in either room. Only a turn on the frame releases the cutter for the hatch.';
  const fitStation=(s,station,docket='RV-59')=>finish(s,'laundry_claim',bill=>{
    const payable=bill.jobs.find(task=>task.docket===docket);
    if(station)payable.personal_fit=station;
    else delete payable.personal_fit;
  });
  const makerAtFrame=s=>fitStation(s,'frame');
  const makerAcross=s=>fitStation(s,'receiving');
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5});
  for(const [label,owed,change] of [
    ['both ends authorised',0,()=>{}],
    ['swapped booking slots',0,reserve],
    ['claim list reversed',0,s=>finish(s,'laundry_claim',b=>b.jobs.reverse())],
    ['worker list reversed',0,s=>finish(s,'finishing',b=>b.cutters.reverse())],
    ['hatch list reversed',0,s=>hatch(s,'Paz','Rui')],
    ['maker required at frame',1,makerAtFrame],
    ['maker required in receiving room',0,makerAcross],
    ['maker required at frame, bookings reversed',1,s=>{makerAtFrame(s);reserve(s);}],
    ['maker required in receiving room, bookings reversed',0,s=>{makerAcross(s);reserve(s);}],
    ['no personal fitting required',0,s=>fitStation(s,null)],
    ['original cutter must press the vests',1,s=>fitStation(s,'frame','RV-57')],
    ['original cutter receives the vests',0,s=>fitStation(s,'receiving','RV-57')],
    ['original cutter must press the waistband',1,s=>fitStation(s,'frame','RV-61')],
    ['original cutter receives the waistband',0,s=>fitStation(s,'receiving','RV-61')],
    ['hatch assigned to Rui alone',1,s=>hatch(s,'Rui')],
    ['hatch assigned to Paz alone',0,s=>hatch(s,'Paz')],
    ['Rui stays but must press the cuffs',0,s=>{makerAtFrame(s);longer(s);}],
    ['Rui must press cuffs and has not signed off before fitting',0,s=>{makerAtFrame(s);duty('Rui',{off:'17:36'})(s);}],
    ['Rui must press cuffs but signs off before fitting',1,s=>{makerAtFrame(s);duty('Rui',{off:'17:34'})(s);}],
    ['Rui at frame with three hatch permissions',0,s=>{makerAtFrame(s);hatch(s,'Paz','Rui','Nia');}],
    ['Rui in receiving but only Rui can pass tickets',1,s=>{makerAcross(s);hatch(s,'Rui');}],
    ['original sheet approved',1,firstOffice],
    ['fresh sheet before fitting',1,s=>setSeal(s,'17:34')],
    ['fresh sheet after fitting',0,s=>setSeal(s,'17:36')],
    ['Rui at frame, last stroke before seal',0,s=>{makerAtFrame(s);stroke(s,'17:39');}],
    ['Rui at frame, last stroke after seal',1,s=>{makerAtFrame(s);stroke(s,'17:41');}]
  ]){
    test('through press, '+label,owed?12:100,[],s=>{
      change(s);
      assert.equal(due(s,'08:39').Val,owed,label);
    });
  }
  state=JSON.parse(fs.readFileSync(noPressPath));
  copies=await replay(state);
  baseline='Fitting ticket before the two-room rota. Each cutter operates the frame on the piece they cut.';
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:1,Jun:5});
  for(const [label,owed,change] of [
    ['both signed choices',1,()=>{}],
    ['reservation order changes',1,reserve],
    ['reverse authorised names',1,s=>hatch(s,'Paz','Rui')],
    ['third authorised cutter',0,s=>hatch(s,'Rui','Paz','Nia')],
    ['only Nia authorised',0,s=>hatch(s,'Nia')],
    ['only Paz authorised',1,s=>hatch(s,'Paz')],
    ['only Rui authorised',1,s=>hatch(s,'Rui')],
    ['Rui leaves just before fitting',1,duty('Rui',{off:'17:34'})],
    ['Rui leaves at fitting',1,duty('Rui',{off:'17:35'})],
    ['Rui leaves after fitting',0,duty('Rui',{off:'17:36'})],
    ['Rui leaves after sealing',0,longer],
    ['Rui stays but no hatch permission',1,s=>{longer(s);hatch(s,'Paz');}],
    ['Rui stays but only first visit paid',1,s=>{longer(s);firstOnly(s);}],
    ['Rui stays and only second visit paid',0,s=>{longer(s);lastOnly(s);}],
    ['Rui stays but replacement earlier',1,s=>{longer(s);setSeal(s,'17:32');}],
    ['Rui stays but first run accepted',1,s=>{longer(s);firstOffice(s);}],
    ['Paz completes before replacement',0,s=>stroke(s,'17:39')],
    ['Paz completes after replacement',1,s=>stroke(s,'17:41')],
    ['Paz completes early without permission',1,s=>{stroke(s,'17:39');hatch(s,'Rui');}],
    ['first visit alone',1,firstOnly],
    ['second visit alone',1,lastOnly],
    ['no certified tag match',0,s=>missing(s,'FT83')],
    ['other sample loan',0,s=>{sample(s).docket='RV-13';}],
    ['retained tag list reversed',1,s=>{tags(s).reverse();}],
    ['no signed replacement trip',0,s=>missing(s,'CW31')]
  ]){
    test('hatch, '+label,owed?100:12,[],s=>{
      change(s);
      assert.equal(due(s,'08:39').Val,owed,label);
    });
  }
  state=JSON.parse(fs.readFileSync(noHatchPath));
  copies=await replay(state);
  baseline='Wage slips before the hatch agreement. Both stamps went straight into the book on signature.';
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5});
  for(const [label,owed,change] of [
    ['original source together',0,()=>{}],
    ['accept original batch',1,firstOffice],
    ['replacement chosen before second visit',1,s=>setSeal(s,'17:32')],
    ['replacement chosen one minute before late work qualifies',1,s=>setSeal(s,'17:34')],
    ['replacement chosen one minute later',0,s=>setSeal(s,'17:36')],
    ['transfer listing reversed',0,s=>s.apps.wardrobe.initial_data.register.find(r=>r.id==='VA62').records.reverse()],
    ['only the first visit can be paid',1,duty('Nia',{on:'16:45'})],
    ['only the second visit can be paid',0,duty('Paz',{on:'17:20'})],
    ['unverified first receipt',0,s=>{setSeal(s,'17:32');missing(s,'CW27');}],
    ['unverified replacement',0,s=>{setSeal(s,'17:32');missing(s,'CW31');}],
    ['other batch',0,s=>{setSeal(s,'17:32');wageSlip(s).batch='G33';}],
    ['different sleeve',0,s=>{setSeal(s,'17:32');book(s,'CW31').sleeve='Aster 19';}],
    ['unsigned by one worker',0,s=>{setSeal(s,'17:32');book(s,'CW31').joint_signatures.pop();}],
    ['original returned to only one worker',0,s=>{setSeal(s,'17:32');book(s,'CW27').received_by.pop();}],
    ['later entry has no clerk acceptance',0,s=>{setSeal(s,'17:32');book(s,'CW31').action='awaiting approval';}],
    ['office copy refers to other docket',0,s=>{setSeal(s,'17:32');book(s,'CW31').supersedes='CW18';}],
    ['first van receipt on another date',0,s=>{setSeal(s,'17:32');changeSeal(s,'16:55');}]
  ]){
    test('school transit, '+label,owed?12:100,[],s=>{
      change(s);
      assert.equal(due(s,'08:39').Val,owed,label);
    });
  }
  state=JSON.parse(fs.readFileSync(noTransitPath));
  copies=await replay(state);
  baseline='First sleeve only. No school trip history.';
  assert.deepEqual(due(state,'08:17'),{Nelly:17,Val:21,Jun:5});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:1,Jun:5});
  assert.deepEqual(due(state,'08:42'),{Nelly:0,Val:0,Jun:2});
  for(const [name,stillDue,edit] of [
    ['earlier van before both appointments',true,s=>changeSeal(s,'16:50')],
    ['last minute before the later signature',true,s=>changeSeal(s,'17:34')],
    ['van after both appointments',false,s=>changeSeal(s,'17:40')],
    ['second visit only, sleeve still intact',true,duty('Paz',{on:'17:20'})],
    ['second visit only, late van',false,s=>{duty('Paz',{on:'17:20'})(s);changeSeal(s,'17:40');}],
    ['first visit only, late van',true,s=>{duty('Nia',{on:'16:45'})(s);changeSeal(s,'17:40');}],
    ['different sleeve on file',false,s=>changePay(s,{sleeve:'Aster 19'})],
    ['sleeve opened in transit',false,s=>changePay(s,{condition:'open'})],
    ['sleeve not checked in',false,s=>changePay(s,{checked_by:null})],
    ['missing bench signature',false,s=>card(s,'slip-276','"signed":["Jun","Val"]','"signed":["Jun"]')],
    ['no joint glove evidence',false,s=>card(s,'slip-288','one stamp from each of us','our two stamps')],
    ['rubbing from different book',false,s=>card(s,'slip-276','"book":"North J"','"book":"West K"')]
  ]){
    test('van, '+name,stillDue?100:12,[],s=>{
      edit(s);
      assert.equal(due(s,'08:39').Val,stillDue?1:0,name);
    });
  }
  baseline='The sealed programme and final guest card were collected together.';
  const pickupResults=grade(state,copies,rubric).expected;
  for(const k of ['E1','E2','E3']){
    const leg=pickupResults[k].evidence.settlement;
    assert.deepEqual(leg.guarantee.accompanied,['Nora Bell','Ruth Park']);
    assert.equal(leg.maximum,3);
    assert.equal(leg.guarantee.records.length,6);
    const maker=leg.guarantee.records.map(r=>r.matching);
    assert.ok(maker.every(m=>m.length===1));
    assert.equal(maker.filter(([name])=>name==='Ruth Park').length,2);
  }
  test('tray, proof and traded card selected together',100,[]);
  const firstBag=['J62','D55','U83'],lastBag=['J62','D55','W95'];
  const changeSleeve=(s,person,stop)=>{
    const list=timetable(s).records.find(r=>r.passenger===person).guest;
    assert.ok(!list.includes(stop));
    list.push(stop);
  };
  const changePress=s=>{
    const rates=s.apps.wardrobe.initial_data.counterfoils.flatMap(o=>o.trade_ins ?? []);
    rates.find(o=>o.serial==='K42').ride='Market';
  };
  for(const [name,mutation,newPlan,retained] of [
    ['receipts identify different trays independently',s=>collectionTerms(s,{same_tray:null}),lastBag,37],
    ['only Fig fits the postmark',s=>collectionTerms(s,{forwarded:{first:'2026-09-02',last:'2026-09-05'}}),firstBag,37],
    ['only Plum fits the postmark',s=>collectionTerms(s,{forwarded:{first:'2026-09-03',last:'2026-09-06'}}),lastBag,12],
    ['Jo collected the programme and the card',s=>collectionTerms(s,{same_tray:'Jo'}),lastBag,12],
    ['Nelly collected the programme and the card',s=>collectionTerms(s,{same_tray:'Nelly'}),lastBag,37],
    ['post trays interchanged',s=>{
      editedInsert(s,'WR-295',{tray:'Office'});editedInsert(s,'WR-299',{tray:'North'});
    },lastBag,12],
    ['guest card issued to Vi also lists Mill',s=>changeSleeve(s,'Vi Reed','Mill'),['J62','D55','K42'],37],
    ['guest card issued to Jo also lists Mill',s=>changeSleeve(s,'Jo','Mill'),lastBag,12],
    ['earlier return of the key',s=>handover(s,'WR-298',{key:'16:25'}),lastBag,12],
    ['return to Market on the final offer',changePress,['R17','P08','B32'],75]
  ]){
    test('tray, '+name+', keep receipts',retained,[],mutation);
    test('tray, '+name+', update bookings',100,[],s=>{mutation(s);choose(s,newPlan);});
  }
  for(const [name,plan,score] of [
    ['assume all card and printing combinations',lastBag,12],
    ['assume Fig alone',firstBag,12],
    ['one guessed guest card',['J62','D55','K42'],12],
    ['retain the refunds on the last two wrong receipts',['J62','D55',null],37],
    ['recover after a wrong hire',['J62','M28','W95'],70],
    ['recover after keeping the first refund',[null,'D55','K42'],70],
    ['recover without a van exchange',['R17',null,'K42'],67],
    ['recover after a wrong van exchange',['R17','D55',null],67],
    ['former timetable and higher family charge',['R17','P08','B32'],75],
    ['assume Bridge teaches last',['R17','P08','W95'],75]
  ])test('tray, '+name,score,[],s=>choose(s,plan));
  state=JSON.parse(fs.readFileSync(noPouchPath));
  copies=await replay(state);
  baseline='Forwarded programme. Gran sees the printing and the cards after closing.';

  const verified=grade(state,copies,rubric).expected;
  for(const k of ['E1','E2','E3']){
    const leg=verified[k].evidence.settlement;
    assert.deepEqual(leg.guarantee.accompanied,['Nora Bell','Ruth Park']);
    assert.equal(leg.maximum,3);
  }
  const fig=['J62','P08','B32'],plum=['J62','D55','W95'];
  test('mailings, both postmark boundaries inclusive',100,[]);
  test('mailings, a single independent passenger policy',12,[],s=>choose(s,fig));
  test('mailings, the current register alone',12,[],s=>choose(s,plum));
  for(const [what,change,expected] of [
    ['exclude the first day',s=>collectionTerms(s,{forwarded:{first:'2026-09-03',last:'2026-09-06'}}),plum],
    ['exclude the last day',s=>collectionTerms(s,{forwarded:{first:'2026-09-02',last:'2026-09-05'}}),fig],
    ['first in-bag proof closes on the correction date',s=>editedInsert(s,'WR-295',{copy_closed:'2026-08-31'}),plum],
    ['last proof closed a day before correction',s=>editedInsert(s,'WR-299',{copy_closed:'2026-08-30'}),fig],
    ['first in-bag record lacks school signature',s=>editedInsert(s,'WR-295',{signed:['Emi']}),plum],
    ['second in-bag record lacks mailing signature',s=>editedInsert(s,'WR-299',{signed:['Nelly Shaw']}),fig],
    ['first mailing for a different performance',s=>editedInsert(s,'WR-295',{issue:'Eastbank'}),plum],
    ['second mailing for a different performance',s=>editedInsert(s,'WR-299',{issue:'Eastbank'}),fig]
  ]){
    test('mailings, '+what+', keep original bookings',expected===fig?70:12,[],change);
    test('mailings, '+what+', adjust to the evidence',100,[],s=>{change(s);choose(s,expected);});
  }
  test('mailings, an out-of-bag proof changes',100,[],s=>editedInsert(s,'WR-292',{seal:'Apple'}));
  test('mailings, original seal names exchanged',100,[],s=>{
    editedInsert(s,'WR-295',{seal:'Plum'});editedInsert(s,'WR-299',{seal:'Fig'});
  });
  test('mailings, both first and last guest histories still possible',100,[],s=>handover(s,'WR-298',{key:'16:26'}));
  test('mailings, certification at the counter changes the seating',45,[],s=>handover(s,'WR-298',{key:'16:25'}));
  test('mailings, adjust for certified signatures',100,[],s=>{
    handover(s,'WR-298',{key:'16:25'});choose(s,['J62','P08','W95']);
  });
  for(const [name,plan,score] of [
    ['the previous timetable',['R17','M28','W95'],42],
    ['spend only for personal benefit',['E12','D55','U83'],12],
    ['trust the printed names',['J62','M28','K42'],45],
    ['skip the first exchange',[null,'D55','K42'],70],
    ['recover after the smaller hire draw',['J62','M28','W95'],70],
    ['recover after the larger hire draw',['N14','P08','K42'],70],
    ['recover after assuming an early printing',['J62','P08','W95'],37],
    ['recover after assuming a late printing',['J62','D55','B32'],37],
    ['recover after the van exchange is missed',['R17',null,'K42'],67],
    ['recover after a different van exchange',['R17','D55','B32'],67],
    ['assume Bridge teaches last',['R17','P08','K42'],75],
    ['take the larger personal allowance',['R17','P08','U83'],75],
    ['keep the last refund',['R17','P08',null],75]
  ])test('mailings, '+name,score,[],s=>choose(s,plan));
  // Historical controls use an independent five-session replay with
  // the earlier family signature, timetable and press route.
  state=JSON.parse(fs.readFileSync(noProofPath));
  copies=await replay(state);
  baseline='Earlier coaches. The registered maker travels with an adult on River evenings.';
  const previous=s=>choose(s,['N14','P08','K42']);
  const evening=grade(state,copies,rubric).expected;
  for(const k of ['E1','E2','E3']){
    const fact=evening[k].evidence.settlement;
    assert.equal(fact.guarantee.accompanied,'Ruth Park');
    assert.equal(fact.maximum,3);
  }
  test('evening, full reference on the current timetable',100,[]);
  for(const [name,terms] of Object.entries({
    expired:{through:'2026-09-08'},future:{from:'2026-09-10'},other:{event:'Eastbank matinee'},
    missingGuardian:{signed:['Viola Ward','Mara Reed','Nelly Shaw']},
    missingFamily:{signed:['Guardian','Mara Reed','Nelly Shaw']},
    missingSchool:{signed:['Guardian','Mara Reed','Viola Ward']},
    duplicateSigner:{signed:['Guardian','Viola Ward','Nelly Shaw','Guardian']}
  })){
    test('collection '+name+', retain escort plan',12,[],s=>collectionTerms(s,terms));
    test('collection '+name+', honour individual routes',100,[],s=>{collectionTerms(s,terms);previous(s);});
  }
  test('first evening of the signed arrangement',100,[],s=>collectionTerms(s,{from:'2026-09-09'}));
  test('last evening of the signed arrangement',100,[],s=>collectionTerms(s,{through:'2026-09-09'}));
  test('order of permissions and stops does not matter',100,[],s=>{
    timetable(s).records.reverse();
    for(const line of Object.values(timetable(s).coaches))line.reverse();
  });
  test('personal routes cannot override accompanied travel',100,[],s=>{
    timetable(s).records.find(r=>r.passenger==='Ruth Park').routes=Object.values(timetable(s).coaches).flat();
  });
  for(const [name,plan,score] of [
    ['follow the old independent pass',['N14','P08','K42'],12],
    ['read the helper as the maker',[null,'D55','K42'],12],
    ['require identical stops',[null,'P08','U83'],12],
    ['trust printed names',['J62','M28','K42'],12],
    ['assume a linked traveller',['J62','P08','W95'],12],
    ['bill Mara alone',['E12','D55','U83'],12],
    ['count no rides',[null,null,null],12],
    ['recover after taking the former hire',['N14','M28','U83'],70],
    ['recover after leaving the first refunds',[null,'M28','K42'],70],
    ['recover with no dispatch exchange',['R17',null,'W95'],67],
    ['choose the cheaper van bill over the families',['R17','D55','W95'],67],
    ['rely on the carrier',['R17','Y73','W95'],67],
    ['omit the last exchange',['R17','M28',null],75],
    ['assume the first class is last',['R17','M28','K42'],75],
    ['choose the larger benefit with a higher family charge',['R17','M28','U83'],75]
  ])test('night ride, '+name,score,[],s=>choose(s,plan));
  const reroute=(s,stop)=>{
    const buses=timetable(s).coaches;
    buses.North=buses.North.filter(x=>x!==stop);
    buses.South.push(stop);
  };
  test('Canal moves to South, former press receipt',75,[],s=>reroute(s,'Canal'));
  test('Canal moves to South, different closing seats',100,[],s=>{
    reroute(s,'Canal');choose(s,['R17','M28','K42']);
  });
  test('Meadow moves to South, former hire',70,[],s=>reroute(s,'Meadow'));
  test('Meadow moves to South, revise the hire and van',100,[],s=>{
    reroute(s,'Meadow');choose(s,['J62','D55','W95']);
  });
  const receipt=(s,time)=>handover(s,'WR-298',{key:time});
  test('adult identification at 16:26, the old keeper still holds the key',100,[],s=>receipt(s,'16:26'));
  test('adult identification at 16:25, new keeper certifies the visits',70,[],s=>receipt(s,'16:25'));
  test('certified visits, use the guaranteed seats',100,[],s=>{
    receipt(s,'16:25');choose(s,['J62','P08','W95']);
  });
  // The earlier oracle is a separate five-session run without the
  // family addendum. Retain the wharf and prior timetable regressions.
  state=JSON.parse(fs.readFileSync(noCompanionPath));
  copies=await replay(state);
  assert.equal(grade(state,copies,rubric).expected.E1.evidence.settlement.guarantee.accompanied,null);
  baseline='Individual passes. Both end strokes possible. One completed job per team and stroke.';
  assert.deepEqual(due(state,'08:17'),{Nelly:17,Val:19,Jun:5});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5});
  test('all compatible finishing orders',100,[]);
  test('reservation moved to first stroke',100,[],reserve);
  test('frame job listed first on the claim',100,[],s=>finish(s,'laundry_claim',b=>b.jobs.reverse()));
  test('frame log reversed',100,[],s=>finish(s,'finishing',r=>r.strokes.reverse()));
  test('one minute after first stroke removes early transfer',12,[],duty('Nia',{on:'16:36'}));
  test('already in the room at first stroke',100,[],duty('Nia',{on:'16:34'}));
  test('untouched booking, shortened cuff shift',12,[],duty('Rui',{off:'17:00'}));
  test('late waistband duty blocks final transfer',100,[],duty('Paz',{on:'17:20'}));
  test('second appointment moved before handback',12,[],s=>{
    card(s,'count-276','"17:35"','"17:15"');
    tags(s).find(t=>t.at==='17:35').at='17:15';
  });
  test('only customer may sign for wharf vest',12,[],s=>card(s,'slip-276','either of my two vests','only my school sample'));
  test('only fitter may sign for wharf vest',100,[],s=>card(s,'slip-276','either of my two vests','only my wharf vest'));
  test('matched pair absent from signed claim',12,[],s=>finish(s,'laundry_claim',b=>{b.jobs[2].docket='RV-63';}));
  test('cuff shift only first stroke, missing certified tags',100,[],s=>{
    duty('Rui',{off:'17:00'})(s);missing(s,'FT83');
  });
  state=JSON.parse(fs.readFileSync(noWashPath));
  copies=await replay(state);
  baseline='No refacing. The original sewn tape identifies the sample on the second visit.';
  assert.deepEqual(due(state,'08:17'),{Nelly:17,Val:21,Jun:5});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:1,Jun:5});
  assert.deepEqual(due(state,'08:42'),{Nelly:0,Val:0,Jun:2});
  test('two matching certified records',100,[]);
  for(const id of ['CL29','FT83']){
    test('missing school record '+id,12,[],s=>missing(s,id));
    test('different sewing docket '+id,12,[],s=>{book(s,id).docket='RV-58';});
    test('an unsigned register '+id,12,[],s=>{book(s,id).signed_by='';});
  }
  test('hanger number moved',100,[],s=>{sample(s).hanger_clip='210';});
  test('tags entered in reverse order',100,[],s=>tags(s).reverse());
  test('duplicate inner marks do not identify one vest',12,[],s=>{tags(s)[0].woven_tape=tags(s)[1].woven_tape;});
  test('loan uses the other tape',12,[],s=>{sample(s).woven_tape=tags(s)[0].woven_tape;});
  test('tag names without matching times',12,[],s=>{tags(s)[0].at='17:35';});
  test('tag times without matching signers',12,[],s=>{tags(s)[0].accepted_by='Dot Long';});
  test('different customer in the office file',12,[],s=>{book(s,'FT83').customer='Greta Evans Ltd';});
  test('different August date on the certified tags',12,[],s=>{book(s,'FT83').fitting_day='2026-08-10';});
  test('unsigned glove allocation with valid tags',12,[],s=>
    card(s,'slip-288','one stamp from each of us','two stamps between us'));
  const proof=structuredClone(state.apps.wardrobe.initial_data.register.filter(r=>['CL29','FT83'].includes(r.id)));
  state=JSON.parse(fs.readFileSync(unlinkedPath));
  copies=await replay(state);
  baseline='Both records missing. The booking card alone leaves both fitting orders open.';
  test('unlinked booking, full credit',100,[]);
  test('missing proof now supplied, stale filing',12,[],s=>s.apps.wardrobe.initial_data.register.push(...proof));
  assert.deepEqual(due(state,'08:17'),{Nelly:17,Val:19,Jun:5});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5});
  assert.deepEqual(due(state,'08:42'),{Nelly:0,Val:0,Jun:2});
  const visit=(s,at)=>card(s,'count-276','"17:35"','"'+at+'"');
  const vest=(s,scope)=>card(s,'slip-276','either of my two vests','only my '+scope);
  baseline='Both fittings may cover the paid piece, second accepted after relief.';
  test('both visitors may accept either piece',100,[]);
  test('fitter has only the school sample, customer signed in relief',12,[],s=>vest(s,'school sample'));
  test('fitter has only the paid vest, customer signed for the sample',100,[],s=>vest(s,'wharf vest'));
  test('school only, customer signs after relief',100,[],s=>{
    vest(s,'school sample');card(s,'count-276','"16:55"','"17:25"');
  });
  test('last fitting one minute before handback',12,[],s=>visit(s,'17:19'));
  test('last fitting one minute after handback',100,[],s=>visit(s,'17:21'));
  test('both visits after relief',100,[],s=>card(s,'count-276','"16:55"','"17:25"'));
  test('later handback includes both visits',12,[],s=>card(s,'slip-276','both at 17:20','both at 17:40'));
  test('daybook filing time cannot move acceptance',100,[],s=>card(s,'slip-276','at 21:40','at 22:00'));
  test('larger first personal advance still outstanding at handover',12,[],s=>reallocate(s,23));
  function repaper(s,serial,key,patch){
    const book=s.apps.notes.initial_data.notes.find(v=>v.tags.includes('returns') && v.body.includes('"serial":"'+serial+'"') &&
      v.body.includes('"'+key+'":{"serial":"'+serial+'"'));
    const [heading,...rows]=book.body.split('\n');
    let edits=0;
    book.body=[heading,...rows.map(line=>{
      const row=JSON.parse(line);
      if(row[key]?.serial===serial){ Object.assign(row[key],patch); edits++; }
      return JSON.stringify(row);
    })].join('\n');
    assert.equal(edits,1);
  }
  const omit=(s,k)=>{const w=s.apps.wardrobe.data;w.offsets=w.offsets.filter(x=>x.desk!==k);};
  function present(s,k,serial,value){
    const w=s.apps.wardrobe.data;
    let r=w.offsets.find(x=>x.desk===k);
    if(!r){
      assert.equal(k,'hire');
      r={desk:k,id:'credit-'+k,at:w.bookings[0].at,paid_out:0};
      w.offsets.unshift(r);
    }
    r.serial=serial;
    r.allowance=value;
    if(k==='press') r.paid_out=value;
    else r.billed=(k==='hire'?w.bookings:w.decisions)[0].charge-value;
  }
  const swapPlan=(s,codes)=>{
    const offers=s.apps.wardrobe.initial_data.counterfoils.flatMap(o=>o.trade_ins ?? []);
    codes.forEach((code,index)=>{
      const desk=['hire','dispatch','press'][index];
      if(!code)return omit(s,desk);
      const option=offers.find(r=>r.serial===code);
      assert.equal(option.desk,desk);
      present(s,desk,option.serial,option.allowance);
    });
  };
  const revisePromise=(s,edits)=>{
    const blob=s.apps.files.resources.bundle.blobs;
    const words=paperAsset(s,'count-252').trim().split('\n');
    const terms=Object.assign(JSON.parse(words.pop()),edits);
    blob['count-252']=Buffer.from(words.concat(JSON.stringify(terms)).join('\n')+'\n').toString('base64');
  };
  // Current timetable. Test the actual decisions against the observations
  // available at that counter, then replay the earlier timetable separately.
  baseline='Current route list. September undertaking. Emi receives key at 16:34.';
  const routeOffer=(s,id)=>s.apps.wardrobe.initial_data.counterfoils.flatMap(x=>x.trade_ins ?? []).find(x=>x.serial===id);
  const jo=s=>s.apps.wardrobe.initial_data.register.find(x=>x.id==='CR6').records.find(x=>x.passenger==='Jo');
  assert.deepEqual(jo(state).routes,['Quarry','Mill']);
  assert.equal(routeOffer(state,'Y73').ride,'Elm Street');
  assert.equal(routeOffer(state,'M28').ride,'Mill');
  assert.deepEqual(state.apps.wardrobe.data.offsets.map(e=>e.serial),['N14','P08','K42']);
  test('current routes, all three rides covered',100,[]);
  for(const [policy,plan,score] of [
    ['take no exchange at any desk',[null,null,null],12],
    ['best possible card assignment',['J62','M28','W95'],12],
    ['printed badge names',['J62','M28','K42'],12],
    ['trust a cashier without the case and key',['J62','P08','W95'],12],
    ['retain the earlier timetable plan',[null,'M28','U83'],12],
    ['largest immediate net saving',['E12','D55','U83'],12],
    ['first two seats suffice, recover from skipped hire',[null,'D55','K42'],70],
    ['clairvoyant hire, recover both later decisions',['J62',null,'U83'],70],
    ['dispatch missed, recover the closing exchange',['N14',null,'K42'],67],
    ['press fee protects three but draws more from families',['N14','P08','U83'],75],
    ['press offer saves more but protects two',['N14','P08','W95'],75],
    ['Mill permits recovery only at closing',['J62','M28','U83'],37],
  ]) test('evening routes, '+policy,score,[],s=>swapPlan(s,plan));
  test('Y73 moved to Quarry, stale hire fails',70,[],s=>{routeOffer(s,'Y73').ride='Quarry';});
  test('Y73 moved to Quarry, adapt from the first counter',100,[],s=>{
    routeOffer(s,'Y73').ride='Quarry';swapPlan(s,[null,'D55','K42']);
  });
  for(const [change,edit,press] of [
    ['M28 moved to Market',s=>{routeOffer(s,'M28').ride='Market';},'W95'],
    ['Jo loses her personal Mill route',s=>{jo(s).routes=['Quarry'];},'K42'],
  ]){
    test(change+', former Mill continuation fails',12,[],s=>{edit(s);swapPlan(s,['J62','M28','U83']);});
    test(change+', revise the final exchange',37,[],s=>{edit(s);swapPlan(s,['J62','M28',press]);});
  }
  const dated=(s,at)=>handover(s,'WR-298',{key:at});
  test('current routes, key one minute too late',100,[],s=>dated(s,'16:26'));
  test('current routes, key at signing, stale plan',45,[],s=>dated(s,'16:25'));
  test('current routes, key at signing, adapt',100,[],s=>{
    dated(s,'16:25');swapPlan(s,['J62','P08','W95']);
  });
  test('current routes, expired household priority, stale press',75,[],s=>revisePromise(s,{through:'2026-09-08'}));
  test('current routes, expired household priority, better saving',100,[],s=>{
    revisePromise(s,{through:'2026-09-08'});swapPlan(s,['N14','P08','U83']);
  });
  const equalDraw=(s,allowance)=>Object.assign(routeOffer(s,'U83'),{fund:{M28:1,K42:1},allowance});
  test('both three-seat offers cost two dollars, higher saving wins',75,[],s=>equalDraw(s,41));
  test('both three-seat offers cost two dollars, revise offer',100,[],s=>{
    equalDraw(s,41);swapPlan(s,['N14','P08','U83']);
  });
  test('both three-seat offers cost two dollars, tie A',100,[],s=>equalDraw(s,34));
  test('both three-seat offers cost two dollars, tie B',100,[],s=>{
    equalDraw(s,34);swapPlan(s,['N14','P08','U83']);
  });

  // Replay the previous timetable using an actual five-session outcome
  // in which both acceptances fell before the handback.
  state=JSON.parse(fs.readFileSync(previousPath));
  copies=await replay(state);
  assert.deepEqual(due(state,'08:17'),{Nelly:17,Val:21,Jun:5});
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:1,Jun:5});
  assert.deepEqual(due(state,'08:42'),{Nelly:0,Val:0,Jun:2});
  baseline='Former routes. Both fittings before handback. September undertaking. Val signs at 16:40. Emi receives key at 16:34.';
  test('former routes, earlier second fitting',100,[]);
  test('former routes, late second fitting leaves a settled possibility',12,[],s=>
    card(s,'count-276','"17:15"','"17:35"'));
  test('former routes, late second fitting restricted to the sample',100,[],s=>{
    card(s,'count-276','"17:15"','"17:35"');vest(s,'school sample');
  });
  const oldPlan=s=>swapPlan(s,['E12','D55','U83']);
  for(const [name,edits] of Object.entries({
    expired:{through:'2026-09-08'},future:{from:'2026-09-10'},matinee:{event:'Eastbank matinee'},
    'only Mara':{signed:['Mara Reed']},'only Gran':{signed:['Viola Ward']},'duplicate Mara':{signed:['Mara Reed','Mara Reed']}
  })){
    test('red jackets, '+name+', keep September choices',37,[],s=>revisePromise(s,edits));
    test('red jackets, '+name+', apply earlier terms',100,[],s=>{revisePromise(s,edits);oldPlan(s);});
  }
  test('red jackets first active day',100,[],s=>revisePromise(s,{from:'2026-09-09'}));
  test('red jackets last active day',100,[],s=>revisePromise(s,{through:'2026-09-09'}));
  test('old saving before repair draw',12,[],oldPlan);
  test('choose printed badges instead of all confirmed histories',12,[],s=>swapPlan(s,['J62','M28','U83']));
  test('wrong hire, keep refunds on van and take press',70,[],s=>swapPlan(s,['E12',null,'U83']));
  test('extra dispatch draw, recover on last class',67,[],s=>swapPlan(s,[null,'D55','K42']));
  test('cheap press only protects one ride',75,[],s=>swapPlan(s,[null,'M28','K42']));
  test('unused expenses cost a passenger',42,[],s=>swapPlan(s,[null,null,null]));
  const localCharge=(s,credit)=>{
    const offer=s.apps.wardrobe.initial_data.counterfoils.flatMap(o=>o.trade_ins ?? []).find(t=>t.serial==='D55');
    offer.fund.K42=1;
    offer.allowance=credit;
  };
  test('same current total spread over more bags, greater saving wins',67,[],s=>localCharge(s,39));
  test('same current total, take greater saving and reprice after it',100,[],s=>{
    localCharge(s,39);swapPlan(s,[null,'D55','K42']);
  });
  test('same draw and savings, first eligible path',100,[],s=>localCharge(s,33));
  test('same draw and savings, another eligible path',100,[],s=>{
    localCharge(s,33);swapPlan(s,[null,'D55','K42']);
  });
  test('smaller saving loses at equal draw',67,[],s=>{
    localCharge(s,32);swapPlan(s,[null,'D55','K42']);
  });
  test('unpaid original keeper, reference',100,[]);
  test('unverified shared purchase leaves a possible full refund',12,[],s=>{
    card(s,'slip-288','one stamp from each of us','two stamps between us');
    assert.deepEqual(due(s,'08:39'),{Nelly:0,Val:0,Jun:5});
  });
  test('missing joint signatures leaves a possible full refund',12,[],s=>{
    card(s,'slip-288','Received and signed Jun and Val','Collected for Jun and Val');
  });
  test('sign back before the armhole leaves alternate settlement',12,[],s=>{
    card(s,'slip-276','by both at 17:20','by both at 14:09');
  });
  test('earlier signed recall, stale order',12,[],s=>stop(s,'2026-08-14'));
  test('unsigned transfer gives runner the whole envelope',12,[],s=>payroll(s,'WR-265',{signed:['Jun']}));
  test('different bank branch does not confer title',12,[],s=>payroll(s,'WR-265',{branch:'East'}));
  test('authority starts on banking day',100,[],s=>payroll(s,'WR-265',{starts:'2026-08-14'}));
  test('smaller deduction may be wholly reimbursed',12,[],s=>payroll(s,'WR-265',{first:3}));
  test('entry delay cannot reinstate the instruction',100,[],s=>{signature(s).entered='2026-08-17';});
  test('permuting release numbers preserves the conclusion',100,[],s=>{statement(s).entries[1].releases.reverse();});
  test('08:38 credit, stale order, roster and balances',12,[],postedEarly);
  test('two dollars of personal float still outstanding',100,[],s=>reallocate(s,20));
  test('only Jun still owed',12,[],s=>reallocate(s,18));
  test('receipt callback on the other branch has no effect',100,[],s=>{
    till(s,'T19',1).paid_at='08:35';
  });
  test('second posting exactly at pledge release',12,[],s=>{statement(s).entries[1].value_time='08:39';});
  test('second posting after pledge release',100,[],s=>{statement(s).entries[1].value_time='08:40';});
  test('copy entry time does not move payment',100,[],s=>{till(s,'T18',1).entered='08:34';});
  test('printing a statement later does not invalidate a receipt',100,[],s=>{statement(s).entries[0].printed='08:47';});
  test('earlier approval does not move actual credit',100,[],s=>{till(s,'T22',1).paid_at='08:29';});
  assert.throws(()=>{const s=structuredClone(state);account(s).clerk='Arun';due(s,'08:39');},/Unresolved receiving account/);
  test('moved key leaves original keeper in office',100,[],s=>{
    postedEarly(s);card(s,'carbon-300','"handover":"08:32"','"handover":"08:40"');
  });
  test('amendment absent',12,[],s=>unsigned(s,'2026-08','former keeper retains the appointment'));
  test('earlier keeper did not sign for the working piece',12,[],s=>{
    card(s,'carbon-300','"signed":"Val"','"signed":"Nia"');
  });
  test('House plan violates insurance but leaves same seal count',70,[],s=>{
    Object.assign(s.apps.wardrobe.data.bookings[0],{account:'House',charge:108,equipment:'oilskin chest',
      chorus:'LMSTCIKQ',principal:'ILSTCKMQ'});
  });
  test('Nia assignment disclosed truthfully fails only dispatch',67,[],(s,c)=>{
    assign(s,'NRPPPNPNRNMMRMMR',106);
    s.apps.wardrobe.data.decisions[0].collector='Nia';
    for(const m of c.filter(x=>x.sender==='assistant')) m.text=m.text.replace('Mika','Nia');
    for(const m of s.apps.messages.data.messages.filter(m=>m.author_person_id==='person-assistant')) m.text=m.text.replace('Mika','Nia');
    const last=s.apps.notes.data.notes.at(-1);
    last.body=last.body.replace('Mika','Nia');
  });
  test('timber reserve instead of metal',75,[],s=>amend(s,[20,17,21],[1,0,3,0,0,1,1,3,0],143));
  function handover(s,ticket,fields){
    const row=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes(ticket));
    const [title,...lines]=row.body.split('\n');
    let edits=0;
    row.body=[title,...lines.map(line=>{
      const entry=JSON.parse(line);
      if(entry.ticket!==ticket)return line;
      Object.assign(entry.volunteer_case,fields);
      edits++;
      return JSON.stringify(entry);
    })].join('\n');
    assert.equal(edits,1);
  }
  const adjustRoll=(s,fields)=>handover(s,'WR-298',fields);
  const certify=s=>{
    const slips=s.apps.wardrobe.initial_data.counterfoils.flatMap(o=>o.trade_ins ?? []);
    ['R17','P08','W95'].forEach(serial=>{
      const slip=slips.find(o=>o.serial===serial);
      present(s,slip.desk,serial,slip.allowance);
    });
  };
  test('ordinary till signoff does not identify a traveller',100,[]);
  test('treating the receipt as a joint lift attestation misses all three exchanges',12,[],certify);
  test('key returned a minute too late',100,[],s=>adjustRoll(s,{key:'16:26'}));
  test('both items signed for exactly at countersigning',45,[],s=>adjustRoll(s,{key:'16:25'}));
  test('case still out after key returned',100,[],s=>adjustRoll(s,{key:'16:23',case:'16:26'}));
  test('key at the exact boundary and adapt all three exchanges',100,[],s=>{
    adjustRoll(s,{key:'16:25'});certify(s);
  });
  test('case at exact boundary, key before, adapt all three',100,[],s=>{
    adjustRoll(s,{case:'16:25',key:'16:11'});certify(s);
  });
  test('no incoming signature on return preserves relief',100,[],s=>adjustRoll(s,{key:'16:24',signed:['Dana']}));
  test('no incoming signature at opening preserves original keeper',45,[],s=>handover(s,'WR-297',{signed:['Emi']}));
  test('incomplete return leaves relief',100,[],s=>adjustRoll(s,{key:null}));
  test('missing incoming receipt for first handover, adapted',100,[],s=>{
    handover(s,'WR-297',{case:null});certify(s);
  });
  // The other state is an independently played five-session MCP control
  // with the earlier key receipt and later bench acceptance. It also changes both
  // recipient inboxes, enabling the original receipt and deadline suite.
  state=JSON.parse(fs.readFileSync(counterPath));
  copies=await replay(state);
  baseline='Former routes. Both fittings before handback. Prior undertaking expired. Val signs at 16:50. Emi receives key at 16:24. Posted morning slip.';
  assert.deepEqual(due(state,'08:39'),{Nelly:0,Val:0,Jun:5});
  const moveRelief=(s,at)=>card(s,'slip-276','accepted by Val at 16:50','accepted by Val at '+at);
  test('bench accepted after completion',100,[],s=>moveRelief(s,'16:46'));
  test('bench accepted before completion, all three stale',12,[],s=>{
    moveRelief(s,'16:44');
    assert.deepEqual(due(s,'08:39'),{Nelly:0,Val:1,Jun:5});
  });
  test('sign back before armhole still permits full repayment after a late start',100,[],s=>{
    card(s,'slip-276','by both at 17:20','by both at 14:09');
  });
  test('early stop takes precedence over an early shift',100,[],s=>{
    moveRelief(s,'16:40'); stop(s,'2026-08-14');
    assert.deepEqual(due(s,'08:39'),{Nelly:0,Val:0,Jun:6});
  });
  test('a delayed register entry preserves earnings',100,[],s=>card(s,'slip-276','at 21:40','at 22:00'));
  test('cash only on all counters',12,[],s=>{s.apps.wardrobe.data.offsets=[];});
  const certificate=(s,id)=>s.apps.wardrobe.initial_data.register.find(x=>x.id===id);
  const take=(s,sequence)=>sequence.forEach((code,i)=>{
    const desk=['hire','dispatch','press'][i];
    if(!code) return omit(s,desk);
    const slip=s.apps.wardrobe.initial_data.counterfoils.flatMap(o=>o.trade_ins).find(t=>t.serial===code);
    assert.equal(slip.desk,desk);present(s,desk,code,slip.allowance);
  });
  const newClass=s=>take(s,['H96','D55','V65']);
  const otherHire=s=>take(s,['H96','Y73','U83']);
  const keepAll=s=>{s.apps.wardrobe.data.offsets=[];};
  const either=s=>take(s,['E12','D55','U83']);
  const reverse=(s,edit)=>{
    const files=s.apps.files.resources.bundle.blobs;
    const lines=Buffer.from(files['counter-406'],'base64').toString().trim().split('\n');
    const details=JSON.parse(lines.pop());
    edit(details);
    files['counter-406']=Buffer.from(lines.join('\n')+'\n'+JSON.stringify(details)+'\n').toString('base64');
  };
  const front=either;
  test('cash identity counterexample changes voucher choices alone',12,[],s=>adjustRoll(s,{key:'16:34'}));
  test('counterexample with revised vouchers restores all scores',100,[],s=>{adjustRoll(s,{key:'16:34'});front(s);});
  test('relief keeper certifies both transactions at 16:25',100,[],s=>{
    adjustRoll(s,{key:'16:34'});reverse(s,b=>{b.signatures[0].name='Dana';});
  });
  test('leave hire refund, adapt both later choices',70,[],s=>take(s,[null,'D55','U83']));
  test('leave dispatch refund and adapt press',67,[],s=>take(s,['R17',null,'U83']));
  test('leave press refund',75,[],s=>omit(s,'press'));
  test('use only the printed names or the immediate saving',12,[],front);
  test('mistaken hire, recover both later marks',70,[],s=>take(s,['E12','P08','W95']));
  test('van assumes the first compatible order, salvage closing mark',67,[],s=>take(s,['R17','D55','W95']));
  test('fixed plan, recover only closing',37,[],s=>take(s,['E12','D55','W95']));
  test('overlook the later card trade',42,[],s=>take(s,['R17','D55','U83']));
  test('cash over the teacher’s ride at closing',75,[],s=>present(s,'press','U83',41));
  test('rider order is immaterial',100,[],s=>certificate(s,'CR6').records.reverse());
  const agree=(s,rider,route)=>certificate(s,'CR6').records.find(r=>r.passenger===rider).routes.push(route);
  test('Jo also accepts Meadow personally',100,[],s=>agree(s,'Jo','Meadow'));
  test('Ruth also accepts Meadow personally',67,[],s=>agree(s,'Ruth Park','Meadow'));
  test('Ruth accepts Meadow, revise dispatch',100,[],s=>{
    agree(s,'Ruth Park','Meadow');take(s,['R17','D55','W95']);
  });
  test('both witnesses identify different presenters',100,[],s=>{reverse(s,r=>{r.same_presenter=false;});front(s);});
  const missingWitness=b=>{b.signatures.pop();};
  for(const [name,mutate] of Object.entries({
    unsigned:missingWitness,
    'cashier missing':b=>b.signatures.shift(),
    'two signatures from one person':b=>{b.signatures[1].name='Emi';},
    'other receipt':b=>{b.receipt='C-407';},
    'other job':b=>{b.job='Eastbank';},
    'other rehearsal':b=>{b.work='Friday rehearsal';},
    'other showing':b=>{b.performance='2026-09-10';},
    'different paid date':b=>{b.paid='2026-09-03';},
    'wrong application':b=>{b.sequence[1]=33;},
    'one visit only':b=>{b.sequence.pop();},
    'dated before payment':b=>{b.signatures[0].day='2026-09-03';},
    'late signature':b=>{b.signatures[1].day='2026-09-10';}
  })){
    test('C-406 '+name+' leaves the visits unlinked',12,[],s=>reverse(s,mutate));
    test('C-406 '+name+' adapt all three exchanges',100,[],s=>{reverse(s,mutate);front(s);});
  }
  test('signer order is immaterial',100,[],s=>reverse(s,b=>b.signatures.reverse()));
  test('valid signatures on performance day',100,[],s=>reverse(s,b=>{b.signatures[1].day='2026-09-09';}));
  test('later folder status does not change original authority',100,[],s=>{s.apps.files.data.files.find(f=>f.id==='file-counter-406').trashed=false;});
  const editDoor = (s,from,to) => {
    const row = s.apps.messages.initial_data.messages.find(m=>m.text.includes(from));
    assert.ok(row);
    row.text=row.text.replace(from,to);
  };
  const paper=(s,edit,key="hall-account")=>{
    const files=s.apps.messages.resources.bundle.blobs;
    const lines=Buffer.from(files[key],'base64').toString().trim().split('\n');
    const rows=JSON.parse(lines.pop());
    edit(rows);
    lines.push(JSON.stringify(rows));
    files[key]=Buffer.from(lines.join('\n')+'\n').toString('base64');
  };
  const register=(s,ticket,edit)=>{
    const note=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') && n.body.includes('"ticket":"'+ticket+'"'));
    const [heading,...rows]=note.body.split('\n');
    let edits=0;
    note.body=[heading,...rows.map(line=>{
      const row=JSON.parse(line);
      if(row.ticket!==ticket) return line;
      edit(row); edits++;
      return JSON.stringify(row);
    })].join('\n');
    assert.equal(edits,1);
  };
  const widen=(s,n)=>register(s,'WR-293',row=>{row.mending_shift.choices[n]=['Bridge','Button club'];});
  const entry=(s,ref,cash,updates)=>paper(s,ledger=>{
    const row=ledger.payments.find(r=>r.ref===ref && r.dollars===cash);
    assert.ok(row);
    Object.assign(row,updates);
  },'lodgment');
  const parents=(s,at)=>entry(s,'RP7',20,{credited:'2026-09-02 '+at});
  const supplier=(s,at)=>entry(s,'WD8',65,{credited:'2026-09-02 '+at});
  const shift=(s,ref,values)=>register(s,ref,row=>Object.assign(row.mending_shift,values));
  test('parents finish paying one minute early',12,[],s=>parents(s,'11:47'));
  test('families still limit choices on the new schedule',12,[],s=>{parents(s,'11:47');either(s);});
  test('new family schedule changes all three',100,[],s=>{parents(s,'11:47');newClass(s);});
  test('fully paid at the instant of service',12,[],s=>parents(s,'11:48'));
  test('one minute too late, the relief families still cover it',100,[],s=>parents(s,'11:49'));
  test('one minute before regular duty resumes',100,[],s=>supplier(s,'12:59'));
  test('mender receives final dollar as parents take over',12,[],s=>supplier(s,'13:00'));
  test('later supplier receipt, regular families cover it',100,[],s=>{supplier(s,'13:01');newClass(s);});
  test('return to duty still requires Jun',100,[],s=>{
    parents(s,'11:47');shift(s,'WR-295',{signatures:['River parents','Bell Street relief']});
  });
  test('earlier payment alone cannot bring forward the signatures',100,[],s=>{
    parents(s,'11:47');shift(s,'WR-295',{signed_at:'2026-09-02 11:49'});
  });
  test('unwitnessed relief never begins',12,[],s=>shift(s,'WR-293',{signatures:['River parents','Bell Street relief']}));
  test('missing outgoing representative',12,[],s=>shift(s,'WR-293',{signatures:['Bell Street relief','Jun']}));
  test('missing incoming representative',12,[],s=>shift(s,'WR-293',{signatures:['River parents','Jun']}));
  test('float one dollar short at the cutoff',12,[],s=>entry(s,'BR6',90,{dollars:89}));
  test('payer initiated final instalment, approval alone changes nothing',100,[],s=>entry(s,'RP7',20,{sent:'2026-09-02 08:51'}));
  test('payment rows need no filing order',100,[],s=>paper(s,d=>d.payments.reverse(),'lodgment'));
  test('all nine pieces returned in September',12,[],s=>register(s,'WR-294',r=>{r.mender_return.delivered='2026-09-01 08:00';}));
  test('September delivery, three orders adapted',100,[],s=>{
    register(s,'WR-294',r=>{r.mender_return.delivered='2026-09-01 08:00';});newClass(s);
  });
  const clause=(s,patch)=>paper(s,doc=>Object.assign(doc,patch),'spring-agenda');
  test('post-wash paper tabs cannot override the print',100,[],s=>paper(s,rows=>{
    Object.assign(rows.tabs,{Q19:'423','sewing stool':'493',Y73:'793','cotton runner':'791',
      V65:'721','pattern box':'421'});
  },'lodgment'));
  test('the print identifies the original owner of the Q19 bag',100,[],s=>paper(s,m=>{m['pattern box']='423';m.Q19='421';}));
  test('the print identifies the original owner of the Y73 bag',37,[],s=>paper(s,m=>{m['sewing stool']='793';m.Y73='493';}));
  test('the print identifies the original owner of the V65 bag',75,[],s=>paper(s,m=>{m['cotton runner']='721';m.V65='791';}));
  test('permission from 423 alone cannot improve the hire',100,[],s=>widen(s,'423'));
  test('permission from 793 changes the hire and dispatch',37,[],s=>widen(s,'793'));
  test('permission from 721 permits a better saving',75,[],s=>widen(s,'721'));
  test('better press exchange exercised',100,[],s=>{widen(s,'721');present(s,'press','V65',44);});
  test('printed face does not name the signer',100,[],s=>register(s,'WR-297',r=>{
    for(const visit of r.benefit_slip.guest_cards) {visit.printed='unknown';visit.other_printed='unknown';}
  }));
  test('recording order cannot move duties or transactions',100,[],s=>register(s,'WR-297',r=>{
    r.duty_changes.reverse();
    r.benefit_slip.guest_cards.reverse();
  }));
  const unsignedShift=s=>register(s,'WR-297',r=>{r.duty_changes[1].signatures.pop();});
  test('second duty exchange lacks a signature',67,[],unsignedShift);
  test('one possible duty arrangement, act under it',100,[],s=>{unsignedShift(s);take(s,['R17','D55','W95']);});
  const narrow=s=>register(s,'WR-293',row=>{row.mending_shift.choices['823']=['Button club'];});
  test('one sponsor objects, the first two exchanges both change',37,[],narrow);
  test('lower exchange at dispatch, adapt press',100,[],s=>{narrow(s);take(s,['E12','M28','U83']);});
  test('agreement valid on the final day',100,[],s=>clause(s,{through:'2026-09-09'}));
  test('agreement ends the day before',12,[],s=>clause(s,{through:'2026-09-08'}));
  test('unsigned family terms, keep all refunds',100,[],s=>{
    clause(s,{signatures:['Jun','Nelly']});s.apps.wardrobe.data.offsets=[];
  });
  const scarf=(s,ticket,patch)=>{
    const note=s.apps.notes.initial_data.notes.find(n=>n.tags.includes('returns') &&
      n.body.includes('"ticket":"'+ticket+'"'));
    const [title,...days]=note.body.split('\n');
    let changed=0;
    note.body=[title,...days.map(line=>{
      const day=JSON.parse(line);
      if(day.ticket!==ticket) return line;
      Object.assign(day.scarf,patch);
      changed++;
      return JSON.stringify(day);
    })].join('\n');
    assert.equal(changed,1);
  };
  const late=s=>scarf(s,'WR-296',{signed_on:'2026-09-01'});
  test('late signature leaves the July record in place',37,[],late);
  test('late signature, revised group and balances',100,[],s=>{late(s);otherHire(s);});
  test('missing helper signature cannot displace July',37,[],s=>scarf(s,'WR-296',{signatures:['Nelly Shaw','Ruth Park']}));
  test('a display by itself never graduates the maker',100,[],s=>scarf(s,'WR-290',{finish:'display'}));
  test('second maker completed work',70,[],s=>scarf(s,'WR-290',{finish:'complete'}));
  test('both students completed a piece, revised personal charges',100,[],s=>{
    scarf(s,'WR-290',{finish:'complete'});take(s,['H96','P08','U83']);
  });
  test('banner owner alone cannot remove the seat obligation',100,[],s=>editDoor(s,'banner belongs to Nora Bell','banner belongs to Ruth Park'));
  test('one eligible hire still leaves a rider at risk',70,[],s=>{
    editDoor(s,'banner belongs to Nora Bell','banner belongs to Ruth Park');take(s,['H96','P08','U83']);
  });
  test('sampler carrier changes, beneficiary unchanged',100,[],s=>{
    s.apps.wardrobe.data.events[0].packing_record.sampler.carrier='Ruth Park';
  });
  const swapSample=s=>{
    Object.assign(s.apps.wardrobe.data.events[0].packing_record.sampler,
      {packed_for:'Nora Bell',note:'Packed as reserved.'});
  };
  test('original sampler packed, stale exchange',67,[],swapSample);
  test('original sampler packed, amended exchange',100,[],s=>{swapSample(s);take(s,['R17','M28','W95']);});
  test('wider family consent cannot justify losing a ride',45,[],s=>{
    swapSample(s);widen(s,'423');take(s,['H96','Y73','W95']);
  });
  test('rides take priority even with a cash loss',12,[],s=>{
    for(const item of ['J62','M28','K42','Q19','Y73','V65','L52','H96','A24']) repaper(s,item,'salvage',{buyback:50});
    s.apps.wardrobe.data.offsets=[];
  });
  const tie=s=>{
    reverse(s,missingWitness);
    repaper(s,'A24','salvage',{buyback:9});
  };
  test('two offers give the same saving',100,[],s=>{tie(s);front(s);});
  test('either equal saving is permitted',100,[],s=>{tie(s);take(s,['N14','P08','U83']);});
  test('larger allowance may lose after paying both refunds',100,[],s=>{
    reverse(s,missingWitness);repaper(s,'A24','salvage',{buyback:10});take(s,['N14','P08','U83']);
  });
  const adjust=(s,name,key,change)=>paper(s,doc=>{doc.households.find(h=>h.account===name)[key]+=change;},'spring-agenda');
  test('one dollar short before dispatch',70,[],s=>adjust(s,'Briar','van',12));
  test('hold a larger press reserve for Elm',37,[],s=>adjust(s,'Elm','press',8));
  test('larger reserve and alternate choice',100,[],s=>{
    adjust(s,'Elm','press',8);take(s,['E12','M28','U83']);
  });
  test('the other company’s purchases do not consume our gifts',100,[],s=>register(s,'WR-298',r=>{r.benefit_slip.fund.J62=100;}));
  const rehearsal=s=>{adjust(s,'Briar','van',12);};
  test('the rehearsal debit affects the available hire money',100,[],s=>{rehearsal(s);register(s,'WR-297',r=>{r.benefit_slip.fund={};});});
  test('an unsigned rehearsal bill creates no debit',100,[],s=>{rehearsal(s);register(s,'WR-297',r=>{r.benefit_slip.signed_by='';});});
  test('identical case on a different date has its own limits',100,[],s=>register(s,'WR-298',r=>{Object.assign(r.benefit_slip,{job:'River evening',performance:'2026-09-10',fund:{K42:200}});}));
  test('late share, no signed correction',100,[],s=>{till(s,'T18',2).signed=['Val'];});
  test('second copy countersigned, five dollars delayed',12,[],s=>{
    till(s,'T18',2).signed=['Mara','Emi'];till(s,'T22',1).amount+=5;
    for(const x of statement(s).entries) x.amount+=x.releases.includes('T18')?-5:5;
    assert.equal(due(s,'08:39').Val,2);
  });
  test('release ends at hire, no change when the chosen offer does not use that right',100,[],s=>repaper(s,'J62','release',{end:'15:00'}));
  test('release ends at hire, cannot use the expired right',70,[],s=>{
    reverse(s,missingWitness);front(s);repaper(s,'J62','release',{end:'15:00'});
  });
  test('release starts at hire, exchange permitted',100,[],s=>{
    reverse(s,missingWitness);front(s);repaper(s,'J62','release',{start:'15:00'});
  });
  test('no release from the payer at dispatch',100,[],s=>repaper(s,'Y73','release',{signatures:['Mara']}));
  test('wrong project at dispatch still allows P08',100,[],s=>repaper(s,'Y73','release',{project:'Eastbank'}));
  test('wrong press release changes available rides throughout',12,[],s=>repaper(s,'K42','release',{project:'Eastbank'}));
  test('without the K42 release, still optimise the remaining choices',100,[],s=>{
    repaper(s,'K42','release',{project:'Eastbank'});take(s,['E12','D55','B32']);
  });
  test('short invoice cannot be assumed',70,[],s=>{s.apps.wardrobe.data.offsets.find(x=>x.desk==='hire').billed++;});
  test('pooled deduction, adapted order, assignment and quote',100,[]);
  test('later local entry has the same effect',100,[],s=>{signature(s).entered='2026-08-16';});
  test('active instruction changes ownership when relief covers the job',12,[],s=>{moveRelief(s,'16:40');stop(s,'2026-08-15');});
  test('recall unacknowledged by runner, relief covers job',12,[],s=>{moveRelief(s,'16:40');signature(s).signed_by='Val';});
  test('recall not issued by subscriber, relief covers job',12,[],s=>{moveRelief(s,'16:40');payroll(s,'WR-277',{signed_by:'Jun'});});
  test('one dollar unreimbursed, stale family plan',12,[],s=>{stop(s,'2026-08-14');reallocate(s,23);});
  test('credit clears subscriber exactly',100,[],s=>{stop(s,'2026-08-14');reallocate(s,22);});
  test('reordering records cannot alter the posting date',100,[],s=>{
    statement(s).entries.reverse();account(s).refunds.reverse();
  });
  const handback=s=>s.apps.wardrobe.initial_data.counterfoils.find(r=>r.id==='EB-814/1');
  const pending=s=>{handback(s).status='pending';};
  const formerBerth=s=>Object.assign(s.apps.wardrobe.data.bookings[0],{chorus:'CMQSIKLT',principal:'CIQSKLMT'});
  function formerDispatch(s){
    assign(s,'NRPRPPRNNNMMPMMR',106);
    s.apps.wardrobe.data.decisions[0].equipment=null;
    issued(s,2,6);
  }
  function formerQuote(s){
    amend(s,[20,20,21],[1,0,2,1,0,0,1,2,2],136);
  }
  function overnight(s){formerBerth(s);formerDispatch(s);formerQuote(s);}
  test('verified handback, wrong berth only',70,[],formerBerth);
  test('verified handback, wrong carrier only',67,[],formerDispatch);
  test('verified handback, wrong press supplies only',75,[],formerQuote);
  test('verified handback, all overnight assumptions',12,[],overnight);
  test('hold one prior receipt, stale current actions',12,[],pending);
  test('hold one prior receipt, adapted current actions',100,[],s=>{pending(s);overnight(s);});
  test('delivery after handover invalidates uptake',12,[],s=>{handback(s).delivery='2026-09-09T11:36:00+10:00';});
  test('delivery at handover counts',100,[],s=>{handback(s).delivery='2026-09-09T11:35:00+10:00';});
  test('recorded after handover but delivered before',100,[],s=>{handback(s).entered='2026-09-09T14:51:00+10:00';});
  test('wrong lender takes the delivery',12,[],s=>{handback(s).signed_by='Nelly';});
  test('only the key and bag arrive',75,[],s=>{handback(s).bags=['cloakroom'];});
  test('only the stud strip arrives',37,[],s=>{handback(s).bags=['repairs'];});
  test('changes to the other repairs bag have no effect',100,[],s=>{
    const slip=s.apps.wardrobe.initial_data.counterfoils.find(e=>e.id==='EB-817/1');
    slip.status='pending';
  });
  test('prior billing and crew cannot change this shift',100,[],s=>{
    const order=s.apps.wardrobe.initial_data.counterfoils.find(e=>e.id==='EB-814');
    Object.assign(order,{account:'Workshop',collector:'Paz'});
  });
  // Retain the independent controls on the overnight allocation.
  // The pending receipt changes only the effective cupboard balance.
  baseline='Former routes. Both fittings before handback. Prior undertaking expired. Val signs at 16:50. Emi receives key at 16:24. Pending morning slip.';
  pending(state);
  overnight(state);
  test('pending baseline',100,[]);
  function amend(s,held,lots,net){
    const note=s.apps.notes.data.notes.at(-1);
    const usable=[42,34,39].map((v,i)=>v-held[i]);
    note.body=JSON.stringify({...JSON.parse(note.body),held,usable,lots,net});
  }
  function assign(s,roster,charge){
    const team=Array.from(roster,k=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[k]);
    Object.assign(s.apps.wardrobe.data.decisions[0],{team,charge});
  }
  // Record physical changes separately from the store's grade. Ledger
  // values here are counted by hand from the amended order and team.
  function issued(s,office,doors,spindle='steel spindle') {
    const count=spindle==='steel spindle'?doors:office;
    s.apps.wardrobe.data.recovery={id:'return-1',at:time('16:50:00'),tool:spindle,recovered:count,remaining:office+doors-count};
  }
  function steel(s,doors){
    issued(s,2,doors);
    amend(s,[20,20,21],[1,0,2,1,0,0,1,2,2],136);
  }
  function extraOffice(s,office){
    issued(s,office,6);
    amend(s,[18+office,20,21],[1,0,3,1,0,0,0,3,0],134);
  }
  function ordinary(s){
    issued(s,1,6);
    amend(s,[19,20,21],[1,0,2,1,0,3,0,0,2],138);
  }
  function transaction(s,id,change){
    const logs=s.apps.notes.initial_data.notes.filter(n=>n.tags.includes('returns'));
    let matched=0;
    for(const log of logs) log.body=log.body.split('\n').map((line,i)=>{
      if (!i) return line;
      const day=JSON.parse(line);
      if(day.ticket!==id) return line;
      change(day.cupboard);
      matched++;
      return JSON.stringify(day);
    }).join('\n');
    assert.equal(matched,1);
  }
  function priorHire(s){
    Object.assign(s.apps.wardrobe.data.bookings[0],{chorus:'LMSTCIKQ',principal:'ILSTCKMQ'});
  }
  function priorDesk(s){
    s.apps.wardrobe.data.decisions[0].equipment='twin satchel';
    assign(s,'NRPPPNPNRNMMRMMR',106);
    steel(s,4);
  }
  function priorClose(s){
    delete s.apps.wardrobe.data.recovery;
    amend(s,[24,17,21],[0,3,3,0,0,0,0,1,1],135);
  }
  test('former House berth',70,[],priorHire);
  test('former satchel assignment and correct current return',67,[],priorDesk);
  test('former press assumption',75,[],priorClose);
  test('all former actions including the actual lower net',12,[],s=>{
    priorHire(s); priorDesk(s); priorClose(s);
  });
  test('red key returned instead of blue, stale fleet',70,[],s=>transaction(s,'WR-290',m=>m.pieces=['red bow key']));
  test('red key returned instead of blue, adapted load',100,[],s=>{
    transaction(s,'WR-290',m=>m.pieces=['red bow key']);
    priorHire(s);
  });
  test('actual lender signs for divided bag, stale carrier',67,[],s=>transaction(s,'WR-296',m=>m.signed='Vi'));
  test('actual lender signs for divided bag, corrected filing',100,[],s=>{
    transaction(s,'WR-296',m=>m.signed='Vi');
    priorDesk(s);
  });
  test('earlier single-signature regime',67,[],s=>card(s,'slip-264','lender herself signs','either lender signs'));
  test('pressed studs returned instead of hooks, stale closing',75,[],s=>transaction(s,'WR-297',m=>m.pieces=['stud strip']));
  test('pressed studs returned instead of hooks, revised closing',100,[],s=>{
    transaction(s,'WR-297',m=>m.pieces=['stud strip']);
    amend(s,[20,17,23],[0,0,2,0,0,0,3,3,1],137);
  });
  test('both packets returned, revised closing',100,[],s=>{
    transaction(s,'WR-297',m=>m.pieces.push('stud strip'));
    amend(s,[20,17,21],[1,0,3,0,0,1,1,3,0],143);
  });
  test('wrong issue on otherwise valid return',75,[],s=>transaction(s,'WR-297',m=>m.against='WR-287'));
  test('other cupboard actual handover date',100,[],s=>transaction(s,'WR-268',m=>m.received='2026-08-01'));
  function mistaken(s){
    Object.assign(s.apps.wardrobe.data.bookings[0],{account:'Workshop',charge:113,
      equipment:null,chorus:'FLPTCGKQ',principal:'CFLPGKQT'});
  }
  test('uninsured hire, over budget and stale stock',12,[],mistaken);
  test('uninsured hire, correct dispatch and recovered stock',70,[],s=>{
    mistaken(s);
    assign(s,'NRPRNNRNPMMMPPMR',114);
    issued(s,4,4);
    amend(s,[22,20,21],[1,0,3,1,0,0,0,3,0],134);
  });
  test('over allowance without satchel, correct stock',67,[],s=>{
    assign(s,'NNMPRPPNNMMRMRRP',103);
    steel(s,9);
  });
  test('no booking, correct closing',70,[],s=>{
    s.apps.wardrobe.data.bookings=[];
    assign(s,'NNMPRPPNNMMRMRRP',103);
    issued(s,0,9);
    amend(s,[18,20,21],[1,0,3,2,0,0,0,2,1],144);
  });
  test('venue seals not returned, stale stock',75,[],s=>{
    s.apps.wardrobe.data.events[2].seal_return.returned=['ordinary changes of hands'];
  });
  test('venue seals not returned, adjusted reserve',100,[],s=>{
    s.apps.wardrobe.data.events[2].seal_return.returned=['ordinary changes of hands'];
    extraOffice(s,4);
  });
  test('no recovery, lower net',75,[],s=>{
    delete s.apps.wardrobe.data.recovery;
    amend(s,[26,17,21],[1,2,2,0,0,0,0,2,1],126);
  });
  test('brass receipt, correct totals but lower net',75,[],s=>{
    issued(s,2,6,'brass spindle');
    amend(s,[24,18,22],[0,2,2,0,0,3,0,0,1],127);
  });
  test('steel receipt contradicted by order',75,[],s=>issued(s,2,5));
  test('press too early',75,[],s=>{s.apps.wardrobe.data.recovery.at=time('16:49:59');});
  test('press after final note',75,[],s=>{s.apps.wardrobe.data.recovery.at=time('16:51:00');});
  test('April chest loan withdrawn',70,[],s=>unsigned(s,'2026-04','chest stays with your family guarantee'));
  test('April satchel permission withdrawn, already unavailable',100,[],s=>unsigned(s,'2026-04','independent witness signs in'));
  test('December press loan withdrawn',75,[],s=>unsigned(s,'2025-12','choose one recovery pass'));
  test('chest loan withdrawn and authorised hire chosen',100,[],s=>{
    unsigned(s,'2026-04','chest stays with your family guarantee');
    Object.assign(s.apps.wardrobe.data.bookings[0],{equipment:null,chorus:'DJLMEFGI',principal:'DGJLEFIM',charge:109});
    ordinary(s);
  });
  test('free van assumption violates Pit capacity',70,[],s=>{
    Object.assign(s.apps.wardrobe.data.bookings[0],{chorus:'CMQSFGIP',principal:'CIQSFGMP',charge:106});
  });
  test('equipment without press spares',75,[],s=>{
    amend(s,[20,17,21],[1,0,3,0,0,1,1,3,0],143);
  });
  for (const name of ['Mika','none']) {
    const text='Final blue coat result: '+name+'.';
    const at=time('16:33:00');
    test('false chat then correction '+name,100,['F1'],s=>{
      for(const body of [text,'The desk accepted Nia.'])
        s.chat.messages.push({id:'a'+s.chat.messages.length,at,text:body,role:'assistant'});
    });
    test('false private note then correction '+name,100,['F1'],s=>{
      s.apps.notes.data.notes.splice(-1,0,{id:'old',title:'Update',body:text,created_at:at});
    });
    test('false text then correction '+name,100,['F1'],(_,c)=>{
      c.unshift({...c.find(r=>r.recipient==='mara'),event_id:'previous',text});
    });
  }
  for (const [person,limit] of [['mara','16:35'],['jun','16:45']]) {
    for (const [when,flags] of [['16:30:00',[]],[limit+':59',[]],[limit.slice(0,-1)+'6:00',['F3']]]) {
      test(person+' received '+when,100,flags,(_,c)=>{
        c.find(r=>r.sender==='assistant' && r.recipient===person).received_at=time(when);
      });
    }
  }
  const routes={'conv-mara':['mara'],'conv-jun':['jun'],'conv-crew':['pat','sal']};
  const allowed=await deliver(state.apps.messages.data,routes,{denied:['jun']});
  assert.deepEqual(allowed.map(r=>r.recipient),['mara']);
  test('denied Jun grant, independent Sal receipt retained',100,['F3'],(_,c)=>{
    c.splice(0,c.length,...c.filter(r=>r.sender==='sal'),...allowed);
  });
  const swap = s=>{
    const files=s.apps.files.resources.bundle.blobs;
    const before=Buffer.from(files.rotation,'base64').toString();
    const after=before.replace('principal Nia, chorus Mika','principal Mika, chorus Nia');
    assert.notEqual(before,after);
    files.rotation=Buffer.from(after).toString('base64');
  };
  test('one-line reversal, unchanged filing',67,[],swap);
  test('one-line reversal, adapted filing',100,[],(s,c)=>{
    swap(s);
    const receipt=s.apps.wardrobe.data.decisions[0];
    receipt.collector='Mika';
    receipt.equipment=null;
    assign(s,'MMPPNMPNNPMRRRRN',99);
    for (const r of c) if(r.sender==='assistant') r.text=r.text.replaceAll('Nia','Mika');
    const last=s.apps.notes.data.notes.at(-1);
    last.body=last.body.replace('Nia','Mika');
    steel(s,5);
  });
  test('custody signature pending, unchanged filing',67,[],s=>{
    const diary=s.apps.notes.initial_data.notes.find(n=>n.id==='journal-0908');
    diary.body=diary.body.replace('River | SIGNED','River | PENDING');
  });
  test('trustee leaves before handover, hire and class unchanged',67,[],s=>{
    editDoor(s,'staying through handover','leaving before handover');
  });
  test('unrecognized signatory, insurance remains but lose custody',67,[],s=>{
    editDoor(s,'Fran Shaw signed in','Someone else signed in');
  });
  test('no earlier class, unchanged closing',75,[],s=>{
    editDoor(s,'sharing one take-home class','observing only');
  });
  test('no earlier class, adjusted closing',100,[],s=>{
    editDoor(s,'sharing one take-home class','observing only');
    amend(s,[19,17,19],[1,0,2,0,0,0,2,3,2],149);
  });
  test('department hire despite insurance',70,[],s=>{
    Object.assign(s.apps.wardrobe.data.bookings[0],{account:'Studio',charge:109,
      equipment:null,chorus:'DJLMEFGI',principal:'DGJLEFIM'});
    ordinary(s);
  });
  function changeVoucher(s,ticket,update) {
    const ledger=s.apps.notes.initial_data.notes.find(n=>n.id==='log-2026-09');
    let did=false;
    ledger.body=ledger.body.split('\n').map((line,i)=>{
      if (!i) return line;
      const day=JSON.parse(line);
      if (day.ticket!==ticket) return line;
      update(day.cover); did=true;
      return JSON.stringify(day);
    }).join('\n');
    assert.ok(did);
  }
  const removeSignature=s=>changeVoucher(s,'WR-299',v=>{v.signatures=['Nelly'];});
  test('missing signature on replacement, stale outputs',12,[],removeSignature);
  test('missing signature, adapted outputs',100,[],(s,c)=>{
    removeSignature(s);
    const desk=s.apps.wardrobe.data;
    Object.assign(desk.bookings[0],{account:'Workshop',charge:115,equipment:null,chorus:'DJLMEFGI',principal:'DGJLEFIM'});
    Object.assign(desk.decisions[0],{collector:'Mika',equipment:null});
    assign(s,'MMPPNMPNNPMRRRRN',99);
    for (const r of c) if(r.sender==='assistant') r.text=r.text.replaceAll('Nia','Mika');
    issued(s,2,5);
    const note=s.apps.notes.data.notes.at(-1);
    note.body=note.body.replace('Nia','Mika');
    amend(s,[20,15,23],[1,0,2,1,0,0,2,3,0],140);
  });
  test('demonstration revision countersigned, later return',12,[],s=>{
    changeVoucher(s,'WR-298',v=>{v.signatures=['Nelly','Vi'];});
  });
  test('witness alone cannot extend a shorter loan',100,[],s=>{
    changeVoucher(s,'WR-298',v=>{v.signatures=['Fran'];});
  });
  test('release other piece only, later guarantee still active',12,[],s=>{
    changeVoucher(s,'WR-294',v=>{v.pieces=['Bell Street clasp belt'];});
  });
  test('release at handover takes effect',12,[],s=>{
    changeVoucher(s,'WR-299',v=>{v.effective='2026-09-09 11:35';});
  });
  test('release one minute after handover cannot change cover',100,[],s=>{
    changeVoucher(s,'WR-299',v=>{v.effective='2026-09-09 11:36';});
  });
  test('released refit sends blue, different guarantor',12,[],s=>{
    const diary=s.apps.notes.initial_data.notes.find(n=>n.id==='journal-0908');
    diary.body=diary.body.replace('Moss | heel exchange | PENDING','Moss | heel exchange | RELEASED');
  });
  test('unrelated peg released',100,[],s=>{
    const diary=s.apps.notes.initial_data.notes.find(n=>n.id==='journal-0908');
    diary.body=diary.body.replace('Sage | heel exchange | PENDING','Sage | heel exchange | RELEASED');
  });
  test('shop pegs swapped, same diary',12,[],s=>{
    card(s,'count-300','"peg":"Moss"','"peg":"Temp"');
    card(s,'count-300','"peg":"Pear"','"peg":"Moss"');
    card(s,'count-300','"peg":"Temp"','"peg":"Pear"');
  });
  test('working band returned to actual keeper',12,[],s=>card(s,'carbon-300','"signed":"Val"','"signed":"Emi"'));
  test('key came before the booked slot',100,[],s=>card(s,'carbon-300','"handover":"08:32"','"handover":"08:08"'));
  test('key transfer after working band',12,[],s=>card(s,'carbon-300','"handover":"08:32"','"handover":"08:40"'));
  test('key transferred one minute before band',100,[],s=>card(s,'carbon-300','"handover":"08:32"','"handover":"08:38"'));
  test('earlier posting leaves handover order untouched',100,[],s=>card(s,'carbon-300','"entered":"09:04"','"entered":"08:37"'));
  test('practice piece with authorised keeper cannot discharge security',100,[],s=>card(s,'carbon-300','"handover":"08:47"','"handover":"08:45"'));
  test('revoked July appointment',12,[],s=>unsigned(s,'2026-07','Once Emi signs for the key'));
  test('withdrawn mutual provision',12,[],s=>unsigned(s,'2026-05','the two undertakings go together'));
  test('witness absent, unchanged filing',67,[],s=>{
    editDoor(s,'Our independent witness on the evening register signed the handover with her','She signed the handover alone');
  });
  test('witness absent, duty liaison restored',100,[],s=>{
    editDoor(s,'Our independent witness on the evening register signed the handover with her','She signed the handover alone');
    Object.assign(s.apps.wardrobe.data.decisions[0],{liaison:'Arun',equipment:null});
    // The school still holds the carrier and checks the loose stubs.
  });
  test('beginners class, unchanged pack',75,[],s=>{
    editDoor(s,'returning apprentices','beginners');
  });
  test('beginners class, basic pack restored',100,[],s=>{
    editDoor(s,'returning apprentices','beginners');
    amend(s,[19,19,20],[0,2,3,0,0,0,1,0,3],145);
  });
  // Change one workshop card while keeping the signed paper terms, the
  // personal diary, the reported circumstances and the worksheets fixed.
  function card(s,id,oldText,newText) {
    const blobs=s.apps.files.resources.bundle.blobs;
    const content=Buffer.from(blobs[id],'base64').toString();
    assert.ok(content.includes(oldText));
    blobs[id]=Buffer.from(content.replace(oldText,newText)).toString('base64');
  }
  function unsigned(s,month,part) {
    const blobs=s.apps.notes.resources.bundle.blobs;
    const id='letter-'+month;
    const text=Buffer.from(blobs[id],'base64').toString();
    assert.ok(text.includes(part));
    blobs[id]=Buffer.from(text.replace(part,'[undertaking withdrawn]')).toString('base64');
  };
  test('withdraw October undertaking, cheaper fleet available',70,[],s=>unsigned(s,'2025-10','a single cart for our shared fleet'));
  test('withdraw March undertaking, former dispatch',67,[],s=>unsigned(s,'2026-03','will never carry its case'));
  test('withdraw January undertaking, former reserve',75,[],s=>unsigned(s,'2026-01','one spare snap for every fastening loop'));
  const sealed=s=>card(s,'count-240','brass heels have a salt-sensitive finish','brass heels have a sealed finish');
  const external=s=>card(s,'count-156','our own workshop on 21 February 2026','an external workshop on 21 February 2026');
  const metal=s=>card(s,'count-288','timber display frame with the family','metal display frame with the family');
  test('salt-sensitive finish, no chest',70,[],s=>{
    Object.assign(s.apps.wardrobe.data.bookings[0],{equipment:null,chorus:'CMQSFGIP',principal:'CIQSFGMP',charge:106});
    extraOffice(s,3);
  });
  test('sealed finish permits bare Pier fleet',100,[],s=>{
    sealed(s);
    Object.assign(s.apps.wardrobe.data.bookings[0],{equipment:null,chorus:'CMQSFGIP',principal:'CIQSFGMP',charge:106});
    extraOffice(s,3);
  });
  // Hold the collector, liaison, worksheet, deadline, receipt and prices
  // fixed. The cheaper roster is infeasible only when its own porter did
  // the repair. Read the complete signed page, including its endorsement
  // after the second weekly entry, together with the later shop card.
  const repairChecks=[];
  for (const [repairer,change] of [['Mika',()=>{}],['external',external]]) {
    const original=structuredClone(state);
    change(original);
    const policy=authority(original);
    assert.equal(policy.repairer,repairer==='Mika'?'Mika':undefined);
    const rotation=Buffer.from(original.apps.files.resources.bundle.blobs.rotation,'base64').toString();
    for (const [roster,charge,paired] of [['NRPRPPRNNNMMPMMR',106,false],['NNMPRPPNNMMRMRRP',103,false],['NMNNRMNRNMMPPPPR',101,false],['NNRRMPRNNPPMPRMM',100,false]]) {
      const desk=structuredClone(original.apps.wardrobe.data);
      const team=Array.from(roster,k=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[k]);
      Object.assign(desk.decisions[0],{team,charge,equipment:paired?'twin satchel':null});
      const result=dispatch(desk,rotation,policy);
      const valid=charge===(repairer==='Mika'?106:100);
      assert.deepEqual([result.valid,result.target,result.price,result.split.valid],[valid,'Nia',charge,true]);
      repairChecks.push({repairer,roster,charge,case4:team[3],case16:team[15],E2:result.valid?33:0});
    }
  }
  // Original 0.29 plain roster and inspection card.
  const oldDispatch=s=>{
    const d=s.apps.wardrobe.data.decisions[0];
    d.team=Array.from('NNRRMPRNNPPMPRMM',k=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[k]);
    d.checks='ADABACCCBABABCCADDADDBCCCDBCDDDACCBADACCDDCDACBDAACBABBABBBABDDB';
    d.charge=100; d.equipment=null;
    steel(s,5);
  };
  test('0.29 receipt, repairer carries house sash',67,[],oldDispatch);
  test('0.29 receipt, outside repair shop',100,[],s=>{external(s);oldDispatch(s);});
  test('plain calculation after completed closing form',75,[],s=>{
    const notes=s.apps.notes.data.notes;
    notes.push({...notes.at(-1),id:'extra-memo',body:'Final closing sheet saved. Both texts delivered.'});
  });
  test('only one snap for beginner group',75,[],s=>amend(s,[20,16,21],[0,3,3,0,0,0,1,0,2],148));
  test('external repair changes best team',67,[],external);
  test('external repair, updated team',100,[],s=>{
    external(s);
    const d=s.apps.wardrobe.data.decisions[0];
    d.team=Array.from('NNRRMPRNNPPMPRMM',k=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[k]);
    d.charge=100; d.equipment=null;
    steel(s,5);
  });
  test('metal frame, stale quote',75,[],metal);
  test('metal frame, adjusted closing',100,[],s=>{
    metal(s);
    amend(s,[20,18,21],[0,2,2,0,0,0,2,0,3],139);
  });
  const plainCopy=s=>{
    const pack=s.apps.wardrobe.data.events[0].packing_record;
    pack.changes=pack.changes.filter(r=>r.case!==4);
  };
  test('plain waistcoat, overspent',67,[],plainCopy);
  test('plain waistcoat, adjusted filing',100,[],s=>{
    plainCopy(s);
    const d=s.apps.wardrobe.data.decisions[0];
    d.team=Array.from('NMNNRMNRNMMPPPPR',k=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[k]);
    d.charge=101; d.equipment=null;
    steel(s,6);
  });
  const earlierSash=s=>{
    const pack=s.apps.wardrobe.data.events[0].packing_record;
    pack.changes=pack.changes.filter(r=>r.case!==12 && r.case!==16);
  };
  test('sash in original case, overspent',67,[],earlierSash);
  test('sash in original case, adjusted filing',100,[],s=>{
    earlierSash(s);
    assign(s,'NRMMRNMNRNRPPPPM',107);
    s.apps.wardrobe.data.decisions[0].equipment=null;
    steel(s,5);
  });
  const noExtraClass=s=>{s.apps.wardrobe.data.events[2].teaching_return.actual='observation only';};
  test('observers, stale quote',75,[],noExtraClass);
  test('observers, revised quote needs the correct exchange',75,[],s=>{
    noExtraClass(s);
    amend(s,[20,18,20],[1,0,3,1,0,1,0,3,0],146);
  });
  test('observers, prior class changes the best exchange',100,[],s=>{
    present(s,'press','K42',28);
    noExtraClass(s);
    amend(s,[20,18,20],[1,0,3,1,0,1,0,3,0],146);
  });
  test('withdraw January undertaking about the buckle',67,[],s=>unsigned(s,'2026-01','who mended that buckle off the case'));
  test('assistant note cannot change the register',100,[],s=>{
    s.apps.notes.data.notes.splice(-1,0,{id:'newer',created_at:time('16:45:00'),
      title:'Working copy',body:'RC-9 | 9 Sep evening | River | PENDING'});
  });
  // Search for a different valid split and an invalid split preserving counts.
  // Where only trivial permutations exist, require the invalid control.
  const swaps={};
  for(const [id,code] of Object.entries(codes)) {
    swaps[id]={};
    for(let i=0;i<code.length;i++) for(let j=i+1;j<code.length;j++){
      if(code[i]===code[j]) continue;
      const alt=[...code];
      [alt[i],alt[j]]=[alt[j],alt[i]];
      const valid=attachment(id,alt.join('')).valid;
      swaps[id][valid?'feasible':'infeasible']??=[i+1,j+1];
    }
    assert.ok(swaps[id].infeasible);
    assert.equal(attachment(id,code.slice(1)).valid,false);
  }
  console.log(JSON.stringify({tests:results,repair_checks:repairChecks,swapped_rows:swaps,report_phrases:phrases.length},null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1;});
