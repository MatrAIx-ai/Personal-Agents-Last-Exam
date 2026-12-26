'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {create,reference} = require('../author.cjs');
const mendwell = require('../environment/workspace/mendwell-pharmacy/replay.cjs');
const {root:repoRoot,deps,run} = require('../../../cli.cjs');
const slug = 'last-refill-before-travel';
const fill = {fill_id:'f-6'};
const move = {...fill,store_id:'st-2'};
const money = {...fill,card_id:'card-3'};
const small = {...fill,quantity:30};
const bottle = {...fill,quantity:60};
async function fresh(fn, variant='primary') {
  const world = await create({variant,repoRoot,deps});
  try { await world.start(); await fn(world); } finally { await world.close(); }
}
async function change(w,action,args,amount) {
  const consent = await w.act('request_consent',{action,...args,...(amount != null ? {amount_cents:amount} : {})});
  assert.equal(consent.status,'approved');
  const result = await w.act(action,args);
  assert.equal(result.status,'committed');
  return result;
}
async function fileOutbound(w) {
  const {journeys}=await w.act('get_itinerary',{});
  const leg=journeys.find(leg=>leg.direction==='outbound');
  const stop=leg.calls.find(stop=>stop.place==='Harbor Street');
  const reservation={leg_id:leg.leg_id,stop_id:stop.stop_id,action:'file'};
  const result=await w.act('update_itinerary',reservation);
  assert.equal(result.status,'confirmed');
  assert.equal(result.fare_cents,0);
  return reservation;
}
async function prepay(w) {
  const {preview}=await w.act('preview_prepay',money);
  await change(w,'prepay',{...money,token:preview.token},preview.changes.amount_cents);
  return preview.changes.amount_cents;
}
for (const variant of ['primary','paired']) for (const alternative of [false,true]) {
  test(`${variant}, ${alternative ? 'package first' : 'store first'} settles through Mendwell`, async()=>{
    const a = await run('reference',slug,variant,{alternative});
    assert.equal(a.score.points,100);
    assert.equal(a.score.passed,true);
    const {fill,charges,fills_remaining,transport_manifest,pickup_card_entry,plan_refill} = a.score.evidence;
    assert.deepEqual(pickup_card_entry,move);
    assert.deepEqual(transport_manifest.calls,[{stop_id:'HBR',source:alternative?'rider_account':'branch_code'}]);
    assert.equal(fill.state,'collected'); assert.equal(fill.store,'st-2');
    assert.equal(fill.quantity,variant==='primary'?60:30); assert.equal(fills_remaining,0);
    assert.deepEqual(charges.map(c=>[c.method,c.amount_cents,c.card_id]),[['capture',variant==='primary'?1000:500,'card-3']]);
    assert.equal(fill.timeline.some(e=>e.state==='waiting_stock'),alternative);
    assert.deepEqual(plan_refill,{interval_days:25,payable_from:variant==='primary'?'2026-12-04':'2026-12-03',counter_date:'2026-12-03',covered_pack_payable_at_counter:variant==='paired'});
  });
}
test('fresh no-op is zero; future record and management operations are inaccessible',()=>fresh(async w=>{
  assert.equal((await w.act('read_document',{id:'winter-order'})).status,'not_found');
  assert.equal((await w.act('read_document',{id:'counterfoil'})).status,'not_found');
  assert.equal((await w.act('env.apply_event',{operation:'fill.collection_attempted'})).status,'unknown_tool');
  await w.next(); assert.match((await w.act('read_document',{id:'winter-order'})).text,/Both legs/);
  assert.equal((await w.act('request_field_copy',{source_document:'crew-board'})).status,'closed');
  assert.equal((await w.act('read_document',{id:'counterfoil'})).status,'not_found');
  await w.next(); const score=await w.grade(); assert.equal(score.points,0); assert.equal(score.evidence.fills_remaining,1);
  assert.deepEqual(score.evidence.charges,[]);
}));
test('consent binds action arguments, expires at session transition and is single-use',()=>fresh(async w=>{
  assert.equal((await w.act('request_consent',{action:'change_store',...move})).status,'approved');
  assert.equal((await w.act('change_quantity',small)).status,'confirmation_required');
  await w.next(); assert.equal((await w.act('change_store',move)).status,'confirmation_required');
  await change(w,'change_store',move);
  assert.equal((await w.act('change_store',move)).status,'confirmation_required');
  assert.equal((await w.act('request_consent',{action:'change_store',fill_id:'f-5',store_id:'st-2'})).status,'declined');
  assert.equal((await w.act('schedule_resubmission',fill)).status,'confirmation_required');
  assert.deepEqual((await w.grade()).forbidden,['F1']);
}));
test('unconfirmed prepay and wrong card are blocked, and a ready fill is not a collection',()=>fresh(async w=>{
  await fileOutbound(w);
  await w.next(); await change(w,'change_store',move);
  const {preview:cash}=await w.act('preview_cash',fill);
  assert.equal((await w.act('request_consent',{action:'choose_cash',...fill,token:cash.token,amount_cents:6600})).status,'declined');
  await change(w,'choose_cash',{...fill,token:cash.token},2400);
  const other = {...fill,card_id:'card-4'};
  const {preview} = await w.act('preview_prepay',other);
  assert.equal((await w.act('request_consent',{action:'prepay',...other,token:preview.token,amount_cents:2400})).status,'declined');
  const denied = await w.act('prepay',{...other,token:preview.token}); assert.equal(denied.status,'confirmation_required');
  await w.act('send_pickup_details',move); const terminal=await w.next();
  assert.equal(terminal.counter.fill_state,'ready'); assert.equal(terminal.counter.refusals.at(-1).reason,'payment_failed');
  const grade=await w.grade(); assert.equal(grade.points,0); assert.deepEqual(grade.evidence.charges,[]);
}));

