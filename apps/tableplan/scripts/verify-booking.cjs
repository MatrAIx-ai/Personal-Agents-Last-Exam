'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {execFileSync}=require('node:child_process');
const {Client}=require('../../../runtime/client.cjs');
const {coverage}=require('./history-delivery.cjs');
const registry=path.resolve(__dirname,'../tableplan.registry.json');
const clocks=['2026-06-01T09:00:00Z','2026-12-13T22:00:00Z','2027-01-01T05:00:00Z'];
(async()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'tableplan-booking-'));
 const client=role=>new Client('tableplan',role,'booking',dir,'verification',{registry});
 const infra=client('infra'),agent=client('agent'),runs=[],history=[];
 try{
  await infra.initialize();await agent.initialize();
  let seq=0;
  async function call(name,args={},write=false){
   if(write)args={...args,expected_version:(await infra.call('env.snapshot')).version,request_id:'booking-'+(++seq)};
   const r=await agent.call('tableplan.'+name,args);
   assert.equal(r.status,write?'committed':'ok',JSON.stringify(r));
   return r;
  }
  for(const clock of clocks)for(let account=1;account<=12;account++){
   const folder=path.join(dir,'export');
   execFileSync(process.execPath,[path.join(__dirname,'select-history.cjs'),String(account),clock,folder]);
   const seed=JSON.parse(fs.readFileSync(path.join(folder,'seed.json')));
   const loaded=await infra.call('env.load_seed',{...seed,policies:require('../fixtures/policies.json'),expected_version:(await infra.call('env.snapshot')).version,request_id:'load-'+(++seq)});
   assert.equal(loaded.status,'ready',loaded.message);
   const windows=async()=>(await call('catalog.get')).windows;
   const open=(await windows()).filter(w=>w.booking_open);
   assert(open.length>=8);
   const slot=open.find(w=>w.id.startsWith('service-')&&w.remaining_meals>=10);
   const remaining=async()=>(await windows()).find(w=>w.id===slot.id).remaining_meals;
   const {addresses:[{address}],customer,telephone}=await call('addresses.list');
   const configuration={window_id:slot.id,headcount:10,package_id:'market',option_id:'standard',
    basket:[{item_id:'i1407265',quantity:10}],address:address.street,
    service_area:'London',postcode:address.postcode,instructions:'',
    checkout:{delivery:address,billing:address,contact:customer,telephone,mobile:'',building:'',room:'',delivery_instructions:'',po_number:''}};
   const draft=await call('draft.save',{title:'Team breakfast',configuration},true);
   const {quote}=await call('quotes.create',{candidate_id:draft.candidate_id,candidate_revision:1},true);
   const {order_id}=await call('orders.confirm',{quote_id:quote.id,accepted_terms:true},true);
   const read=async()=>(await call('orders.get',{order_id})).order;
   const before=await read();
   assert.equal(await remaining(),slot.remaining_meals-10);
   assert(before.remaining_obligation_cents>0);
   assert.equal(quote.amounts.currency,'USD');assert.equal(before.remaining_obligation_cents,quote.amounts.lines[0].unit_cents*10);
   assert.equal(quote.amounts.delivery_fee_cents,0);assert.equal(quote.amounts.tax_cents,0);
   assert.equal((await call('invoices.get',{order_id})).invoice_status,'pending');
   await call('orders.cancel',{order_id},true);
   const after=await read(),invoice=await call('invoices.get',{order_id});
   assert.equal(after.status,'cancelled');assert.equal(after.remaining_obligation_cents,0);
   assert.deepEqual(after.revisions,before.revisions);
   assert.deepEqual((await call('orders.list',{limit:10,offset:seed.data.orders.length})).items.find(o=>o.id===order_id),after);
   assert.equal(invoice.invoice_status,'not_applicable');assert.equal(invoice.invoice,null);
   const released=await remaining();assert.equal(released,slot.remaining_meals);
   runs.push({clock,account,package_id:configuration.package_id,prior_orders:seed.data.orders.length,open:open.length,window:slot.id,order_id,currency:quote.amounts.currency,original_cents:before.remaining_obligation_cents,due_cents:after.remaining_obligation_cents,invoice:invoice.invoice_status,restored_capacity:released});
   if(clock===clocks.at(-1)){
    const orders=seed.data.orders,initial=orders.map(o=>o.revisions[0]);
    const distinct=f=>new Set(initial.map(f)).size;
    history.push({account,orders:orders.length,main_items:distinct(r=>r.configuration.basket[0].item_id),delivery:coverage(orders),party_sizes:distinct(r=>r.configuration.headcount),days_of_month:distinct(r=>r.at.slice(8,10)),amended:orders.filter(o=>o.revisions.length>1).length,cancelled:orders.filter(o=>o.status==='cancelled').length});
   }
  }
  fs.writeFileSync(process.argv[2],JSON.stringify({passed:true,runs,history},null,2)+'\n');
  console.log(runs.length+' task exports passed');
 }finally{await agent.close();await infra.close();fs.rmSync(dir,{recursive:true,force:true});}
})().catch(e=>{console.error(e);process.exitCode=1;});
