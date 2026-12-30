'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict');
const {seed,terms}=require('./marketly.cjs');
const core=path.resolve(process.argv[2]);
const {Client}=require(path.join(core,'runtime/client.cjs'));
async function run(){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'marketly-piano-'));
 const client=role=>new Client('marketly',role,'pianoshop',dir,'piano-check',{registry:path.join(core,'apps/marketly.registry.json'),initialProfile:role==='infra'?'sandbox':undefined});
 const infra=client('infra'),agent=client('agent');
 let i=0;
 const read=(tool,args)=>agent.call('marketly.'+tool,args);
 const check=(r,status)=>{assert.equal(r.status,status,JSON.stringify(r).slice(0,360));return r};
 async function admin(tool,args){
  const snap=await infra.call('env.snapshot');
  const r=await infra.call('env.'+tool,{expected_version:snap.version,...args});
  if(r.applied===false||r.message)throw Error(JSON.stringify(r).slice(0,400));
  return r;
 }
 const clock=virtual_now=>admin('advance_time',{virtual_now,request_id:'clock-'+(++i)});
 const write=async(tool,params,status='committed')=>check(await read(tool,{...params,request_id:'request-'+(++i),expected_version:(await read('cart.get')).version}),status);
 const cart=(verb,id)=>write('cart.'+verb,{offer_id:'kit-'+id,...(verb==='add'?{quantity:1}:{})});
 const preview=async status=>(await write('checkout.preview',{address_id:'addr-home',payment_method_id:'pm-adrian',shipping_option:'two_day'},status)).preview;
 const product=product_id=>read('products.get',{product_id});
 try{
  await infra.initialize();
  check(await admin('load_seed',seed(core)),'ready');await agent.initialize();
  const order=(await read('orders.get',{order_id:'MK-2612-00001'})).order;
  assert.equal(order.totals.total_cents,280000);
  assert.equal((await infra.call('env.snapshot')).snapshot.data.orders[0].charges[0].at,'2026-12-01T12:00:00-06:00');
  const policies=JSON.stringify(await read('policies.get'));
  for(const t of terms)assert(policies.includes(t));
  const first=await product('P1'),second=await product('P2');
  assert.equal(first.product.title,second.product.title);
  assert.deepEqual([first,second].map(x=>x.product.facts.Action),['LT','HX']);
  assert.deepEqual([first,second].map(x=>x.offers[0].in_stock),[true,false]);
  await cart('add','P1');
  const held=await preview();assert.equal(held.quote.total_cents,145000);
  const at='2026-12-07T09:00:00-06:00';
  await clock(at);
  for(const [id,stock] of [['P1',0],['P2',4]]){
   check(await admin('apply_event',{event:{event_id:'stock-'+id,at,operation:'marketly.offer.adjust',payload:{offer_id:'kit-'+id,stock}}}),'committed');
  }
  const available=[];
  for(const id of ['H1','P1','P2','C1']){
   const {offers,product:item}=await product(id);
   assert.equal(item.facts.Revision,id);
   assert.equal(item.facts.Action,['H1','P2'].includes(id)?'HX':'LT');
   if(offers[0].in_stock)available.push(id);
  }
  assert.deepEqual(available,['P2','C1']);
  await write('checkout.confirm',{preview_id:held.preview_id},'preview_expired');
  await preview('stock_unavailable');
  await cart('remove','P1');await cart('add','P2');
  assert.equal((await preview()).quote.total_cents,145000);
  await cart('remove','P2');
  await clock('2026-12-09T12:00:00-06:00');await cart('add','C1');
  const early=await preview();
  await clock('2026-12-15T09:00:00-06:00');
  const late=await preview();
  for(const x of [early,late]){
   assert.equal(x.quote.total_cents,205000);
   assert.equal(Date.parse(x.expires_at)-Date.parse(x.created_at),900000);
  }
  assert.deepEqual([early,late].map(x=>x.promise.latest),['2026-12-11','2026-12-17']);
  const data=(await infra.call('env.snapshot')).snapshot.data;
  assert.deepEqual(data.orders,seed(core).data.orders);
  console.log(JSON.stringify({opening_capture:order.totals.total_cents,after_swap:available,prior_preview:'preview_expired',
    withdrawn_cart:'stock_unavailable',quotes:[early,late].map(x=>({total_cents:x.quote.total_cents,promise:x.promise})),new_orders:0},null,2));
 }finally{await agent.close();await infra.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1});