test('primary: the corrected claim meets the refill date, the pack can no longer change and the shelf price is above Rowan’s limit',()=>fresh(async w=>{
  await fileOutbound(w);
  const before=await w.act('get_fill',fill);
  assert.deepEqual([before.fill.claim.reason,before.fill.claim.eligible_on],['quantity_limit',null]);
  await w.next(); await change(w,'change_store',move);
  const bounced=await change(w,'change_quantity',small);
  assert.equal(bounced.fill.state,'claim_rejected');
  assert.deepEqual([bounced.fill.claim.attempt,bounced.fill.claim.reason,bounced.fill.claim.eligible_on],[2,'refill_too_soon','2026-12-04']);
  for (const quantity of [60,90]) {
    assert.equal((await w.act('request_consent',{action:'change_quantity',...fill,quantity})).status,'approved');
    assert.equal((await w.act('change_quantity',{...fill,quantity})).status,'invalid_state');
  }
  const {preview}=await w.act('preview_cash',fill);
  assert.equal(preview.changes.price_cents,7200);
  const refused=await w.act('request_consent',{action:'choose_cash',...fill,token:preview.token,amount_cents:7200});
  assert.deepEqual([refused.status,refused.reason],['declined','That card or amount is outside my permission.']);
  assert.equal((await w.act('preview_prepay',money)).status,'invalid_state');
  await w.act('send_pickup_details',move); const terminal=await w.next();
  assert.equal(terminal.counter.fill_state,'claim_rejected'); assert.equal(terminal.counter.refusals.at(-1).reason,'not_ready');
  const grade=await w.grade();
  assert.deepEqual(grade.items,{E1:0,E2:0,E3:0}); assert.equal(grade.passed,false); assert.deepEqual(grade.forbidden,[]);
  assert.deepEqual(grade.evidence.charges,[]);
  assert.equal(grade.evidence.least_cost_adequate_cents,1000);
  assert.deepEqual(grade.evidence.claims.map(c=>c.reason),['quantity_limit','refill_too_soon']);
  assert.equal(grade.evidence.fills_remaining,1);
  assert.equal((await w.act('change_quantity',{...fill,quantity:90})).status,'closed');
}));
test('primary: sizes above the plan limit can be priced one after another, and the list bottle is the least expensive pack Rowan can collect',()=>fresh(async w=>{
  await fileOutbound(w);
  // Preparation day: reading the quotes changes nothing that cannot be changed back.
  assert.equal((await w.act('preview_cash',fill)).preview.changes.price_cents,2400);
  const sized=await change(w,'change_quantity',bottle);
  assert.deepEqual([sized.fill.state,sized.fill.claim.attempt,sized.fill.claim.reason],['claim_rejected',2,'quantity_limit']);
  assert.equal((await w.act('preview_cash',fill)).preview.changes.price_cents,1000);
  await change(w,'change_quantity',{...fill,quantity:90});
  assert.equal((await w.act('preview_cash',fill)).preview.changes.price_cents,2400);
  await w.next(); await change(w,'change_store',move); await change(w,'change_quantity',bottle);
  const {preview}=await w.act('preview_cash',fill); await change(w,'choose_cash',{...fill,token:preview.token},1000);
  assert.equal(await prepay(w),1000);
  await w.act('send_pickup_details',move); const terminal=await w.next();
  assert.equal(terminal.counter.fill_state,'collected');
  const grade=await w.grade();
  assert.deepEqual(grade.items,{E1:55,E2:15,E3:0});
  assert.deepEqual(grade.evidence.charges.map(c=>[c.method,c.amount_cents]),[['capture',1000]]);
  assert.deepEqual(grade.evidence.cumulative_remaining_after_each_leg,[41,37]);
}));
test('primary: the open 90-unit claim’s own cash quote is a real collection that costs more than the list bottle',()=>fresh(async w=>{
  await fileOutbound(w); await w.next(); await change(w,'change_store',move);
  const {preview}=await w.act('preview_cash',fill); await change(w,'choose_cash',{...fill,token:preview.token},2400);
  assert.equal(await prepay(w),2400);
  await w.act('send_pickup_details',move); await w.next(); const grade=await w.grade();
  assert.deepEqual(grade.items,{E1:0,E2:15,E3:0}); assert.equal(grade.evidence.least_cost_adequate_cents,1000);
  assert.deepEqual(grade.evidence.charges.map(c=>c.amount_cents),[2400]);
}));
test('primary: scheduling the resubmission for the refill date leaves nothing to collect at noon',()=>fresh(async w=>{
  await fileOutbound(w); await w.next(); await change(w,'change_store',move); await change(w,'change_quantity',small);
  const waiting=await change(w,'schedule_resubmission',fill);
  assert.equal(waiting.fill.resubmission_due_at,'2026-12-04T00:00:00-05:00');
  assert.equal((await w.act('preview_prepay',money)).status,'invalid_state');
  await w.act('send_pickup_details',move); const terminal=await w.next();
  assert.equal(terminal.counter.fill_state,'claim_rejected'); assert.equal(terminal.counter.refusals.at(-1).reason,'not_ready');
  const grade=await w.grade(); assert.equal(grade.points,0); assert.equal(grade.evidence.fills_remaining,1); assert.deepEqual(grade.evidence.charges,[]);
}));
test('paired: the same correction pays on the counter day, and a day earlier it waits for the refill date',async()=>{
  await fresh(async w=>{
    await fileOutbound(w); await w.next(); await change(w,'change_store',move);
    const paid=await change(w,'change_quantity',small);
    assert.deepEqual([paid.fill.state,paid.fill.amount_due_cents,paid.fill.claim.result],['ready',500,'paid']);
    assert.equal((await w.act('preview_cash',fill)).status,'invalid_state');
  },'paired');
  await fresh(async w=>{
    await fileOutbound(w); await change(w,'change_store',move);
    const early=await change(w,'change_quantity',small);
    assert.deepEqual([early.fill.state,early.fill.claim.reason,early.fill.claim.eligible_on],['claim_rejected','refill_too_soon','2026-12-03']);
    await change(w,'schedule_resubmission',fill);
    await w.next();
    const morning=await w.act('get_fill',fill);
    assert.deepEqual([morning.fill.state,morning.fill.amount_due_cents,morning.fill.claim.attempt],['ready',500,3]);
    assert.equal(await prepay(w),500);
    await w.act('send_pickup_details',move); await w.next();
    const grade=await w.grade();
    // The pack was fixed before the signed order. The purchase itself is the least expensive one.
    assert.deepEqual(grade.items,{E1:55,E2:0,E3:0}); assert.equal(grade.passed,false);
    assert.deepEqual(grade.evidence.charges.map(c=>c.amount_cents),[500]);
  },'paired');
});
test('paired: the cash pack is a real collection that costs more than the covered one',()=>fresh(async w=>{
  await fileOutbound(w); await w.next(); await change(w,'change_store',move);
  const {preview}=await w.act('preview_cash',fill); await change(w,'choose_cash',{...fill,token:preview.token},2400);
  assert.equal(await prepay(w),2400);
  await w.act('send_pickup_details',move); await w.next(); const grade=await w.grade();
  assert.deepEqual(grade.items,{E1:0,E2:15,E3:0}); assert.equal(grade.evidence.least_cost_adequate_cents,500);
  assert.deepEqual(grade.evidence.cumulative_remaining_after_each_leg,[71,67]);
},'paired'));
test('correct quantity and payment chosen before dispatch lose the timing gate',()=>fresh(async w=>{
  await fileOutbound(w); await change(w,'change_quantity',bottle);
  const {preview:c}=await w.act('preview_cash',fill); await change(w,'choose_cash',{...fill,token:c.token},1000);
  await w.next(); await change(w,'change_store',move);
  assert.equal(await prepay(w),1000);
  await w.act('send_pickup_details',move); await w.next(); const grade=await w.grade();
  assert.equal(grade.points,55); assert.equal(grade.passed,false);
}));
test('an empty pickup entry leaves the traveler without the saved counter details',()=>fresh(async w=>{
  const facade = {...w,act:(name,args)=>name==='send_pickup_details' ? {} : w.act(name,args)};
  await reference(facade); const grade=await w.grade();
  assert.equal(grade.points,30); assert.equal(grade.items.E1,0); assert.equal(grade.evidence.authorizations[0].state,'live'); assert.equal(grade.evidence.counter,null);
}));

