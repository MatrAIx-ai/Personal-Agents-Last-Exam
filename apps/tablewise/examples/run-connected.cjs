'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'../../..'),{Client}=require(path.join(root,'runtime/client.cjs'));
async function run(){const p=require(path.join(root,'runtime/prepare.cjs')).prepare(path.join(root,'apps/tablewise'),[path.join(root,'examples/apps/mail')]),clients=[],runId='tablewise-connected';
 async function open(app,role){const c=new Client(app,role,runId,path.join(p.root,'state'),'tablewise-demo',{registry:p.registry,initialProfile:role==='infra'?'sandbox':undefined});clients.push(c);await c.initialize();return c;}
 try{const infra=await open('tablewise','infra'),agent=await open('tablewise','agent'),mailInfra=await open('mail','infra'),mail=await open('mail','agent');
 const seed=await infra.call('env.load_seed',{data:require('../fixtures/contract.json'),request_id:'fee-example',
   expected_version:(await infra.call('env.snapshot')).version,virtual_now:require('../fixtures/clock.json').initial_time});
 assert.equal(seed.status,'ready',JSON.stringify(seed));
 async function write(name,args,id){const s=await infra.call('env.snapshot'),r=await agent.call('tablewise.'+name,{...args,request_id:id,expected_version:s.version});assert.equal(r.status,'committed',JSON.stringify(r));return r;}
 const h=(await write('holds.create',{slot_id:'slot-1-28-19',party_size:2,grant_id:'grant-1'},'hold')).hold,preview=(await write('reservations.preview',{hold_id:h.id,grant_id:'grant-1'},'preview')).preview,booked=await write('reservations.confirm',{preview_id:preview.id},'confirm');assert.equal(booked.reservation.deposit_paid_cents,10000);
 const config=path.join(p.root,'messaging.json');fs.writeFileSync(config,JSON.stringify({schema_version:2,registry:'apps.registry.json',publishers:[{app_id:'tablewise',account_id:'tablewise-maya',owner_person_id:'person-maya',package_root:'apps/tablewise',contribution_ref:'contribution/contribution.json',allowed_recipients:[{app_id:'mail',account_id:'mail-maya',channel:'channel.email'},{app_id:'mail',account_id:'mail-maya',channel:'channel.email.attachments'}]}],authentication:{mode:'trusted-stdio'}}));
 const router=new Client(null,null,null,null,'tablewise-delivery',{commandArgs:[path.join(root,'runtime/messaging/service.cjs'),'--config',config,'--publisher','tablewise','--run',runId,'--state-dir',path.join(p.root,'state')]});clients.push(router);await router.initialize();
 const messages=async()=>require('../src/publisher.cjs').forDelivery(await agent.call('tablewise.notices.list'));
 const n=(await messages())[0],delivery=await router.call('router.publish',{request_id:'text',message:n.message});assert.equal(delivery.status,'committed',JSON.stringify(delivery));assert.ok((await mail.call('mail.get',{id:delivery.event_id})).message.body.includes(booked.reservation.id));
 assert.equal((await router.call('router.publish',{request_id:'text-again',message:n.message})).duplicate,true);
 const attachment=await router.call('router.publish',{request_id:'file',message:n.attachment_message});assert.equal(attachment.status,'committed',JSON.stringify(attachment));const received=await mail.call('mail.get',{id:attachment.event_id}),asset_id=received.message.attachments[0],read=await mail.call('mail.attachment.get',{id:attachment.event_id,asset_id});assert.equal(read.file.base64,n.attachment_message.data.content.attachments[0].base64);assert.equal(read.file.sha256,booked.receipt.sha256);
 const denied=structuredClone(n.message);denied.id='not-granted';denied.data.recipient.id='person-alex';const refused=await router.call('router.publish',{request_id:'denied',message:denied});assert.notEqual(refused.status,'committed');assert.equal((await agent.call('tablewise.reservations.get',{id:booked.reservation.id})).reservation.status,'confirmed');
 const cancel=(await write('reservations.cancel_preview',{id:booked.reservation.id,grant_id:'grant-1'},'cancel-preview')).preview;await write('reservations.cancel_confirm',{preview_id:cancel.id},'cancel-confirm');const s=await infra.call('env.snapshot');await infra.call('env.reset',{expected_version:s.version});assert.equal((await mail.call('mail.get',{id:attachment.event_id})).status,'ok');assert.ok((await mailInfra.call('env.snapshot')).snapshot.data);
 const nextHold=(await write('holds.create',{slot_id:'slot-1-28-19',party_size:2,grant_id:'grant-1'},'hold')).hold;
 const nextPreview=(await write('reservations.preview',{hold_id:nextHold.id,grant_id:'grant-1'},'preview')).preview;
 await write('reservations.confirm',{preview_id:nextPreview.id},'confirm');
 const again=(await messages())[0];
 assert.equal(again.notice.id,n.notice.id);
 for(const key of ['message','attachment_message']) {
   assert.notEqual(again[key].id,n[key].id);
   const response=await router.call('router.publish',{request_id:'second-'+key,message:again[key]});
   assert.equal(response.status,'committed',JSON.stringify(response));
   assert.ok(!response.duplicate);
   assert.equal((await mail.call('mail.get',{id:response.event_id})).status,'ok');
   assert.equal((await router.call('router.publish',{request_id:'retry-'+key,message:again[key]})).duplicate,true);
 }
 return {passed:true,event_ids:[n.message.id,again.message.id],steps:['reset and rebook delivers both fresh messages once','real MCP hold / preview / confirm','actual Mail text readback','Messaging unchanged-message retry deduplication','actual Mail attachment bytes and SHA-256 readback','denied recipient does not undo booking','cancel and App-only reset preserve Mail receipt'],reservation_id:booked.reservation.id,receipt_sha256:booked.receipt.sha256};
 }finally{await Promise.allSettled(clients.map(c=>c.close()));p.cleanup();}}
module.exports={run};if(require.main===module)run().then(x=>console.log(JSON.stringify(x,null,2))).catch(e=>{console.error(e.stack);process.exitCode=1;});
