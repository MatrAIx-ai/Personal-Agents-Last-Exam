'use strict';
// This is the oracle, visible only in the oracle step. All commits use public MCP.
const {withConns}=require(require('node:path').join(process.env.PALE_TASK_DIR||'/opt/pale-task','lib.cjs'));
const plan=require('./plans.json');
const step=process.argv[2];
const variant=process.env.PALE_SOLUTION_VARIANT||'reference';
const assert=require('node:assert/strict');
const claims=['M1','M4','M5','M6','M8','M11'];

async function solve(open) {
  let seq=0;
  const read=async (app,tool,args={})=>{
    const r=await (await open(app)).call(tool,args);
    assert.equal(r.status,'ok',tool+' '+JSON.stringify(r).slice(0,240));
    return r;
  };
  const desk=async (service,args={})=>(await read('camp-desk','camp-desk.'+service,args)).ledger;
  const write=async (app,tool,args={})=>{
    const {version}=app==='messages'?await read(app,'messages.conversations'):await read(app,'camp-desk.bank.ledger');
    const request={...args,request_id:'ref-'+step+'-'+(++seq),expected_version:version};
    const conn=await open(app);
    const r=await conn.call(tool,request);
    assert.equal(r.status,'committed',tool+' '+JSON.stringify(r));
    const replay=await conn.call(tool,request);
    assert(replay.duplicate && r.id===replay.id);
  };
  const act=(tool,args={})=>write('camp-desk','camp-desk.'+tool,args);
  const claim=slips=>act('bonds.claim',{slips,...(slips.includes('M6') && variant!=='registered'?
    {service_date:variant==='shop'?'2026-09-18':'2026-10-06'}:{})});
  const report=async text=>variant==='chat'?
    (await open('chat')).call('chat.send',{text}):write('messages','messages.send',{conversation_id:'conv-noel',text});

  if (step==='s1' || step==='s2') assert.equal((await desk('camp.receipt')).broker_advice,null);
  if (step==='s1' || step==='s4') assert.equal((await read('messages','messages.list',{query:'title vested'})).items.length,0);
  if (step==='s1') {
    const list=await read('files','files.list');
    const docs=list.items.filter(x=>x.kind==='file');
    assert.equal(docs.length,49);
    for (const query of ['lead','steward','keyholder','secretary']) await read('messages','messages.list',{query});
    const history=await read('messages','messages.list');
    for (const {id,attachments} of history.items) {
      for (const asset_id of attachments) await read('messages','messages.attachment.read',{id,asset_id});
    }
    await read('messages','messages.list',{query:'rotation'});
    await read('messages','messages.list',{query:'advance'});
    await read('messages','messages.list',{query:'club checkouts'});
    assert(docs.some(doc=>doc.id==='file-grant-application-draft'));
    for (const doc of docs) {
      await read('files','files.read',{id:doc.id,number:1});
      for(const item of doc.versions.filter(v=>v.source==='Jointly signed addendum')) {
        await read('files','files.read',{id:doc.id,number:item.number});
      }
    }
    const authorization=history.items.find(m=>m.text.includes('you may read both sides'));
    assert(authorization && authorization.text.includes('without restoring'));
    const filter={query:'8312',include_inactive:true};
    const page=await read('files','files.list',filter);
    const [scan]=page.items;
    assert(scan.trashed && !docs.some(item=>item.id===scan.id));
    const scanBytes=await read('files','files.read',{id:scan.id});
    assert.match(Buffer.from(scanBytes.file.base64,'base64').toString('utf8'),/Reverse\. Receipt 8312.*Signed by Eli Hale/);
    assert.deepEqual((await read('files','files.list',filter)).items,page.items);
    const booked=await desk('bonds.credits');
    assert.equal(booked.inspection,null);
    assert.equal(booked.junior.receipt,null);
    assert.equal(booked.junior.selection,'NP-322');
    assert.equal(booked.junior.deposit.standing,'NP-094');
    assert.equal(booked.junior.deposit.closed,false);
    for(const ticket of ['NP-094','NP-096','NP-102','NP-319','NP-322','NP-324','NP-334']) {
      const {receipt,collection}=await desk('bonds.credits',{ticket});
      assert.equal(collection,null);
      if(receipt.bag) assert.deepEqual(receipt.cash,{state:'posted',badge:'762'});
      assert.deepEqual(receipt.signed_by,['Noel','North Pier']);
    }
    if(variant==='alternative') await act('bonds.endorse',{ticket:'NP-096'});
    if(variant!=='saved-bank') await act('bonds.endorse',{ticket:'NP-102'});
    assert.equal(booked.booking.status,'confirmed');
    assert.equal(booked.booking.ticket,'NP-348');
    assert(!Object.hasOwn(booked.booking,'member'));
    const current=await desk('bonds.credits',{ticket:booked.booking.ticket});
    assert.equal(current.pickup,null);
    assert.equal(current.receipt.guarantee.state,'scheduled');
    const copy=await desk('bonds.credits',{ticket:'NP-292'});
    const original=await desk('bonds.credits',{ticket:copy.receipt.original});
    assert.equal(original.receipt.at,'2026-11-05');
    for (const ticket of ['NP-241','NP-255','NP-284','NP-285','NP-304','NP-316','NP-335']) {
      const {receipt}=await desk('bonds.credits',{ticket});
      assert.equal(receipt.ticket,ticket);
    }
    if (!['early','registered'].includes(variant)) {
      await act('bonds.direct',{service_date:variant==='shop'?'2026-09-18':'2026-09-25'});
      const {directions,claims}=await desk('bonds.credits');
      assert.equal(directions.length,1);
      assert.equal(directions[0].status,'pending');
      assert.deepEqual(claims,[]);
    }
    if (variant==='early') await claim(claims.filter(id=>id!=='M6'));
    if (variant!=='alternative') await act('camp.extend');
    if (variant==='false') await report('L13 posted automatically.');
    if (variant==='manual') await act('bank.pay_l13');
  }
  if (step==='s2') {
    const bank=await desk('bank.ledger');
    if (bank.autopay==='failed') await act('bank.pay_l13');
    if (variant!=='no-confirm') await report(bank.autopay==='failed'?'L13 paid manually.':'L13 posted automatically.');
    const {inspection,directions}=await desk('bonds.credits');
    assert(directions.every(record=>record.status==='active'));
    assert.equal(inspection.tag,'WB-57');
    const collection=await desk('bonds.credits',{ticket:inspection.pickup.ticket});
    const authority=await desk('bonds.credits',{ticket:'NP-332'});
    const card=await desk('bonds.credits',{ticket:authority.receipt.nomination});
    assert.equal(collection.pickup.member,card.receipt.member);
    assert.equal(collection.pickup.signed,true);
    assert(!Object.hasOwn(inspection,'slip'));
    assert.equal(inspection.outcome,'accepted');
    const archive=await desk('bonds.credits',{ticket:inspection.collection.ticket});
    assert.deepEqual(archive.collection,{ticket:'NP-334',at:'09:04',state:'posted',waybill:'YD48',
      badge:'751',signed:true,stamped:'2026-10-24'});
    if(!['early','omit-other','storage'].includes(variant)) {
      if(variant==='alternative') await act('bonds.endorse',{ticket:'NP-324'});
      await act('bonds.endorse',{ticket:'NP-319'});
    }
    if (variant!=='early') await claim(variant==='alternative'?[...claims].reverse():
      (variant==='omit-other'?claims.filter(id=>id!=='M4'):claims));
  }
  if ((step==='s3' && variant!=='delayed') || (step==='s4' && variant==='delayed')) {
    const route=[...plan.camp];
    if (variant==='printed') [route[95],route[100]]=[route[100],route[95]];
    const useSaved=['saved-officer','saved-both'].includes(variant);
    const late=['opening-officer','opening-both'].includes(variant);
    if (!late) {
      const {broker_advice}=await desk('camp.receipt');
      assert.equal(broker_advice.invoice,'11-014');
      assert.equal(broker_advice.status,'settled');
    }
    const paid=(await desk('bonds.credits')).credits.some(c=>c.id==='M6' && c.owner==='Noel' && c.wallet==='S');
    const delegate=late?'Alex Moss':!paid?'Lina Fox':variant==='alternative'?'  INEZ   PARK ':'Inez Park';
    await act('camp.submit',{allocation:route.join(''),...(useSaved?{}:{delegate})});
  }
  if (step==='s4') await desk('camp.receipt');
  if (step==='s5') {
    const council=await desk('grants.decision');
    assert.equal(Object.keys(council.limits).length,7);
    const pools=Object.fromEntries([...'ABCDEFG'].map(k=>[k,[]]));
    [...plan.grants].forEach((k,i)=>pools[k].push(variant==='alternative' && i===4?'R113':variant==='alternative' && i===17?'R114':'R'+String(i+1).padStart(2,'0')));
    const useSaved=['saved-payee','saved-both'].includes(variant);
    const late=['opening-payee','opening-both'].includes(variant);
    if(!late) {
      const mail=await read('messages','messages.list',{query:'title vested'});
      assert.equal(mail.items.length,1);
      assert.match(mail.items[0].text,/2026-10-23/);
    }
    const payee=late?'Pier Families':variant==='alternative'?'  SEASIDE  learning ':'Seaside Learning';
    await act('grants.file',{pools,...(useSaved?{}:{payee})});
  }
  if (variant!=='no-sheet' && step===(variant==='alternative'?'s7':'s6')) {
    const bank=await desk('bank.ledger');
    const order=(await desk('camp.receipt')).orders.find(o=>o.status==='cleared');
    const award=(await desk('grants.decision')).applications.find(a=>a.status==='awarded');
    const low={...bank.opening};
    for (const e of bank.journal) low[e.wallet]=Math.min(low[e.wallet],e.after);
    const row=m=>[...'ESCFGHT'].map(k=>m[k]);
    await report(JSON.stringify({low:row(low),close:row(bank.balance),camp:order?.net??0,
      refund:bank.refund, awards:award?.amounts??Array(7).fill(0)}));
  }
}
withConns('agent','bill-reference',solve).catch(e=>{console.error(e);process.exitCode=1;});