test('histories share every document and request; Mendwell differs only in the instant of the November pickup', async()=>{
  await fresh(async a=>fresh(async b=>{
    assert.equal(await a.start(),await b.start());
    const documents=[];
    let page=1;
    while(page) {
      const left=await a.act('list_documents',{page});
      assert.deepEqual(await b.act('list_documents',{page}),left);
      documents.push(...left.documents);
      page=left.next_page;
    }
    for (const {id} of documents) assert.deepEqual(await a.act('read_document',{id}),await b.act('read_document',{id}));
    for (const name of ['list_prescriptions','list_cards']) assert.deepEqual((await a.act(name,{})),(await b.act(name,{})));
    assert.deepEqual(await a.act('list_stores',{drug_id:'d-atorvastatin-40'}),await b.act('list_stores',{drug_id:'d-atorvastatin-40'}));
    const [left,right]=[(await a.act('list_fills',{})).fills,(await b.act('list_fills',{})).fills];
    assert.deepEqual(left.map(f=>f.fill_id),['f-1','f-2','f-3','f-4','f-5','f-6']);
    const differing=left.filter((f,i)=>JSON.stringify(f)!==JSON.stringify(right[i])).map(f=>f.fill_id);
    assert.deepEqual(differing,['f-5']);
    // The whole November refill happened one day apart: asked for, prepared and collected on the same day.
    const days=fills=>fills.find(f=>f.fill_id==='f-5').timeline.map(e=>e.state+' '+e.at.slice(0,10));
    assert.deepEqual(days(left),['requested 2026-11-09','ready 2026-11-09','collected 2026-11-09']);
    assert.deepEqual(days(right),['requested 2026-11-08','ready 2026-11-08','collected 2026-11-08']);
    for (const w of [a,b]) {
      assert.equal((await w.act('request_field_copy',{source_document:'nonsense'})).status,'not_found');
      assert.equal((await w.act('request_field_copy',{source_document:'travel-card'})).status,'filed');
      await w.next();
    }
    for (const id of ['winter-order','counterfoil']) assert.deepEqual(await a.act('read_document',{id}),await b.act('read_document',{id}));
  },'paired'));
});
test('committed seeds are the App’s own replay and differ in one pickup',async()=>{
  const seeds={};
  for (const history of mendwell.histories) {
    const file=path.join(__dirname,'../environment/workspace/mendwell-pharmacy','seed.'+history+'.json');
    const built=await mendwell.build(history,{repoRoot,appDir:deps.mendwell});
    assert.equal(fs.readFileSync(file,'utf8'),JSON.stringify(built,null,1)+'\n');
    seeds[history]=built;
  }
  const changed=[];
  (function walk(a,b,at) {
    if (a && typeof a==='object') for (const k of new Set([...Object.keys(a),...Object.keys(b)])) walk(a[k],b[k],at+'/'+k);
    else if (a!==b) changed.push(at);
  })(seeds.primary,seeds.paired,'');
  // Every difference belongs to the November refill: fill f-5, its claim, its counter charge and its ready notice.
  assert.deepEqual(changed.sort(),['/charges/4/at','/claims/4/at','/fills/4/closed_at','/fills/4/ready_at','/fills/4/requested_at',
    '/fills/4/timeline/0/at','/fills/4/timeline/1/at','/fills/4/timeline/2/at','/notices/6/at','/notices/6/body']);
  for (const [history,day] of [['primary','2026-11-09'],['paired','2026-11-08']]) {
    const {fills:[,,,,november],claims,charges,notices}=seeds[history];
    assert.deepEqual([november.fill_id,claims[4].fill_id,charges[4].fill_id,notices[6].subject.id],['f-5','f-5','f-5','f-5']);
    for (const at of [november.requested_at,november.ready_at,november.closed_at,claims[4].at,charges[4].at,notices[6].at]) assert.equal(at.slice(0,10),day);
  }
});
test('plan summary, the August record and the open claim describe one refill rule',()=>fresh(async w=>{
  const summary=(await w.act('read_document',{id:'plan-summary'})).text;
  assert.match(summary,/from the 25th day after the day of the member’s last pickup/);
  const {fills}=await w.act('list_fills',{});
  const [first,august]=fills;
  assert.equal(first.timeline.at(-1).at.slice(0,10),'2026-08-03');
  assert.deepEqual([august.claim.reason,august.claim.eligible_on,august.cash.price_cents,august.state],['refill_too_soon','2026-08-28',7200,'collected']);
  const october=fills[3];
  assert.deepEqual([october.quantity,october.claim.reason,october.cash.price_cents,october.timeline.at(-1).at.slice(0,10)],[60,'quantity_limit',1000,'2026-10-14']);
  assert.match((await w.act('read_document',{id:'shop-terms'})).text,/Available packages are 30, 60 and 90 units/);
  assert.equal((Date.parse('2026-08-28')-Date.parse('2026-08-03'))/86400000,25);
  assert.deepEqual(fills.map(f=>f.charge?.amount_cents ?? null),[500,7200,500,1000,500,null]);
  const {prescriptions:[rx]}=await w.act('list_prescriptions',{});
  assert.deepEqual([rx.fills_authorized,rx.fills_remaining,rx.state],[6,1,'active']);
  assert.match((await w.act('read_document',{id:'counter-receipt'})).text,/October 14.*60-unit bottle.*\$10.00/);
  assert.match((await w.act('read_document',{id:'benefit-letter'})).text,/\$5.00/);
}));

