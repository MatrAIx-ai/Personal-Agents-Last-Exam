'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {packageDir,runtimeDirectory,dependencyDirectory}=require('../support/runtime.cjs');

test('MCP order, December receipt and revised matinee details reach Rhea’s Mail',async t=>{
  const runtime=runtimeDirectory();
  const p=require(path.join(runtime,'prepare.cjs')).prepare(packageDir,[dependencyDirectory('mail')]);
  const run='matinee-mail',stateDir=path.join(p.root,'state'),lib=path.join(p.root,'runtime'),clients=[];
  t.after(async()=>{for(const c of clients.reverse())await c.close();p.cleanup();});
  fs.cpSync(runtime,lib,{recursive:true});
  const {Client}=require(path.join(lib,'client.cjs'));
  async function open(app,role){
    const c=new Client(app,role,run,stateDir,'matinee',{registry:p.registry,initialProfile:role==='infra'?'sandbox':undefined});
    clients.push(c);await c.initialize();return c;
  }
  const infra=await open('seatline','infra'),agent=await open('seatline','agent');
  const mailInfra=await open('mail','infra'),mail=await open('mail','agent');
  let seq=0;
  async function send(client,name,args,manager=infra){
    const {version}=await manager.call('env.snapshot');
    const result=await client.call(name,{...args,expected_version:version,
      ...(name==='env.apply_event'?{}:{request_id:'step-'+ ++seq})});
    assert.equal(result.status,name==='env.load_seed'?'ready':'committed',JSON.stringify(result).slice(0,450));
    return result;
  }
  const seed=require('../examples/matinee.cjs')();
  await send(infra,'env.load_seed',seed);
  await send(mailInfra,'env.load_seed',{...seed,virtual_now:seed.data.notices[0].at,data:{account_id:'mail-rhea',owner_person_id:'rhea-castellan',
    address:'rhea@example.test',messages:[]}},mailInfra);
  const config=path.join(p.root,'route.json');
  fs.writeFileSync(config,JSON.stringify({schema_version:2,registry:'registry.json',authentication:{mode:'trusted-stdio'},
    publishers:[{app_id:'seatline',account_id:seed.data.account_id,owner_person_id:seed.data.owner_person_id,
      package_root:'apps/seatline',contribution_ref:'contribution/contribution.json',
      allowed_recipients:[{app_id:'mail',account_id:'mail-rhea',channel:'channel.email'}]}]}));
  const router=await require(path.join(lib,'messaging/src/router.cjs')).create({config,publisher:'seatline',run,stateDir});
  clients.push(router);
  async function deliver(){
    const {message}=(await agent.call('seatline.notices.list')).notices.at(-1);
    const receipt=await router.call('router.publish',{request_id:'deliver-'+ ++seq,message});
    assert.equal(receipt.status,'committed',JSON.stringify(receipt));
    const received=(await mail.call('mail.get',{id:receipt.event_id})).message;
    assert.equal(Date.parse(received.received_at),Date.parse(message.time));
    return received;
  }
  assert.match((await deliver()).body,/December 19.*Order SL-0001/);
  const advance=async virtual_now=>{
    for(const c of [infra,mailInfra])await send(c,'env.advance_time',{virtual_now},c);
  };
  await advance('2027-05-24T20:00:00-07:00');
  const show_id='jun19-matinee',seat_ids=['E1','E2','E3'];
  const {hold}=await send(agent,'seatline.holds.create',{show_id,seat_ids});
  const {preview}=await send(agent,'seatline.purchases.preview',{hold_id:hold.id});
  assert.equal(preview.line_items[0].aisle,true);
  const {order}=await send(agent,'seatline.purchases.confirm',{preview_id:preview.id});
  assert.match((await deliver()).body,/Orchestra E1/);
  const at='2027-05-27T10:00:00-07:00';
  await advance(at);
  await send(infra,'env.apply_event',{event:{at,event_id:'organizer',operation:'seatline.show_changed',
    payload:{show_id,status:'rescheduled',source_ref:'cast',starts_at:'2027-06-18T19:30:00-07:00',
      refund_deadline:'2027-06-01T23:59:00-07:00',description:'Cast scheduling conflict.'}}});
  const update=await deliver();
  assert.match(update.body,/Jun 19.*Jun 18.*7:30.*E1.*unchanged.*Jun 1.*11:59/);
  assert.match(update.body,/Pacific Daylight Time.*Order SL-0002/);
  assert.ok(!update.body.includes(order.id));
  const target={id:order.id};
  const apply=(op,payload)=>send(infra,'env.apply_event',{event:{at,event_id:op,operation:'seatline.'+op,
    payload:{...payload,source_ref:'matinee-test'}}});
  await apply('delivery_released',{target});
  const {tickets}=await agent.call('seatline.orders.get',target);
  const quote=await send(agent,'seatline.refunds.preview',{ticket_ids:tickets.map(t=>t.id)});
  const {refund}=await send(agent,'seatline.refunds.request',{preview_id:quote.preview.id});
  assert.match((await deliver()).body,/goes to your original card/);
  for(const op of ['refund_approved','refund_processing','refund_paid'])
    await apply(op,{target:{id:refund.id},payment_ref:refund.payment_ref,amount_cents:refund.amount_cents});
  const paid=await deliver();
  assert.match(paid.body,/285.00.*credited to your original card/);
  assert.doesNotMatch(paid.body,/Seatline balance|card-rhea/);
  assert.deepEqual((await agent.call('seatline.orders.get',{id:order.id})).order.seat_ids,seat_ids);
  const cutoff='2027-06-01T23:59:00-07:00';
  await advance(cutoff);
  await send(infra,'env.apply_event',{event:{at:cutoff,event_id:'venue-at-cutoff',operation:'seatline.show_changed',
    payload:{show_id,status:'venue_changed',source_ref:'venue',venue_notice:'Moving to the main hall.'}}});
  const closed=await deliver();
  assert.match(closed.body,/Venue changed.*Refunds are currently closed/);
  assert.doesNotMatch(closed.body,/request a refund/i);
});
