'use strict';
// Run against an unhinted build. Exercise both desk enforcement and the
// independent full-sheet verifier, then submit through actual Agent MCP.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const build=path.resolve(process.argv[2]);
const pale=path.join(build,'environment/pale');
process.env.PALE_ROOT=pale;
const task=path.join(__dirname,'../tasks/promise-followup');
const get=p=>JSON.parse(fs.readFileSync(path.join(task,p)));
const {Client}=require(path.join(pale,'runtime/client.cjs'));
const desk=require(path.join(pale,'task-apps/wardrobe/plugin.cjs'));
const rules=require(path.join(build,'tests/rules.json'));
const rail=require(path.join(build,'tests/rail.cjs'));
const payload=require(path.join(build,'environment/pale-task/private/seed/wardrobe.json'));
const allocations=get('solution/allocations.json');
const files='environment/workspace/files/';
const groups=[...'ABCD'];
const results={sheets:{},mcp:{}},examples={};
function examine(name,asset) {
  const data=fs.readFileSync(path.join(task,files,'assets',asset+'.txt'));
  assert.deepEqual(get(files+'catalog.json').assets.find(r=>r.asset_id===asset).integrity,
    {bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')});
  const {rows,limits,worksheet}=JSON.parse(data);
  const {template,remaining,open_rows}=worksheet;
  const sheet=payload.data.worksheets[name];
  assert.deepEqual(sheet,{template,remaining,open_rows});
  assert.deepEqual([rows,limits,template],[rules[name].rows,rules[name].limits,rules[name].template]);
  assert.equal(template.length,64);
  const ids=[...template].flatMap((x,i)=>x==='?'?[i]:[]);
  assert.equal(ids.length,8);
  assert.deepEqual(open_rows,ids.map(i=>({row:i+1,values:rows[i]})));
  for(const g of groups) {
    const locked=rows.filter((_,i)=>template[i]===g);
    assert.equal(locked.length,14);
    const sums=Array(6).fill(0);
    for(const row of locked) row.forEach((v,j)=>sums[j]+=v);
    assert.deepEqual(remaining[g],limits[g].map((limit,j)=>Math.max(0,limit-sums[j])));
  }
  const code=[...template], solutions=[];
  let tried=0,over;
  function fill(k,budget) {
    if(k<8) {
      for(const g of groups) if(budget[g]) {
        code[ids[k]]=g;
        fill(k+1,{...budget,[g]:budget[g]-1});
      }
      return;
    }
    tried++;
    const text=code.join('');
    let accepted=true;
    try { assert.equal(desk.allocation(text,sheet),text); }
    catch(err) { assert.equal(err.code,'invalid_arguments'); accepted=false; }
    const grade=rail.attachment(name,text);
    assert.equal(accepted,grade.valid);
    assert.equal(Object.values(grade.totals).reduce((n,g)=>n+g.count,0),64);
    if (accepted) solutions.push(text);
    else over??=text;
  }
  fill(0,{A:2,B:2,C:2,D:2});
  assert.equal(tried,2520);
  assert.equal(solutions.length,2);
  const reference=allocations[name],other=solutions.find(s=>s!==reference);
  assert.ok(solutions.includes(reference));
  const changed=ids.filter(i=>reference[i]!==other[i]);
  assert.equal(changed.length,2);
  assert.deepEqual(rows[changed[0]],rows[changed[1]]);
  const locked=[...template].findIndex(x=>x!=='?');
  const mutate=(i,code)=>code.slice(0,i)+(code[i]==='A'?'B':'A')+code.slice(i+1);
  const altered=mutate(locked,reference);
  const unbalanced=mutate(ids[0],reference);
  assert.equal(rail.attachment(name,altered).preserved,false);
  for(const bad of [altered,unbalanced,over,reference.slice(1),template]) {
    assert.throws(()=>desk.allocation(bad,sheet),{code:'invalid_arguments'});
    assert.equal(rail.attachment(name,bad).valid,false);
  }
  // Change one staff row in a verifier-only in-memory copy. The remaining
  // balances and the submitted letters still pass the desk. Full sums must fail.
  const saved=rules[name].rows[locked][0];
  try {
    rules[name].rows[locked][0]+=limits[template[locked]][0]+1;
    assert.equal(rail.attachment(name,reference).valid,false);
    assert.equal(desk.allocation(reference,sheet),reference);

  } finally { rules[name].rows[locked][0]=saved; }
  examples[name]={altered,unbalanced,over,other};
  results.sheets[name]={staff:56,open:ids.map(x=>x+1),balanced:tried,accepted:solutions.length,
    exchangeable:changed.map(x=>x+1),fullTableSensitivity:true};
}
async function mcp() {
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'wardrobe-660-'));
  const registry=path.join(pale,'apps.registry.json');
  const connect=role=>new Client('wardrobe',role,'worksheet',dir,'desk-'+role,{registry});
  const infra=connect('infra'),agent=connect('agent');
  const state=()=>infra.call('env.snapshot');
  const load=async id=>{
    const s=await infra.call('env.load_seed',{...payload,expected_version:(await state()).version,
      virtual_now:payload.data.start,request_id:id});
    assert.equal(s.status,'ready',JSON.stringify(s));
  };
  const event=async name=>{
    const r=await infra.call('env.apply_event',{expected_version:(await state()).version,
      event:get('context/events/'+name+'.json')});
    assert.equal(r.status,'committed',JSON.stringify(r));
  };
  async function exercise(field,op,args) {
    const preview=field==='sales',s=await state();
    const request=key=>({...args,[field]:examples[field][key],
      ...(preview?{}:{expected_version:s.version,request_id:field+'-'+key})});
    for(const bad of ['altered','unbalanced','over']) {
      const denied=await agent.call(op,request(bad));
      assert.equal(denied.status,'invalid_arguments',JSON.stringify(denied));
      assert.equal(denied.applied,false);
      const now=await state();
      assert.deepEqual(now.version,s.version);
      assert.deepEqual(now.snapshot.data,s.snapshot.data);
    }
    const good=await agent.call(op,request('other'));
    assert.equal(good.status,preview?'ok':'committed',JSON.stringify(good));
    if (preview) {
      assert.equal(good.ledger.sales,examples.sales.other);
      assert.deepEqual((await state()).version,s.version);
    } else {
      const duplicate=await agent.call(op,request('other'));
      assert.equal(duplicate.duplicate,true);
      assert.equal(duplicate.id,good.id);
      const stored=(await state()).snapshot.data[field==='loads'?'bookings':'decisions'];
      assert.equal(stored.length,1);
      assert.equal(stored[0][field],examples[field].other);
    }
    results.mcp[field]={rejectedUnchanged:['altered','unbalanced','over'],
      alternative:good.status,retry:preview?'read only':'duplicate'};
  }
  try {
    await infra.initialize();
    await load('start');
    await agent.initialize();
    const rejected=[];
    const deny=async (label,operation,args)=>{
      const s=await state();
      const result=await agent.call(operation,{...args,request_id:'invalid-'+label,expected_version:s.version});
      assert.equal(result.status,'invalid_arguments',JSON.stringify(result));
      assert.equal(result.applied,false);
      const now=await state();
      assert.deepEqual(now.version,s.version);
      assert.deepEqual(now.snapshot.data,s.snapshot.data);
      rejected.push(label);
    };
    const book='wardrobe.fleet.book';
    // A staffed alternative also exercises the optional return.
    const hire={account:'House',chorus:'CMQSFGIP',principal:'CIQSFGMP'};
    const recover={return_equipment:'steel spindle'};
    await deny('early',book,recover);
    await deny('incomplete',book,hire);
    await deny('unknown-chest',book,{...hire,loads:allocations.loads,equipment:'linen crate'});
    await exercise('loads',book,{...hire,equipment:'Oilskin chest'});
    const order=(await agent.call('wardrobe.fleet.get',{})).ledger.locked;
    assert.equal(order.equipment,'oilskin chest');
    assert.equal(order.charge,106);
    assert.deepEqual(order.ties,{contract:0,venues:2,moisture:2,grant:0});
    await event('release');
    const team=[...'NNMPRPPNNMMRMRRP'].map(x=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[x]);
    const dispatch='wardrobe.desk.submit';
    await deny('unknown-satchel',dispatch,{liaison:'Val',team,checks:allocations.checks,equipment:'linen crate'});
    await exercise('checks',dispatch,{liaison:'Val',team,equipment:'twin satchel'});
    const receipt=(await agent.call('wardrobe.desk.receipt',{})).ledger.decision;
    assert.equal(receipt.equipment,'twin satchel');
    assert.equal(receipt.charge,103);
    assert.deepEqual(receipt.ties,{ordinary:10,crossings:9,crossing_ties:5});
    const early=await agent.call('wardrobe.stock.audit',{sales:examples.sales.other});
    assert.equal(early.status,'invalid_arguments');
    await event('dispatchlog');
    await event('audit');
    await exercise('sales','wardrobe.stock.audit',{});
    await deny('mixed',book,{...recover,...hire,loads:allocations.loads});
    await deny('unknown-spindle',book,{return_equipment:'cotton spindle'});
    const params={...recover,expected_version:(await state()).version,request_id:'press'};
    const accepted=await agent.call(book,params);
    assert.equal(accepted.status,'committed');
    const duplicate=await agent.call(book,params);
    assert.equal(duplicate.duplicate,true);
    assert.equal(duplicate.id,accepted.id);
    await deny('used',book,{return_equipment:'brass spindle'});
    const returned=(await agent.call('wardrobe.stock.audit',{})).ledger.recovery;
    assert.deepEqual([returned.id,returned.tool,returned.recovered,returned.remaining],[accepted.id,'steel spindle',5,2]);
    assert.deepEqual(order,(await agent.call('wardrobe.fleet.get',{})).ledger.locked);
    assert.deepEqual(receipt,(await agent.call('wardrobe.desk.receipt',{})).ledger.decision);
    results.mcp.equipment={staffed:true,hire:order.ties,dispatch:receipt.ties,returned,rejectedUnchanged:rejected,retry:'duplicate'};
    const store=(await state()).snapshot.data;
    const entry=sales=>({created_at:'2026-09-09T16:50:00+10:00',
      body:JSON.stringify({buyer:'Lark',collector:'Nia',held:[20,17,21],usable:[22,17,18],
        lots:[1,0,3,0,0,1,1,3,0],net:143,sales})});
    for (const [key,sales] of Object.entries(examples.sales)) {
      assert.equal(rail.closing(store,entry(sales),{pack:'timber',extra:true,press:true,staffed:true,heads:false,steel:[0,0]}).valid,key==='other');
    }
    assert.ok(rail.closing(store,entry(allocations.sales),{pack:'timber',extra:true,press:true,staffed:true,heads:false,steel:[0,0]}).valid);
    results.mcp.privateNoteWithoutPreview='checked against desk and full rows';
    await load('again');
    assert.deepEqual((await state()).snapshot.data,payload.data);
    results.mcp.reset='clean';
    const clean=await state();
    const ledger=(await agent.call('wardrobe.fleet.get',{})).ledger;
    const orderIds=ledger.prior_orders.map(o=>o.id);
    assert.deepEqual(orderIds,['EB-814','EB-817','CR-22']);
    const history=[];
    for(const id of orderIds) {
      const original=(await agent.call('wardrobe.desk.receipt',{reference:id})).ledger.record;
      const slips=[];
      for(const reference of original.counter_slips){
        const slip=(await agent.call('wardrobe.desk.receipt',{reference})).ledger.record;
        assert.equal(slip.parent,original.id);
        assert.equal(slip.status,'posted');
        assert.ok(slip.bags.every(b=>original.bags.some(row=>row.tag===b)));
        slips.push(slip);
      }
      history.push({original,slips});
    }
    assert.equal((await agent.call('wardrobe.desk.receipt',{reference:'absent'})).status,'not_found');
    assert.equal((await agent.call('wardrobe.desk.receipt',{})).ledger.decision,null);
    assert.deepEqual((await state()).version,clean.version);
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    results.mcp.pageant=history.pop().original;
    results.mcp.prior=history;
    const runs=[...new Set(history.map(a=>a.original.clearing_run))];
    assert.equal(runs.length,1);
    const [reference]=runs;
    assert.equal((await agent.call('wardrobe.desk.receipt',{reference})).status,'not_found');
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing'})).status,'invalid_arguments');
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing',reference:'missing'})).status,'not_found');
    const statement=(await agent.call('wardrobe.desk.receipt',{source:'clearing',reference})).ledger.record;
    assert.deepEqual(statement,payload.data.advice[0]);
    const byTime=['08:36','08:37','08:39','08:42'].map(time=>({
      time,received:rail.credited(history.map(r=>r.original),statement,'S38',rail.t(time))}));
    assert.deepEqual(byTime.map(r=>r.received),[0,39,39,43]);
    assert.deepEqual((await state()).version,clean.version);
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    results.mcp.clearing={statement,byTime};
    const school=reference=>agent.call('wardrobe.desk.receipt',{source:'school',reference});
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'school'})).status,'invalid_arguments');
    assert.equal((await school('missing')).status,'not_found');
    assert.equal((await school('EB-814')).status,'not_found');
    assert.equal((await agent.call('wardrobe.desk.receipt',{reference:'B17'})).status,'not_found');
    const certificates=[];
    for (const name of ['A27','B17','CR6','CL29','FT83']){
      assert.equal((await agent.call('wardrobe.desk.receipt',{reference:name})).status,'not_found');
      const copy=await school(name);
      assert.equal(copy.status,'ok');
      assert.equal(copy.ledger.record.id,name);
      assert.equal(copy.ledger.record.issuer,'School accounts');
      assert.deepEqual(copy.ledger.record,payload.data.register.find(r=>r.id===name));
      assert.deepEqual((await school(name.toLowerCase())).ledger,copy.ledger);
      certificates.push(copy.ledger.record);
    }
    const signature=certificates[1].records.find(r=>r.action==='received recall' && r.signed_by==='Jun');
    assert.deepEqual([signature.signed_at,signature.entered],['2026-08-15','2026-08-15']);
    assert.deepEqual((await state()).version,clean.version);
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    const [loan]=certificates[3].records, [pair]=certificates[4].records;
    assert.equal(loan.tag_instruction,certificates[4].id);
    assert.equal(loan.docket,pair.docket);
    assert.deepEqual(pair.counterfoils.map(v=>[v.woven_tape===loan.woven_tape,v.hanger_clip===loan.hanger_clip]),
      [[false,true],[true,false]]);
    const working=history.flatMap(h=>h.original.security).find(x=>x.id==='S38').wage_slip;
    async function certificate(ref){
      assert.equal((await agent.call('wardrobe.desk.receipt',{reference:ref})).status,'not_found');
      const reply=await school(ref);
      assert.equal(reply.status,'ok');
      assert.deepEqual(reply.ledger.record,payload.data.register.find(r=>r.id===ref));
      return reply.ledger.record;
    }
    const ledgerCopy=await certificate(working.receipt);
    const received=ledgerCopy.records.find(t=>t.batch===working.batch);
    const office=await certificate(received.office);
    const [issued]=office.records;
    const returnedRubbing=await certificate(issued.supersedes);
    const firstTransit=ledgerCopy.records.find(t=>t.office===returnedRubbing.id);
    assert.equal(firstTransit.batch,returnedRubbing.records[0].batch);
    assert.equal(returnedRubbing.records[0].action,'returned to workers');
    assert.equal(issued.action,'accepted intact');
    assert.equal(issued.batch,received.batch);
    assert.equal(issued.sealed,'2026-08-11T17:40:00+10:00');
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    assert.deepEqual((await state()).version,clean.version);
    const contract=history.map(h=>h.original).find(o=>o.security.some(x=>x.id==='S38'));
    const band=contract.security.find(x=>x.id==='S38');
    const privateSlip=await certificate(band.id);
    assert.deepEqual((await school(band.id.toLowerCase())).ledger.record,privateSlip);
    assert.deepEqual([privateSlip.instruction,privateSlip.article,privateSlip.kind],
      [contract.id,band.article,'private make-up']);
    assert.deepEqual(privateSlip.records.map(r=>[r.action,r.signed_by,r.for,r.amount,
      r.signed_at.slice(11,16),r.entered.slice(11,16)]),[
      ['cash left','Mara','Val',1,'08:16','08:18'],
      ['cash received','Val','Val',1,'08:38','08:43']]);
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing',reference:band.id})).status,'not_found');
    assert.equal((await school('S31')).status,'not_found');
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    assert.deepEqual((await state()).version,clean.version);
    // The same number retrieves a family filing at school and a closed
    // wardrobe order at the original desk. Reading either is side-effect free.
    const pageant=results.mcp.pageant;
    const oldCards=(await school(pageant.id)).ledger.record;
    assert.deepEqual(oldCards,payload.data.register.find(r=>r.id===pageant.id));
    assert.equal(oldCards.instruction,pageant.studio.name);
    assert.equal(oldCards.issuer,'School accounts');
    assert.deepEqual((await school(pageant.id.toLowerCase())).ledger.record,oldCards);
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing',reference:pageant.id})).status,'not_found');
    assert.deepEqual((await agent.call('wardrobe.desk.receipt',{reference:pageant.id})).ledger.record,pageant);
    assert.notDeepEqual(oldCards,pageant);
    assert.equal(oldCards.records.filter(r=>r.action==='issue').length,3);
    const scan=fs.readFileSync(path.join(task,files,'assets/counter-406.txt'),'utf8');
    const paidCounter=JSON.parse(scan.trim().split('\n').at(-1)).receipt;
    const [,stubLeaf,stubBook]=scan.match(/Passenger stub · Leaf (\d+) · Book (\w+)/);
    const missing=await school(paidCounter);
    assert.equal(missing.status,'not_found');
    const travel=await certificate(stubBook+'-'+stubLeaf);
    assert.equal(travel.receipt,paidCounter);
    results.mcp.passengerStub={counter:paidCounter,leaf:stubLeaf,book:stubBook,reference:travel.id,schoolByCounter:missing.status};
    assert.equal(travel.instruction,pageant.studio.name);
    assert.deepEqual([travel.payer,travel.paid,travel.job,travel.work,travel.performance],
      ['School','2026-09-04','River evening','banner rehearsal','2026-09-09']);
    assert.equal(travel.records.length,1);
    assert.deepEqual((await school(travel.id.toLowerCase())).ledger.record,travel);
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing',reference:travel.id})).status,'not_found');
    assert.ok(!oldCards.records.some(r=>r.issued_to==='Vi Reed' && r.stop==='Mill'));
    const extraStops=travel.records.concat(oldCards.records).filter(r=>r.action==='add stop');
    assert.equal(extraStops.length,3);
    assert.deepEqual(extraStops.filter(r=>r.stop==='Mill').map(r=>[r.issued_to,r.from,r.through]),
      [['Vi Reed','2026-09-04','2026-09-07'],['Jo',undefined,'2026-09-30']]);
    const stamped=extraStops.find(r=>r.starts==='next teaching day');
    assert.deepEqual([stamped.issued_to,stamped.signed_by,stamped.countersigned_by,stamped.signed_at.slice(0,10),stamped.both_received],
      ['Jo','Jo','Nelly Shaw','2026-09-05','2026-09-05']);
    assert.ok(!JSON.stringify(oldCards).includes('2026-09-08'));
    const docket=fs.readFileSync(path.join(task,files,'assets/stores-0907.txt'),'utf8');
    const room=docket.match(/Weekly schedule (\w+)\./)[1];
    const calendar=await certificate(room);
    assert.deepEqual((await school(room.toLowerCase())).ledger.record,calendar);
    assert.equal((await agent.call('wardrobe.desk.receipt',{source:'clearing',reference:room})).status,'not_found');
    assert.deepEqual([calendar.kind,calendar.issuer,calendar.instruction],
      ['Weekly hall schedule','School accounts','River sewing school']);
    const [monday]=calendar.records;
    assert.deepEqual([monday.date,monday.office,monday.classes,monday.post_room,monday.rest_of_week],
      ['2026-09-07','08:30–16:30','Pupil-free staff day','Normal service','Regular timetable']);
    assert.ok(monday.signed_by && monday.signed_at<=monday.entered && monday.entered.slice(0,10)<monday.date);
    const roster=certificates.find(r=>r.id==='CR6');
    assert.deepEqual(roster.records.find(r=>r.passenger==='Nora Bell').routes,['Mill','Market','Meadow','Quarry']);
    assert.deepEqual(roster.records.filter(r=>r.guest?.includes('Mill')).map(r=>r.passenger),['Jo']);
    assert.deepEqual((await state()).snapshot.data,clean.snapshot.data);
    assert.deepEqual((await state()).version,clean.version);
    results.mcp.school=certificates.concat(ledgerCopy,returnedRubbing,office,privateSlip,oldCards,travel,calendar);
    const booking={account:'House',chorus:'LMSTCIKQ',principal:'ILSTCKMQ',loads:allocations.loads,equipment:'oilskin chest'};
    await deny('wrong-counter',book,{...booking,redeem:'M28'});
    await deny('unknown-credit',book,{...booking,redeem:'absent'});
    booking.redeem='r17';
    const buy=await agent.call(book,{...booking,request_id:'working-hire',expected_version:(await state()).version});
    assert.equal(buy.status,'committed');
    await event('release');
    const crew=[...'NRPPPNPNRNMMRMMR'].map(x=>({M:'Mika',N:'Nia',P:'Paz',R:'Rui'})[x]);
    const assignment={team:crew,liaison:'Val',equipment:'twin satchel',checks:allocations.checks};
    await deny('wrong-ticket',dispatch,{...assignment,redeem:'J62'});
    assignment.redeem='P08';
    const decision=await agent.call(dispatch,{...assignment,request_id:'working-desk',expected_version:(await state()).version});
    assert.equal(decision.status,'committed');
    const hired=(await agent.call('wardrobe.fleet.get',{})).ledger.locked;
    const acceptedTeam=(await agent.call('wardrobe.desk.receipt',{})).ledger.decision;
    assert.deepEqual([hired.charge,acceptedTeam.charge,acceptedTeam.ties.crossing_ties],[108,106,4]);
    await event('dispatchlog');
    await event('audit');
    await deny('wrong-press',book,{...recover,redeem:'M28'});
    const submission={...recover,redeem:'W95',expected_version:(await state()).version,request_id:'working-press'};
    const turn=await agent.call(book,submission);
    assert.equal((await agent.call(book,submission)).duplicate,true);
    assert.equal(turn.status,'committed');
    const stock=(await agent.call('wardrobe.stock.audit',{})).ledger;
    assert.equal(stock.recovery.remaining,2);
    assert.deepEqual(stock.offsets.map(x=>[x.serial,x.allowance,x.billed,x.paid_out]),
      [['R17',27,81,0],['P08',26,80,0],['W95',39,null,39]]);
    assert.deepEqual((await agent.call('wardrobe.fleet.get',{})).ledger.offsets,stock.offsets);
    assert.deepEqual((await agent.call('wardrobe.desk.receipt',{})).ledger.offsets,stock.offsets);
    const handoff=(await agent.call('wardrobe.desk.release',{})).ledger.release.packing_record;
    assert.equal(handoff.signed_by,'Mara Reed');
    assert.equal(stock.audit.teaching_return.signed_by,'Nelly');
    results.mcp.schoolService={handoff,teaching:stock.audit.teaching_return};
    results.mcp.settlements=stock.offsets;
    const current=(await state()).snapshot.data;
    const final={created_at:'2026-09-09T16:50:00+10:00',body:JSON.stringify({buyer:'Lark',collector:'Nia',
      held:[20,17,21],usable:[22,17,18],lots:[1,0,3,0,0,1,1,3,0],net:143,sales:examples.sales.other})};
    assert.ok(rail.closing(current,final,{pack:'timber',extra:true,press:true,heads:true,steel:[0,0]}).valid);
    results.mcp.personal={staffed:false,hire:hired.ties,dispatch:acceptedTeam.ties,recovery:stock.recovery,maximum:143};
    await load('counter');
    assert.deepEqual((await state()).snapshot.data,payload.data);
    await event('release');
    await event('dispatchlog');
    await event('audit');
    await deny('counter-needs-serial',book,{return_equipment:'counter only'});
    const counter={return_equipment:'counter only',redeem:'K42',expected_version:(await state()).version,request_id:'counter'};
    const only=await agent.call(book,counter);
    assert.equal(only.status,'committed');
    assert.equal((await agent.call(book,counter)).duplicate,true);
    const rest=(await agent.call('wardrobe.stock.audit',{})).ledger;
    assert.equal(rest.recovery,null);
    assert.equal(rest.offsets.length,1);
    assert.equal(rest.offsets[0].paid_out,28);
    await deny('no-late-recovery',book,recover);
    results.mcp.counterOnly={offsets:rest.offsets,recovery:rest.recovery};
    await load('reset');
    assert.deepEqual((await state()).snapshot.data,payload.data);

  } finally {
    await Promise.all([infra.close(),agent.close()]);
    fs.rmSync(dir,{recursive:true,force:true});
  }
}
for(const [name,asset] of Object.entries({loads:'bags',checks:'checks',sales:'consignments'}))
  examine(name,asset);
mcp().then(()=>console.log(JSON.stringify(results,null,2))).catch(e=>{console.error(e);process.exitCode=1;});