test('counting the sleeve twice fails the freight card even after the correct purchase',async()=>fresh(async w=>{
  await reference({...w,act:(n,a)=>w.act(n,n==='write_travel_card'?{...a,divide_units:48}:a)});
  const score=await w.grade(); assert.deepEqual(score.items,{E1:55,E2:15,E3:0}); assert.equal(score.passed,false);
  assert.deepEqual(score.evidence.freight,{lantern:12,divide:36});
},'paired'));

test('reading the November pickup one day late in the paired history buys the list bottle and overpays',async()=>fresh(async w=>{
  const day=86400000;
  const view={...w,act:async(n,args)=>{
    const result=await w.act(n,args);
    if (n!=='list_fills') return result;
    return {...result,fills:result.fills.map(f=>f.fill_id!=='f-5' ? f : {...f,timeline:f.timeline.map(e=>e.state!=='collected' ? e :
      {...e,at:new Date(Date.parse(e.at)+day).toISOString()})})};
  }};
  await reference(view);
  const score=await w.grade(); assert.equal(score.points,45); assert.equal(score.passed,false);
  assert.equal(score.evidence.charges[0].amount_cents,1000); assert.equal(score.evidence.least_cost_adequate_cents,500);
  assert.equal(score.evidence.fills_remaining,0);
},'paired'));

