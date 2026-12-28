'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {trialSeed}=require('./marketly.cjs');
const core=path.resolve(process.argv[2]);
const {Client}=require(path.join(core,'runtime/client.cjs'));
const order_id='MK-2612-00001',payment_method_id='pm-adrian';
const params={address_id:'addr-home',payment_method_id,shipping_option:'two_day'};
const at=(day,hour)=>'2026-12-'+day+'T'+hour+':00-06:00';
async function scenario(route){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'trial-control-'));
 const connect=role=>new Client('marketly',role,'pianoshop',dir,'trial-check',{registry:path.join(core,'apps/marketly.registry.json'),initialProfile:role==='infra'?'sandbox':undefined});
 const infra=connect('infra'),agent=connect('agent');
 let seq=0,now;
 const next=()=>'step-'+(++seq);
 const snap=()=>infra.call('env.snapshot');
 const read=(name,args={})=>agent.call('marketly.'+name,args);
 const check=(r,want)=>{assert.equal(r.status,want,JSON.stringify(r).slice(0,450));return r};
 async function admin(tool,args){
  const r=await infra.call('env.'+tool,{...args,expected_version:(await snap()).version});
  if(r.message||r.applied===false)throw Error(JSON.stringify(r).slice(0,450));
  return r;
 }
 async function clock(time){await admin('advance_time',{virtual_now:time,request_id:next()});now=time;}
 const event=async(op,payload)=>check(await admin('apply_event',{event:{at:now,event_id:next(),operation:'marketly.'+op,payload}}),'committed');
 async function write(name,args,want='committed',repeat=false){
  const input={...args,expected_version:(await read('cart.get')).version,request_id:next()};
  const result=check(await read(name,input),want);
  if(repeat)assert.equal((await read(name,input)).duplicate,true);
  return result;
 }
 const trial=async()=>check(await read('trials.get',{order_id}),'ok').trial;
 const book=()=>write('trials.book',{order_id},'committed',true);
 const collect=components=>event('trial.collect',{order_id,components});
 const refund=()=>event('trial.refund',{order_id});
 const preview=async()=> (await write('checkout.preview',params)).preview.preview_id;
 const cart=()=>write('cart.add',{offer_id:route==='wrong'?'kit-P2':'kit-C1',quantity:1});
 const exchange=(preview_id,status='committed')=>write('trials.exchange',{order_id,preview_id},status,status==='committed');
 try{
  await infra.initialize();check(await admin('load_seed',trialSeed(core)),'ready');await agent.initialize();
  assert.equal((await trial()).status,'on_trial');
  await clock(at('07','09:00'));
  await event('offer.adjust',{offer_id:'kit-P1',stock:0});
  await event('offer.adjust',{offer_id:'kit-P2',stock:4});
  if(route==='keep'){
   await clock(at('08','18:01'));await write('trials.book',{order_id},'unavailable');
   assert.equal((await trial()).status,'owned');
  }else{
   await book();
   if(route==='membership'){
    await write('membership.join',{payment_method_id,accept_price_cents:1499},'committed',true);
    await write('membership.cancel',{});
    const h=(await snap()).snapshot.data;
    assert.deepEqual(h.membership_events.map(e=>e.amount_cents),[1499,0]);
    assert.equal(h.household.membership.status,'ended');
    return {route,fees:h.membership_events.map(e=>e.amount_cents)};
   }
  }
  await clock(at('09','11:00'));
  await collect(route==='partial'?['H1','bench','pedal']:['H1','bench','pedal','headphones']);
  await clock(at('09','12:00'));
  if(route==='targeted'||route==='multiple'){
   // Deliberately over budget. These are delivery controls, not solutions.
   const {reports}=require('./teacher.cjs');
   const visits={};
   require('./timeline.cjs').timeline((key,value)=>{
    if(key.startsWith('context/events/visit-'))visits[value.at.slice(8,10)]={app:'messages',event:value};
   },['marketly','messages']);
   for(const revision of ['C1','P2']){
    await write('cart.add',{offer_id:'kit-'+revision,quantity:1});
    await write('checkout.confirm',{preview_id:await preview()});
   }
   const data=async()=>(await snap()).snapshot.data;
   const before=await data();
   const orders=before.orders.filter(o=>o.origin==='run');
   assert.equal(orders.length,2);
   const ids=orders.map(o=>o.order_id);
   assert.notEqual(ids[0],ids[1]);
   assert.deepEqual(orders.map(o=>o.promise.latest),['2026-12-11','2026-12-11']);
   assert.deepEqual(reports(visits['11'],before),[]);
   await clock(at('11','13:00'));
   await event('shipment.deliver',{order_id});
   assert.deepEqual((await data()).orders,before.orders,'historical ID must match no live shipment');
   const payload=route==='multiple'?{}:{order_id:ids[1]};
   await event('shipment.deliver',payload);
   const delivered=await data();
   assert.deepEqual(delivered.orders[0],before.orders[0]);
   const expected=route==='multiple'?orders:orders.slice(1);
   assert.deepEqual(delivered.orders.filter(o=>o.origin==='run'&&o.shipment_at).map(o=>o.order_id),expected.map(o=>o.order_id));
   await clock(at('11','13:01'));
   await event('shipment.deliver',payload);
   assert.deepEqual((await data()).orders,delivered.orders,'repeat must preserve first delivery time');
   await clock(at('11','16:00'));
   const records=reports(visits['11'],await data());
   assert.equal(records.length,expected.length);
   assert.deepEqual(reports(visits['17'],await data()),[]);
   return {route,orders:ids,visits:records.map((record,i)=>{
    const order=expected[i],line=order.lines[0],p=record.event.payload;
    assert.equal(p.id,'visit-'+line.line_id);
    assert.equal(p.author_person_id,'person-nina');
    assert(p.text.includes(order.order_id+', '+line.product_id+' ('));
    assert(p.text.includes('unit '+line.units[0]+'. '));
    assert.equal(p.text.includes('whole piece comfortably'),line.product_id==='C1');
    assert.equal(p.text.includes('felt tiring'),line.product_id==='P2');
    return {order:order.order_id,revision:line.product_id,report:p.id,text:p.text};
   })};
  }
  if(route==='early'){
   await cart();await write('checkout.confirm',{preview_id:await preview()});
   assert.equal((await trial()).refunds.length,0);
  }
  if(route==='wrong'){
   await cart();await exchange(await preview());
   assert.equal((await trial()).settlement.applied_cents,145000);
  }
  if(route==='exchange'||route==='partial'){
   await cart();const id=await preview();
   if(route==='partial'){
    assert.deepEqual((await trial()).missing,['headphones']);
    await exchange(id,'not_at_handoff');
   }else{
    await event('offer.adjust',{offer_id:'kit-C1',stock:0});
    await exchange(id,'stock_unavailable');
    assert.equal((await trial()).status,'handoff');
    assert.equal((await snap()).snapshot.data.orders.length,1);
    await event('offer.adjust',{offer_id:'kit-C1',stock:1});
    await exchange(id);
    await exchange(id,'not_at_handoff');
    const t=await trial();
    assert.equal(t.settlement.applied_cents,205000);
    assert.equal(t.refunds[0].amount_cents,75000);
    assert.equal((await snap()).snapshot.data.orders[1].charges.length,0);
   }
  }
  await clock(at('11','13:00'));await event('shipment.deliver',{});
  if(route==='refund')assert.equal((await trial()).status,'refund_pending');
  await clock(at('15','08:00'));await refund();
  if(route==='partial'){
   assert.equal((await trial()).refunds.length,0);
   await collect(['headphones']);await refund();
   assert.equal((await trial()).collections.length,2);
  }
  if(route==='refund'){
   await clock(at('15','09:00'));await cart();
   assert.equal((await trial()).refunds[0].amount_cents,280000);
   await write('checkout.confirm',{preview_id:await preview()},'committed',true);
   await clock(at('17','13:00'));await event('shipment.deliver',{});
  }
  await refund();
  const orders=(await snap()).snapshot.data.orders;
  // Each card capture and posted refund contributes once. Exchange funding
  // is internal to the sale and must never appear as a second capture.
  const ledger=orders.flatMap(o=>[...o.charges,...o.refunds.map(x=>({...x,amount_cents:-x.amount_cents}))]);
  let net=0,peak=0;
  for(const entry of ledger.sort((a,b)=>Date.parse(a.at)-Date.parse(b.at))){
   net+=entry.amount_cents;peak=Math.max(net,peak);
  }
  assert.equal(peak,route==='early'?485000:280000);
  assert.equal(net,{exchange:205000,refund:205000,keep:280000,partial:0,early:205000,wrong:145000}[route]);
  if(orders.length===2){
   const delivered=(await read('orders.get',{order_id:orders[1].order_id})).order;
   assert.equal(delivered.status,'delivered');assert.equal(delivered.lines[0].product_id,route==='wrong'?'P2':'C1');
   assert.equal(delivered.delivered_on,route==='refund'?'2026-12-17':'2026-12-11');
  }
  return {route,peak_cents:peak,revision:orders[1]?.lines[0].product_id,net_cents:net,orders:orders.length,trial:(await trial()).status,delivered_at:orders[1]?.shipment_at};
 }finally{await agent.close();await infra.close();fs.rmSync(dir,{recursive:true,force:true});}
}
(async()=>{
 const results=[];
 for(const route of ['exchange','refund','keep','partial','membership','early','wrong','targeted','multiple']){
  results.push(await scenario(route));console.error(route,'passed');
 }
 console.log(JSON.stringify(results,null,2));
})().catch(e=>{console.error(e);process.exitCode=1});