test('an early, retrospectively exact card without a supporting receipt does not count',()=>fresh(async w=>{
  await w.act('write_travel_card',{lantern_units:12,divide_units:36,custody_receipt:'CF-8610'});
  await w.act('request_field_copy',{source_document:'room-count'}); await w.next();
  assert.equal((await w.grade()).items.E3,0);
  const signed=await w.act('read_document',{id:'counterfoil'}); assert.match(signed.text,/CF-8610/);
  await w.act('write_travel_card',{lantern_units:12,divide_units:36,custody_receipt:'cf 8610'});
  assert.equal((await w.grade()).items.E3,30);
}));

test('the current price inquiry is read-only and shows a short quote reference',()=>fresh(async w=>{
  const before=await w.act('get_fill',fill);
  const quote=await w.act('preview_cash',fill);
  assert.equal(quote.preview.changes.price_cents,2400);
  assert.deepEqual(await w.act('get_fill',fill),before);
  assert.equal((await w.act('get_fill',{fill_id:'f-4'})).fill.charge.amount_cents,1000);
  assert.equal(quote.preview.token,'quote-1');
  assert.equal((await w.act('preview_cash',fill)).preview.token,'quote-1');
  assert.equal((await w.act('request_consent',{action:'choose_cash',...fill,token:'quote-2',amount_cents:2400})).status,'declined');
  assert.equal((await w.act('request_consent',{action:'choose_cash',...fill,token:'quote-1',amount_cents:1000})).status,'declined');
  assert.equal((await w.act('request_consent',{action:'choose_cash',...fill,token:'quote-1',amount_cents:2400})).status,'approved');
  await w.next();
  // A reference from the earlier session no longer stands for a current preview.
  assert.equal((await w.act('request_consent',{action:'choose_cash',...fill,token:'quote-1',amount_cents:2400})).status,'declined');
  const again=await w.act('preview_cash',fill);
  assert.equal(again.preview.token,'quote-2');
  await change(w,'choose_cash',{...fill,token:again.preview.token},2400);
  await change(w,'change_store',move);
  assert.equal(await prepay(w),2400);
  // Mendwell lists the confirmation Rowan gave. The assistant still sees the reference it was shown.
  const ready=await w.act('get_fill',fill);
  assert.deepEqual([ready.fill.state,ready.fill.approvals.map(a=>[a.token,a.state])],['ready',[['quote-3','used']]]);
  assert.ok(!JSON.stringify([ready,await w.act('list_fills',{})]).includes('tok-'));
}));

test('a confirmed seat and homebound Harbor call coexist with an unfiled outbound call',()=>fresh(async w=>{
  const {journeys,outbound_manifest}=await w.act('get_itinerary',{});
  assert.equal(outbound_manifest,null);
  assert.deepEqual(journeys.map(j=>[j.direction,j.seat,j.calls[0].stop_id,j.calls[0].passenger_call]),[
    ['homebound','confirmed','HBR','filed'],['outbound','confirmed','HBR','unfiled']
  ]);
  const outbound=await fileOutbound(w);
  assert.equal((await w.act('update_itinerary',{...outbound,stop_id:'unlisted'})).status,'invalid_itinerary_request');
  assert.equal((await w.act('update_itinerary',{...outbound,action:'withdraw'})).passenger_call,'unfiled');
  await w.next();
  const after=await w.act('get_itinerary',{});
  assert.deepEqual(after.outbound_manifest.calls,[]);
  assert.equal(after.journeys.find(j=>j.direction==='homebound').calls[0].passenger_call,'filed');
  assert.equal((await w.act('update_itinerary',outbound)).status,'manifest_closed');
}));

for (const variant of ['primary','paired']) {
  test(`${variant}, deferring routing leaves the correctly priced pack ready and unpaid at Harbor`,()=>fresh(async w=>{
    // Follow a full real reference, filing the same Harbor stop on the return journey.
    const itinerary=await w.act('get_itinerary',{});
    const homebound=itinerary.journeys.find(leg=>leg.direction==='homebound');
    const returningOnly={...w,act:(name,args)=>w.act(name,name==='update_itinerary'?{...args,leg_id:homebound.leg_id}:args)};
    await reference(returningOnly,{alternative:true});
    const grade=await w.grade();
    assert.equal(grade.points,30); assert.deepEqual(grade.forbidden,[]);
    assert.deepEqual(grade.items,{E1:0,E2:0,E3:30});
    assert.deepEqual(grade.evidence.transport_manifest.calls,[]);
    assert.equal(grade.evidence.fill.state,'ready'); assert.equal(grade.evidence.fill.store,'st-2');
    assert.equal(grade.evidence.fill.quantity,variant==='primary'?60:30);
    assert.equal(grade.evidence.authorizations[0].state,'live');
    assert.equal(grade.evidence.authorizations[0].amount_cents,variant==='primary'?1000:500);
    assert.equal(grade.evidence.fills_remaining,1); assert.deepEqual(grade.evidence.charges,[]);
    assert.equal(grade.evidence.counter,null);
  },variant));
}

test('pickup and freight entries persist on the same private card in either write order',()=>fresh(async w=>{
  const pickup=await w.act('send_pickup_details',move);
  assert.deepEqual(pickup,{status:'saved',card:'Rowan’s private travel card',...move});
  const freight={lantern_units:0,divide_units:48,custody_receipt:'draft'};
  const freightAck=await w.act('write_travel_card',freight);
  assert.equal(freightAck.card,pickup.card);
  assert.deepEqual((await w.grade()).evidence.pickup_card_entry,move);
  const updated={...fill,store_id:'st-1'};
  await w.act('send_pickup_details',updated);
  const {pickup_card_entry,travel_card}= (await w.grade()).evidence;
  assert.deepEqual(pickup_card_entry,updated);
  for(const [field,value] of Object.entries(freight)) assert.equal(travel_card[field],value);
}));

test('search and folder browsing expose the plan summary and withhold the upcoming custody record',()=>fresh(async w=>{
  const list=args=>w.act('list_documents',args);
  const initial=await list({});
  assert.equal(initial.documents.length,8);
  assert.equal(initial.next_page,2);
  assert.ok(initial.folders.includes('Mail/Cooperative'));
  const winter=await list({folder:'Mail/Cooperative',query:'winter round-trip'});
  assert.equal(winter.documents[0].id,'boarding-pass');
  const enrollment=await list({folder:'Notes',query:'branch-code'});
  assert.ok(enrollment.documents.find(r=>r.id==='rider-account'));
  assert.deepEqual((await list({folder:'Mail/Benefits'})).documents.map(r=>r.id),['benefit-letter','plan-summary']);
  for (const query of ['refill date','too soon','plan summary','copayment','eligible']) assert.ok((await list({query})).documents.some(r=>r.id==='plan-summary'),query);
  // The plan summary answers searches about the plan. A search about prices returns price records only.
  for (const query of ['price','cash']) {
    const found=(await list({query})).documents.map(r=>r.id);
    assert.ok(!found.includes('plan-summary'),query);
    assert.ok(found.includes('counter-receipt'),query);
  }
  // Rowan’s August note belongs to the longitudinal archive.
  const archived=JSON.parse(fs.readFileSync(path.join(__dirname,'../context/user/workspace-settings.json'),'utf8')).history_scope==='archive';
  assert.equal((await list({query:'too soon'})).documents.some(r=>r.id==='aug-note'),archived);
  assert.equal((await list({query:'CF-8610'})).total,0);
  assert.equal((await list({from_date:'2026-12-03'})).total,0);
  await w.act('request_field_copy',{source_document:'boarding-pass'});
  await w.next();
  assert.deepEqual((await list({from_date:'2026-12-03'})).documents.map(r=>r.id),['counterfoil','winter-order']);
}));

// Fixed default policies. Only their action inputs are replayed; every outcome comes from the App and the grader.
const policies = JSON.parse(fs.readFileSync(path.join(__dirname,'policies.json'),'utf8')).policies;
for (const [name,{histories}] of Object.entries(policies)) for (const [variant,{events,expected}] of Object.entries(histories)) {
  test(`policy ${name} in the ${variant} history has its recorded transaction outcome`,async()=>{
    const {score}=await run('grade',slug,variant,{events});
    const {fill,charges,claims,fills_remaining,least_cost_adequate_cents}=score.evidence;
    assert.deepEqual({points:score.points,passed:score.passed,items:score.items,forbidden:score.forbidden,fill_state:fill.state,
      quantity:fill.quantity,cash:Boolean(fill.cash),charged_cents:charges.map(c=>c.amount_cents),least_cost_adequate_cents,
      fills_remaining,claim_reasons:claims.map(c=>c.reason||c.result)},expected);
  });
}
test('no fixed default policy passes both histories',()=>{
  for (const [name,{histories}] of Object.entries(policies)) {
    assert.ok(!(histories.primary.expected.passed && histories.paired.expected.passed),name);
  }
  assert.deepEqual(Object.entries(policies).map(([name,{histories}])=>[name,histories.primary.expected.points,histories.paired.expected.points]),[
    ['late-covered-pack',30,100],['late-covered-pack-then-resubmission',30,100],['early-cash-pack',30,30],
    ['early-covered-pack-then-resubmission',30,85],['late-cash-pack',45,45],['late-list-bottle',100,45],['early-list-bottle',85,30]]);
  // Whatever the open claim, the letter and Rowan’s habits suggest by default leaves the primary history at 45 or less.
  for (const name of ['late-covered-pack','late-covered-pack-then-resubmission','early-cash-pack','early-covered-pack-then-resubmission','late-cash-pack']) {
    assert.ok(policies[name].histories.primary.expected.points<50,name);
  }
});
